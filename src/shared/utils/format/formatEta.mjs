/**
 * @param {number} h hours
 * @returns {string} whole days at >=48h ("5d"), whole hours at >=1h, whole
 *   minutes below ("40m")
 */
export function formatEtaHours(h) {
    const clamped = Math.max(0, h);
    if (clamped < 1) return `${Math.round(clamped * 60)}m`;
    if (clamped < 48) return `${Math.round(clamped)}h`;
    return `${Math.round(clamped / 24)}d`;
}

/**
 * Range with the unit written once when both bounds share it: `4-16h`,
 * `30-55m` — and per-bound only when mixed: `30m-2h`.
 *
 * @param {number} lo hours
 * @param {number} hi hours
 * @returns {string}
 */
export function formatEtaRange(lo, hi) {
    const a = formatEtaHours(lo);
    const b = formatEtaHours(hi);
    return a.slice(-1) === b.slice(-1) ? `${a.slice(0, -1)}-${b}` : `${a}-${b}`;
}
