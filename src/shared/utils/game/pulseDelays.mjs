/** One pulse cycle in seconds. Equals `--duration-pulse-fast` in layout.css. */
export const PULSE_CYCLE_S = 1.5;
/** Bugs, Cyborgs, Illuminate, Super Earth. */
const SLOTS = 4;
export const SUPER_EARTH_SLOT = 3;

/**
 * Offset of a slot in the pulse cycle, as a negative animation delay. Each enemy
 * has its own slot, so its offset does not depend on which other events run.
 *
 * @param {number} slot - Faction index 0-2, or `SUPER_EARTH_SLOT`.
 * @returns {number} Seconds
 */
export function pulseDelay(slot) {
    return -(slot * PULSE_CYCLE_S) / SLOTS;
}

/**
 * Offset for a card or a toast of one event: the same as its area on the map.
 *
 * @param {{ enemy: number, region: number }} event - Live event. Region 0 is Super Earth.
 * @returns {number} Seconds
 */
export function eventPulseDelay({ enemy, region }) {
    return pulseDelay(region === 0 ? SUPER_EARTH_SLOT : enemy);
}
