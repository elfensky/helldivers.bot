import './Map.css';
import {
    viewBox,
    bugPaths,
    cyborgPaths,
    illuminatePaths,
    superEarthCircle,
    factionIcons,
} from '@/features/galaxy/mapPaths.mjs';
import { sectorLook } from '@/features/galaxy/sectorLook.mjs';
import { describeFront } from '@/features/galaxy/describeFront.mjs';
import {
    goToCard,
    highlightCard,
    clearCardHighlight,
} from '@/features/galaxy/sectorLink.mjs';
import { pulseDelay, SUPER_EARTH_SLOT } from '@/shared/utils/game/pulseDelays.mjs';

/**
 * Renders the galaxy map SVG. The root `<svg>` uses
 * `preserveAspectRatio="xMaxYMid meet"` — content scales to fit the
 * box while aligning to the right edge and vertically centered.
 * This choice matters in two places:
 *
 *   - **Desktop (lg+)**: the grid column's width is sized from
 *     viewport height and `--map-ratio` (PinnedMap.css), so the SVG
 *     box matches the content's aspect ratio exactly and `xMax` is a
 *     no-op — content fills the cell.
 *
 *   - **Mobile/tablet when pinned**: `.pinned-map--sticky` in
 *     PinnedMap.css caps the SVG's `max-height: 55dvh`
 *     and `max-width: calc(55dvh * var(--map-ratio))` so the box
 *     matches the intrinsic aspect ratio. Again `xMax` alignment is
 *     a no-op because there's no leftover horizontal space inside
 *     the SVG. `margin-inline: auto` on the SVG then centers the
 *     whole shrunk box inside the full-bleed sticky panel.
 *
 * The `#map` wrapper div provides a flex-column sizing context so
 * the SVG's `flex-1` + `min-h-0` resolves correctly when the parent
 * has an explicit max-height. Any other SVG rendered elsewhere in
 * the map column (e.g. icon SVGs in the archive's detail card)
 * isn't affected because the CSS selectors are scoped to
 * `#map > svg`.
 */

const factions = [
    { id: 'bugs', index: 0, paths: bugPaths },
    { id: 'cyborgs', index: 1, paths: cyborgPaths },
    { id: 'illuminate', index: 2, paths: illuminatePaths },
];

/**
 * Set on the group: the animated sector inherits it.
 *
 * @param {number} slot - Faction index, or `SUPER_EARTH_SLOT`.
 * @returns {React.CSSProperties}
 */
function pulseStyle(slot) {
    return /** @type {React.CSSProperties} */ ({
        '--pulse-delay': `${pulseDelay(slot)}s`,
    });
}

/**
 * Colours are SVG attributes, so the hover and pulse rules in Map.css win over them.
 */
function lookProps(map, faction, sector) {
    const { name, hasEvent, fill, stroke, dash } = sectorLook(map, faction, sector);
    return {
        className: `sector ${name}${hasEvent ? ' active' : ''}`,
        fill,
        stroke,
        strokeDasharray: dash,
    };
}

/**
 * One faction's territory. With a card on the page it is a link to that card, so keyboard,
 * touch and screen readers get what a mouse gets from hover (#185).
 *
 * @param {object} props - Component props.
 * @param {string} props.id - DOM id, the key of the card → map hover link.
 * @param {number} props.index - Faction index, 3 for Super Earth.
 * @param {{ cardId: string, label: string } | null} [props.link] - Card of this territory.
 * @param {React.CSSProperties} props.style - Style of the group.
 * @param {React.ReactNode} props.children - The shapes.
 */
function Territory({ id, index, link, style, children }) {
    if (!link) {
        return (
            <g id={id} style={style}>
                {children}
            </g>
        );
    }
    const highlight = () => highlightCard(index);
    return (
        <a
            id={id}
            style={style}
            href={`#${link.cardId}`}
            aria-label={link.label}
            data-umami-event="map-territory-open"
            data-umami-event-territory={id}
            // Mouse events on the shapes bubble to this element, so one
            // handler covers the whole faction.
            onMouseEnter={highlight}
            onMouseLeave={clearCardHighlight}
            onFocus={highlight}
            onBlur={clearCardHighlight}
            onClick={(e) => {
                // Leave "open in a new tab" to the browser.
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                if (goToCard(link.cardId, index)) e.preventDefault();
            }}
        >
            {children}
        </a>
    );
}

/**
 * @param {object} props - Component props.
 * @param {object} props.map - Map state from `computeMapState`.
 * @param {Array<{ cardId: string, label: string } | null> | null} [props.links] - Links to the
 *   cards from `mapLinks`. Without them the map is one picture with a text.
 */
export default function Map({ map, links = null }) {
    const superearth = 3;
    const a11y =
        links ?
            { role: 'group', 'aria-label': 'Galaxy map, current fronts' }
        :   {
                role: 'img',
                'aria-label': `Galaxy map. ${factions.map((f) => describeFront(map, f.index)).join('. ')}`,
            };

    return (
        <div id="map" className="flex h-full min-h-0 w-full flex-col">
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox={viewBox}
                {...a11y}
                preserveAspectRatio="xMaxYMid meet"
                className="min-h-0 w-full min-w-0 flex-1"
            >
                <defs>
                    <filter id="glow-red" x="-50%" y="-50%" width="200%" height="200%">
                        <feGaussianBlur
                            in="SourceGraphic"
                            result="blur"
                            stdDeviation="6"
                        />
                        <feFlood floodColor="rgba(255,0,0,0.6)" result="color" />
                        <feComposite
                            in="color"
                            in2="blur"
                            operator="in"
                            result="redGlow"
                        />
                        <feMerge>
                            <feMergeNode in="redGlow" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                </defs>
                {factions.map(({ id, index, paths }) => (
                    <Territory
                        key={id}
                        id={id}
                        index={index}
                        link={links?.[index]}
                        style={pulseStyle(index)}
                    >
                        {paths.map((path) => (
                            <path
                                key={path.id}
                                id={path.id}
                                data-name={String(path.sector)}
                                data-faction={id}
                                {...lookProps(map, index, path.sector)}
                                d={path.d}
                            />
                        ))}
                        <image
                            aria-hidden="true"
                            href={factionIcons[index].href}
                            className="pointer-events-none"
                            x={factionIcons[index].x}
                            y={factionIcons[index].y}
                            width={factionIcons[index].width}
                            height={factionIcons[index].height}
                        />
                    </Territory>
                ))}
                <Territory
                    id="superearth"
                    index={superearth}
                    link={links?.[superearth]}
                    style={pulseStyle(SUPER_EARTH_SLOT)}
                >
                    <circle
                        id={superEarthCircle.id}
                        data-name="0"
                        {...lookProps(map, superearth, 0)}
                        cx={superEarthCircle.cx}
                        cy={superEarthCircle.cy}
                        r={superEarthCircle.r}
                    />
                    <image
                        aria-hidden="true"
                        className="pointer-events-none"
                        href={factionIcons[3].href}
                        x={factionIcons[3].x}
                        y={factionIcons[3].y}
                        width={factionIcons[3].width}
                        height={factionIcons[3].height}
                    />
                </Territory>
            </svg>
        </div>
    );
}
