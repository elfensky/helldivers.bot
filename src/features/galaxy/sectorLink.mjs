import { headerHeightPx } from '@/shared/hooks/useScrollEvent.mjs';
import { prefersReducedMotion } from '@/shared/utils/prefersReducedMotion.mjs';

/**
 * Hover link between the dashboard region cards and the galaxy map, in both
 * directions:
 *
 *   - card → map (`highlightSector`): hovering a region card firms up the
 *     matching faction's map territory — see Map.css.
 *   - map → card (`highlightCard`): hovering a faction's map territory firms
 *     up that faction's sidebar card(s) — see EventCard.css.
 *
 * A territory is also a real link: `goToCard` brings its card into view.
 *
 * Implemented by toggling CSS classes directly on the DOM nodes (the
 * MermaidDiagram pattern) rather than via React state — a hover effect must
 * not cost a re-render of the card grid plus ~33 map paths on every
 * mouse-move. The map (`Map.jsx`) renders `#{faction}` groups of
 * `<path class="sector" data-name="{n}">`; the cards (`DashboardClient.jsx`)
 * carry `data-faction-index` / `data-attacker-index`. Those ids and
 * data-attributes are the link keys, so no shared component or state is needed.
 */

// Faction index → the group id used in Map.jsx.
const FACTION_GROUP = {
    0: 'bugs',
    1: 'cyborgs',
    2: 'illuminate',
    3: 'superearth',
};

/** Remove every hover-link class and the map-wide focus flag. */
export function clearSectorHighlight() {
    if (typeof document === 'undefined') return;
    document.getElementById('map')?.classList.remove('is-sector-linking');
    document
        .querySelectorAll('.sector-linked-faint, .sector-linked-strong')
        .forEach((el) =>
            el.classList.remove('sector-linked-faint', 'sector-linked-strong'),
        );
}

/**
 * Highlight a faction's map territory, with one sector emphasised.
 *
 * @param {number} factionIndex - 0 Bugs, 1 Cyborgs, 2 Illuminate, 3 Super Earth
 * @param {number | null} [sector] - Sector to mark strongly (1-11, or 0 for
 *   Super Earth). Null/omitted outlines the whole territory only — e.g. a
 *   defeated faction with no single active sector.
 */
export function highlightSector(factionIndex, sector = null) {
    if (typeof document === 'undefined') return;
    clearSectorHighlight();

    const group = FACTION_GROUP[factionIndex];
    if (!group) return;
    const groupEl = document.getElementById(group);
    if (!groupEl) return;

    document.getElementById('map')?.classList.add('is-sector-linking');

    const wanted = sector != null ? String(sector) : null;
    groupEl.querySelectorAll('.sector').forEach((el) => {
        el.classList.add('sector-linked-faint');
        // `.sector` nodes are SVG <path>/<circle> elements, which carry
        // `dataset` via HTMLOrSVGElement — but querySelectorAll types them
        // as the base Element, so narrow to SVGElement to read data-name.
        const svgEl = /** @type {SVGElement} */ (el);
        if (wanted != null && svgEl.dataset.name === wanted) {
            svgEl.classList.add('sector-linked-strong');
        }
    });
}

/** Remove the hover-link class from every dashboard card. */
export function clearCardHighlight() {
    if (typeof document === 'undefined') return;
    document
        .querySelectorAll('.card-linked')
        .forEach((el) => el.classList.remove('card-linked'));
}

/**
 * Highlight a faction's dashboard card(s) — the map → card reverse of
 * `highlightSector`. Hovering a faction's map territory firms up the border
 * of its sidebar card(s); a faction can own more than one (frontier +
 * homeworld).
 *
 * @param {number} factionIndex - 0 Bugs, 1 Cyborgs, 2 Illuminate, 3 Super Earth
 */
export function highlightCard(factionIndex) {
    if (typeof document === 'undefined') return;
    clearCardHighlight();

    // A card matches by its own faction slot (`data-faction-index`) or — for
    // the Super Earth defence card — by the attacking faction it represents
    // (`data-attacker-index`), so hovering the attacker's territory lights it.
    document
        .querySelectorAll(
            `li[data-faction-index="${factionIndex}"], li[data-attacker-index="${factionIndex}"]`,
        )
        .forEach((el) => el.classList.add('card-linked'));
}

const GAP = 8;

/**
 * Bring a card into view and move the focus to it, so that a screen reader reads it and
 * the Tab key continues from there. A card that is fully visible does not move the page.
 *
 * @param {string} cardId - DOM id of the card.
 * @param {number} factionIndex - 0 Bugs, 1 Cyborgs, 2 Illuminate, 3 Super Earth
 * @returns {boolean} False when the card is not on the page.
 */
export function goToCard(cardId, factionIndex) {
    const card = document.getElementById(cardId);
    if (!card) return false;

    // The header covers the top of the window. A pinned map covers more, when it is above
    // the card and not beside it.
    let top = headerHeightPx();
    const box = card.getBoundingClientRect();
    const map = /** @type {HTMLElement | null} */ (document.querySelector('.pinned-map'));
    if (map) {
        const mapBox = map.getBoundingClientRect();
        const style = getComputedStyle(map);
        const isAbove = mapBox.left < box.right && mapBox.right > box.left;
        if (style.position === 'sticky' && isAbove)
            top = parseFloat(style.top) + mapBox.height;
    }
    // On a phone, the bottom bar and the pin button cover the end of the window.
    let bottom = 0;
    for (const el of document.querySelectorAll('.bottom-nav, .pinned-map-toggle')) {
        const { height, top: elTop } = el.getBoundingClientRect();
        if (height > 0) bottom = Math.max(bottom, window.innerHeight - elTop);
    }
    top += GAP;
    bottom += GAP;

    card.style.scrollMarginTop = `${top}px`;
    card.style.scrollMarginBottom = `${bottom}px`;
    // 'nearest' does nothing for a card that is larger than the free space.
    const fits = box.height <= window.innerHeight - top - bottom;
    card.scrollIntoView({
        block: fits ? 'nearest' : 'start',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
    card.focus({ preventScroll: true });
    // The link loses the focus first, which clears the highlight.
    highlightCard(factionIndex);
    card.addEventListener('blur', clearCardHighlight, { once: true });
    return true;
}
