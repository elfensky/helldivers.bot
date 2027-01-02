import db from '@/db/db';
import { getWarVersion } from './getWars.mjs';

vi.mock('@/db/db', () => ({ default: { h1_season: { findMany: vi.fn() } } }));

const row = (season, ms) => ({ season, last_updated: new Date(ms) });
const version = (current, previous, ms) => ({
    current,
    previous,
    updatedAt: new Date(ms),
});

test('getWarVersion: a past range ignores the writes of later wars', async () => {
    db.h1_season.findMany.mockResolvedValue([row(165, 9), row(163, 5), row(162, 7)]);
    expect(await getWarVersion(null, 163)).toEqual(version(165, 163, 7));
});

test.each([
    // A new import of an old war changes the list too.
    ['all wars', null, [row(165, 5), row(163, 9)], version(165, 163, 9)],
    ['one war', 165, [row(165, 5), row(163, 9)], version(165, 163, 5)],
    ['the only war', 1, [row(1, 5)], version(1, 1, 5)],
    ['a war that is not stored', 164, [row(165, 5), row(163, 9)], null],
    ['an empty database', null, [], null],
])('getWarVersion: %s', async (_, war, rows, expected) => {
    db.h1_season.findMany.mockResolvedValue(rows);
    expect(await getWarVersion(war)).toEqual(expected);
});
