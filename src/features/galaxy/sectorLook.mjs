import { EVENT_STATUS, MAP_STATUS } from '@/shared/enums/events.mjs';

const CAPTURED = { fill: 'rgba(255, 224, 0, 0.33)', stroke: 'var(--color-primary)' };
const LOST = { fill: 'rgba(255, 255, 255, 0.06)', stroke: 'var(--color-ghost)' };
// Transparent, not `none`: an area without a fill gets no hover.
const ABSENT = {
    fill: 'rgba(255, 255, 255, 0)',
    stroke: 'var(--color-ghost)',
    dash: '3 9',
};
const CONTESTED = [
    { fill: 'var(--color-faction-bugs-fill)', stroke: 'var(--color-primary)' },
    { fill: 'var(--color-faction-cyborgs-fill)', stroke: 'var(--color-primary)' },
    { fill: 'var(--color-faction-illuminate-fill)', stroke: 'var(--color-primary)' },
    CAPTURED, // Super Earth is ours, also while it is attacked
];

/**
 * The red moment (50%) of the `map-pulse-red` animation in Map.css, for a still
 * picture. sectorLook.test.mjs fails when the two differ.
 */
export const EVENT_PEAK = {
    fill: 'rgba(255, 0, 0, 0.35)',
    stroke: 'var(--color-danger)',
    strokeWidth: 4,
};

/**
 * How one area of the galaxy looks. The page map and the social image both draw
 * this, so a new status gets its look here. A status without a case of its own
 * looks lost.
 *
 * @param {Record<number, Record<number, {status?: string, event?: string}>>} mapState - From computeMapState.
 * @param {number} faction - 0 Bugs, 1 Cyborgs, 2 Illuminate, 3 Super Earth
 * @param {number} sector - 1-11, or 0 for Super Earth
 * @returns {{name: 'captured'|'contested'|'lost'|'absent', hasEvent: boolean, fill: string, stroke: string, dash?: string}}
 *   Colours are CSS colours or design tokens (`var(--…)`). `dash` is an SVG dash pattern.
 */
export function sectorLook(mapState, faction, sector) {
    const { status, event } = mapState[faction]?.[sector] ?? {};
    const hasEvent = status === EVENT_STATUS.ACTIVE || event === EVENT_STATUS.ACTIVE;
    if (hasEvent || status === MAP_STATUS.IN_PROGRESS)
        return { name: 'contested', hasEvent, ...CONTESTED[faction] };
    if (status === MAP_STATUS.CAPTURED)
        return { name: 'captured', hasEvent, ...CAPTURED };
    if (status === MAP_STATUS.ABSENT) return { name: 'absent', hasEvent, ...ABSENT };
    return { name: 'lost', hasEvent, ...LOST };
}
