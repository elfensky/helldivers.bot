import fs from 'node:fs';
import path from 'node:path';
import { describe, test, expect } from 'vitest';
import {
    changeText,
    detectWarChanges,
    startMarker,
    withoutRepeats,
} from '@/update/warChanges.mjs';

/** A finished war from the seed data, as `loadWars` returns it. */
function seedWar(season) {
    const file = path.resolve(
        `prisma/seed/seasons/season-${String(season).padStart(3, '0')}.json`,
    );
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
        season,
        status: [],
        events: [
            ...data.defend_events.map((e) => ({ ...e, type: 'defend' })),
            ...data.attack_events.map((e) => ({ ...e, type: 'attack', region: 11 })),
        ],
    };
}

const capture = (event_id, enemy, points, end_time) => ({
    type: 'attack',
    event_id,
    enemy,
    region: 11,
    status: 'success',
    points,
    points_max: points,
    end_time,
    season: 162,
});

// The three captures of war 162, from production. The war ended at the last one.
const WAR_162 = {
    season: 162,
    status: [],
    events: [
        capture(938, 1, 51151, 1795458601),
        capture(943, 0, 15403, 1797022921),
        capture(944, 2, 17632, 1797254041),
    ],
};

const POINTS_MAX = 1000; // 100 points per sector
const row = (enemy, status, points = 0) => ({
    enemy,
    status,
    points,
    points_max: POINTS_MAX,
});

/** War 163 with faction 1 in the given state; the other two are not in the war yet. */
const war163 = (faction1, events = []) => ({
    season: 163,
    status: [row(0, 'hidden'), faction1, row(2, 'hidden')],
    events: events.map((e) => ({ season: 163, points: 0, points_max: 10, ...e })),
});

const baseline = (front) => ({
    season: 163,
    factions: [{ status: 'hidden', held: 0 }, front, { status: 'hidden', held: 0 }],
});

const defend = (status, region = 5, event_id = 1) => ({
    type: 'defend',
    event_id,
    enemy: 1,
    region,
    status,
});

const slim = (events) =>
    events.map(({ type, event_id, status, enemy, region }) => ({
        type,
        event_id,
        status,
        enemy,
        region,
        season: 163,
    }));

const detect = (war, prevFronts, prevEvents = []) =>
    detectWarChanges({ prevEvents: slim(prevEvents), prevFronts, wars: [war] });

const kinds = (changes) => changes.map((c) => c.kind);

describe('war results', () => {
    const quiet = war163(row(1, 'active', 350));

    test('war 162 is won', () => {
        const { changes } = detectWarChanges({
            prevEvents: null,
            prevFronts: null,
            wars: [quiet, WAR_162],
        });
        expect(changes).toContainEqual({ kind: 'war_won', season: 162, enemy: 2 });
    });

    test('war 161 is lost', () => {
        const { changes } = detectWarChanges({
            prevEvents: null,
            prevFronts: null,
            wars: [quiet, seedWar(161)],
        });
        expect(changes).toContainEqual({ kind: 'war_lost', season: 161, enemy: 0 });
    });

    test('war 1 has no clear result, so it gives none', () => {
        const { changes } = detectWarChanges({
            prevEvents: null,
            prevFronts: null,
            wars: [quiet, seedWar(1)],
        });
        expect(changes).toEqual([]);
    });

    test('a running war gives no result', () => {
        const running = { ...WAR_162, events: WAR_162.events.slice(0, 2) };
        const { changes } = detectWarChanges({
            prevEvents: null,
            prevFronts: null,
            wars: [running],
        });
        expect(changes).toEqual([]);
    });

    test('a war that is won before the next one starts gives its result', () => {
        const { changes } = detectWarChanges({
            prevEvents: null,
            prevFronts: null,
            wars: [WAR_162],
        });
        expect(kinds(changes)).toEqual(['war_won']);
    });

    test('a higher season starts a war, without faction or sector changes', () => {
        const { changes } = detect(quiet, { ...baseline(null), season: 162 });
        expect(changes).toEqual([{ kind: 'war_started', season: 163 }]);
    });

    test('empty baselines give no change, only new baselines', () => {
        const war = war163(row(1, 'active', 350), [defend('active', 4)]);
        const result = detectWarChanges({
            prevEvents: null,
            prevFronts: null,
            wars: [war],
        });
        expect(result.changes).toEqual([]);
        expect(result.fronts.season).toBe(163);
        expect(result.events).toEqual(slim(war.events));
    });
});

describe('battle changes', () => {
    const quiet = row(1, 'active', 350);
    const ended = (status, extra = {}) => ({
        ...capture(944, 2, 100, 5),
        status,
        ...extra,
    });
    const old = (event) => ({ ...WAR_162, events: [event] });
    const battles = (prevEvents, ...wars) =>
        detectWarChanges({ prevEvents, prevFronts: null, wars }).changes.filter((c) =>
            c.kind.startsWith('event_'),
        );

    test('a battle that ended before it was seen does not start', () => {
        const war = war163(quiet, [defend('success', 5, 1), defend('active', 4, 2)]);
        const changes = battles([], war);
        expect(changes.map((c) => [c.kind, c.event.event_id])).toEqual([
            ['event_started', 2],
        ]);
    });

    // HD1 closes an attack that still runs at the end of a war as 'success' (war 159).
    test('an unfinished attack that HD1 closes as a success captures nothing', () => {
        const open = ended('active', { points: 3949, points_max: 34691 });
        const closed = { ...open, status: 'success' };
        const { changes, events } = detectWarChanges({
            prevEvents: [open],
            prevFronts: null,
            wars: [old(closed)],
        });
        expect(changes).toEqual([]);

        // The full bar can come one poll later.
        const full = { ...closed, points: 34691 };
        expect(kinds(battles(events, old(full)))).toEqual(['event_won']);
    });

    test('an unfinished attack that is closed before it was seen does not start', () => {
        const closed = ended('success', { points: 3949, points_max: 34691 });
        expect(battles([], old(closed))).toEqual([]);
    });

    test('a battle that ends with its war gives its result in the next war', () => {
        const { events } = detectWarChanges({
            prevEvents: [ended('active')],
            prevFronts: null,
            wars: [war163(quiet), old(ended('active'))],
        });
        expect(kinds(battles(events, war163(quiet), old(ended('success'))))).toEqual([
            'event_won',
        ]);
    });

    test('a battle of the old war never starts in the new one', () => {
        expect(battles([], war163(quiet), old(ended('active')))).toEqual([]);
    });
});

describe('faction changes', () => {
    test('a faction joins', () => {
        const { changes } = detect(
            war163(row(1, 'active', 350)),
            baseline({ status: 'hidden', held: 0 }),
        );
        expect(changes).toEqual([{ kind: 'faction_joined', enemy: 1 }]);
    });

    test('a faction falls', () => {
        const { changes, fronts } = detect(
            war163(row(1, 'defeated', 900)),
            baseline({ status: 'active', held: 9 }),
        );
        expect(changes).toEqual([{ kind: 'faction_defeated', enemy: 1 }]);
        expect(fronts.factions[1]).toEqual({ status: 'defeated', held: 10 });
    });

    // War 162 stored one 'active' row for a defeated faction after its last snapshot.
    test('a defeated faction stays defeated', () => {
        const { changes, fronts } = detect(
            war163(row(1, 'active', 0)),
            baseline({ status: 'defeated', held: 10 }),
        );
        expect(changes).toEqual([]);
        expect(fronts.factions[1]).toEqual({ status: 'defeated', held: 10 });
    });
});

describe('sector changes', () => {
    test('captured sectors come one by one', () => {
        const { changes } = detect(
            war163(row(1, 'active', 520)),
            baseline({ status: 'active', held: 3 }),
        );
        expect(changes).toEqual([
            { kind: 'sector_captured', enemy: 1, region: 4 },
            { kind: 'sector_captured', enemy: 1, region: 5 },
        ]);
    });

    test('lost sectors come one by one, the outer one first', () => {
        const { changes } = detect(
            war163(row(1, 'active', 320)),
            baseline({ status: 'active', held: 5 }),
        );
        expect(changes).toEqual([
            { kind: 'sector_lost', enemy: 1, region: 5 },
            { kind: 'sector_lost', enemy: 1, region: 4 },
        ]);
    });

    test('a defence with a region number far above the map gives no long list', () => {
        const { changes, fronts } = detect(
            war163(row(1, 'active', 480), [defend('active', 2_000_000)]),
            baseline({ status: 'active', held: 5 }),
        );
        expect(fronts.factions[1].held).toBeLessThanOrEqual(10);
        expect(changes.length).toBeLessThan(20);
    });

    test('a defence that starts and is won gives no sector change', () => {
        const during = detect(
            war163(row(1, 'active', 480), [defend('active')]),
            baseline({ status: 'active', held: 5 }),
        );
        expect(kinds(during.changes)).toEqual(['event_started']);

        const after = detect(
            war163(row(1, 'active', 500), [defend('success')]),
            during.fronts,
            [defend('active')],
        );
        expect(kinds(after.changes)).toEqual(['event_won']);
    });

    // The points come from the first HD1 call of a poll, the result from the second.
    test('a won defence with points from before its end loses no sector', () => {
        const won = [defend('success')];
        const first = detect(
            war163(row(1, 'active', 480), won),
            baseline({ status: 'active', held: 5 }),
            [defend('active')],
        );
        expect(kinds(first.changes)).toEqual(['event_won']);
        expect(
            detect(war163(row(1, 'active', 500), won), first.fronts, won).changes,
        ).toEqual([]);
    });

    test('an attack on a half-full front sector does not capture it', () => {
        const { changes } = detect(
            war163(row(1, 'active', 460), [defend('active')]),
            baseline({ status: 'active', held: 4 }),
        );
        expect(kinds(changes)).toEqual(['event_started']);
    });

    test('a lost defence loses the sector', () => {
        const { changes } = detect(
            war163(row(1, 'active', 400), [defend('fail')]),
            baseline({ status: 'active', held: 5 }),
            [defend('active')],
        );
        expect(changes.slice(1)).toEqual([{ kind: 'sector_lost', enemy: 1, region: 5 }]);
        expect(changes[0].kind).toBe('event_lost');
    });

    test('a chain of lost defences reports each sector once', () => {
        const first = [defend('fail', 5, 1), defend('active', 4, 2)];
        const one = detect(
            war163(row(1, 'active', 380), first),
            baseline({ status: 'active', held: 5 }),
            [defend('active', 5, 1)],
        );
        expect(one.changes).toContainEqual({ kind: 'sector_lost', enemy: 1, region: 5 });

        const two = detect(
            war163(row(1, 'active', 300), [defend('fail', 5, 1), defend('fail', 4, 2)]),
            one.fronts,
            first,
        );
        expect(two.changes.filter((c) => c.kind === 'sector_lost')).toEqual([
            { kind: 'sector_lost', enemy: 1, region: 4 },
        ]);
    });

    test('without the maximum of the points the sectors stay as they were', () => {
        const { changes, fronts } = detect(
            war163({ ...row(1, 'active', 350), points_max: undefined }),
            baseline({ status: 'active', held: 3 }),
        );
        expect(changes).toEqual([]);
        expect(fronts.factions[1].held).toBe(3);
    });

    test.each([
        ['without the maximum of the points', { points_max: undefined }, []],
        ['during a defence', {}, [defend('active')]],
    ])('a faction that joins %s captures nothing later', (_name, extra, events) => {
        const joined = detect(
            war163({ ...row(1, 'active', 480), ...extra }, events),
            baseline({ status: 'hidden', held: 0 }),
            events,
        );
        expect(kinds(joined.changes)).toEqual(['faction_joined']);
        expect(detect(war163(row(1, 'active', 500)), joined.fronts).changes).toEqual([]);
    });

    test('a siege of Super Earth does not move the sectors', () => {
        const { changes } = detect(
            war163(row(1, 'active', 0), [defend('active', 0)]),
            baseline({ status: 'active', held: 2 }),
        );
        expect(kinds(changes)).toEqual(['event_started']);
    });

    test('without a baseline, a running defence leaves the sectors unknown', () => {
        const during = detect(war163(row(1, 'active', 480), [defend('active')]), null);
        expect(during.fronts.factions[1].held).toBeNull();

        const after = detect(
            war163(row(1, 'active', 500), [defend('success')]),
            during.fronts,
            [defend('active')],
        );
        expect(kinds(after.changes)).toEqual(['event_won']);

        const next = detect(
            war163(row(1, 'active', 500), [defend('success')]),
            after.fronts,
            [defend('success')],
        );
        expect(next.changes).toEqual([]);
        expect(next.fronts.factions[1].held).toBe(5);
    });
});

describe('withoutRepeats', () => {
    test('drops the change that a stronger line already tells', () => {
        const fallen = { kind: 'faction_defeated', enemy: 2 };
        const lost = { kind: 'event_lost', event: defend('fail') };
        const other = { kind: 'sector_lost', enemy: 1, region: 4 };
        expect(
            withoutRepeats([
                fallen,
                { kind: 'event_won', event: capture(944, 2, 1, 1) },
                lost,
                { kind: 'sector_lost', enemy: 1, region: 5 },
                other,
            ]),
        ).toEqual([fallen, lost, other]);
    });

    test('keeps the change when the stronger line is filtered out', () => {
        const captured = { kind: 'event_won', event: capture(944, 2, 1, 1) };
        expect(withoutRepeats([captured])).toEqual([captured]);
    });
});

describe('startMarker', () => {
    const running = war163(row(1, 'active'));

    test.each([
        ['the war before the running one is won', [running, WAR_162], 162],
        [
            'the war before the running one is unclear',
            [running, { ...WAR_162, events: [] }],
            162,
        ],
        ['the newest war is won', [WAR_162, seedWar(161)], 162],
        // A database that missed war 162 can still import it later.
        ['the war before the running one is missing', [running, seedWar(161)], 162],
        ['there is no war', [], 0],
    ])('%s', (_, wars, expected) => {
        expect(startMarker(wars)).toBe(expected);
    });
});

describe('changeText', () => {
    test.each([
        [
            { kind: 'war_won', season: 162 },
            'War 162 is won',
            'All enemy factions are defeated. Super Earth prevails.',
        ],
        [{ kind: 'war_lost', season: 161 }, 'War 161 is lost', 'Super Earth has fallen.'],
        [
            { kind: 'war_started', season: 163 },
            'War 163 has begun',
            'Report for duty, Helldiver.',
        ],
        [
            { kind: 'faction_joined', enemy: 1 },
            'Cyborgs join the war',
            'A new front is open.',
        ],
        [
            { kind: 'faction_defeated', enemy: 2 },
            'The Illuminate are defeated',
            'Their homeworld is captured.',
        ],
        [
            { kind: 'sector_captured', enemy: 1, region: 3 },
            'Pictor Sector captured',
            'Cyborgs lose ground.',
        ],
        [
            { kind: 'sector_lost', enemy: 1, region: 3 },
            'Pictor Sector lost',
            'Cyborgs gain ground.',
        ],
        [
            { kind: 'event_started', event: defend('active', 3) },
            'Pictor Sector under attack',
            'Defend event started',
        ],
        [
            { kind: 'event_won', event: defend('success', 3) },
            'Pictor Sector defended',
            'Defend event won!',
        ],
        [
            { kind: 'event_lost', event: { ...defend('fail', 3), type: 'attack' } },
            'Pictor Sector held',
            'Attack event lost',
        ],
    ])('%o', (change, title, body) => {
        expect(changeText(change)).toEqual({ title, body });
    });

    test('an unknown kind has a neutral title', () => {
        const change = {
            kind: 'event_unknown',
            event: { ...defend('active'), season: 9 },
        };
        expect(changeText(change)).toEqual({
            title: 'Campaign Update',
            body: 'Season 9',
        });
    });
});
