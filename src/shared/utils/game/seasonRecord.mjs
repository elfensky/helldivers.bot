import { EVENT_TYPE, EVENT_STATUS, CAMPAIGN_STATUS } from '@/shared/enums/events.mjs';
import { isCapture } from '@/shared/utils/game/eventFilters.mjs';
import { getWarOutcome } from '@/shared/utils/game/getWarOutcome.mjs';

const HOMEWORLD_SHARE = 1 / 11;

/**
 * Conquest share of one faction, 0-100. Ten sectors fill 90.9%, the homeworld the rest.
 *
 * @param {{ points: number, status: string } | null | undefined} row - One snapshot slot.
 * @param {number} max - The faction's points_max.
 * @returns {number | null} null while the faction is hidden or missing.
 */
export function conquestShare(row, max) {
    if (!row || row.status === CAMPAIGN_STATUS.HIDDEN) return null;
    if (row.status === CAMPAIGN_STATUS.DEFEATED) return 100;
    if (!(max > 0)) return 0;
    return Math.round((row.points / max) * (1 - HOMEWORLD_SHARE) * 1000) / 10;
}

/**
 * The one answer to "how did this war go". Every archive reader takes its numbers from here.
 *
 * @param {object | null | undefined} data - getCampaign shape.
 * @param {{ isCurrent?: boolean }} [opts] - isCurrent: no later season exists yet.
 * @returns {{
 *   outcome: 'victory'|'defeat'|'running'|null,
 *   faction: number|null,
 *   end: number|null,
 *   durationSec: number,
 *   conquest: Array<number|null>,
 *   peakPlayers: {[key: string]: number}|null,
 *   events: object[],
 *   snapshots: object[],
 * }} `end` is the last known time while the war runs. `events` and `snapshots` are the input
 *   with two source errors removed: an unfinished attack reads as failed, and nothing
 *   follows the snapshot that closed a won war.
 */
export function seasonRecord(data, { isCurrent = false } = {}) {
    const events = (data?.events ?? []).map((e) =>
        (
            e.type === EVENT_TYPE.ATTACK &&
            e.status === EVENT_STATUS.SUCCESS &&
            !isCapture(e)
        ) ?
            { ...e, status: EVENT_STATUS.FAIL }
        :   e,
    );
    const all = data?.snapshots ?? [];
    const won = all.findIndex(
        (s) =>
            s.data?.length === 3 &&
            s.data.every((f) => f?.status === CAMPAIGN_STATUS.DEFEATED),
    );
    // A poll can store one 'active' row after the closing snapshot (season 162).
    const snapshots = won === -1 ? all : all.slice(0, won + 1);
    const last = snapshots[snapshots.length - 1];
    const result = getWarOutcome(data, { isCurrent });
    const lastBattle = events.reduce((m, e) => Math.max(m, e.end_time ?? 0), 0);
    const end = last?.time ?? (lastBattle || null);
    const start = data?.war_start ?? null;
    const series = data?.playerTimeseries ?? [];
    const peak = (key) => series.reduce((m, p) => Math.max(m, p[key]), 0);

    return {
        outcome: result?.outcome ?? null,
        faction: result?.faction ?? null,
        end,
        durationSec: start != null && end != null ? end - start : 0,
        conquest: [0, 1, 2].map((i) =>
            conquestShare(last?.data?.[i], data?.points_max?.points?.[i] ?? 0),
        ),
        peakPlayers:
            series.length ?
                {
                    global: peak('total'),
                    bugs: peak('bugs'),
                    cyborgs: peak('cyborgs'),
                    illuminate: peak('illuminate'),
                }
            :   null,
        events,
        snapshots,
    };
}
