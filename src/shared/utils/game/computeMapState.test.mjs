import {
    computeMapState,
    computeLiveMap,
    computeLiveMapState,
} from '@/shared/utils/game/computeMapState.mjs';
import { EVENT_STATUS } from '@/shared/enums/events.mjs';

function makeFaction(enemy, points, pointsMax, status = 'active') {
    return { enemy, points, points_taken: points, points_max: pointsMax, status };
}

describe('computeMapState', () => {
    const baseFactions = [
        makeFaction(0, 50000, 100000), // bugs: 5 sectors earned
        makeFaction(1, 30000, 100000), // cyborgs: 3 sectors earned
        makeFaction(2, 70000, 100000), // illuminate: 7 sectors earned
    ];

    test.each([
        ['defend', 4, 'fail'],
        ['defend', 4, 'success'],
        ['defend', 0, 'fail'],
        ['defend', 0, 'success'],
        ['attack', 11, 'fail'],
        ['attack', 11, 'success'],
    ])('a finished %s on region %i (%s) changes nothing', (type, region, status) => {
        const finished = { type, region, status, enemy: 0, points: 5, points_max: 10 };
        expect(computeMapState(baseFactions, [finished])).toEqual(
            computeMapState(baseFactions),
        );
    });

    test('defend event active sets event to active on sector', () => {
        const events = [
            { type: 'defend', enemy: 1, region: 3, status: 'active', end_time: 100 },
        ];
        const map = computeMapState(baseFactions, events);

        expect(map[1][3].event).toBe('active');
        // The points are exactly on the border of sector 3 and 4. The enemy attacks
        // sector 3, so that is the front, and sector 4 is not reached yet.
        expect(map[1][3]).toMatchObject({ status: 'in_progress', percent: 100 });
        expect(map[1][4]).toMatchObject({ status: 'lost', percent: 0 });
        expect(map[1][2].status).toBe('captured');
    });

    test('exactly on a sector border without an attack, the next sector is the front', () => {
        const map = computeMapState(baseFactions);
        expect(map[1][3].status).toBe('captured');
        expect(map[1][4]).toMatchObject({ status: 'in_progress', percent: 0 });
    });

    test('an attack does not move the front of a faction when it is not on that border', () => {
        const attack = (enemy, region) => ({
            type: 'defend',
            status: 'active',
            enemy,
            region,
        });
        // An attack on another sector, and an attack on sector 3 by another faction.
        const map = computeMapState(baseFactions, [attack(1, 2), attack(0, 3)]);
        expect(map[1][3].status).toBe('captured');
        expect(map[1][4].status).toBe('in_progress');
    });

    test('attack event active sets homeworld to active', () => {
        const events = [
            {
                type: 'attack',
                enemy: 0,
                status: 'active',
                end_time: 100,
                points: 5000,
                points_max: 10000,
            },
        ];
        const map = computeMapState(baseFactions, events);

        expect(map[0][11].status).toBe('active');
        expect(map[0][11].event).toBe('active');
    });

    test('defend event on region 0 sets Super Earth to active', () => {
        const events = [
            { type: 'defend', enemy: 0, region: 0, status: 'active', end_time: 100 },
        ];
        const map = computeMapState(baseFactions, events);

        expect(map[3][0].status).toBe('active');
        expect(map[3][0].event).toBe('active');
    });

    test('active Super Earth defend forces attacker faction to lost', () => {
        const events = [
            {
                type: 'defend',
                enemy: 1, // Cyborgs attacking
                region: 0,
                status: 'active',
                end_time: 100,
            },
        ];
        const map = computeMapState(baseFactions, events);

        // All Cyborg sectors (including homeworld) forced to lost
        for (let r = 1; r <= 11; r++) {
            expect(map[1][r].status).toBe('lost');
            expect(map[1][r].event).toBe('idle');
            expect(map[1][r].percent).toBe(0);
        }

        // Super Earth itself stays active
        expect(map[3][0].status).toBe('active');
        expect(map[3][0].event).toBe('active');

        // Other factions keep their normal campaign progression
        expect(map[0][1].status).toBe('captured'); // bugs 5 earned
        expect(map[0][5].status).toBe('captured');
        expect(map[2][7].status).toBe('captured'); // illuminate 7 earned
    });

    test('Super Earth defend with status=success does NOT freeze attacker', () => {
        const events = [
            {
                type: 'defend',
                enemy: 1,
                region: 0,
                status: 'success', // completed, not active
                end_time: 100,
            },
        ];
        const map = computeMapState(baseFactions, events);

        // Cyborg sectors follow normal campaign progression, not forced to lost
        expect(map[1][1].status).toBe('captured'); // 3 sectors earned
        expect(map[1][3].status).toBe('captured');
    });

    test('Super Earth defend with status=fail does NOT freeze attacker', () => {
        const events = [
            {
                type: 'defend',
                enemy: 2,
                region: 0,
                status: 'fail',
                end_time: 100,
            },
        ];
        const map = computeMapState(baseFactions, events);

        // Illuminate sectors follow normal campaign progression
        expect(map[2][1].status).toBe('captured'); // 7 sectors earned
        expect(map[2][7].status).toBe('captured');
    });
});

describe('computeLiveMap', () => {
    // The failed defend must stay out of both results: the active-event list and the map.
    // The active attack is what legitimately drives region 11.
    const data = {
        status: [makeFaction(0, 55000, 100000)], // bugs: 5 sectors earned, 6th at 50%
        events: [
            {
                type: 'attack',
                enemy: 0,
                region: 11,
                status: EVENT_STATUS.ACTIVE,
                points: 5,
                points_max: 10,
                end_time: 2,
            },
            {
                type: 'defend',
                enemy: 0,
                region: 3,
                status: EVENT_STATUS.FAIL,
                end_time: 1,
            },
        ],
    };

    /** Extract only the computed state fields, dropping static region/capital labels. */
    function shape(faction) {
        return Object.keys(faction)
            .map(Number)
            .sort((a, b) => a - b)
            .map((r) => {
                const s = faction[r];
                return {
                    region: r,
                    status: s.status,
                    event: s.event,
                    percent: s.percent,
                    points: s.points,
                    points_max: s.points_max,
                    points_sector: s.points_sector,
                    points_sector_max: s.points_sector_max,
                };
            });
    }

    // Hand-computed expected map for the bugs faction. Written out literally
    // rather than derived from computeMapState — a `toEqual(computeMapState(...))`
    // assertion is a tautology and cannot detect the caller passing the wrong
    // event list, because both sides would receive the same list.
    const EXPECTED_BUGS = [
        // sectors 1-5: captured (55000 pts / 10000 per sector = 5 earned)
        ...[1, 2, 3, 4, 5].map((r) => ({
            region: r,
            status: 'captured',
            event: '',
            percent: 100,
            points: r * 10000,
            points_max: r * 10000,
            points_sector: 10000,
            points_sector_max: 10000,
        })),
        // sector 6: in progress, 5000 of 10000 into the sector
        {
            region: 6,
            status: 'in_progress',
            event: '',
            percent: 50,
            points: 55000,
            points_max: 60000,
            points_sector: 5000,
            points_sector_max: 10000,
        },
        // sectors 7-10: not yet reached
        ...[7, 8, 9, 10].map((r) => ({
            region: r,
            status: 'lost',
            event: '',
            percent: 0,
            points: 55000,
            points_max: r * 10000,
            points_sector: 0,
            points_sector_max: 10000,
        })),
        // region 11 (homeworld): driven solely by the active attack event
        {
            region: 11,
            status: 'active',
            event: 'active',
            percent: 50,
            points: 5,
            points_max: 10,
            points_sector: 0,
            points_sector_max: 0,
        },
    ];

    test('returns only active events plus the map they produce', () => {
        const { activeEvents, mapState } = computeLiveMap(data);
        expect(activeEvents).toHaveLength(1);
        expect(activeEvents[0].status).toBe(EVENT_STATUS.ACTIVE);
        // Literal expected map, independent of the implementation.
        expect(shape(mapState[0])).toEqual(EXPECTED_BUGS);
    });

    test('computeLiveMapState is the map half of computeLiveMap', () => {
        expect(computeLiveMapState(data)).toEqual(computeLiveMap(data).mapState);
    });

    test('tolerates empty/missing payloads', () => {
        expect(computeLiveMap({}).activeEvents).toEqual([]);
        expect(computeLiveMap(undefined).activeEvents).toEqual([]);
    });
});
