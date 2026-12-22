import { readFileSync } from 'node:fs';
import path from 'node:path';
import { conquestShare, seasonRecord } from '@/shared/utils/game/seasonRecord.mjs';

const DAY = 86400;

/** A finished war from the committed seed file, in the getCampaign shape. */
function seedSeason(season) {
    const file = `prisma/seed/seasons/season-${String(season).padStart(3, '0')}.json`;
    const raw = JSON.parse(readFileSync(path.resolve(process.cwd(), file), 'utf8'));
    const snapshots = raw.snapshots.map((s) => ({ ...s, data: JSON.parse(s.data) }));
    return {
        season,
        war_start: snapshots[0].time,
        points_max: { points: raw.points_max },
        snapshots,
        status: snapshots[snapshots.length - 1].data,
        events: [
            ...raw.defend_events.map((e) => ({ ...e, type: 'defend' })),
            ...raw.attack_events.map((e) => ({ ...e, type: 'attack', region: 11 })),
        ],
    };
}

const slots = (points, statuses) =>
    points.map((p, i) => ({ points: p, status: statuses[i] }));

const attack = (enemy, status, points, points_max, end_time) => ({
    type: 'attack',
    region: 11,
    enemy,
    status,
    points,
    points_max,
    end_time,
});

// Season 162 as production served it: the attacks, the last three snapshots, and the
// player peak and last sample.
const FULL_162 = [472420, 286600, 158490];
const season162 = {
    season: 162,
    war_start: 1793768628,
    points_max: { points: FULL_162 },
    status: slots(FULL_162, ['defeated', 'defeated', 'active']),
    snapshots: [
        { time: 1797253181, data: slots(FULL_162, ['defeated', 'defeated', 'active']) },
        { time: 1797254041, data: slots(FULL_162, ['defeated', 'defeated', 'defeated']) },
        { time: 1797254131, data: slots(FULL_162, ['defeated', 'defeated', 'active']) },
    ],
    events: [
        attack(2, 'fail', 10633, 35634, 1794311521),
        attack(1, 'success', 51151, 51151, 1795458601),
        attack(0, 'success', 15403, 15403, 1797022921),
        attack(2, 'success', 17632, 17632, 1797254041),
    ],
    playerTimeseries: [
        { time: 1795359592, total: 707, bugs: 324, cyborgs: 231, illuminate: 152 },
        { time: 1797254131, total: 133, bugs: 0, cyborgs: 8, illuminate: 125 },
    ],
};

// Season 163 on day 9, still running: no attack yet, Super Earth never attacked.
const season163 = {
    season: 163,
    war_start: 1797254087,
    points_max: { points: [462840, 340640, 251710] },
    status: slots([206139, 142922, 226243], ['active', 'active', 'active']),
    snapshots: [
        {
            time: 1797964655,
            data: slots([206139, 142922, 226243], ['active', 'active', 'active']),
        },
    ],
    events: [
        {
            type: 'defend',
            region: 5,
            enemy: 0,
            status: 'success',
            end_time: 1797900000,
        },
    ],
    playerTimeseries: [
        { time: 1797692386, total: 418, bugs: 175, cyborgs: 192, illuminate: 51 },
        { time: 1797964655, total: 170, bugs: 87, cyborgs: 55, illuminate: 28 },
    ],
};

const takenHomeworlds = (record) =>
    record.events.filter((e) => e.type === 'attack' && e.status === 'success').length;

describe('seasonRecord on finished wars', () => {
    test.each([
        // season, outcome, faction, days, homeworlds taken / attacks, conquest
        [1, 'defeat', null, 5.241, 0, 1, [0, 0, 0]],
        [2, 'victory', 2, 31.378, 3, 4, [100, 100, 100]],
        [107, 'defeat', 2, 41.615, 0, 3, [90.9, 19, 0]],
        [159, 'defeat', 1, 35.277, 1, 3, [100, 0, 90.9]],
    ])(
        'season %i is a %s',
        (season, outcome, faction, days, taken, attacks, conquest) => {
            const record = seasonRecord(seedSeason(season));
            expect(record.outcome).toBe(outcome);
            expect(record.faction).toBe(faction);
            expect(record.durationSec / DAY).toBeCloseTo(days, 2);
            expect(takenHomeworlds(record)).toBe(taken);
            expect(record.events.filter((e) => e.type === 'attack')).toHaveLength(
                attacks,
            );
            expect(record.conquest).toEqual(conquest);
        },
    );

    test('season 107: the attack that ran at war end reads as failed, the input stays as it was', () => {
        const data = seedSeason(107);
        const isCutShort = (e) => e.type === 'attack' && e.points === 21679;
        expect(data.events.find(isCutShort).status).toBe('success');
        expect(seasonRecord(data).events.find(isCutShort).status).toBe('fail');
        expect(data.events.find(isCutShort).status).toBe('success');
    });

    test('season 162: the war ends on the all-defeated snapshot, not on the late poll', () => {
        const record = seasonRecord(season162);
        expect(record.outcome).toBe('victory');
        expect(record.faction).toBe(2);
        expect(record.end).toBe(1797254041);
        expect(record.durationSec / DAY).toBeCloseTo(40.34, 2);
        expect(record.snapshots).toHaveLength(2);
        expect(record.conquest).toEqual([100, 100, 100]);
    });

    test('season 162: peak players are the most online at once, not the last sample', () => {
        expect(seasonRecord(season162).peakPlayers).toEqual({
            global: 707,
            bugs: 324,
            cyborgs: 231,
            illuminate: 152,
        });
    });
});

describe('seasonRecord on the current war', () => {
    test('season 163 is running and measures up to the last snapshot', () => {
        const record = seasonRecord(season163, { isCurrent: true });
        expect(record.outcome).toBe('running');
        expect(record.faction).toBeNull();
        expect(record.durationSec).toBe(710568);
        expect(record.conquest).toEqual([40.5, 38.1, 81.7]);
        expect(record.peakPlayers?.global).toBe(418);
    });

    test('the same data reads as a defeat once a later season exists', () => {
        expect(seasonRecord(season163).outcome).toBe('defeat');
    });
});

describe('seasonRecord on missing data', () => {
    test('returns an empty record without data', () => {
        expect(seasonRecord(null)).toEqual({
            outcome: null,
            faction: null,
            end: null,
            durationSec: 0,
            conquest: [null, null, null],
            peakPlayers: null,
            events: [],
            snapshots: [],
        });
    });

    test('falls back to the last battle when there are no snapshots', () => {
        const record = seasonRecord({ ...season162, snapshots: [] });
        expect(record.end).toBe(1797254041);
        expect(record.conquest).toEqual([null, null, null]);
    });
});

describe('conquestShare', () => {
    test('full sectors stop at 90.9, a fallen homeworld is 100', () => {
        expect(conquestShare({ points: 1000, status: 'active' }, 1000)).toBe(90.9);
        expect(conquestShare({ points: 1000, status: 'defeated' }, 1000)).toBe(100);
    });

    test('is null for a hidden or missing faction and 0 without a maximum', () => {
        expect(conquestShare({ points: 5, status: 'hidden' }, 1000)).toBeNull();
        expect(conquestShare(null, 1000)).toBeNull();
        expect(conquestShare({ points: 5, status: 'active' }, 0)).toBe(0);
    });
});
