/**
 * Whether the visitor's system asks for less motion. False on the server and
 * in environments without `matchMedia` (jsdom).
 *
 * @returns {boolean}
 */
export function prefersReducedMotion() {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
