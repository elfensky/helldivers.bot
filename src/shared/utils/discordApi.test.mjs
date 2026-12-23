import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as Sentry from '@sentry/nextjs';
import { deleteWebhook, exchangeCode, postWebhook } from '@/shared/utils/discordApi.mjs';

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
        expect(untraced).toEqual([true, true, true]);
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
});
