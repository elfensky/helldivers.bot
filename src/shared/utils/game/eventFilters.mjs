import { EVENT_STATUS, EVENT_TYPE } from '@/shared/enums/events.mjs';

/**
 * Whether an attack took the homeworld. HD1 also closes an attack that still runs when the
 * war ends as 'success' (seasons 107 and 159), so its bar must be full too.
 *
 * @param {{ type: string, status: string, points?: number, points_max?: number }} event - Season event.
 * @returns {boolean}
 */
export function isCapture(event) {
    return (
        event.type === EVENT_TYPE.ATTACK &&
        event.status === EVENT_STATUS.SUCCESS &&
        !(Number(event.points) < Number(event.points_max))
    );
}

/**
 * @param {Array<{start_time: number}>} events - Events to sort
 * @returns {Array<{start_time: number}>}
 */
export function sortEventsByRecent(events) {
    return [...(events ?? [])].sort((a, b) => b.start_time - a.start_time);
}

/**
 * @param {Array<{status: string}>} events - Events to tally
 * @returns {{ wins: number, losses: number }}
 */
export function countOutcomes(events) {
    let wins = 0;
    let losses = 0;
    for (const e of events) {
        if (e.status === EVENT_STATUS.SUCCESS) wins++;
        else if (e.status === EVENT_STATUS.FAIL) losses++;
    }
    return { wins, losses };
}
