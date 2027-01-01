import { FACTION_SLUG_BY_ID } from '@/shared/enums/factions.mjs';
import { EVENT_STATUS, EVENT_TYPE } from '@/shared/enums/events.mjs';
import { SECTOR_COUNT } from '@/shared/enums/worlds.mjs';
import { isoTime } from '@/shared/utils/time.mjs';
import { detectWarChanges } from '@/update/warChanges.mjs';

/** @typedef {import('@/shared/enums/events.mjs').Event} Event */

/**
 * @param {{ type: string, event_id: number }} event - Attacks and defends count apart, so the
 *   number alone is not unique.
 * @returns {string} Id of the event in the API.
 */
export const eventKey = (event) => `${event.type}-${event.event_id}`;

/**
 * Whether the end of a battle explains a change of its front.
 *
 * @param {Event} event - Battle that ended just before the change.
 * @param {import('@/update/warChanges.mjs').WarChange} change - Change of the same faction.
 * @returns {boolean}
 */
function explains(event, change) {
    if (event.status === EVENT_STATUS.ACTIVE) return false;
    const isAttack = event.type === EVENT_TYPE.ATTACK;
    const isWon = event.status === EVENT_STATUS.SUCCESS;
    if (change.kind === 'faction_defeated') return isAttack && isWon;
    if (change.kind !== 'sector_lost') return false;
    // A failed attack on the homeworld costs the last sector. An enemy attack takes points at
    // once, so its sector can be lost also when the defend is won.
    return isAttack ?
            !isWon && change.region === SECTOR_COUNT
        :   event.region === change.region;
}

/**
 * All that happened in a war, oldest first.
 *
 * Battles have exact times. The sectors and the factions come from a replay of the snapshots
 * through the detector of the notifications, so the API and the notifications tell one story.
 * A change that a battle explains gets the time of that battle. Every other change gets the
 * time of the snapshot that shows it, with the seconds since the snapshot before.
 *
 * @param {object} war - One war.
 * @param {number} war.season - War number.
 * @param {number[]} war.pointsMax - Points of the ten sectors, indexed by enemy id.
 * @param {Array<{ time: number, data: Array<{ points: number, status: string }> }>} war.snapshots - Oldest first.
 * @param {any[]} war.events - Battles with their final status. None ends after a closed war.
 * @param {string | null} war.outcome - From `seasonRecord`.
 * @param {number} war.end - End of the war, or the last snapshot while it runs.
 * @returns {object[]}
 */
export function warTimeline({ season, pointsMax, snapshots, events, outcome, end }) {
    /** @type {Array<{ at: number, type: string } & Record<string, unknown>>} */
    const entries = [];
    /** @param {Event} e - Battle. */
    const place = (e) => ({ faction: FACTION_SLUG_BY_ID[e.enemy], sector: e.region });

    // The order of these blocks is the order of entries with the same time.
    if (snapshots.length > 0)
        entries.push({ at: snapshots[0].time, type: 'war_started' });
    for (const e of events)
        if (e.status !== EVENT_STATUS.ACTIVE)
            entries.push({
                at: e.end_time,
                type: e.status === EVENT_STATUS.SUCCESS ? 'event_won' : 'event_lost',
                ...place(e),
                eventId: eventKey(e),
            });

    /** @type {{ events: any[], fronts: any } | null} */
    let baseline = null;
    snapshots.forEach(({ time, data }, i) => {
        const before = snapshots[i - 1]?.time ?? time;
        // Only a battle that touches this step can move a front. Super Earth is not on a
        // front: with its battle, the detector would hide the loss of sector 1 until the end.
        const near = events.filter(
            (e) => e.region > 0 && e.start_time <= time && e.end_time > before,
        );
        const result = detectWarChanges({
            prevEvents: baseline?.events ?? null,
            prevFronts: baseline?.fronts ?? null,
            wars: [
                {
                    season,
                    status: data.map((f, enemy) => ({
                        ...f,
                        enemy,
                        points_max: pointsMax[enemy] ?? 0,
                    })),
                    events: near.map((e) =>
                        e.end_time > time ? { ...e, status: EVENT_STATUS.ACTIVE } : e,
                    ),
                },
            ],
        });
        baseline = result;
        // The detector waits one snapshot with the changes of a front whose defend it saw
        // running and won. They can then be older than the snapshot before.
        const older = snapshots[i - 2]?.time ?? before;
        /** @param {number} enemy - Faction id. */
        const windowStart = (enemy) =>
            (
                events.some(
                    (e) =>
                        e.type === EVENT_TYPE.DEFEND &&
                        e.enemy === enemy &&
                        e.region > 0 &&
                        e.status === EVENT_STATUS.SUCCESS &&
                        e.start_time <= older &&
                        e.end_time > older &&
                        e.end_time <= before,
                )
            ) ?
                older
            :   before;
        /** @type {Record<number, number>} */
        const latest = {};
        // Backwards: a sector falls before the one behind it, so a cause also limits the time
        // of the losses before it.
        const step = result.changes.toReversed().flatMap((change) => {
            if (!('enemy' in change) || change.kind.startsWith('war_')) return [];
            const enemy = /** @type {number} */ (change.enemy);
            const since = windowStart(enemy);
            const until = latest[enemy] ?? time;
            const cause = events.findLast(
                (e) =>
                    e.enemy === enemy &&
                    e.end_time > since &&
                    e.end_time <= until &&
                    explains(e, change),
            );
            const at = cause?.end_time ?? until;
            latest[enemy] = at;
            return {
                at,
                type: change.kind,
                faction: FACTION_SLUG_BY_ID[enemy],
                ...('region' in change ? { sector: change.region } : {}),
                accuracySeconds: cause ? 0 : at - since,
                eventId: cause ? eventKey(cause) : null,
            };
        });
        entries.push(...step.toReversed());
    });

    for (const e of events)
        entries.push({
            at: e.start_time,
            type: 'event_started',
            ...place(e),
            eventId: eventKey(e),
        });
    if (outcome === 'victory' || outcome === 'defeat')
        entries.push({ at: end, type: outcome === 'victory' ? 'war_won' : 'war_lost' });

    return entries
        .sort((a, b) => a.at - b.at)
        .map(({ at, ...entry }) => ({ time: isoTime(at), ...entry }));
}
