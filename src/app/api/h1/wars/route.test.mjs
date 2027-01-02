import { getWarDetails, getWars, getWarVersion } from '@/db/queries/getWars.mjs';
import { isoTime } from '@/shared/utils/time.mjs';
import { GET as list } from './route.js';
import { GET as one } from './[war]/route.js';

vi.mock('@/db/queries/getWars.mjs', () => ({
    getWars: vi.fn(),
    getWarDetails: vi.fn(),
    getWarVersion: vi.fn(),
}));
// Only the half that is different for each endpoint: `find` with its `read`.
vi.mock('@/shared/utils/api/publicApi.mjs', async (original) => ({
    ...(await original()),
    publicGet: (endpoint) => endpoint.find,
}));

/** An undecided war with one snapshot. */
const row = (season) => ({
    season,
    points_max: [1000, 1000, 1000],
    started: 1_780_000_000,
    ended: 1_780_000_000,
    won: null,
    step: null,
    has_statistics: false,
    events: [],
});
const snapshot = (time) => ({
    time,
    data: [0, 1, 2].map(() => ({ points: 500, status: 'active' })),
});
const version = (current, previous) => ({ current, previous, updatedAt: new Date(0) });

describe('the newest war', () => {
    test('a stored war without a complete snapshot ends the war before it, in both endpoints', async () => {
        getWarVersion.mockResolvedValue(version(164, 163));
        getWars.mockResolvedValue([row(163)]);
        getWarDetails.mockResolvedValue({
            snapshots: [snapshot(1_780_000_000)],
            statistics: [],
            progress: [],
        });
        expect((await (await list({})).read()).data[0].status).toBe('lost');
        expect((await (await one({ war: 163 })).read()).data.status).toBe('lost');
    });

    test('a war that is stored after the version was read is running', async () => {
        getWarVersion.mockResolvedValue(version(163, 162));
        getWars.mockResolvedValue([row(164), row(163)]);
        const { data } = await (await list({})).read();
        expect(data.map((war) => war.status)).toEqual(['running', 'lost']);
    });
});

describe('GET /api/h1/wars/{war}', () => {
    test('the two newest stored wars can change, also with a gap between them', async () => {
        getWarVersion.mockResolvedValue(version(165, 163));
        const changing = [165, 163, 162].map(
            async (war) => (await one({ war })).changing,
        );
        expect(await Promise.all(changing)).toEqual([true, true, false]);
    });

    test('a poll between the two queries does not remove the only snapshot', async () => {
        getWarVersion.mockResolvedValue(version(164, 163));
        getWars.mockResolvedValue([row(164)]);
        getWarDetails.mockResolvedValue({
            snapshots: [snapshot(1_780_000_060)],
            statistics: [],
            progress: [],
        });
        const { data } = await (await one({ war: 164 })).read();
        expect(data.factions).toHaveLength(3);
        expect(data.timeline[0].time).toBe(data.startedAt);
    });

    test('a poll between the two queries does not remove the end of a won war', async () => {
        const [first, closing, late] = [0, 900, 920].map((s) => 1_780_000_000 + s);
        const defeated = [0, 1, 2].map(() => ({ points: 1000, status: 'defeated' }));
        getWarVersion.mockResolvedValue(version(164, 163));
        getWars.mockResolvedValue([{ ...row(164), ended: closing, won: closing }]);
        getWarDetails.mockResolvedValue({
            snapshots: [snapshot(first), { time: late, data: defeated }],
            statistics: [],
            progress: [],
        });
        const { data } = await (await one({ war: 164 })).read();
        expect(data.status).toBe('won');
        expect(data.endedAt).toBe(isoTime(late));
        expect(data.factions.map((f) => f.status)).toEqual(Array(3).fill('defeated'));
        expect(data.timeline.at(-1)).toMatchObject({
            type: 'war_won',
            time: data.endedAt,
        });
    });
});
