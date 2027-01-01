import db from '@/db/db';
import { getWarVersion } from './getWars.mjs';

vi.mock('@/db/db', () => ({
    default: { h1_season: { findMany: vi.fn(), findFirst: vi.fn() } },
}));

const updatedAt = new Date(0);

test.each([
    [[165, 163], { current: 165, previous: 163, updatedAt }],
    [[1], { current: 1, previous: 1, updatedAt }],
    [[], null],
])('getWarVersion with the newest stored wars %j', async (seasons, expected) => {
    db.h1_season.findMany.mockResolvedValue(seasons.map((season) => ({ season })));
    db.h1_season.findFirst.mockResolvedValue(
        seasons.length ? { last_updated: updatedAt } : null,
    );
    expect(await getWarVersion()).toEqual(expected);
});
