import { beforeEach, describe, expect, test, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import db from '@/db/db';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { checkRateLimit } from '@/shared/utils/api/rateLimit.mjs';
import {
    deleteWebhook,
    getGuildRoles,
    postWebhook,
    sendDm,
} from '@/shared/utils/discordApi.mjs';
import { directBody } from '@/update/discordNotifier.mjs';
import {
    getDirectMessages,
    getDiscordChannels,
    removeDiscordChannel,
    saveDirectMessages,
    saveDiscordChannel,
    stopDirectMessages,
    testDirectMessages,
    testDiscordChannel,
} from '@/features/discord/actions.mjs';

vi.mock('@/shared/utils/api/authGuards.mjs', () => ({ requireSession: vi.fn() }));
vi.mock('@/shared/utils/api/rateLimit.mjs', () => ({ checkRateLimit: vi.fn() }));
vi.mock('@/shared/utils/discordApi.mjs', async (importOriginal) => ({
    ...(await importOriginal()),
    deleteWebhook: vi.fn(),
    getGuildRoles: vi.fn(),
    postWebhook: vi.fn(),
    sendDm: vi.fn(),
}));

const ID = '123456789012345678';
const ROLE = '222222222222222222';
const OWN = '111111111111111111';
const MINE = { id: ID, user_id: 'u1' };
const DM = '333333333333333333';
const SINCE = new Date('2026-12-01T00:00:00Z');
const REF = { id: ID, token: 'secret-token' };

/** Form data of a channel; an undefined value leaves the field out. */
function form(fields = {}) {
    const data = new FormData();
    const all = { id: ID, label: 'War room', pingChoice: 'none', ...fields };
    for (const [key, value] of Object.entries(all))
        if (value !== undefined) data.append(key, value);
    return data;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireSession).mockResolvedValue({ user: { id: 'u1' }, error: null });
    vi.mocked(checkRateLimit).mockResolvedValue({ ok: true });
    vi.mocked(postWebhook).mockResolvedValue(200);
    vi.mocked(deleteWebhook).mockResolvedValue(204);
    vi.mocked(sendDm).mockResolvedValue({ status: 200 });
    vi.mocked(db.discord_dm.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(db.discord_dm.findUnique).mockResolvedValue({
        channel_id: DM,
        connected_at: SINCE,
    });
    vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', 'bot-token');
    vi.mocked(getGuildRoles).mockResolvedValue(null);
    vi.mocked(db.account.findFirst).mockResolvedValue({ accountId: OWN });
    vi.mocked(db.discord_webhook.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(db.discord_webhook.findFirst).mockResolvedValue({
        ...REF,
        ping_type: null,
        ping_id: null,
    });
});

test.each([
    ['getDiscordChannels', getDiscordChannels],
    ['saveDiscordChannel', saveDiscordChannel],
    ['testDiscordChannel', testDiscordChannel],
    ['removeDiscordChannel', removeDiscordChannel],
    ['getDirectMessages', getDirectMessages],
    ['saveDirectMessages', saveDirectMessages],
    ['testDirectMessages', testDirectMessages],
    ['stopDirectMessages', stopDirectMessages],
])('%s needs a session', async (_name, action) => {
    vi.mocked(requireSession).mockResolvedValue({ user: null, error: 'no session' });
    expect(await action(null, form())).toEqual({ errors: { auth: 'no session' } });
    expect(db.discord_webhook.findMany).not.toHaveBeenCalled();
    expect(db.discord_webhook.updateMany).not.toHaveBeenCalled();
    expect(db.discord_webhook.deleteMany).not.toHaveBeenCalled();
    expect(postWebhook).not.toHaveBeenCalled();
    expect(deleteWebhook).not.toHaveBeenCalled();
    expect(db.discord_dm.findUnique).not.toHaveBeenCalled();
    expect(db.discord_dm.updateMany).not.toHaveBeenCalled();
    expect(db.discord_dm.deleteMany).not.toHaveBeenCalled();
    expect(sendDm).not.toHaveBeenCalled();
});

test.each([
    ['saveDiscordChannel', saveDiscordChannel],
    ['testDiscordChannel', testDiscordChannel],
    ['removeDiscordChannel', removeDiscordChannel],
])('%s does nothing to the channel of another user', async (_name, action) => {
    vi.mocked(db.discord_webhook.updateMany).mockResolvedValue({ count: 0 });
    vi.mocked(db.discord_webhook.findFirst).mockResolvedValue(null);
    expect(await action(null, form())).toEqual({
        errors: { general: 'This channel is not connected.' },
    });
    expect(postWebhook).not.toHaveBeenCalled();
    expect(deleteWebhook).not.toHaveBeenCalled();
    expect(db.discord_webhook.deleteMany).not.toHaveBeenCalled();
});

describe('getDiscordChannels', () => {
    const row = { id: ID, guild_id: 'g1', label: 'War room' };

    test('lists the own channels and never reads the token', async () => {
        vi.mocked(db.discord_webhook.findMany).mockResolvedValue([row]);
        const { data } = await getDiscordChannels();
        expect(data).toEqual({
            channels: [{ ...row, roles: expect.any(Promise) }],
            ownDiscordId: OWN,
        });
        expect(await data.channels[0].roles).toBeNull();
        const [{ where, select }] = vi.mocked(db.discord_webhook.findMany).mock.calls[0];
        expect(where).toEqual({ user_id: 'u1' });
        expect(select).toMatchObject({ id: true, label: true, channel_id: true });
        expect(select).not.toHaveProperty('token');
    });

    test('gives each channel the roles of its server, with one call per server', async () => {
        const roles = [{ id: ROLE, name: 'Mods' }];
        vi.mocked(db.discord_webhook.findMany).mockResolvedValue([
            row,
            { ...row, id: '2' },
            { ...row, id: '3', guild_id: 'g2' },
        ]);
        vi.mocked(getGuildRoles).mockImplementation(async (guild) =>
            guild === 'g1' ? roles : null,
        );
        const { data } = await getDiscordChannels();
        expect(await Promise.all(data.channels.map((c) => c.roles))).toEqual([
            roles,
            roles,
            null,
        ]);
        expect(getGuildRoles).toHaveBeenCalledTimes(2);
        // The limit counts the calls to Discord, not the page loads.
        expect(checkRateLimit).toHaveBeenCalledTimes(2);
    });

    // Discord blocks an IP address after too many refused calls.
    test('asks Discord for no roles above the limit of the user', async () => {
        vi.mocked(db.discord_webhook.findMany).mockResolvedValue([row]);
        vi.mocked(checkRateLimit).mockResolvedValue({ ok: false, retryAfter: 12 });
        const { data } = await getDiscordChannels();
        expect(await data.channels[0].roles).toBeNull();
        expect(checkRateLimit).toHaveBeenCalledWith('discord_roles', 'u1');
        expect(getGuildRoles).not.toHaveBeenCalled();
    });

    test('a slow or broken role list does not hold the channels', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(db.discord_webhook.findMany).mockResolvedValue([row, row]);
        vi.mocked(getGuildRoles).mockReturnValueOnce(new Promise(() => {}));
        expect((await getDiscordChannels()).data.channels).toHaveLength(2);

        vi.mocked(getGuildRoles).mockRejectedValueOnce(new Error('broken'));
        const { data } = await getDiscordChannels();
        expect(await data.channels[0].roles).toBeNull();
    });

    test('a user without a Discord sign-in has no own ID', async () => {
        vi.mocked(db.discord_webhook.findMany).mockResolvedValue([]);
        vi.mocked(db.account.findFirst).mockResolvedValue(null);
        expect((await getDiscordChannels()).data.ownDiscordId).toBeNull();
    });
});

describe('saveDiscordChannel', () => {
    test('saves the label, the ping and all toggles of an own channel', async () => {
        const result = await saveDiscordChannel(
            null,
            form({
                label: '  Mods  ',
                pingChoice: ROLE,
                war_won: 'on',
                sectors: 'on',
            }),
        );
        expect(result).toEqual({ data: { saved: true } });
        // No `last_war`: the sender moved it while a toggle was off.
        expect(db.discord_webhook.updateMany).toHaveBeenCalledExactlyOnceWith({
            where: MINE,
            data: {
                label: 'Mods',
                ping_type: 'role',
                ping_id: ROLE,
                war_won: true,
                war_lost: false,
                war_started: false,
                factions: false,
                battles: false,
                sectors: true,
            },
        });
        expect(revalidatePath).toHaveBeenCalled();
    });

    test('"me" is the Discord account of the session', async () => {
        await saveDiscordChannel(null, form({ pingChoice: 'me' }));
        expect(db.discord_webhook.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({ ping_type: 'user', ping_id: OWN }),
            }),
        );
    });

    test.each([
        ['an empty label', { label: '   ' }, 'label'],
        ['a label of 81 characters', { label: 'x'.repeat(81) }, 'label'],
        ['a role name', { pingChoice: '@Mods' }, 'ping'],
    ])('%s changes nothing', async (_name, fields, field) => {
        const result = await saveDiscordChannel(null, form(fields));
        expect(result).toEqual({ errors: { [field]: expect.any(String) } });
        expect(db.discord_webhook.updateMany).not.toHaveBeenCalled();
    });

    // The role @everyone has the ID of the server.
    test('refuses the @everyone role', async () => {
        vi.mocked(db.discord_webhook.findFirst).mockResolvedValue({ guild_id: ROLE });
        const result = await saveDiscordChannel(null, form({ pingChoice: ROLE }));
        expect(result).toEqual({ errors: { ping: expect.any(String) } });
        expect(db.discord_webhook.updateMany).not.toHaveBeenCalled();
    });
});

describe('testDiscordChannel', () => {
    test('sends a message with the ping', async () => {
        vi.mocked(db.discord_webhook.findFirst).mockResolvedValue({
            ...REF,
            ping_type: 'role',
            ping_id: ROLE,
        });
        expect(await testDiscordChannel(null, form())).toEqual({ data: { sent: true } });
        expect(db.discord_webhook.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({ where: MINE }),
        );
        const [ref, body] = vi.mocked(postWebhook).mock.calls[0];
        expect(ref).toMatchObject(REF);
        expect(body.content).toMatch(new RegExp(`^<@&${ROLE}> `));
        expect(body.allowed_mentions).toEqual({ parse: [], roles: [ROLE] });
    });

    test('is rate limited per user', async () => {
        vi.mocked(checkRateLimit).mockResolvedValue({ ok: false, retryAfter: 12 });
        const result = await testDiscordChannel(null, form());
        expect(result.errors.general).toContain('12 seconds');
        expect(checkRateLimit).toHaveBeenCalledWith('push', 'u1');
        expect(postWebhook).not.toHaveBeenCalled();
    });

    test.each([401, 404])('a dead webhook (%i) removes the row', async (status) => {
        vi.mocked(postWebhook).mockResolvedValue(status);
        const result = await testDiscordChannel(null, form());
        expect(result).toEqual({
            errors: { general: expect.stringContaining('no longer exists') },
            removed: true,
        });
        expect(db.discord_webhook.deleteMany).toHaveBeenCalledWith({ where: MINE });
        // Else the browser shows the old card after Back.
        expect(revalidatePath).toHaveBeenCalledWith('/profile', 'layout');
    });

    test.each([0, 400, 429, 500])('status %i keeps the row', async (status) => {
        vi.mocked(postWebhook).mockResolvedValue(status);
        const result = await testDiscordChannel(null, form());
        expect(result.errors.general).toEqual(expect.any(String));
        expect(db.discord_webhook.deleteMany).not.toHaveBeenCalled();
    });
});

describe('removeDiscordChannel', () => {
    test.each([204, 404, 401])('deletes in Discord (%i) and here', async (status) => {
        vi.mocked(deleteWebhook).mockResolvedValue(status);
        expect(await removeDiscordChannel(null, form())).toEqual({
            data: { removed: true },
            removed: true,
        });
        expect(deleteWebhook).toHaveBeenCalledWith(expect.objectContaining(REF));
        expect(db.discord_webhook.deleteMany).toHaveBeenCalledWith({ where: MINE });
        expect(revalidatePath).toHaveBeenCalled();
    });

    test.each([0, 500])(
        'Discord fails (%i): tells what is left to do',
        async (status) => {
            vi.mocked(deleteWebhook).mockResolvedValue(status);
            expect(await removeDiscordChannel(null, form())).toEqual({
                errors: { general: expect.stringContaining('Integrations') },
                removed: true,
            });
            expect(db.discord_webhook.deleteMany).toHaveBeenCalledWith({ where: MINE });
            expect(revalidatePath).toHaveBeenCalledWith('/profile', 'layout');
        },
    );
});

describe('direct messages', () => {
    const TOGGLE_NAMES = [
        'war_won',
        'war_lost',
        'war_started',
        'factions',
        'battles',
        'sectors',
    ];
    const OFF = 'Direct messages are off. Reload the page.';

    test('reads the own row without the Discord ID', async () => {
        const row = { channel_id: DM, war_won: true };
        vi.mocked(db.discord_dm.findUnique).mockResolvedValue(row);
        expect(await getDirectMessages()).toEqual({ data: { isAvailable: true, row } });
        const [{ where, select }] = vi.mocked(db.discord_dm.findUnique).mock.calls[0];
        expect(where).toEqual({ user_id: 'u1' });
        expect(Object.keys(select).sort()).toEqual(
            ['channel_id', ...TOGGLE_NAMES].sort(),
        );
        expect(select).not.toHaveProperty('discord_id');
    });

    test('is not available without the bot token', async () => {
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', '');
        expect(await getDirectMessages()).toEqual({
            data: { isAvailable: false, row: null },
        });
        expect(db.discord_dm.findUnique).not.toHaveBeenCalled();
    });

    test('saves the toggles of the own row', async () => {
        const result = await saveDirectMessages(
            null,
            form({ war_won: 'on', battles: 'on', user_id: 'u2', discord_id: '1' }),
        );
        expect(result).toEqual({ data: { saved: true } });
        expect(db.discord_dm.updateMany).toHaveBeenCalledExactlyOnceWith({
            where: { user_id: 'u1' },
            data: {
                war_won: true,
                war_lost: false,
                war_started: false,
                factions: false,
                battles: true,
                sectors: false,
            },
        });
        expect(revalidatePath).toHaveBeenCalledWith('/profile', 'layout');
    });

    test('says that the messages are off', async () => {
        vi.mocked(db.discord_dm.updateMany).mockResolvedValue({ count: 0 });
        expect(await saveDirectMessages(null, form())).toEqual({
            errors: { general: OFF },
        });
        expect(revalidatePath).not.toHaveBeenCalled();

        vi.mocked(db.discord_dm.findUnique).mockResolvedValue(null);
        expect(await testDirectMessages(null, form())).toEqual({
            errors: { general: OFF },
        });
        expect(sendDm).not.toHaveBeenCalled();
    });

    test('sends a test', async () => {
        expect(await testDirectMessages(null, form())).toEqual({ data: { sent: true } });
        expect(db.discord_dm.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({ where: { user_id: 'u1' } }),
        );
        expect(sendDm).toHaveBeenCalledExactlyOnceWith(
            DM,
            directBody(['**Test message** Hellbot is on duty here.']),
        );
        expect(db.discord_dm.updateMany).toHaveBeenCalledWith({
            where: { user_id: 'u1' },
            data: { refused_at: null },
        });
    });

    test.each([50278, 50007])(
        'a test that is refused (%i) deletes the row',
        async (code) => {
            vi.mocked(sendDm).mockResolvedValue({ status: 403, code });
            expect(await testDirectMessages(null, form())).toEqual({
                errors: {
                    general:
                        'Discord does not let Hellbot message you any more. This happens when you remove or block Hellbot. If you blocked it, unblock it first. Then switch the messages on again. Your choices start again.',
                },
                removed: true,
            });
            expect(db.discord_dm.deleteMany).toHaveBeenCalledWith({
                where: { user_id: 'u1', connected_at: SINCE },
            });
            // Else the browser shows the old card after Back.
            expect(revalidatePath).toHaveBeenCalledWith('/profile', 'layout');
        },
    );

    test('a test without an answer keeps the row', async () => {
        vi.mocked(sendDm).mockResolvedValue({ status: 0 });
        expect(await testDirectMessages(null, form())).toEqual({
            errors: {
                general:
                    'Discord did not answer in time. Look in your Discord messages before you try again.',
            },
        });
        expect(db.discord_dm.deleteMany).not.toHaveBeenCalled();
        expect(db.discord_dm.updateMany).not.toHaveBeenCalled();
    });

    test('limits the tests', async () => {
        vi.mocked(checkRateLimit).mockResolvedValue({ ok: false, retryAfter: 9 });
        expect(await testDirectMessages(null, form())).toEqual({
            errors: { general: 'Too many tests. Try again in 9 seconds.' },
        });
        expect(checkRateLimit).toHaveBeenCalledWith('push', 'u1');
        expect(sendDm).not.toHaveBeenCalled();
    });

    test('stops the messages', async () => {
        expect(await stopDirectMessages(null, form())).toEqual({
            data: { removed: true },
            removed: true,
        });
        expect(db.discord_dm.deleteMany).toHaveBeenCalledExactlyOnceWith({
            where: { user_id: 'u1' },
        });
        expect(revalidatePath).toHaveBeenCalledWith('/profile', 'layout');
        expect(sendDm).not.toHaveBeenCalled();
        expect(postWebhook).not.toHaveBeenCalled();
    });
});
