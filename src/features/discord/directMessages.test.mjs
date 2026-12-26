import { beforeEach, describe, expect, test, vi } from 'vitest';
import db from '@/db/db';
import { openDm, sendDm } from '@/shared/utils/discordApi.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { directBody } from '@/update/discordNotifier.mjs';
import { readWars } from '@/update/warState.mjs';
import { storeDirectMessages } from '@/features/discord/directMessages.mjs';

vi.mock('@/shared/utils/discordApi.mjs', async (importOriginal) => ({
    ...(await importOriginal()),
    openDm: vi.fn(),
    sendDm: vi.fn(),
}));
vi.mock('@/shared/utils/observability.mjs', () => ({ reportError: vi.fn() }));
vi.mock('@/update/warState.mjs', () => ({ readWars: vi.fn() }));

const DISCORD = '123456789012345678';
const CHANNEL = '987654321098765432';
const FIRST = '**War news is on** Hellbot messages you here with the news you chose.';

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // War 163 runs, so the marker is 162.
    vi.mocked(readWars).mockResolvedValue([
        { season: 163, status: 'active', events: [] },
    ]);
    vi.mocked(openDm).mockResolvedValue({ status: 200, channelId: CHANNEL });
    vi.mocked(sendDm).mockResolvedValue({ status: 200 });
    vi.mocked(db.discord_dm.deleteMany).mockResolvedValue({ count: 0 });
    vi.mocked(db.discord_dm.upsert).mockResolvedValue({});
});

describe('storeDirectMessages', () => {
    test('stores the player after the first message', async () => {
        const result = await storeDirectMessages('u1', DISCORD);

        expect(result).toBe('dm-on');
        const order = [
            vi.mocked(openDm).mock.invocationCallOrder[0],
            vi.mocked(sendDm).mock.invocationCallOrder[0],
            vi.mocked(db.$transaction).mock.invocationCallOrder[0],
        ];
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(openDm).toHaveBeenCalledWith(DISCORD);
        expect(sendDm).toHaveBeenCalledWith(CHANNEL, directBody([FIRST]));
    });

    test('one row for a user and one for a Discord account', async () => {
        await storeDirectMessages('u1', DISCORD);

        expect(db.discord_dm.deleteMany).toHaveBeenCalledWith({
            where: { discord_id: DISCORD, user_id: { not: 'u1' } },
        });
        expect(db.discord_dm.upsert).toHaveBeenCalledWith({
            where: { user_id: 'u1' },
            create: {
                user_id: 'u1',
                discord_id: DISCORD,
                channel_id: CHANNEL,
                last_war: 162,
            },
            update: {
                discord_id: DISCORD,
                channel_id: CHANNEL,
                connected_at: expect.any(Date),
                refused_at: null,
            },
        });
        expect(db.$transaction).toHaveBeenCalledTimes(1);
        expect(vi.mocked(db.$transaction).mock.calls[0][0]).toHaveLength(2);
    });

    test.each([50278, 50007])(
        'a refusal deletes the row of that Discord account (%i)',
        async (code) => {
            vi.mocked(sendDm).mockResolvedValue({ status: 403, code });

            const result = await storeDirectMessages('u1', DISCORD);

            expect(result).toBe('dm-refused');
            expect(db.discord_dm.deleteMany).toHaveBeenCalledWith({
                where: { discord_id: DISCORD },
            });
            expect(db.discord_dm.upsert).not.toHaveBeenCalled();
        },
    );

    test.each([
        ['openDm without an answer', { status: 0 }, null],
        ['openDm 400 with 40003', { status: 400, code: 40003 }, null],
        ['openDm 200 without a channel', { status: 200 }, null],
        ['sendDm without an answer', null, { status: 0 }],
        ['sendDm 429', null, { status: 429 }],
        ['sendDm 500', null, { status: 500 }],
        ['sendDm 403 with 40001', null, { status: 403, code: 40001 }],
    ])('stores nothing without a 2xx: %s', async (_name, open, send) => {
        if (open) vi.mocked(openDm).mockResolvedValue(open);
        if (send) vi.mocked(sendDm).mockResolvedValue(send);

        const result = await storeDirectMessages('u1', DISCORD);

        expect(result).toBe('failed');
        expect(db.$transaction).not.toHaveBeenCalled();
        expect(db.discord_dm.upsert).not.toHaveBeenCalled();
        expect(db.discord_dm.deleteMany).not.toHaveBeenCalled();
    });

    test('a refusal when the conversation opens deletes the row too', async () => {
        vi.mocked(openDm).mockResolvedValue({ status: 403, code: 50007 });

        expect(await storeDirectMessages('u1', DISCORD)).toBe('dm-refused');
        expect(sendDm).not.toHaveBeenCalled();
        expect(db.discord_dm.deleteMany).toHaveBeenCalledWith({
            where: { discord_id: DISCORD },
        });
    });

    test('a database error is reported without an ID', async () => {
        vi.mocked(db.$transaction).mockRejectedValueOnce(
            Object.assign(new Error(DISCORD), { code: 'P2002' }),
        );

        const result = await storeDirectMessages('u1', DISCORD);

        expect(result).toBe('failed');
        const [error, context] = vi.mocked(reportError).mock.calls[0];
        const shown = JSON.stringify([
            vi.mocked(reportError).mock.calls,
            vi.mocked(console.error).mock.calls,
        ]);
        expect(shown).toContain('P2002');
        expect(shown).not.toContain(DISCORD);
        expect(error.message).not.toContain(DISCORD);
        expect(JSON.stringify(context)).toContain('P2002');
    });

    test('an error while reading the wars sends no message', async () => {
        vi.mocked(readWars).mockRejectedValue(
            Object.assign(new Error(DISCORD), { code: 'P1001' }),
        );

        expect(await storeDirectMessages('u1', DISCORD)).toBe('failed');
        expect(openDm).not.toHaveBeenCalled();
    });
});
