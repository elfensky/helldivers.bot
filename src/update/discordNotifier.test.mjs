import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import db from '@/db/db';
import { postWebhook } from '@/shared/utils/discordApi.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import {
    buildDiscordMessage,
    changeLine,
    directBody,
    notifyDiscord,
    pickChanges,
} from '@/update/discordNotifier.mjs';

vi.mock('@/shared/utils/discordApi.mjs', () => ({ postWebhook: vi.fn() }));

const TOKEN = 'secret-token-of-the-channel';
const ROLE = { type: 'role', id: '423456789012345678' };

/** A connected channel with the default settings. */
const channel = (settings = {}) => ({
    id: '123456789012345678',
    token: TOKEN,
    channel_id: '323456789012345678',
    ping_type: null,
    ping_id: null,
    war_won: true,
    war_lost: false,
    war_started: false,
    factions: false,
    battles: false,
    sectors: false,
    last_war: 161,
    ...settings,
});

const WON = { kind: 'war_won', season: 162, enemy: 2 };
const LOST = { kind: 'war_lost', season: 162, enemy: 2 };
const STARTED = { kind: 'war_started', season: 163 };
const JOINED = { kind: 'faction_joined', enemy: 1 };
const BATTLE = {
    kind: 'event_started',
    event: { event_id: 1, type: 'defend', status: 'active', enemy: 0, region: 5 },
};
const SECTOR = { kind: 'sector_captured', enemy: 1, region: 3 };

const connect = (...rows) =>
    vi.mocked(db.discord_webhook.findMany).mockResolvedValue(rows);
const messages = () => vi.mocked(postWebhook).mock.calls.map(([, body]) => body);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(postWebhook).mockResolvedValue(200);
});

describe('notifyDiscord', () => {
    test('sends one message per channel with all its changes', async () => {
        connect(channel({ battles: true, sectors: true, factions: true }));
        await notifyDiscord([JOINED, BATTLE, SECTOR]);

        expect(messages()).toHaveLength(1);
        expect(messages()[0].content.split('\n')).toEqual([
            '**Cyborgs join the war** A new front is open.',
            '**Xi Tauri Region under attack** Defend event started',
            expect.stringMatching(/^\*\*.+ captured\*\* Cyborgs lose ground\.$/),
        ]);
    });

    test.each([
        ['war_won', WON],
        ['war_lost', LOST],
        ['war_started', STARTED],
        ['factions', JOINED],
        ['battles', BATTLE],
        ['sectors', SECTOR],
    ])('the toggle %s decides about its changes', async (toggle, change) => {
        connect(channel({ war_won: false }));
        await notifyDiscord([change]);
        expect(postWebhook).not.toHaveBeenCalled();

        connect(channel({ war_won: false, [toggle]: true }));
        await notifyDiscord([change]);
        expect(postWebhook).toHaveBeenCalledTimes(1);
    });

    test('without changes it does not read the channels', async () => {
        await notifyDiscord([]);
        expect(db.discord_webhook.findMany).not.toHaveBeenCalled();
    });

    test('sends a war result once', async () => {
        connect(channel());
        await notifyDiscord([WON]);
        expect(messages()[0].content).toContain('War 162 is won');
        expect(db.discord_webhook.updateMany).toHaveBeenCalledExactlyOnceWith({
            where: { channel_id: channel().channel_id },
            data: { last_war: 162 },
        });

        vi.mocked(postWebhook).mockClear();
        connect(channel({ last_war: 162 }));
        await notifyDiscord([WON]);
        expect(postWebhook).not.toHaveBeenCalled();
    });

    test.each([0, 403, 429, 500, 503])(
        'tries a war result again after status %i, without a report',
        async (status) => {
            connect(channel());
            vi.mocked(postWebhook).mockResolvedValue(status);
            await notifyDiscord([WON]);
            expect(db.discord_webhook.updateMany).not.toHaveBeenCalled();
            expect(reportError).not.toHaveBeenCalled();
        },
    );

    test('a result with its toggle off is handled, also when another message fails', async () => {
        connect(channel({ battles: true }));
        vi.mocked(postWebhook).mockResolvedValue(0);
        await notifyDiscord([LOST, BATTLE]);
        expect(messages()[0].content).not.toContain('lost');
        expect(db.discord_webhook.updateMany).toHaveBeenCalledWith({
            where: { channel_id: channel().channel_id },
            data: { last_war: 162 },
        });
    });

    test.each([401, 404])('removes a webhook that answers %i', async (status) => {
        connect(channel());
        vi.mocked(postWebhook).mockResolvedValue(status);
        await notifyDiscord([WON]);
        expect(db.discord_webhook.deleteMany).toHaveBeenCalledWith({
            where: { id: channel().id },
        });
        expect(reportError).not.toHaveBeenCalled();
    });

    test('a refused message is reported once, without the token', async () => {
        connect(channel());
        vi.mocked(postWebhook).mockResolvedValue(400);
        await notifyDiscord([WON]);

        expect(reportError).toHaveBeenCalledTimes(1);
        const [error, context] = vi.mocked(reportError).mock.calls[0];
        expect(`${error} ${error.stack} ${JSON.stringify(context)}`).not.toContain(TOKEN);
        expect(db.discord_webhook.updateMany).toHaveBeenCalledWith({
            where: { channel_id: channel().channel_id },
            data: { last_war: 162 },
        });
    });

    test('one bad channel does not stop the others', async () => {
        connect(channel({ channel_id: '1' }), channel({ channel_id: '2' }));
        vi.mocked(postWebhook).mockResolvedValueOnce(500);
        await notifyDiscord([WON]);
        expect(postWebhook).toHaveBeenCalledTimes(2);
        expect(db.discord_webhook.updateMany).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ where: { channel_id: '2' } }),
        );
    });

    test('never sends more than 50 at the same time', async () => {
        connect(...Array.from({ length: 51 }, (_, i) => channel({ id: String(i) })));
        let release;
        const gate = new Promise((resolve) => (release = resolve));
        vi.mocked(postWebhook).mockImplementation(() => gate.then(() => 200));

        const done = notifyDiscord([WON]);
        await vi.waitFor(() => expect(postWebhook).toHaveBeenCalledTimes(50));
        release();
        await done;
        expect(postWebhook).toHaveBeenCalledTimes(51);
    });
});

describe('buildDiscordMessage', () => {
    test('pings the role for a war result', () => {
        const { content, allowed_mentions } = buildDiscordMessage([WON, STARTED], ROLE);
        expect(content.split('\n')[0]).toBe(
            `<@&${ROLE.id}> **War 162 is won** All enemy factions are defeated. Super Earth prevails.`,
        );
        expect(allowed_mentions).toEqual({ parse: [], roles: [ROLE.id] });
    });

    test('pings a user', () => {
        const ping = { type: 'user', id: ROLE.id };
        const { content, allowed_mentions } = buildDiscordMessage([LOST], ping);
        expect(content.startsWith(`<@${ROLE.id}> `)).toBe(true);
        expect(allowed_mentions).toEqual({ parse: [], users: [ROLE.id] });
    });

    test.each([
        ['nobody is configured', [WON], null],
        ['there is no war result', [STARTED, JOINED, BATTLE, SECTOR], ROLE],
    ])('pings nobody when %s', (_name, changes, ping) => {
        const { content, allowed_mentions } = buildDiscordMessage(changes, ping);
        expect(content).not.toContain('<@');
        expect(allowed_mentions).toEqual({ parse: [] });
    });

    test('shortens a long list to the limit of Discord', () => {
        const { content } = buildDiscordMessage([WON, ...Array(60).fill(BATTLE)], ROLE);
        const lines = content.split('\n');
        expect(content.length).toBeLessThanOrEqual(2000);
        expect(lines[0]).toContain('War 162 is won');
        expect(lines.at(-1)).toBe(`…and ${61 - (lines.length - 1)} more`);
    });
});

describe('pickChanges', () => {
    const { last_war, ...toggles } = channel({ battles: true });
    test.each([
        ['a new result and a battle', 161, [WON, BATTLE], [WON, BATTLE], 162],
        ['a known result', 162, [WON, BATTLE], [BATTLE], null],
        ['a result with its toggle off', 161, [LOST], [], 162],
        ['no result', 161, [BATTLE, SECTOR], [BATTLE], null],
    ])('%s', (_name, last, changes, wanted, newest) => {
        expect(pickChanges({ ...toggles, last_war: last }, changes)).toEqual({
            wanted,
            newest,
        });
    });
});

describe('directBody', () => {
    const EXIT =
        '\n-# [Change or stop these messages](https://helldivers.bot/sign-in?to=discord)';
    beforeEach(() => vi.stubEnv('BETTER_AUTH_URL', 'https://helldivers.bot'));
    afterEach(() => vi.unstubAllEnvs());

    test('ends with the exit link, without a preview and without a ping', () => {
        expect(directBody([changeLine(WON)])).toEqual({
            content: `**War 162 is won** All enemy factions are defeated. Super Earth prevails.${EXIT}`,
            allowed_mentions: { parse: [] },
            flags: 4,
        });
    });
    test('keeps the link below a list that is too long', () => {
        const { content } = directBody(Array(60).fill(changeLine(BATTLE)));
        expect(content.length).toBeLessThanOrEqual(2000);
        expect(content).toMatch(/…and \d+ more\n-# \[Change/);
        expect(content.endsWith(EXIT)).toBe(true);
    });
});
