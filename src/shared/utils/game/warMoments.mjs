import { EVENT_STATUS, EVENT_TYPE } from '@/shared/enums/events.mjs';
import { isCapture } from '@/shared/utils/game/eventFilters.mjs';
import { findAllCascades } from '@/shared/utils/game/seasonAnalytics.mjs';

/**
 * When each faction entered the war: its first non-hidden snapshot, or its first battle
 * when that came sooner (old seasons hold one snapshot per day).
 *
 * `introduction_order` is HD1's 0-based reveal slot: 0 started the war, 255 = never came.
 *
 * @param {object | null | undefined} data - getCampaign shape.
 * @returns {Array<{ kind: 'arrival', time: number, enemy: number, isWarStart: boolean }>}
 *   Oldest first.
 */
export function arrivals(data) {
    const order = data?.introduction_order?.order;
    if (!Array.isArray(order) || !Array.isArray(data?.status)) return [];
    return order
        .flatMap((slot, enemy) => {
            const seen = data.status.find((r) => r?.enemy === enemy)?.first_seen;
            if (slot == null || slot >= 255 || seen == null) return [];
            const time = (data.events ?? []).reduce(
                (t, e) => (e.enemy === enemy ? Math.min(t, e.start_time ?? t) : t),
                seen,
            );
            const kind = /** @type {const} */ ('arrival');
            return [{ kind, time, enemy, isWarStart: slot === 0 }];
        })
        .sort((a, b) => a.time - b.time);
}

/**
 * Every moment of the war once, oldest first, at the time it became true: a result when its
 * battle was decided, a cascade when its last region fell, the first assault when it began.
 * A battle that still runs has no result, so it is not in the list.
 *
 * @param {object} data - getCampaign shape.
 * @param {number} end - Unix-seconds end of the war (seasonRecord). A battle can be scheduled
 *   past it, so no moment is later than this.
 * @returns {Array<{ kind: 'arrival'|'assault'|'cascade'|'result', time: number, enemy: number, event?: import('@/shared/enums/events.mjs').Event, cascade?: ReturnType<typeof findAllCascades>[number], isFirstCapture?: boolean, isWarStart?: boolean }>}
 */
export function warMoments(data, end) {
    const events = [...(data?.events ?? [])].sort(
        (a, b) => (a.start_time ?? 0) - (b.start_time ?? 0),
    );
    const cascades = findAllCascades(events);
    const folded = new Set(cascades.flatMap((c) => c.events));
    const firstAssault = events.find((e) => e.type === EVENT_TYPE.ATTACK);
    const [firstCapture] = events
        .filter(isCapture)
        .sort((a, b) => a.end_time - b.end_time);

    /** @type {ReturnType<typeof warMoments>} */
    const moments = [
        ...arrivals(data),
        ...cascades.map((cascade) => ({
            kind: /** @type {const} */ ('cascade'),
            time: cascade.endTime,
            enemy: cascade.factionIndex,
            cascade,
        })),
        // Before the results, so that a tie at `end` still reads assault first.
        ...events
            .filter((e) => e === firstAssault)
            .map(({ start_time: time, enemy }) => ({
                kind: /** @type {const} */ ('assault'),
                time,
                enemy,
            })),
        ...events
            .filter((e) => !folded.has(e) && e.status !== EVENT_STATUS.ACTIVE)
            .map((event) => ({
                kind: /** @type {const} */ ('result'),
                time: event.end_time,
                enemy: event.enemy,
                event,
                isFirstCapture: event === firstCapture,
            })),
    ];
    return moments
        .map((m) => ({ ...m, time: Math.min(m.time, end) }))
        .sort((a, b) => a.time - b.time);
}
