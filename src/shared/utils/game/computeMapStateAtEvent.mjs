import { computeMapState } from '@/shared/utils/game/computeMapState.mjs';
import { SECONDS_PER_DAY } from '@/shared/utils/game/warClock.mjs';
import {
    CAMPAIGN_STATUS,
    EVENT_STATUS,
    EVENT_TYPE,
    MAP_STATUS,
} from '@/shared/enums/events.mjs';
import { SECTOR_COUNT } from '@/shared/enums/worlds.mjs';

const HIDDEN_STATES = [
    {
        enemy: 0,
        points: 0,
        points_taken: 0,
        points_max: 1,
        status: CAMPAIGN_STATUS.HIDDEN,
    },
    {
        enemy: 1,
        points: 0,
        points_taken: 0,
        points_max: 1,
        status: CAMPAIGN_STATUS.HIDDEN,
    },
    {
        enemy: 2,
        points: 0,
        points_taken: 0,
        points_max: 1,
        status: CAMPAIGN_STATUS.HIDDEN,
    },
];

/**
 * When a faction that is hidden in one snapshot and present in the next one joined.
 *
 * Factions join 24 h and 48 h into a war. The snapshots say which faction, the clock says
 * when. Do not use `introduction_order` here: it swaps the second and the third faction in
 * 38 of the 160 wars where the snapshots show the order.
 *
 * The snapshot that hides the faction can itself be on a day border, so the next border counts.
 *
 * @param {number} baseTime - Time of the snapshot that hides the faction.
 * @param {number} warStart - Start of the war.
 * @returns {number} unix seconds
 */
const joinTime = (baseTime, warStart) =>
    warStart +
    (Math.floor((baseTime - warStart) / SECONDS_PER_DAY) + 1) * SECONDS_PER_DAY;

/**
 * Move the campaign of one faction from a snapshot to a later moment.
 *
 * Rules of the game, measured on wars 157-163:
 * - a failed defend or assault costs one sector;
 * - an assault needs all ten sectors, and a won assault defeats the faction;
 * - the sector under attack is always the front.
 *
 * Between two snapshots the gain is a straight line, so a faction within about 0.04 sector
 * of a sector border can be drawn on the wrong side of it.
 *
 * @param {number} enemy - Faction id.
 * @param {number} time - Moment to reconstruct.
 * @param {{ time: number, data: Array }} base - Snapshot at or before `time`.
 * @param {{ time: number, data: Array } | undefined} next - Snapshot after `base`, if any.
 * @param {object} data - Season payload of `getCampaign`.
 * @returns {{ enemy: number, points: number, points_max: number, status: string }} faction
 *   state for `computeMapState`
 */
function replayFaction(enemy, time, base, next, data) {
    const from = base.data[enemy];
    const to = next?.data[enemy];
    const pointsMax = data.points_max?.points?.[enemy] ?? from.points_max ?? 1;
    const sector = pointsMax / SECTOR_COUNT;
    const events = (data.events ?? [])
        .filter(
            (e) => e.enemy === enemy && e.start_time <= time && e.end_time > base.time,
        )
        .sort((a, b) => a.start_time - b.start_time);

    let { points, status } = from;
    let clock = base.time;

    if (status === CAMPAIGN_STATUS.HIDDEN && to && to.status !== CAMPAIGN_STATUS.HIDDEN) {
        const joined = joinTime(base.time, data.war_start ?? data.snapshots[0].time);
        if (joined <= time) {
            status = CAMPAIGN_STATUS.ACTIVE;
            clock = joined;
        }
    }

    const pointsPerSecond =
        to ? (to.points_taken - from.points_taken) / (next.time - clock) : 0;
    const gainUntil = (end) => {
        points = Math.min(pointsMax, points + pointsPerSecond * (end - clock));
        clock = end;
    };

    for (const event of events) {
        gainUntil(Math.max(clock, event.start_time));
        status = CAMPAIGN_STATUS.ACTIVE;
        const isRunning = event.end_time > time;
        if (event.type === EVENT_TYPE.ATTACK) {
            points = pointsMax;
        } else if (event.region > 0) {
            if (isRunning) gainUntil(time);
            // One point inside the sector, so that rounding cannot move it across a border.
            const border = event.region * sector;
            points = Math.min(border - 1, Math.max(border - sector + 1, points));
        }
        if (isRunning) return { enemy, points, points_max: pointsMax, status };

        gainUntil(event.end_time);
        if (event.status === EVENT_STATUS.FAIL) points = Math.max(0, points - sector);
        // Not for an attack without a result: its deadline can pass before the next poll.
        else if (
            event.type === EVENT_TYPE.ATTACK &&
            event.status === EVENT_STATUS.SUCCESS
        )
            status = CAMPAIGN_STATUS.DEFEATED;
    }
    gainUntil(time);
    return { enemy, points, points_max: pointsMax, status };
}

/**
 * Reconstruct the map at the start of an event.
 *
 *   snapshot ──── finished events ──── selected event
 *   (base)        (move the score)     (drawn as active)
 *
 * The replay moves the campaign score of each faction from the last snapshot to the
 * selected moment. `computeMapState` then draws that score one time, together with the
 * events that run at that moment. The map shows the start of the event, so it can differ
 * from the first snapshot after it.
 *
 * A faction that has not joined at that moment is `absent`. Only this map says so: the live
 * map draws such a faction as `lost` (#469).
 *
 * Used by `ArchiveMap` (war archive) and `HomeClient` (event log on the homepage).
 *
 * @param {{ start_time: number } | null} selectedEvent - Event to show.
 * @param {object} data - Season payload of `getCampaign`; its snapshots are sorted by time.
 * @returns {object} map state from `computeMapState`
 */
export function computeMapStateAtEvent(selectedEvent, data) {
    // Before every snapshot when nothing is selected.
    const time = selectedEvent?.start_time ?? -Infinity;
    const snapshots = data?.snapshots ?? [];
    const events = data?.events ?? [];

    const past = snapshots.filter((s) => s.time <= time);
    if (!past.length) return computeMapState(HIDDEN_STATES, []);

    const base = past.at(-1);
    const next = snapshots[past.length];

    const factions = [0, 1, 2].map((enemy) =>
        replayFaction(enemy, time, base, next, data),
    );
    const map = computeMapState(
        factions,
        events
            .filter((e) => e.start_time <= time && e.end_time > time)
            .map((e) => ({ ...e, status: EVENT_STATUS.ACTIVE })),
    );
    for (const { enemy, status } of factions) {
        if (status !== CAMPAIGN_STATUS.HIDDEN) continue;
        for (const region of Object.values(map[enemy])) region.status = MAP_STATUS.ABSENT;
    }
    return map;
}
