import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as Sentry from '@sentry/nextjs';
import {
    deleteWebhook,
    exchangeCode,
    exchangeIdentity,
    getGuildRoles,
    isRefusal,
    openDm,
    postWebhook,
    sendDm,
} from '@/shared/utils/discordApi.mjs';

const tracing = vi.hoisted(() => ({ suppressed: false }));
vi.mock('@sentry/nextjs', () => ({
    suppressTracing: vi.fn((callback) => {
        tracing.suppressed = true;
        try {
            return callback();
        } finally {
            tracing.suppressed = false;
        }
    }),
    captureException: vi.fn(),
}));

const REF = { id: '123456789012345678', token: 'aB-c_d'.repeat(10) };
const URL_OF_REF = `https://discord.com/api/v10/webhooks/${REF.id}/${REF.token}`;
const WEBHOOK = {
    ...REF,
    guild_id: '223456789012345678',
    channel_id: '323456789012345678',
    name: 'Hellbot',
};
const USER = '111111111111111111';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

describe('discordApi', () => {
    const fetchMock = vi.fn();
    /** For each call: was tracing off when `fetch` ran? */
    let untraced;

    beforeEach(() => {
        vi.clearAllMocks();
        untraced = [];
        fetchMock.mockReset().mockImplementation(async () => json({}));
        vi.stubGlobal('fetch', (...args) => {
            untraced.push(tracing.suppressed);
            return fetchMock(...args);
        });
        vi.stubEnv('AUTH_DISCORD_ID', 'app-id');
        vi.stubEnv('AUTH_DISCORD_SECRET', 'app-secret');
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', 'bot-token');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    test('posts to the webhook and waits for the answer', async () => {
        expect(await postWebhook(REF, { content: 'War 162 is won' })).toBe(200);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(`${URL_OF_REF}?wait=true`);
        expect(init.method).toBe('POST');
        expect(init.headers['Content-Type']).toBe('application/json');
        expect(JSON.parse(init.body)).toEqual({ content: 'War 162 is won' });
        expect(init.signal).toBeInstanceOf(AbortSignal);
    });

    test('deletes the webhook', async () => {
        fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
        expect(await deleteWebhook(REF)).toBe(204);
        expect(fetchMock).toHaveBeenCalledWith(
            URL_OF_REF,
            expect.objectContaining({ method: 'DELETE' }),
        );
    });

    test('never traces a request, because the token is in the URL', async () => {
        await postWebhook(REF, {});
        await deleteWebhook(REF);
        await exchangeCode('code', 'http://localhost:3000/cb');
        await getGuildRoles(WEBHOOK.guild_id);
        fetchMock.mockImplementation(async () => json({ access_token: 'a', id: USER }));
        await exchangeIdentity('code', 'http://localhost:3000/cb');
        await openDm(USER);
        await sendDm(WEBHOOK.channel_id, {});
        expect(untraced).toEqual(Array(8).fill(true));
    });

    test('a network error gives 0 and reports nothing', async () => {
        fetchMock.mockRejectedValue(new Error('offline'));
        expect(await postWebhook(REF, {})).toBe(0);
        expect(await deleteWebhook(REF)).toBe(0);
        expect(await exchangeCode('code', 'http://localhost:3000/cb')).toBeNull();
        expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    test.each([
        ['ID', { ...REF, id: '1/../2' }],
        ['token', { ...REF, token: '../../users/@me' }],
    ])('refuses a bad %s', async (_name, ref) => {
        expect(await postWebhook(ref, {})).toBe(0);
        expect(await deleteWebhook(ref)).toBe(0);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    test('exchanges the code and keeps only the webhook', async () => {
        fetchMock.mockResolvedValue(
            json({
                access_token: 'secret',
                refresh_token: 'secret',
                webhook: { ...WEBHOOK, url: 'https://evil.example/', type: 1 },
            }),
        );
        const redirectUri = 'http://localhost:3000/api/discord/callback';

        expect(await exchangeCode('the-code', redirectUri)).toEqual(WEBHOOK);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://discord.com/api/v10/oauth2/token');
        expect(init.method).toBe('POST');
        expect(Object.fromEntries(init.body)).toEqual({
            grant_type: 'authorization_code',
            code: 'the-code',
            redirect_uri: redirectUri,
        });
        expect(init.headers.Authorization).toBe(`Basic ${btoa('app-id:app-secret')}`);
    });

    test.each([
        [
            'gives the name of the server',
            { id: '1', name: 'Night Divers' },
            'Night Divers',
        ],
        ['ignores a server without a name', { id: '1' }, undefined],
        ['ignores a strange server', 'x', undefined],
    ])('%s', async (_name, guild, guildName) => {
        fetchMock.mockResolvedValue(json({ webhook: WEBHOOK, guild }));
        expect(await exchangeCode('code', 'http://localhost:3000/cb')).toEqual({
            ...WEBHOOK,
            guildName,
        });
    });

    test.each([
        ['a refused code', () => json({ error: 'invalid_grant' }, 400)],
        ['an answer without a webhook', () => json({ access_token: 'secret' })],
        [
            'a webhook with a bad ID',
            () => json({ webhook: { ...WEBHOOK, channel_id: 'x' } }),
        ],
        ['an answer that is not JSON', () => new Response('<html>')],
    ])('%s gives null', async (_name, answer) => {
        fetchMock.mockResolvedValue(answer());
        expect(await exchangeCode('code', 'http://localhost:3000/cb')).toBeNull();
    });

    test('reads the roles of a server, highest first', async () => {
        const [low, high, bot] = [
            { id: '423456789012345678', name: 'Recruit', position: 1 },
            { id: '523456789012345678', name: 'Mods', position: 9 },
            { id: '623456789012345678', name: 'MusicBot', position: 5 },
        ];
        fetchMock.mockResolvedValue(
            json([
                { id: WEBHOOK.guild_id, name: '@everyone', position: 0 },
                { ...low, color: 0, permissions: '0' },
                { ...bot, tags: { bot_id: '723456789012345678' } },
                // A booster role has tags, but no bot.
                { ...high, tags: { premium_subscriber: null } },
            ]),
        );

        expect(await getGuildRoles(WEBHOOK.guild_id)).toEqual([
            { id: high.id, name: 'Mods' },
            { id: low.id, name: 'Recruit' },
        ]);
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            `https://discord.com/api/v10/guilds/${WEBHOOK.guild_id}/roles`,
            expect.objectContaining({ headers: { Authorization: 'Bot bot-token' } }),
        );
    });

    test.each([
        ['a server without the bot', () => json({ code: 50001 }, 403)],
        ['an unexpected answer', () => json([{ id: 'x', name: 'Mods', position: 1 }])],
        ['an answer that is not JSON', () => new Response('<html>')],
    ])('%s gives no roles', async (_name, answer) => {
        fetchMock.mockResolvedValue(answer());
        expect(await getGuildRoles(WEBHOOK.guild_id)).toBeNull();
    });

    test('no roles without a bot token, for a bad ID or without a network', async () => {
        expect(await getGuildRoles('1/../2')).toBeNull();
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', '');
        expect(await getGuildRoles(WEBHOOK.guild_id)).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();

        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', 'bot-token');
        fetchMock.mockRejectedValue(new Error('offline'));
        expect(await getGuildRoles(WEBHOOK.guild_id)).toBeNull();
        expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    test('reads who the user is', async () => {
        fetchMock
            .mockResolvedValueOnce(json({ access_token: 'access', refresh_token: 'r' }))
            .mockResolvedValueOnce(json({ id: USER, email: 'a@b.c', username: 'x' }));
        const uri = 'http://localhost:3000/cb';

        expect(await exchangeIdentity('abc', uri)).toBe(USER);

        const [[url1, init1], [url2, init2]] = fetchMock.mock.calls;
        expect(url1).toBe('https://discord.com/api/v10/oauth2/token');
        expect(init1.method).toBe('POST');
        expect(init1.headers.Authorization).toBe(`Basic ${btoa('app-id:app-secret')}`);
        expect(url2).toBe('https://discord.com/api/v10/users/@me');
        expect(init2.headers.Authorization).toBe('Bearer access');
    });

    test('gives null when Discord refuses the code or the user', async () => {
        const uri = 'http://localhost:3000/cb';
        fetchMock.mockResolvedValueOnce(json({ error: 'invalid_grant' }, 400));
        expect(await exchangeIdentity('abc', uri)).toBeNull();
        expect(fetchMock).toHaveBeenCalledTimes(1);

        fetchMock
            .mockResolvedValueOnce(json({ access_token: 'access' }))
            .mockResolvedValueOnce(json({}, 401));
        expect(await exchangeIdentity('abc', uri)).toBeNull();

        fetchMock
            .mockResolvedValueOnce(json({ access_token: 'access' }))
            .mockResolvedValueOnce(json({ id: 'me' }));
        expect(await exchangeIdentity('abc', uri)).toBeNull();
    });

    test('opens a conversation', async () => {
        fetchMock.mockResolvedValue(json({ id: WEBHOOK.channel_id, type: 1 }));

        expect(await openDm(USER)).toEqual({
            status: 200,
            channelId: WEBHOOK.channel_id,
        });

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://discord.com/api/v10/users/@me/channels');
        expect(init.method).toBe('POST');
        expect(init.headers.Authorization).toBe('Bot bot-token');
        expect(JSON.parse(init.body)).toEqual({ recipient_id: USER });
    });

    test('sends a direct message', async () => {
        expect(await sendDm(WEBHOOK.channel_id, { content: 'Won' })).toEqual({
            status: 200,
        });

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(
            `https://discord.com/api/v10/channels/${WEBHOOK.channel_id}/messages`,
        );
        expect(init.method).toBe('POST');
        expect(init.headers['Content-Type']).toBe('application/json');
        expect(JSON.parse(init.body)).toEqual({ content: 'Won' });
    });

    test('gives the code of a refusal, without the text', async () => {
        fetchMock.mockResolvedValue(json({ code: 50278, message: 'x' }, 403));
        expect(await sendDm(WEBHOOK.channel_id, {})).toEqual({
            status: 403,
            code: 50278,
        });
    });

    test('gives the wait of a 429', async () => {
        fetchMock.mockResolvedValue(json({ retry_after: 1.5 }, 429));
        expect(await sendDm(WEBHOOK.channel_id, {})).toEqual({
            status: 429,
            retryAfter: 1.5,
        });
    });

    test('an unreadable body leaves the fields out', async () => {
        fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 429 }));
        expect(await sendDm(WEBHOOK.channel_id, {})).toEqual({ status: 429 });
        fetchMock.mockResolvedValueOnce(json({ code: 'x' }, 403));
        expect(await sendDm(WEBHOOK.channel_id, {})).toEqual({ status: 403 });
    });

    test('no answer gives status 0', async () => {
        fetchMock.mockRejectedValue(new Error('offline'));
        expect(await openDm(USER)).toEqual({ status: 0 });
        expect(await sendDm(WEBHOOK.channel_id, {})).toEqual({ status: 0 });
        expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    test('calls nothing without a token or with a bad ID', async () => {
        expect(await openDm('1/../2')).toEqual({ status: 0 });
        expect(await sendDm('1/../2', {})).toEqual({ status: 0 });
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', '');
        expect(await openDm(USER)).toEqual({ status: 0 });
        expect(await sendDm(WEBHOOK.channel_id, {})).toEqual({ status: 0 });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    test.each([
        [{ status: 403, code: 50278 }, true],
        [{ status: 403, code: 50007 }, true],
        [{ status: 403, code: 50001 }, false],
        [{ status: 403 }, false],
        [{ status: 400, code: 50007 }, false],
    ])('isRefusal(%j) is %s', (answer, expected) => {
        expect(isRefusal(answer)).toBe(expected);
    });
});
