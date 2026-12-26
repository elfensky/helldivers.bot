import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import db from '@/db/db';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { storeDirectMessages } from '@/features/discord/directMessages.mjs';
import { checkRateLimit } from '@/shared/utils/api/rateLimit.mjs';
import {
    deleteWebhook,
    exchangeCode,
    exchangeIdentity,
} from '@/shared/utils/discordApi.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { readWars } from '@/update/warState.mjs';
import { GET, POST } from '@/app/api/discord/callback/route';

vi.mock('@/shared/utils/api/authGuards.mjs', () => ({ requireSession: vi.fn() }));
vi.mock('@/shared/utils/discordApi.mjs', () => ({
    deleteWebhook: vi.fn(),
    exchangeCode: vi.fn(),
    exchangeIdentity: vi.fn(),
}));
vi.mock('@/shared/utils/api/rateLimit.mjs', () => ({ checkRateLimit: vi.fn() }));
vi.mock('@/features/discord/directMessages.mjs', () => ({
    storeDirectMessages: vi.fn(),
}));
vi.mock('@/update/warState.mjs', () => ({ readWars: vi.fn() }));

const STATE = 'channel.state-from-the-cookie';
const ME = 'me.state-from-the-cookie';
const DISCORD = '423456789012345678';
const CALLBACK = 'https://helldivers.bot/api/discord/callback';
const HOOK = {
    id: '123456789012345678',
    token: 'secret-token-of-the-webhook',
    guild_id: '223456789012345678',
    channel_id: '323456789012345678',
    name: 'War room',
};
const REF = { id: HOOK.id, token: HOOK.token };
const OLD = { id: '923456789012345678', token: 'old-token' };

/** Come back from Discord; returns the result in the redirect. */
async function callback(query = `code=abc&state=${STATE}`, cookie = STATE) {
    const res = await GET(
        new NextRequest(`http://localhost:3000/api/discord/callback?${query}`, {
            headers: cookie ? { cookie: `discord_oauth_state=${cookie}` } : {},
        }),
    );
    expect(res.status).toBe(302);
    // The state works once, whatever the result is.
    expect(res.headers.get('set-cookie')).toMatch(
        /^discord_oauth_state=;.*Path=\/api\/discord/,
    );
    return res.headers.get('location');
}

describe('GET /api/discord/callback', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv('BETTER_AUTH_URL', 'https://helldivers.bot');
        vi.mocked(requireSession).mockResolvedValue({ user: { id: 'u1' }, error: null });
        vi.mocked(exchangeCode).mockResolvedValue(HOOK);
        vi.mocked(exchangeIdentity).mockResolvedValue(DISCORD);
        vi.mocked(storeDirectMessages).mockResolvedValue('dm-on');
        vi.mocked(checkRateLimit).mockResolvedValue({
            ok: true,
            limit: 20,
            remaining: 19,
            resetSeconds: 60,
            retryAfter: 0,
        });
        vi.mocked(deleteWebhook).mockResolvedValue(204);
        vi.mocked(readWars).mockResolvedValue([{ season: 163, status: [], events: [] }]);
        vi.mocked(db.discord_webhook.count).mockResolvedValue(0);
        vi.mocked(db.discord_webhook.findUnique).mockResolvedValue(null);
        vi.mocked(db.discord_webhook.upsert).mockResolvedValue({});
    });
    afterEach(() => vi.unstubAllEnvs());

    test('without a session it goes to the sign-in page', async () => {
        vi.mocked(requireSession).mockResolvedValue({ user: null, error: 'no' });
        expect(await callback()).toBe('/sign-in');
        expect(exchangeCode).not.toHaveBeenCalled();
    });

    test.each([
        ['is different', 'code=abc&state=other', STATE],
        [
            'has the same length but differs',
            `code=abc&state=${'x'.repeat(STATE.length)}`,
            STATE,
        ],
        ['is missing in the URL', 'code=abc', STATE],
        ['is missing in the cookie', `code=abc&state=${STATE}`, null],
        ['is missing in both', 'code=abc', null],
    ])('fails when the state %s', async (_name, query, cookie) => {
        expect(await callback(query, cookie)).toBe('/profile/discord?discord=failed');
        expect(exchangeCode).not.toHaveBeenCalled();
    });

    test('the user cancelled', async () => {
        expect(await callback(`error=access_denied&state=${STATE}`)).toBe(
            '/profile/discord?discord=cancelled#servers',
        );
        expect(exchangeCode).not.toHaveBeenCalled();
    });

    test('Discord refuses the code, for example after a reload', async () => {
        vi.mocked(exchangeCode).mockResolvedValue(null);
        expect(await callback()).toBe('/profile/discord?discord=failed');
        expect(db.discord_webhook.upsert).not.toHaveBeenCalled();
    });

    test('stores a new channel with the last finished war as handled', async () => {
        expect(await callback()).toBe(
            `/profile/discord?discord=connected&channel=${HOOK.id}#servers`,
        );
        expect(exchangeCode).toHaveBeenCalledWith(
            'abc',
            'https://helldivers.bot/api/discord/callback',
        );
        const connection = { ...REF, guild_id: HOOK.guild_id, user_id: 'u1' };
        expect(db.discord_webhook.upsert).toHaveBeenCalledWith({
            where: { channel_id: HOOK.channel_id },
            create: {
                ...connection,
                channel_id: HOOK.channel_id,
                label: 'War room',
                last_war: 162,
            },
            // The settings of a known channel stay.
            update: connection,
        });
        expect(deleteWebhook).not.toHaveBeenCalled();
    });

    test('a webhook without a name gets one', async () => {
        vi.mocked(exchangeCode).mockResolvedValue({ ...HOOK, name: null });
        await callback();
        const [{ create }] = vi.mocked(db.discord_webhook.upsert).mock.calls[0];
        expect(create.label).toBe('Hellbot');
    });

    test.each([
        ['names the channel after the server', 'Night Divers', 'Night Divers'],
        [
            'cuts a long server name to the size of the label',
            'x'.repeat(100),
            'x'.repeat(80),
        ],
    ])('%s', async (_name, guildName, label) => {
        vi.mocked(exchangeCode).mockResolvedValue({ ...HOOK, guildName });
        await callback();
        const [{ create, update }] = vi.mocked(db.discord_webhook.upsert).mock.calls[0];
        expect(create.label).toBe(label);
        expect(update).not.toHaveProperty('label');
    });

    test('a known channel gets the new webhook, and the old one is deleted', async () => {
        vi.mocked(db.discord_webhook.findUnique).mockResolvedValue(OLD);
        expect(await callback()).toBe(
            `/profile/discord?discord=connected&channel=${HOOK.id}#servers`,
        );
        expect(deleteWebhook).toHaveBeenCalledExactlyOnceWith(OLD);
    });

    test.each([
        ['a new owner gets a new name, and no ping of a person', 'u2', true],
        ['the same owner keeps the name and the ping', 'u1', false],
    ])('%s', async (_name, user_id, cleared) => {
        vi.mocked(db.discord_webhook.findUnique).mockResolvedValue({
            ...OLD,
            user_id,
        });
        await callback();
        const clear = {
            where: { channel_id: HOOK.channel_id, ping_type: 'user' },
            data: { ping_type: null, ping_id: null },
        };
        expect(vi.mocked(db.discord_webhook.updateMany).mock.calls).toEqual(
            cleared ? [[clear]] : [],
        );
        const [{ update }] = vi.mocked(db.discord_webhook.upsert).mock.calls[0];
        expect(update.label).toBe(cleared ? 'War room' : undefined);
        // After the change of the owner, the old owner cannot save a ping any more.
        if (cleared)
            expect(
                vi.mocked(db.discord_webhook.upsert).mock.invocationCallOrder[0],
            ).toBeLessThan(
                vi.mocked(db.discord_webhook.updateMany).mock.invocationCallOrder[0],
            );
    });

    test('the limit counts the other channels of the user only', async () => {
        vi.mocked(db.discord_webhook.count).mockResolvedValue(10);
        expect(await callback()).toBe('/profile/discord?discord=limit#servers');
        expect(db.discord_webhook.count).toHaveBeenCalledWith({
            where: { user_id: 'u1', channel_id: { not: HOOK.channel_id } },
        });
        expect(deleteWebhook).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining(REF),
        );
        expect(db.discord_webhook.upsert).not.toHaveBeenCalled();
    });

    test('a failed write deletes the new webhook, keeps the old one and hides the token', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(db.discord_webhook.findUnique).mockResolvedValue(OLD);
        // Prisma can print the arguments of the failed call in its message.
        const failure = Object.assign(new Error(`upsert({ token: "${HOOK.token}" })`), {
            code: 'P1001',
        });
        vi.mocked(db.discord_webhook.upsert).mockRejectedValue(failure);

        expect(await callback()).toBe('/profile/discord?discord=failed');
        expect(deleteWebhook).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining(REF),
        );
        expect(reportError).toHaveBeenCalledTimes(1);
        const [error, context] = vi.mocked(reportError).mock.calls[0];
        expect(context.code).toBe('P1001');
        expect(`${error} ${error.stack} ${JSON.stringify(context)}`).not.toContain(
            HOOK.token,
        );
        expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
            HOOK.token,
        );
    });

    describe('a player', () => {
        const me = (query = `code=abc&state=${ME}`, cookie = ME) =>
            callback(query, cookie);

        test('connects a player', async () => {
            expect(await me()).toBe('/profile/discord?discord=dm-on#messages');
            expect(exchangeIdentity).toHaveBeenCalledExactlyOnceWith('abc', CALLBACK);
            expect(storeDirectMessages).toHaveBeenCalledExactlyOnceWith('u1', DISCORD);
            expect(exchangeCode).not.toHaveBeenCalled();
        });

        test('gives the result of the store', async () => {
            vi.mocked(storeDirectMessages).mockResolvedValue('dm-refused');
            expect(await me()).toBe('/profile/discord?discord=dm-refused#messages');
            vi.mocked(storeDirectMessages).mockResolvedValue('failed');
            expect(await me()).toBe('/profile/discord?discord=failed');
        });

        test('the player cancelled', async () => {
            expect(await me(`error=access_denied&state=${ME}`)).toBe(
                '/profile/discord?discord=dm-cancelled#messages',
            );
            expect(exchangeIdentity).not.toHaveBeenCalled();
        });

        test.each(['state-1', 'x.state-1'])(
            'a state without a known kind fails: %s',
            async (state) => {
                expect(await me(`code=abc&state=${state}`, state)).toBe(
                    '/profile/discord?discord=failed',
                );
                expect(exchangeIdentity).not.toHaveBeenCalled();
                expect(exchangeCode).not.toHaveBeenCalled();
            },
        );

        test('the kind comes only from the state of the cookie', async () => {
            expect(await callback(`code=abc&state=${ME}`, STATE)).toBe(
                '/profile/discord?discord=failed',
            );
            expect(exchangeIdentity).not.toHaveBeenCalled();
            expect(exchangeCode).not.toHaveBeenCalled();
            await callback(`code=abc&state=${STATE}&for=me`, STATE);
            expect(exchangeCode).toHaveBeenCalledTimes(1);
            expect(exchangeIdentity).not.toHaveBeenCalled();
        });

        test('too many tries', async () => {
            vi.mocked(checkRateLimit).mockResolvedValue({
                ok: false,
                limit: 20,
                remaining: 0,
                resetSeconds: 9,
                retryAfter: 9,
            });
            expect(await me()).toBe('/profile/discord?discord=failed');
            expect(exchangeIdentity).not.toHaveBeenCalled();
            expect(checkRateLimit).toHaveBeenCalledWith('push', 'u1');
        });

        test('Discord refuses the code, for example after a reload', async () => {
            vi.mocked(exchangeIdentity).mockResolvedValue(null);
            expect(await me()).toBe('/profile/discord?discord=failed');
            expect(storeDirectMessages).not.toHaveBeenCalled();
        });
    });

    test('other methods get 405', async () => {
        expect((await POST()).status).toBe(405);
    });
});
