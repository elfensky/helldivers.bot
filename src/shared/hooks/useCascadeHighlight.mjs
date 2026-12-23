import { useCallback, useEffect, useRef, useState } from 'react';
import { eventKey } from '@/shared/utils/game/eventKey.mjs';
import { findCascadeByEventKey } from '@/shared/utils/game/findCascadeByEventKey.mjs';

// Scroll events within this window (ms) after a pin are ignored, so the
// programmatic smooth-scroll and macOS inertial fling don't dismiss the
// highlight before the user can see it.
const DISMISS_GRACE_MS = 700;

/**
 * Cascade deep-link highlight for the archives event log.
 *
 * Clicking a cascade card (same page) or landing on `/archives#<eventKey>`
 * (direct / external / back-forward) pins a persistent highlight across every
 * event in that cascade and shows the linked event: a card links to the last
 * event of its cascade. The highlight clears, and the map follows the scroll
 * position again, when the user scrolls away.
 *
 * @param {Array<object>} cascades - Cascades for the current season (each has `events`).
 * @param {(key: string) => void} showEvent - Stable. Puts an event on the map and scrolls to its card.
 * @param {() => void} release - Stable. Gives the map back to the scroll position.
 * @returns {{ highlightedKeys: Set<string> | null, pinCascade: (cascade: object, key?: string) => void }}
 */
export function useCascadeHighlight(cascades, showEvent, release) {
    const [highlightedKeys, setHighlightedKeys] = useState(
        /** @type {Set<string> | null} */ (null),
    );
    // Hash listeners are registered once; read cascades through a ref so they
    // always see the latest season's data without re-subscribing each render.
    const cascadesRef = useRef(cascades);
    cascadesRef.current = cascades;
    // Cleanup for the currently-armed scroll-away listener (one at a time).
    const dismissCleanupRef = useRef(/** @type {null | (() => void)} */ (null));

    const pinCascade = useCallback(
        (
            /** @type {{ events: object[] }} */ cascade,
            /** @type {string | undefined} */ key,
        ) => {
            if (!cascade?.events?.length) return;
            const keys = new Set(cascade.events.map(eventKey));
            setHighlightedKeys(keys);

            // Reflect the cascade in the URL (shareable, enables back/forward
            // rehydrate) without triggering Next's router scroll or a
            // hashchange — pinCascade owns the scroll below. replaceState does
            // not fire hashchange/popstate, so this does not re-enter.
            const anchor = key ?? eventKey(cascade.events[cascade.events.length - 1]);
            window.history.replaceState(null, '', '#' + anchor);

            showEvent(anchor);

            // Arm a self-removing scroll-away dismiss; ignore scroll during the
            // grace window so the programmatic/inertial scroll doesn't clear it.
            dismissCleanupRef.current?.();
            const armedAt = Date.now() + DISMISS_GRACE_MS;
            const listeners = new AbortController();
            const options = { passive: true, signal: listeners.signal };
            const cleanup = () => {
                listeners.abort();
                dismissCleanupRef.current = null;
            };
            const dismiss = () => {
                if (Date.now() < armedAt) return;
                setHighlightedKeys(null);
                release();
                cleanup();
            };
            window.addEventListener('wheel', dismiss, options);
            window.addEventListener('touchmove', dismiss, options);
            // A key or a scrollbar drag counts only when the page then scrolls:
            // a click or a shortcut alone must not clear the highlight.
            let pressed = false;
            const onPress = () => {
                pressed = true;
            };
            window.addEventListener('keydown', onPress, options);
            window.addEventListener('pointerdown', onPress, options);
            window.addEventListener('scroll', () => pressed && dismiss(), options);
            dismissCleanupRef.current = cleanup;
        },
        [showEvent, release],
    );

    useEffect(() => {
        const resolveHash = () => {
            const key = window.location.hash.slice(1);
            if (!key) return;
            const cascade = findCascadeByEventKey(cascadesRef.current, key);
            if (cascade) pinCascade(cascade, key);
        };
        resolveHash(); // direct / external / reload with a hash already present
        window.addEventListener('hashchange', resolveHash);
        window.addEventListener('popstate', resolveHash);
        return () => {
            window.removeEventListener('hashchange', resolveHash);
            window.removeEventListener('popstate', resolveHash);
            dismissCleanupRef.current?.();
        };
    }, [pinCascade]);

    return { highlightedKeys, pinCascade };
}
