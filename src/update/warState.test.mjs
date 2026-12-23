import { beforeEach, describe, expect, test, vi } from 'vitest';
import db from '@/db/db';
import { updateSeason } from '@/update/season.mjs';
import { loadWars } from '@/update/warState.mjs';

vi.mock('@/update/season.mjs', () => ({ updateSeason: vi.fn() }));

const NOW = 1_797_254_147;

const capture = (event_id, enemy) => ({
    type: 'attack',
    event_id,
    enemy,
    region: 11,
    status: 'success',
    points: 10,
    points_max: 10,
    end_time: event_id,
    season: 162,
});
const WON = [capture(1, 0), capture(2, 1), capture(3, 2)];

/** @param {object[]} oldEvents - Events of war 162. */
function seasons(oldEvents) {
    return [
        { season: 163, points_max: [100, 200, 300], events: [] },
        { season: 162, points_max: [10, 20, 30], events: oldEvents },
    ];
}

/** War 163 started `age` seconds before NOW. */
function warAge(age) {
    vi.mocked(db.h1_status.findFirst).mockResolvedValue({ time: NOW - age });
}

describe('loadWars', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(db.h1_season.findMany).mockResolvedValue(seasons(WON));
        vi.mocked(db.$queryRaw).mockResolvedValue([
            { season: 163, enemy: 1, status: 'active', points: 50 },
            { season: 162, enemy: 2, status: 'defeated', points: 30 },
        ]);
        vi.mocked(updateSeason).mockResolvedValue({});
        warAge(60);
    });

    test('returns the two newest imported wars, newest first', async () => {
        const wars = await loadWars(NOW);

        expect(db.h1_season.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { last_updated: { not: null } },
                orderBy: { season: 'desc' },
                take: 2,
            }),
        );
        expect(wars).toEqual([
            {
                season: 163,
                events: [],
                status: [{ enemy: 1, status: 'active', points: 50, points_max: 200 }],
            },
            {
                season: 162,
                events: WON,
                status: [{ enemy: 2, status: 'defeated', points: 30, points_max: 30 }],
            },
        ]);
    });

    test('repeats the closing pass for a young war and reads the wars again', async () => {
        vi.mocked(db.h1_season.findMany)
            .mockResolvedValueOnce(seasons(WON.slice(0, 2)))
            .mockResolvedValueOnce(seasons(WON));

        const wars = await loadWars(NOW);

        expect(updateSeason).toHaveBeenCalledExactlyOnceWith(162);
        expect(wars[1].events).toEqual(WON);
    });

    test('repeats it while a battle of the old war has no result', async () => {
        const open = { ...capture(4, 0), type: 'defend', status: 'active' };
        vi.mocked(db.h1_season.findMany).mockResolvedValue(seasons([...WON, open]));
        await loadWars(NOW);
        expect(updateSeason).toHaveBeenCalledExactlyOnceWith(162);
    });

    test('stops repeating it after 15 minutes', async () => {
        vi.mocked(db.h1_season.findMany).mockResolvedValue(seasons([]));
        warAge(901);

        await loadWars(NOW);

        expect(updateSeason).not.toHaveBeenCalled();
    });

    test('does not repeat it when the result is clear', async () => {
        await loadWars(NOW);
        expect(updateSeason).not.toHaveBeenCalled();
    });

    test('a failed closing pass still returns the wars', async () => {
        vi.mocked(db.h1_season.findMany).mockResolvedValue(seasons([]));
        vi.mocked(updateSeason).mockRejectedValue(new Error('HD1 is down'));

        const wars = await loadWars(NOW);

        expect(wars.map((w) => w.season)).toEqual([163, 162]);
    });

    test('an empty database gives no wars', async () => {
        vi.mocked(db.h1_season.findMany).mockResolvedValue([]);
        expect(await loadWars(NOW)).toEqual([]);
    });
});
