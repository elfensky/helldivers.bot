import { seasonTelemetry } from '@/shared/utils/game/seasonTelemetry.mjs';

// getCampaign shape: Prisma BigInt counters, and 0 where a season has no h1_statistic row.
const row = (enemy, over = {}) => ({
    enemy,
    kills: 0n,
    accidentals: 0n,
    missions: 0,
    successful_missions: 0,
    total_mission_difficulty: 0,
    ...over,
});

const recorded = {
    status: [
        row(0, {
            kills: 500n,
            accidentals: 10n,
            missions: 40,
            successful_missions: 30,
            total_mission_difficulty: 210,
        }),
        row(1, {
            kills: 1000n,
            accidentals: 20n,
            missions: 70,
            successful_missions: 60,
            total_mission_difficulty: 300,
        }),
        row(2),
    ],
    playerTimeseries: [
        { time: 1, total: 700, bugs: 300, cyborgs: 400, illuminate: 0 },
        { time: 2, total: 600, bugs: 350, cyborgs: 250, illuminate: 0 },
        { time: 3, total: 133, bugs: 33, cyborgs: 100, illuminate: 0 },
    ],
};

describe('seasonTelemetry', () => {
    test('is null for a season without statistics, although getCampaign answers zeros', () => {
        const season100 = { status: [row(0), row(1), row(2)], playerTimeseries: [] };
        expect(seasonTelemetry(season100)).toBeNull();
        expect(seasonTelemetry(null)).toBeNull();
        expect(seasonTelemetry({})).toBeNull();
    });

    test('sums the factions, as plain numbers', () => {
        expect(seasonTelemetry(recorded)?.global).toEqual({
            kills: 1500,
            accidentals: 30,
            missions: 110,
            successful_missions: 90,
            total_mission_difficulty: 510,
            peak_players: 700,
        });
    });

    test('a faction has its own peak, and is null when nobody fought it', () => {
        const factions = seasonTelemetry(recorded)?.factions;
        expect(factions?.map((f) => f?.peak_players)).toEqual([350, 400, undefined]);
        expect(factions?.[1]?.kills).toBe(1000);
        expect(factions?.[2]).toBeNull();
    });

    test('a recorded 0 stays a 0: a war whose first poll found no mission yet', () => {
        const first = {
            status: [row(0), row(1), row(2)],
            playerTimeseries: [{ time: 1, total: 0, bugs: 0, cyborgs: 0, illuminate: 0 }],
        };
        expect(seasonTelemetry(first)?.global.missions).toBe(0);
    });
});
