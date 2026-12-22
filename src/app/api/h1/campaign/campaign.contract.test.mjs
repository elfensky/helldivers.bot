import { vi } from 'vitest';
import db from '@/db/db';
import { GET } from '@/app/api/h1/campaign/route';

vi.mock('@/shared/utils/umami', () => ({ umamiTrackEvent: vi.fn() }));

// The public answer, byte for byte, through the real route and the real getCampaign. Other
// programs read it: a season without player statistics answers 0 for each of them, and that
// must stay so. The pages ask seasonTelemetry() whether such a 0 is real.

const T0 = 1700000100;

function stubSeason(season, statistics) {
    const status = [0, 1, 2].map((enemy) => ({
        id: `status-${enemy}`,
        season,
        enemy,
        bucket: 1700000100,
        time: T0,
        points: 100 + enemy,
        points_taken: 10 + enemy,
        status: enemy === 2 ? 'hidden' : 'active',
    }));
    vi.mocked(db.h1_season.findFirst).mockResolvedValue({
        season,
        last_updated: new Date('2026-12-01T00:00:00.000Z'),
        introduction_order: [0, 1, 255],
        points_max: [1000, 2000, 3000],
        season_duration: 0,
    });
    vi.mocked(db.$queryRaw)
        .mockReset()
        .mockResolvedValueOnce(status)
        .mockResolvedValueOnce(statistics);
    vi.mocked(db.h1_status.findMany).mockResolvedValue(status);
    vi.mocked(db.h1_statistic.findMany).mockResolvedValue(statistics);
    vi.mocked(db.h1_event.findMany).mockResolvedValue([]);
}

/** The body as sent, without the measured response time. */
async function publicBody(season) {
    const url = new URL(`/api/h1/campaign?season=${season}`, 'http://localhost');
    const res = await GET(Object.assign(new Request(url), { nextUrl: url }));
    return (await res.text()).replace(/^\{"time":[^,]*,/, '{');
}

const statistics = [0, 1].map((enemy) => ({
    id: `statistic-${enemy}`,
    season: 162,
    enemy,
    bucket: 1700000100,
    time: T0,
    players: 40 + enemy,
    total_unique_players: 900,
    missions: 20,
    successful_missions: 15,
    total_mission_difficulty: 90,
    completed_planets: 3,
    kills: 5000n,
    deaths: 70n,
    accidentals: 6n,
    shots: 80000n,
    hits: 60000n,
}));

describe('GET /api/h1/campaign, the public answer', () => {
    test('season with player statistics', async () => {
        stubSeason(162, statistics);
        expect(await publicBody(162)).toMatchInlineSnapshot(
            `"{"code":200,"message":"OK","data":{"season":162,"last_updated":"2026-12-01T00:00:00.000Z","season_duration":0,"war_start":1700000100,"status":[{"id":"status-0","season":162,"enemy":0,"bucket":1700000100,"time":1700000100,"points":100,"points_taken":10,"status":"active","points_max":1000,"introduction_order":0,"players":40,"total_unique_players":900,"missions":20,"successful_missions":15,"total_mission_difficulty":90,"completed_planets":3,"kills":5000,"deaths":70,"accidentals":6,"shots":80000,"hits":60000,"first_seen":1700000100},{"id":"status-1","season":162,"enemy":1,"bucket":1700000100,"time":1700000100,"points":101,"points_taken":11,"status":"active","points_max":2000,"introduction_order":1,"players":41,"total_unique_players":900,"missions":20,"successful_missions":15,"total_mission_difficulty":90,"completed_planets":3,"kills":5000,"deaths":70,"accidentals":6,"shots":80000,"hits":60000,"first_seen":1700000100},{"id":"status-2","season":162,"enemy":2,"bucket":1700000100,"time":1700000100,"points":102,"points_taken":12,"status":"hidden","points_max":3000,"introduction_order":255,"players":0,"total_unique_players":0,"missions":0,"successful_missions":0,"total_mission_difficulty":0,"completed_planets":0,"kills":0,"deaths":0,"accidentals":0,"shots":0,"hits":0,"first_seen":null}],"introduction_order":{"order":[0,1,255]},"points_max":{"points":[1000,2000,3000]},"snapshots":[{"time":1700000100,"data":[{"points":100,"points_taken":10,"status":"active"},{"points":101,"points_taken":11,"status":"active"},{"points":102,"points_taken":12,"status":"hidden"}]}],"playerTimeseries":[{"time":1700000100,"day":1,"total":81,"bugs":40,"cyborgs":41,"illuminate":0}],"events":[]}}"`,
        );
    });

    test('season without player statistics answers zeros, not null', async () => {
        stubSeason(100, []);
        expect(await publicBody(100)).toMatchInlineSnapshot(
            `"{"code":200,"message":"OK","data":{"season":100,"last_updated":"2026-12-01T00:00:00.000Z","season_duration":0,"war_start":1700000100,"status":[{"id":"status-0","season":100,"enemy":0,"bucket":1700000100,"time":1700000100,"points":100,"points_taken":10,"status":"active","points_max":1000,"introduction_order":0,"players":0,"total_unique_players":0,"missions":0,"successful_missions":0,"total_mission_difficulty":0,"completed_planets":0,"kills":0,"deaths":0,"accidentals":0,"shots":0,"hits":0,"first_seen":1700000100},{"id":"status-1","season":100,"enemy":1,"bucket":1700000100,"time":1700000100,"points":101,"points_taken":11,"status":"active","points_max":2000,"introduction_order":1,"players":0,"total_unique_players":0,"missions":0,"successful_missions":0,"total_mission_difficulty":0,"completed_planets":0,"kills":0,"deaths":0,"accidentals":0,"shots":0,"hits":0,"first_seen":1700000100},{"id":"status-2","season":100,"enemy":2,"bucket":1700000100,"time":1700000100,"points":102,"points_taken":12,"status":"hidden","points_max":3000,"introduction_order":255,"players":0,"total_unique_players":0,"missions":0,"successful_missions":0,"total_mission_difficulty":0,"completed_planets":0,"kills":0,"deaths":0,"accidentals":0,"shots":0,"hits":0,"first_seen":null}],"introduction_order":{"order":[0,1,255]},"points_max":{"points":[1000,2000,3000]},"snapshots":[{"time":1700000100,"data":[{"points":100,"points_taken":10,"status":"active"},{"points":101,"points_taken":11,"status":"active"},{"points":102,"points_taken":12,"status":"hidden"}]}],"playerTimeseries":[],"events":[]}}"`,
        );
    });
});
