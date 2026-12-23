import { beforeEach, describe, expect, test, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import db from '@/db/db';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { checkRateLimit } from '@/shared/utils/api/rateLimit.mjs';
import { deleteWebhook, getGuildRoles, postWebhook } from '@/shared/utils/discordApi.mjs';
import {
    getDiscordChannels,
    removeDiscordChannel,
    saveDiscordChannel,
    testDiscordChannel,
} from '@/features/discord/actions.mjs';

vi.mock('@/shared/utils/api/authGuards.mjs', () => ({ requireSession: vi.fn() }));
vi.mock('@/shared/utils/api/rateLimit.mjs', () => ({ checkRateLimit: vi.fn() }));
vi.mock('@/shared/utils/discordApi.mjs', async (importOriginal) => ({
    ...(await importOriginal()),
    deleteWebhook: vi.fn(),
    getGuildRoles: vi.fn(),
    postWebhook: vi.fn(),
}));

const ID = '123456789012345678';
const ROLE = '222222222222222222';
const OWN = '111111111111111111';
const MINE = { id: ID, user_id: 'u1' };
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
])('%s needs a session', async (_name, action) => {
    vi.mocked(requireSession).mockResolvedValue({ user: null, error: 'no session' });
    expect(await action(null, form())).toEqual({ errors: { auth: 'no session' } });
    expect(db.discord_webhook.findMany).not.toHaveBeenCalled();
    expect(db.discord_webhook.updateMany).not.toHaveBeenCalled();
    expect(db.discord_webhook.deleteMany).not.toHaveBeenCalled();
    expect(postWebhook).not.toHaveBeenCalled();
    expect(deleteWebhook).not.toHaveBeenCalled();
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
        // A refresh would remove the form together with this message.
        expect(revalidatePath).not.toHaveBeenCalled();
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
            expect(revalidatePath).not.toHaveBeenCalled();
        },
    );
});
