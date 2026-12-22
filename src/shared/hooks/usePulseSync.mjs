import { useEffect } from 'react';

const PULSES = new Set(['map-pulse-red', 'action-flash']);

/** Give every pulse on the page the same start moment. */
function syncPulses() {
    for (const animation of document.getAnimations?.() ?? []) {
        const { animationName } = /** @type {CSSAnimation} */ (animation);
        if (PULSES.has(animationName)) animation.startTime = 0;
    }
}

/**
 * Keep all pulses in one cycle. A CSS animation counts from the moment its element
 * appears, so without this `--pulse-delay` separates only the pulses that started
 * together. Mount it once for the page.
 */
export function usePulseSync() {
    useEffect(() => {
        syncPulses(); // pulses of the server HTML started before hydration
        /** @param {AnimationEvent} e - Bubbles from any element. */
        const onStart = (e) => {
            if (PULSES.has(e.animationName)) syncPulses();
        };
        document.addEventListener('animationstart', onStart);
        return () => document.removeEventListener('animationstart', onStart);
    }, []);
}
