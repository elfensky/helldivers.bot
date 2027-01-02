import { getHistory } from '@/db/queries/getHistory.mjs';
import { getWarAt, getWarVersion } from '@/db/queries/getWars.mjs';
import { GET } from './route.js';

vi.mock('@/db/queries/getHistory.mjs', () => ({ getHistory: vi.fn() }));
vi.mock('@/db/queries/getWars.mjs', () => ({
    getWarAt: vi.fn(),
    getWarVersion: vi.fn(),
}));
// The parameters and `find`, without the key and the rate limit.
vi.mock('@/shared/utils/api/publicApi.mjs', async (original) => ({
    ...(await original()),
    publicGet: (endpoint) => endpoint,
}));

const AUGUST = Date.parse('2026-08-01T00:00:00Z') / 1000;
const MAX = 2_147_483_647;
const faction = {
    status: 'active',
    points: 5,
    points_taken: 7,
    players: null,
    kills: 9n,
};
const entry = (time, war) => ({ time, war, factions: [faction, faction, faction] });
const find = (query) => GET.find(GET.parameters.parse(query));

beforeEach(() => {
    getWarVersion.mockResolvedValue({ current: 163, previous: 162, updatedAt: 0 });
    getWarAt.mockReset().mockResolvedValue(163);
    getHistory.mockReset().mockResolvedValue([]);
});

test('all wars per day is the default, with the largest limit', async () => {
    expect(await (await find({})).read()).toEqual({ data: [], nextCursor: null });
    expect(getHistory).toHaveBeenCalledWith({
        war: null,
        interval: 86_400,
        from: 0,
        to: MAX,
        after: null,
        limit: 6_001,
    });
});

test('an entry is in the range if its own time is', async () => {
    const range = { from: '2026-08-01T00:30:00Z', to: '2026-08-01T02:30:00Z' };
    await (await find({ ...range, interval: '1h' })).read();
    expect(getHistory.mock.lastCall[0]).toMatchObject({
        from: AUGUST + 3_600,
        to: AUGUST + 3 * 3_600,
    });
    // The entry of 02:00 holds the state up to 03:00, so a war that starts before that counts.
    expect(getWarAt).toHaveBeenLastCalledWith(AUGUST + 3 * 3_600 - 1);
});

test('a past range has the version and the cache time of its own wars', async () => {
    getWarAt.mockResolvedValue(160);
    expect((await find({ to: '2026-09-01' })).changing).toBe(false);
    expect(getWarVersion).toHaveBeenLastCalledWith(null, 160);

    getWarAt.mockResolvedValue(162);
    expect((await find({ to: '2026-12-01' })).changing).toBe(true);
    expect((await find({ war: '161' })).changing).toBe(false);
    expect(getWarVersion).toHaveBeenLastCalledWith(161, 161);
});

test('a fraction of a second rounds up, and no second query without `to`', async () => {
    await (await find({ from: '2026-08-01T00:00:00.500Z', interval: '1h' })).read();
    expect(getHistory.mock.lastCall[0].from).toBe(AUGUST + 3_600);
    expect(getWarAt).not.toHaveBeenCalled();
});

test('a range before the first war asks for no war', async () => {
    getWarAt.mockResolvedValue(null);
    await find({ to: '1970-01-01' });
    expect(getWarVersion).toHaveBeenLastCalledWith(null, 0);
});

test.each([
    [{ from: '2099-01-01' }, MAX, MAX],
    [{ from: '2099-01-01', to: '2100-01-01' }, MAX, MAX],
    [{ from: '1900-01-01', to: '2026-08-01' }, 0, AUGUST],
])('%j stays in the range of the time columns', async (query, from, to) => {
    await (await find(query)).read();
    expect(getHistory.mock.lastCall[0]).toMatchObject({ from, to });
});

test('a war that is not stored is a 404', async () => {
    getWarVersion.mockResolvedValue(null);
    expect(await find({ war: '999' })).toBeNull();
});

test('the cursor continues after the last entry, also between two wars of one day', async () => {
    getHistory.mockResolvedValue([entry(AUGUST, 160), entry(AUGUST, 161)]);
    const { data, nextCursor } = await (await find({ limit: '1' })).read();
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ time: '2026-08-01T00:00:00Z', war: 160 });
    expect(data[0].factions.illuminate).toMatchObject({
        points: 5,
        pointsTaken: 7,
        players: null,
        kills: 9,
    });

    await (await find({ limit: '1', cursor: nextCursor })).read();
    expect(getHistory.mock.lastCall[0].after).toEqual({ time: AUGUST, war: 160 });
});

test.each([
    [{ from: '2026-09-01', to: '2026-08-01' }, 'to'],
    [{ from: '2026-09-01', to: '2026-09-01' }, 'to'],
    [{ interval: '5m' }, 'interval'],
    [{ limit: '0' }, 'limit'],
    [{ limit: '6001' }, 'limit'],
    [{ limit: '1.5' }, 'limit'],
    [{ limit: '' }, 'limit'],
    [{ cursor: 'abc' }, 'cursor'],
    [{ war: '0' }, 'war'],
])('%j is an error of `%s`', (query, parameter) => {
    const { error } = GET.parameters.safeParse(query);
    expect(error.issues[0].path).toEqual([parameter]);
});
