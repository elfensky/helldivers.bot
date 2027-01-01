import fs from 'node:fs';
import path from 'node:path';
import { projectWar, projectWarDetails, warRecord } from './warProjection.mjs';
import { WarDetailsSchema, WarSchema } from '@/shared/utils/api/openapiRegistry.mjs';

const CURRENT = 163;

/** A war from the seed data, as `getWars` and `getWarDetails` return it. */
function seedWar(season) {
    const file = path.resolve(
        `prisma/seed/seasons/season-${String(season).padStart(3, '0')}.json`,
    );
    const seed = JSON.parse(fs.readFileSync(file, 'utf8'));
    const snapshots = seed.snapshots.map((s) => ({
        time: s.time,
        data: JSON.parse(s.data).map(({ points, status }) => ({ points, status })),
    }));
    return {
        war: {
            season,
            points_max: seed.points_max,
            started: snapshots[0].time,
            ended: snapshots.at(-1).time,
            won:
                snapshots.find((s) => s.data.every((f) => f.status === 'defeated'))
                    ?.time ?? null,
            step: 86400,
            has_statistics: false,
            events: [
                ...seed.defend_events.map((e) => ({ ...e, type: 'defend' })),
                ...seed.attack_events.map((e) => ({ ...e, type: 'attack', region: 11 })),
            ].sort((a, b) => a.start_time - b.start_time),
        },
        details: { snapshots, statistics: [], progress: [] },
    };
}
const list = (war) => projectWar(war, warRecord(war, CURRENT));
const typesOf = (timeline) => timeline.map((entry) => entry.type);

describe('projectWar', () => {
    test('a won war', () => {
        expect(list(seedWar(162).war)).toEqual({
            war: 162,
            status: 'won',
            startedAt: '2026-11-04T05:03:48Z',
            endedAt: '2026-12-14T13:14:01Z',
            durationSeconds: 3485413,
            decidedBy: 'illuminate',
            counts: { defendsWon: 19, defendsLost: 36, attacksWon: 3, attacksLost: 5 },
            snapshotSeconds: 86400,
            hasStatistics: false,
        });
    });

    test('a won war ends with its closing snapshot, not with a late one', () => {
        const { war } = seedWar(162);
        expect(list({ ...war, ended: war.ended + 90 }).endedAt).toBe(
            '2026-12-14T13:14:01Z',
        );
    });

    test('a lost war', () => {
        expect(list(seedWar(161).war)).toMatchObject({
            status: 'lost',
            decidedBy: 'bugs',
        });
    });

    test('a running war has no end', () => {
        const { war } = seedWar(162);
        const running = {
            ...war,
            season: CURRENT,
            won: null,
            events: war.events.slice(0, 3),
        };
        expect(list(running)).toMatchObject({
            status: 'running',
            endedAt: null,
            durationSeconds: null,
            decidedBy: null,
        });
    });
});

describe('projectWarDetails', () => {
    // 1, 4, 8, 9 and 91 broke an earlier version: several changes between two daily snapshots.
    test.each([1, 4, 8, 9, 91, 107, 124, 156, 159, 162])(
        'war %i has the shape of the docs, and a timeline without gaps',
        (season) => {
            const { war, details } = seedWar(season);
            const data = projectWarDetails(war, details, CURRENT);
            // parse() drops what the schema does not name, so equal means that both agree.
            expect(WarDetailsSchema.parse(data)).toEqual(data);
            const summary = list(war);
            expect(WarSchema.parse(summary)).toEqual(summary);

            const times = data.timeline.map((entry) => entry.time);
            expect(times).toEqual(times.toSorted());
            expect(typesOf(data.timeline)[0]).toBe('war_started');
            expect(typesOf(data.timeline).at(-1)).toMatch(/^war_(won|lost)$/);
            // A captured sector is always the next one, a lost one always the last one.
            const held = {};
            for (const { type, faction, sector } of data.timeline) {
                if (!type.startsWith('sector_')) continue;
                const captured = type === 'sector_captured';
                if (faction in held)
                    expect(sector).toBe(captured ? held[faction] + 1 : held[faction]);
                held[faction] = captured ? sector : sector - 1;
            }
        },
    );

    test('an attack that the end of the war closed is lost at that end (war 159)', () => {
        const { war, details } = seedWar(159);
        const data = projectWarDetails(war, details, CURRENT);
        const attack = data.events.at(-1);
        expect(attack).toMatchObject({ type: 'attack', status: 'lost' });
        expect(data.timeline.findLast((e) => e.eventId === attack.id).time).toBe(
            data.endedAt,
        );
    });

    test('the causes of a loss and of a defeat', () => {
        const DAY = 1_780_000_000;
        const snapshot = (minutes, points, status = 'active') => ({
            time: DAY + minutes * 60,
            data: [
                { points, status },
                { points: 0, status: 'hidden' },
                { points: 0, status: 'hidden' },
            ],
        });
        const battle = (type, event_id, region, from, to, status) => ({
            type,
            event_id,
            region,
            enemy: 0,
            status,
            start_time: DAY + from * 60,
            end_time: DAY + to * 60,
            points: status === 'success' ? 10 : 5,
            points_max: 10,
        });
        const snapshots = [
            snapshot(0, 1000),
            snapshot(15, 900), // the attack on the homeworld failed
            snapshot(30, 850), // a defend of sector 9 runs, and took points at once
            snapshot(45, 860), // it was won
            snapshot(60, 860),
            snapshot(75, 905), // no battle
            snapshot(90, 1000, 'defeated'),
        ];
        const war = {
            season: 200,
            points_max: [1000, 1000, 1000],
            started: DAY,
            ended: DAY + 90 * 60,
            won: null,
            step: 900,
            has_statistics: true,
            events: [
                battle('attack', 1, 11, -60, 10, 'fail'),
                battle('defend', 2, 9, 20, 40, 'success'),
                battle('attack', 3, 11, 80, 85, 'success'),
            ],
        };
        const { timeline } = projectWarDetails(
            war,
            { snapshots, statistics: [], progress: [] },
            200,
        );
        expect(
            timeline
                .filter(({ type }) => /^(sector|faction)_/.test(type))
                .map((e) => [e.type, e.sector, e.accuracySeconds, e.eventId]),
        ).toEqual([
            ['sector_lost', 10, 0, 'attack-1'],
            ['sector_lost', 9, 0, 'defend-2'],
            ['sector_captured', 9, 900, null],
            ['faction_defeated', undefined, 0, 'attack-3'],
        ]);
    });

    test('statistics and progress, and null without them', () => {
        const { war, details } = seedWar(161);
        const [first, second] = war.events;
        const data = projectWarDetails(
            war,
            {
                ...details,
                statistics: [
                    {
                        enemy: 0,
                        players: 10,
                        missions: 9,
                        successful_missions: 8,
                        kills: 7n,
                        deaths: 6n,
                        accidentals: 5n,
                        shots: 4n,
                        hits: 3n,
                    },
                ],
                progress: [
                    {
                        type: first.type,
                        event_id: first.event_id,
                        time: first.start_time,
                        points: 1,
                    },
                ],
            },
            CURRENT,
        );
        expect(data.factions[0]).toMatchObject({ players: 10, missionsWon: 8, kills: 7 });
        expect(data.factions[1]).toMatchObject({ players: null, kills: null });
        expect(data.events[0].progress).toEqual([
            { time: data.events[0].startedAt, points: 1 },
        ]);
        expect(data.events[1].id).toBe(`${second.type}-${second.event_id}`);
        expect(data.events[1].progress).toBeNull();
    });
});
