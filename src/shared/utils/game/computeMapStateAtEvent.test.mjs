import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { computeMapState } from '@/shared/utils/game/computeMapState.mjs';
import { computeMapStateAtEvent } from '@/shared/utils/game/computeMapStateAtEvent.mjs';
import { CAMPAIGN_STATUS, EVENT_STATUS, EVENT_TYPE } from '@/shared/enums/events.mjs';

/**
 * One faction as text, sector 1 to 10 and then the homeworld:
 * C held, P in progress, L lost, X not in the war yet, * under attack.
 *
 * @param {Record<string, {status: string, event: string}>} regions - One faction of the map.
 * @returns {string} for example `CCC*LLLLLLL`
 */
const draw = (regions) =>
    Object.values(regions)
        .map((r) =>
            r.event === EVENT_STATUS.ACTIVE ?
                '*'
            :   { captured: 'C', in_progress: 'P', lost: 'L', absent: 'X' }[r.status],
        )
        .join('');

const drawFactions = (map) => [0, 1, 2].map((enemy) => draw(map[enemy]));

/**
 * A stored war from the seed, in the shape of `getCampaign`. Its history has about one
 * snapshot per day, which is all that exists for wars 1 to 156.
 *
 * @param {number} season - War number.
 * @returns {{snapshots: Array, events: Array, points_max: {points: number[]}}} season data
 */
function seededWar(season) {
    const file = `prisma/seed/seasons/season-${String(season).padStart(3, '0')}.json`;
    const war = JSON.parse(readFileSync(file, 'utf8'));
    return {
        snapshots: war.snapshots.map((s) => ({ time: s.time, data: JSON.parse(s.data) })),
        events: [
            ...war.defend_events.map((e) => ({ ...e, type: EVENT_TYPE.DEFEND })),
            ...war.attack_events.map((e) => ({
                ...e,
                type: EVENT_TYPE.ATTACK,
                region: 11,
            })),
        ].sort((a, b) => a.start_time - b.start_time || a.event_id - b.event_id),
        points_max: { points: war.points_max },
    };
}

const mapAt = (data, eventId) =>
    computeMapStateAtEvent(
        data.events.find((e) => e.event_id === eventId),
        data,
    );

const faction = (points, points_taken = 0, status = CAMPAIGN_STATUS.ACTIVE) => ({
    points,
    points_taken,
    status,
});
const snapshot = (time, points) => ({ time, data: points.map((p) => faction(p)) });

const war = (extras = {}) => ({
    snapshots: [],
    events: [],
    points_max: { points: [100, 100, 100] },
    ...extras,
});

const NOTHING_HELD = Array(3).fill('LLLLLLLLLLL');

describe('computeMapStateAtEvent on stored wars', () => {
    // Expected rows: the first 15-minute snapshot of production after the event start,
    // read by hand. The replay sees only the daily history of the seed.
    it.each([
        // The Cyborgs lost sectors 7 to 4 since the last snapshot and won sector 3 back.
        [157, 4938, 'CCCCPLLLLLL', 'CCC*LLLLLLL', 'CCCCPLLLLLL'],
        // The Cyborgs joined after the last snapshot. The Illuminate have not joined.
        [157, 4924, 'CCC*LLLLLLL', 'CCCCCPLLLLL', 'XXXXXXXXXXX'],
        // Second attack in a row, on a faction that joined after the last snapshot.
        // The Bugs have not joined.
        [158, 5001, 'XXXXXXXXXXX', 'CCC*LLLLLLL', 'CCCCCCCPLLL'],
        // A homeworld assault needs all ten sectors.
        [158, 922, 'CCCCCCCCCCC', 'CCCCCCCCCCC', 'CCCCCCCCCC*'],
        // All three factions moved since the last snapshot.
        [159, 923, 'CCC*LLLLLLL', 'CCCCCCCCCC*', 'CCCCCCCPLLL'],
        // The score grew by a full sector since the last snapshot.
        [159, 5059, 'CCCCCCPLLLL', 'CCCPLLLLLLL', 'CCCCCCCCC*L'],
    ])('war %i, event #%i', (season, eventId, bugs, cyborgs, illuminate) => {
        expect(drawFactions(mapAt(seededWar(season), eventId))).toEqual([
            bugs,
            cyborgs,
            illuminate,
        ]);
    });

    it('shows ten held sectors when an assault starts between two snapshots (war 162, #937)', () => {
        const data = {
            points_max: { points: [472420, 286600, 158490] },
            snapshots: [
                {
                    time: 1794138284,
                    data: [
                        faction(284250, 48040),
                        faction(147531, 90090),
                        faction(158338, 79093),
                    ],
                },
                {
                    time: 1794139181,
                    data: [
                        faction(284407, 48197),
                        faction(147622, 90181),
                        faction(158490, 79587),
                    ],
                },
            ],
            events: [
                {
                    type: 'attack',
                    event_id: 937,
                    start_time: 1794138721,
                    end_time: 1794311521,
                    region: 11,
                    enemy: 2,
                    points: 10633,
                    points_max: 35634,
                    status: 'fail',
                },
            ],
        };
        expect(drawFactions(mapAt(data, 937))).toEqual([
            'CCCCCCPLLLL',
            'CCCCCPLLLLL',
            'CCCCCCCCCC*',
        ]);
    });

    it('shows the event start, not the snapshot after it (war 162, #5265)', () => {
        // The Cyborgs cross into sector 10 after the start: 8.99 sectors, then 9.004.
        const data = {
            points_max: { points: [472420, 286600, 158490] },
            snapshots: [
                {
                    time: 1795213782,
                    data: [
                        faction(311670, 264428),
                        faction(257581, 286120),
                        faction(124182, 146637),
                    ],
                },
                {
                    time: 1795214688,
                    data: [
                        faction(311926, 264684),
                        faction(258054, 286593),
                        faction(124395, 146850),
                    ],
                },
            ],
            events: [
                {
                    type: 'defend',
                    event_id: 5265,
                    start_time: 1795214102,
                    end_time: 1795223102,
                    region: 8,
                    enemy: 2,
                    points: 693,
                    points_max: 1316,
                    status: 'fail',
                },
            ],
        };
        expect(drawFactions(mapAt(data, 5265))).toEqual([
            'CCCCCCPLLLL',
            'CCCCCCCCPLL',
            'CCCCCCC*LLL',
        ]);
    });

    it('draws the attacker of every event in wars 1 to 161 by the rules of the game', () => {
        const wrong = [];
        let checked = 0;
        for (let season = 1; season <= 161; season++) {
            const data = seededWar(season);
            for (const e of data.events) {
                const expected =
                    e.type === EVENT_TYPE.ATTACK ? 'CCCCCCCCCC*'
                    : e.region === 0 ? 'LLLLLLLLLLL'
                    : `${'C'.repeat(e.region - 1)}*`.padEnd(11, 'L');
                const actual = draw(computeMapStateAtEvent(e, data)[e.enemy]);
                checked++;
                if (actual !== expected) {
                    wrong.push(`${season} #${e.event_id}: ${actual}, not ${expected}`);
                }
            }
        }
        expect(checked).toBeGreaterThan(6000);
        expect(wrong).toEqual([]);
    });
});

describe('computeMapStateAtEvent', () => {
    it('shows no held sector when there are no snapshots', () => {
        expect(drawFactions(computeMapStateAtEvent({ start_time: 100 }, war()))).toEqual(
            NOTHING_HELD,
        );
    });

    it('shows no held sector when no event is selected', () => {
        const data = war({ snapshots: [snapshot(50, [10, 20, 30])] });
        expect(drawFactions(computeMapStateAtEvent(null, data))).toEqual(NOTHING_HELD);
    });

    it('shows no held sector when no snapshot precedes the event', () => {
        const data = war({ snapshots: [snapshot(500, [10, 20, 30])] });
        expect(drawFactions(computeMapStateAtEvent({ start_time: 100 }, data))).toEqual(
            NOTHING_HELD,
        );
    });

    it('starts from the nearest snapshot before the event', () => {
        const data = war({
            snapshots: [
                snapshot(10, [5, 5, 5]),
                snapshot(50, [25, 35, 45]),
                snapshot(150, [99, 99, 99]),
            ],
        });
        expect(drawFactions(computeMapStateAtEvent({ start_time: 100 }, data))).toEqual([
            'CCPLLLLLLLL',
            'CCCPLLLLLLL',
            'CCCCPLLLLLL',
        ]);
    });

    it('shows a faction as defeated after a won assault that no snapshot has yet', () => {
        const data = war({
            snapshots: [snapshot(50, [95, 15, 15])],
            events: [
                {
                    type: EVENT_TYPE.ATTACK,
                    event_id: 1,
                    start_time: 60,
                    end_time: 80,
                    region: 11,
                    enemy: 0,
                    points: 100,
                    points_max: 100,
                    status: EVENT_STATUS.SUCCESS,
                },
            ],
        });
        expect(draw(computeMapStateAtEvent({ start_time: 100 }, data)[0])).toBe(
            'CCCCCCCCCCC',
        );
    });

    it('takes one sector for a failed assault and for a failed defend', () => {
        const event = (type, event_id, start_time, end_time, region) => ({
            type,
            event_id,
            start_time,
            end_time,
            region,
            enemy: 0,
            points: 1,
            points_max: 100,
            status: EVENT_STATUS.FAIL,
        });
        const data = war({
            points_max: { points: [100000, 100000, 100000] },
            snapshots: [snapshot(50, [95000, 15000, 15000])],
            events: [
                event(EVENT_TYPE.ATTACK, 1, 60, 80, 11),
                event(EVENT_TYPE.DEFEND, 2, 90, 95, 9),
            ],
        });
        // Ten sectors, then nine, then sector 9 is lost and becomes the front no more.
        expect(draw(computeMapStateAtEvent({ start_time: 85 }, data)[0])).toBe(
            'CCCCCCCCCPL',
        );
        expect(draw(computeMapStateAtEvent({ start_time: 100 }, data)[0])).toBe(
            'CCCCCCCPLLL',
        );
    });

    it('lets a faction join a full day after the war start, not at its next snapshot', () => {
        const hour = 3600;
        const data = war({
            war_start: 0,
            snapshots: [
                {
                    time: 10 * hour,
                    data: [
                        faction(50),
                        faction(50, 0, CAMPAIGN_STATUS.HIDDEN),
                        faction(50),
                    ],
                },
                { time: 30 * hour, data: [faction(50), faction(65, 15), faction(50)] },
            ],
        });
        const cyborgsAt = (h) =>
            draw(computeMapStateAtEvent({ start_time: h * hour }, data)[1]);
        expect(cyborgsAt(23)).toBe('XXXXXXXXXXX');
        expect(cyborgsAt(24)).toBe('CCCCCPLLLLL');
        // 15 points in the 6 hours after the join: one sector and a half.
        expect(cyborgsAt(29)).toBe('CCCCCCPLLLL');
    });

    it('keeps a faction that has not joined apart from one that lost everything (#469)', () => {
        const states = [faction(50), faction(50, 0, CAMPAIGN_STATUS.HIDDEN), faction(50)];
        const data = war({
            snapshots: [{ time: 50, data: states }],
            events: [
                {
                    type: EVENT_TYPE.DEFEND,
                    event_id: 1,
                    start_time: 90,
                    end_time: 200,
                    region: 0,
                    enemy: 0,
                    points: 5,
                    points_max: 100,
                    status: EVENT_STATUS.FAIL,
                },
            ],
        });
        expect(drawFactions(computeMapStateAtEvent({ start_time: 100 }, data))).toEqual([
            'LLLLLLLLLLL', // its Super Earth attack freezes the campaign
            'XXXXXXXXXXX',
            'CCCCCPLLLLL',
        ]);
        // The live map keeps "lost" for a hidden faction.
        const live = computeMapState(states.map((s, enemy) => ({ ...s, enemy })));
        expect(draw(live[1])).toBe('LLLLLLLLLLL');
    });

    it('stays at ten sectors when a faction gains points during a failed assault', () => {
        const data = war({
            snapshots: [
                { time: 0, data: [faction(99, 0), faction(15), faction(15)] },
                { time: 1000, data: [faction(90, 60), faction(15), faction(15)] },
            ],
            events: [
                {
                    type: EVENT_TYPE.ATTACK,
                    event_id: 1,
                    start_time: 50,
                    end_time: 600,
                    region: 11,
                    enemy: 0,
                    points: 1,
                    points_max: 100,
                    status: EVENT_STATUS.FAIL,
                },
            ],
        });
        // Ten sectors minus one, plus the gain of 50 seconds.
        expect(draw(computeMapStateAtEvent({ start_time: 650 }, data)[0])).toBe(
            'CCCCCCCCCPL',
        );
    });

    it('counts the points that a faction gains during a defend', () => {
        const data = war({
            snapshots: [
                { time: 0, data: [faction(45, 0), faction(15), faction(15)] },
                { time: 1000, data: [faction(65, 20), faction(15), faction(15)] },
            ],
            events: [
                {
                    type: EVENT_TYPE.DEFEND,
                    event_id: 1,
                    start_time: 10,
                    end_time: 500,
                    region: 5,
                    enemy: 0,
                    points: 100,
                    points_max: 100,
                    status: EVENT_STATUS.SUCCESS,
                },
            ],
        });
        expect(draw(computeMapStateAtEvent({ start_time: 900 }, data)[0])).toBe(
            'CCCCCCPLLLL',
        );
    });

    it('never moves a faction below zero points', () => {
        const defend = (event_id, start_time, end_time, region, status) => ({
            type: EVENT_TYPE.DEFEND,
            event_id,
            start_time,
            end_time,
            region,
            enemy: 0,
            points: 1,
            points_max: 100,
            status,
        });
        const data = war({
            snapshots: [snapshot(50, [5, 15, 15])],
            events: [
                defend(1, 60, 70, 1, EVENT_STATUS.FAIL),
                defend(2, 80, 90, 0, EVENT_STATUS.SUCCESS),
            ],
        });
        for (const start_time of [75, 100]) {
            const bugs = computeMapStateAtEvent({ start_time }, data)[0];
            expect(draw(bugs)).toBe('PLLLLLLLLLL');
            expect(bugs[1].percent).toBe(0);
        }
    });

    it('shows Super Earth under attack while its defend runs', () => {
        const data = war({
            snapshots: [snapshot(50, [10, 10, 10])],
            events: [
                {
                    type: EVENT_TYPE.DEFEND,
                    event_id: 2,
                    start_time: 90,
                    end_time: 200,
                    region: 0,
                    enemy: 0,
                    points: 5,
                    points_max: 100,
                    status: EVENT_STATUS.FAIL,
                },
            ],
        });
        const map = computeMapStateAtEvent({ start_time: 100 }, data);
        expect(map[3][0].event).toBe(EVENT_STATUS.ACTIVE);
        expect(draw(map[0])).toBe('LLLLLLLLLLL');
    });

    it('lets the attacked sector gain points while the defend runs', () => {
        const data = war({
            snapshots: [
                { time: 0, data: [faction(50, 0), faction(0), faction(0)] },
                { time: 100, data: [faction(58, 8), faction(0), faction(0)] },
            ],
            events: [
                {
                    type: EVENT_TYPE.DEFEND,
                    event_id: 1,
                    start_time: 25,
                    end_time: 200,
                    region: 6,
                    enemy: 0,
                    points: 1,
                    points_max: 100,
                    status: EVENT_STATUS.SUCCESS,
                },
            ],
        });
        const percentAt = (start_time) =>
            computeMapStateAtEvent({ start_time }, data)[0][6].percent;
        expect(percentAt(25)).toBeCloseTo(20);
        expect(percentAt(75)).toBeCloseTo(60);
    });

    it('does not defeat a faction while its attack has no result', () => {
        const attack = (status) =>
            war({
                snapshots: [snapshot(50, [100, 10, 10])],
                events: [
                    {
                        type: EVENT_TYPE.ATTACK,
                        event_id: 1,
                        start_time: 60,
                        end_time: 90,
                        region: 11,
                        enemy: 0,
                        points: 5,
                        points_max: 100,
                        status,
                    },
                ],
            });
        const mapOf = (status) =>
            draw(computeMapStateAtEvent({ start_time: 100 }, attack(status))[0]);
        expect(mapOf(EVENT_STATUS.ACTIVE)).toBe('CCCCCCCCCCL');
        expect(mapOf(EVENT_STATUS.SUCCESS)).toBe('CCCCCCCCCCC');
    });

    it('hides a faction that the first snapshot hides, at the moment of that snapshot', () => {
        const day = 86400;
        const hidden = { ...faction(50), status: CAMPAIGN_STATUS.HIDDEN };
        const data = war({
            war_start: day,
            snapshots: [
                { time: day, data: [faction(50), hidden, hidden] },
                { time: 3 * day, data: [faction(50), faction(50), hidden] },
            ],
        });
        const mapAt = (start_time) =>
            draw(computeMapStateAtEvent({ start_time }, data)[1]);
        expect(mapAt(day)).toBe('XXXXXXXXXXX');
        expect(mapAt(2 * day - 1)).toBe('XXXXXXXXXXX');
        expect(mapAt(2 * day)).toBe('CCCCCPLLLLL');
    });

    it('falls back to the points_max of the snapshot', () => {
        const data = {
            snapshots: [
                {
                    time: 50,
                    data: [0, 1, 2].map(() => ({ ...faction(25), points_max: 50 })),
                },
            ],
            events: [],
        };
        expect(draw(computeMapStateAtEvent({ start_time: 100 }, data)[0])).toBe(
            'CCCCCPLLLLL',
        );
    });
});
