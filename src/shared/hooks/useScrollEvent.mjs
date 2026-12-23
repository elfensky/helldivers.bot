import { useState, useRef, useEffect, useCallback } from 'react';
import { eventKey } from '@/shared/utils/game/eventKey.mjs';
import { prefersReducedMotion } from '@/shared/utils/prefersReducedMotion.mjs';

/** Height of the fixed header in px. */
export const headerHeightPx = () => document.getElementById('header')?.offsetHeight ?? 80;

/**
 * Viewport y of the line that selects a card, at a given scroll position.
 *
 * @param {number} scrollY - Page scroll position in px.
 * @returns {number}
 */
function selectionLine(scrollY) {
    const headerHeight = headerHeightPx();
    const visibleHeight = window.innerHeight - headerHeight;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const bottomProximity = Math.max(
        0,
        Math.min(1, 1 - (maxScroll - scrollY) / visibleHeight),
    );
    // Mobile (<lg) uses a lower anchor (75% → 90%) so the selected
    // card stays below a pinned map's drop-shadow halo. Desktop
    // keeps the upper-third anchor (38% → 62%).
    const isMobile = window.innerWidth < 1024;
    const topAnchor = isMobile ? 0.75 : 0.38;
    const driftRange = isMobile ? 0.15 : 0.24;
    return headerHeight + visibleHeight * (topAnchor + bottomProximity * driftRange);
}

/**
 * Scroll-driven event selection.
 *
 * Uses a scroll listener (throttled via rAF) instead of IntersectionObserver
 * to avoid edge cases with the fixed header, partial callbacks, and scroll
 * direction. Selects the event card whose center is nearest a dynamic focal
 * anchor.
 *
 * Anchor placement is viewport-dependent:
 *   - Desktop (≥1024px wide): upper-third (38%) → lower-third (62%) near the
 *     bottom of the page. Event log is in the left column, map is on the
 *     right — no overlap, so the anchor can sit high for a natural reading
 *     position.
 *   - Mobile (<1024px wide): lower quarter (75%) → 90% near the bottom. When
 *     the user pins the galaxy map to the top via the FAB, the pinned map
 *     occupies roughly the upper half of the viewport; a low anchor keeps
 *     the selected card visible beneath the map's drop-shadow halo. Even
 *     when the map isn't pinned, the lower anchor is a consistent default.
 *
 * A link can take the map over: `showEvent(key)` selects that event and scrolls
 * its card to the same anchor. The scroll position decides again after
 * `release()`. Both functions are stable.
 */
export function useScrollEvent(events) {
    const [selectedEvent, setSelectedEvent] = useState(null);
    /** @type {import('react').RefObject<HTMLDivElement | null>} */
    const railRef = useRef(null);
    // Key of the event that a link put on the map, or null when scroll decides.
    const heldKeyRef = useRef(/** @type {string | null} */ (null));
    const lookupRef = useRef(/** @type {Map<string, object>} */ (new Map()));

    // Build a lookup map: eventKey string → event object
    const eventMap = useCallback(() => {
        const m = new Map();
        for (const e of events ?? []) {
            m.set(eventKey(e), e);
        }
        return m;
    }, [events]);

    useEffect(() => {
        const rail = railRef.current;
        if (!rail || !events?.length) return;

        const lookup = eventMap();
        lookupRef.current = lookup;
        let rafId = 0;

        const updateSelection = () => {
            // A linked event keeps the map until `release()`. A key from
            // another season does not count.
            if (lookup.has(heldKeyRef.current)) return;
            const headerHeight = headerHeightPx();
            const anchor = selectionLine(window.scrollY);

            const cards = /** @type {NodeListOf<HTMLElement>} */ (
                rail.querySelectorAll('[data-event-key]')
            );
            /** @type {HTMLElement | null} */
            let best = null;
            let bestDist = Infinity;
            for (const card of cards) {
                const rect = card.getBoundingClientRect();
                const cardMid = rect.top + rect.height / 2;
                const dist = Math.abs(cardMid - anchor);
                if (dist < bestDist) {
                    bestDist = dist;
                    best = card;
                } else {
                    break; // DOM-ordered: distance only increases from here
                }
            }

            if (best) {
                const rect = best.getBoundingClientRect();
                const isVisible =
                    rect.bottom > headerHeight && rect.top < window.innerHeight;
                if (isVisible) {
                    const key = best.dataset.eventKey;
                    const event = lookup.get(key);
                    if (event) setSelectedEvent(event);
                } else {
                    setSelectedEvent(null);
                }
            } else {
                setSelectedEvent(null);
            }
        };

        const onScroll = () => {
            cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(updateSelection);
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        // Run once on mount to set initial selection
        updateSelection();

        return () => {
            window.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(rafId);
        };
    }, [events, eventMap]);

    const showEvent = useCallback((/** @type {string} */ key) => {
        const event = lookupRef.current.get(key);
        const card = /** @type {HTMLElement | null | undefined} */ (
            railRef.current?.querySelector(`[data-event-key="${key}"]`)
        );
        if (!event || !card) return;
        heldKeyRef.current = key;
        setSelectedEvent(event);
        // Two frames, so that the layout is ready on a direct page load.
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                const rect = card.getBoundingClientRect();
                const middle = rect.height / 2;
                const target = window.scrollY + rect.top + middle;
                // The line moves near the page end: use the line at the target.
                const line = selectionLine(target - selectionLine(window.scrollY));
                // scrollIntoView follows the card when charts load above it.
                card.style.scrollMarginTop = `${line - middle}px`;
                card.scrollIntoView({
                    block: 'start',
                    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                });
            }),
        );
    }, []);

    const release = useCallback(() => {
        heldKeyRef.current = null;
    }, []);

    return { selectedEvent, railRef, showEvent, release };
}
