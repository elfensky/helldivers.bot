import { readFileSync } from 'node:fs';
import { WarMapSchema } from '@/shared/utils/api/openapiRegistry.mjs';
import { projectMap } from './mapProjection.mjs';

const CURRENT = 163;
const seconds = (iso) => Date.parse(iso) / 1000;

/** The map of a seed war, from the same two snapshots that the query finds. */
function mapOf(season, at) {
    const file = `prisma/seed/seasons/season-${String(season).padStart(3, '0')}.json`;
    const seed = JSON.parse(readFileSync(file, 'utf8'));
    const snapshots = seed.snapshots.map((s) => ({
        time: s.time,
        data: JSON.parse(s.data),
    }));
    const war = {
        season,
        points_max: seed.points_max,
        started: snapshots[0].time,
        ended: snapshots.at(-1).time,
        won:
            snapshots.find((s) => s.data.every((f) => f.status === 'defeated'))?.time ??
            null,
        events: [
            ...seed.defend_events.map((e) => ({ ...e, type: 'defend' })),
            ...seed.attack_events.map((e) => ({ ...e, type: 'attack', region: 11 })),
        ].sort((a, b) => a.start_time - b.start_time),
    };
    const time = at ?? Infinity;
    const data = projectMap(
        war,
        {
            before: snapshots.findLast((s) => s.time <= time),
            after: snapshots.find((s) => s.time > time),
        },
        at,
        CURRENT,
    );
    // parse() drops what the schema does not name, so equal means that both agree.
    expect(WarMapSchema.parse(data)).toEqual(data);
    return { data, war };
}
/** One letter for each sector, `*` for a battle. */
const draw = ({ sectors }) =>
    sectors.map((s) => (s.eventId ? '*' : s.status[0].toUpperCase())).join('');

describe('projectMap', () => {
    test('a moment in which a defend starts (war 157)', () => {
        const { war } = mapOf(157, null);
        const event = war.events.find((e) => e.event_id === 4938);
        const { data } = mapOf(157, event.start_time);
        // The same rows as in computeMapStateAtEvent.test.mjs, read from production.
        expect(draw(data.fronts.bugs)).toBe('CCCCILLLLLL');
        expect(draw(data.fronts.cyborgs)).toBe('CCC*LLLLLLL');
        expect(data.fronts.cyborgs).toMatchObject({ status: 'active', sectorsHeld: 3 });
        expect(data.fronts.cyborgs.sectors[3]).toMatchObject({
            sector: 4,
            status: 'in_progress',
            eventId: 'defend-4938',
        });
        expect(seconds(data.basedOn.before)).toBeLessThanOrEqual(event.start_time);
        expect(seconds(data.basedOn.after)).toBeGreaterThan(event.start_time);
        expect(data.superEarth).toEqual({ status: 'captured', eventId: null });
    });

    test('a faction that is not in the war yet', () => {
        const { war } = mapOf(162, null);
        const { bugs, cyborgs, illuminate } = mapOf(162, war.started).data.fronts;
        const hidden = [bugs, cyborgs, illuminate].filter((f) => f.status === 'hidden');
        expect(hidden).toHaveLength(2);
        expect(hidden[0]).toMatchObject({ sectorsHeld: null });
        expect(hidden[0].sectors[0].status).toBe('absent');
    });

    test('an attack on a homeworld does not show its last points as points of that moment', () => {
        const { war } = mapOf(159, null);
        const attack = war.events.find((e) => e.type === 'attack');
        const { data } = mapOf(159, attack.start_time + 60);
        const front = Object.values(data.fronts)[attack.enemy];
        expect(front.sectorsHeld).toBe(10);
        expect(front.sectors[10]).toMatchObject({
            sector: 11,
            status: 'in_progress',
            percent: null,
            eventId: `attack-${attack.event_id}`,
        });
    });

    test('the end of a won war, and a moment after it', () => {
        const { data, war } = mapOf(162, null);
        expect(data.at).toBe('2026-12-14T13:14:01Z');
        for (const front of Object.values(data.fronts))
            expect(front).toMatchObject({ status: 'defeated', sectorsHeld: 10 });
        expect(mapOf(162, war.ended + 30).data.fronts).toEqual(data.fronts);
    });

    // 107 and 159 have an attack with an end time after the war.
    test.each([107, 159, 161])('a lost war ends without battles (war %i)', (season) => {
        const { data, war } = mapOf(season, null);
        expect(data.superEarth).toEqual({ status: 'lost', eventId: null });
        expect(JSON.stringify(data.fronts)).not.toMatch(/"eventId":"/);

        const last = war.events.findLast((e) => e.type === 'defend' && e.region === 0);
        expect(mapOf(season, last.start_time).data.superEarth).toEqual({
            status: 'captured',
            eventId: `defend-${last.event_id}`,
        });
    });
});
