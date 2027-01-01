import { FACTION_SLUG_BY_ID } from '@/shared/enums/factions.mjs';
import {
    CAMPAIGN_STATUS,
    EVENT_STATUS,
    EVENT_TYPE,
    MAP_STATUS,
} from '@/shared/enums/events.mjs';
import { HOMEWORLD_REGION } from '@/shared/enums/worlds.mjs';
import { computeMapStateAtEvent } from '@/shared/utils/game/computeMapStateAtEvent.mjs';
import { isoTime } from '@/shared/utils/time.mjs';
import { warEvents, warRecord } from '../wars/warProjection.mjs';
import { eventKey } from '../wars/warTimeline.mjs';

/**
 * @typedef {import('@/shared/enums/events.mjs').Event} Event
 * @typedef {import('@/db/queries/getWars.mjs').Snapshot} Snapshot
 */

/**
 * @param {import('@/db/queries/getWars.mjs').WarRow} war - The war that ran at that moment.
 * @param {{ before: Snapshot, after?: Snapshot }} around - The stored moments around it.
 * @param {number | null} at - The moment, or null for the last one that is known.
 * @param {number} current - Number of the newest war.
 * @returns {object} The data of `GET /api/h1/map`.
 */
export function projectMap(war, { before, after }, at, current) {
    const record = warRecord(war, current);
    const end = record.end ?? war.ended;
    const time = at ?? Math.max(before.time, end);
    const events = warEvents(record, end);
    const map = computeMapStateAtEvent(
        { start_time: time },
        {
            events,
            snapshots: after ? [before, after] : [before],
            points_max: { points: war.points_max },
            war_start: war.started,
        },
    );

    const active = events.filter((e) => e.start_time <= time && e.end_time > time);
    /** @param {Event | undefined} event - Battle, if one runs. */
    const idOf = (event) => (event ? eventKey(event) : null);

    /** @param {number} enemy - Faction id. */
    const front = (enemy) => {
        const sectors = Object.entries(map[enemy]).map(([key, region]) => {
            const sector = Number(key);
            const event = active.find((e) => e.enemy === enemy && e.region === sector);
            const attacked = sector === HOMEWORLD_REGION && event !== undefined;
            // The stored points of an attack are its last ones, so they say nothing about a
            // moment before the last snapshot.
            const known = !attacked || (event.status === EVENT_STATUS.ACTIVE && !after);
            return {
                sector,
                name: region.region,
                capital: region.capital,
                status: attacked ? MAP_STATUS.IN_PROGRESS : region.status,
                percent: known ? Math.round(region.percent * 100) / 100 : null,
                eventId: idOf(event),
            };
        });
        const homeworld = map[enemy][HOMEWORLD_REGION].status;
        const hidden = homeworld === MAP_STATUS.ABSENT;
        return {
            status:
                hidden ? CAMPAIGN_STATUS.HIDDEN
                : homeworld === MAP_STATUS.CAPTURED ? CAMPAIGN_STATUS.DEFEATED
                : CAMPAIGN_STATUS.ACTIVE,
            sectorsHeld:
                hidden ? null : (
                    sectors.filter(
                        (s) =>
                            s.sector < HOMEWORLD_REGION &&
                            s.status === MAP_STATUS.CAPTURED,
                    ).length
                ),
            sectors,
        };
    };

    const lastDefend = events.findLast(
        (e) => e.type === EVENT_TYPE.DEFEND && e.region === 0,
    );
    // A defeat without a faction is a war that ended in another way.
    const fallen =
        record.outcome === 'defeat' &&
        record.faction !== null &&
        lastDefend.end_time <= time;
    return {
        war: war.season,
        at: isoTime(time),
        basedOn: {
            before: isoTime(before.time),
            after: after ? isoTime(after.time) : null,
        },
        fronts: Object.fromEntries(
            [0, 1, 2].map((enemy) => [FACTION_SLUG_BY_ID[enemy], front(enemy)]),
        ),
        superEarth: {
            status: fallen ? MAP_STATUS.LOST : MAP_STATUS.CAPTURED,
            eventId: idOf(active.find((e) => e.region === 0)),
        },
    };
}
