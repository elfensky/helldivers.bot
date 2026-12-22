import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { after } from 'next/server';
import { SITE_URL } from '@/config/site.mjs';
import { getCampaign } from '@/db/queries/getCampaign.mjs';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { umamiTrackEvent } from '@/shared/utils/umami.mjs';
import { EVENT_STATUS, EVENT_TYPE, CAMPAIGN_STATUS } from '@/shared/enums/events.mjs';
import { evaluateProgress } from '@/features/stats/evaluateProgress.mjs';
import {
    bugPaths,
    cyborgPaths,
    illuminatePaths,
    superEarthCircle,
    viewBox,
} from '@/features/galaxy/mapPaths.mjs';
import { EVENT_PEAK, sectorLook } from '@/features/galaxy/sectorLook.mjs';

// --- File convention exports ---
// Segment-level `revalidate` cached whatever the route returned — including a
// crashed fallback (#503, D-08). Caching is decided per-response instead (see
// SUCCESS_CACHE_CONTROL / FALLBACK_CACHE_CONTROL below), so the segment itself
// must not cache.
export const dynamic = 'force-dynamic';
export const alt = 'Helldivers 1 galactic war status map with faction progress';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// A successful render stays cached for 5 minutes (matches the previous
// `revalidate = 300`); a fallback response must never be cached, so the next
// request retries the real card instead of freezing on a stale fallback.
const SUCCESS_CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=60';
const FALLBACK_CACHE_CONTROL = 'no-store';

// Render-outcome telemetry (D-09, STAB-02). The route never re-runs on a
// cache hit, so the event count *is* the invocation count — the gap between
// it and the page's own OG-fetch volume is the derived cache-hit rate. Do
// not add a separate "cache hit" event; the route cannot observe one.
const OG_TRACK_URL = '/opengraph-image';
const OG_EVENT_RENDERED = 'api-og-rendered';
const OG_EVENT_FALLBACK = 'api-og-fallback';

/**
 * Fire the outcome-labelled Umami event for one real invocation, without
 * blocking the response. `opengraph-image` is documented as "a special
 * Route Handler" (Next 16 file-conventions docs), and `after()` is
 * supported in Route Handlers, so the call is scheduled through `after()`
 * rather than fired-and-forgotten — matching the `api-campaign` /
 * `api-rebroadcast` precedent in src/app/api/h1/campaign/route.js.
 *
 * @param {string} name - `category-action` event name (rendered or fallback)
 * @param {object} [data] - Optional data, e.g. `{ stage }` on the fallback branch
 */
function trackOgOutcome(name, data = {}) {
    after(() => umamiTrackEvent(alt, OG_TRACK_URL, name, data));
}

// Design-time-committed 1200x630 static card, regenerated via
// scripts/generate-og-fallback.mjs. Read as raw bytes — no ImageResponse, no
// Satori, no sharp — so a render failure in the live card cannot also fail
// the fallback (D-07).
const FALLBACK_PNG_PATH = join(process.cwd(), 'public', 'og-fallback.png');

// Last-resort fallback if even the static asset read fails — a 1x1
// transparent PNG, so the route still cannot 500.
const TRANSPARENT_PIXEL_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
);

// --- Constants ---
const COLORS = {
    bg: 'rgb(0, 9, 19)',
    bugsText: 'rgba(232, 130, 42, 0.9)',
    bugsBar: 'rgba(232, 130, 42, 0.7)',
    cyborgsText: 'rgba(139, 45, 45, 0.9)',
    cyborgsBar: 'rgba(139, 45, 45, 0.7)',
    illuminateText: 'rgba(126, 200, 227, 0.9)',
    illuminateBar: 'rgba(126, 200, 227, 0.7)',
    yellow: 'rgba(255, 225, 0, 0.99)',
    textDim: 'rgba(255, 255, 255, 0.5)',
    textMuted: 'rgba(255, 255, 255, 0.4)',
    barBg: 'rgba(255, 255, 255, 0.1)',
};

const FACTION_NAMES = ['BUGS', 'CYBORGS', 'ILLUMINATE'];
const FACTION_TEXT = [COLORS.bugsText, COLORS.cyborgsText, COLORS.illuminateText];
const FACTION_BAR = [COLORS.bugsBar, COLORS.cyborgsBar, COLORS.illuminateBar];
const FACTION_PATHS = [bugPaths, cyborgPaths, illuminatePaths];

// The design tokens that sectorLook uses. The rasteriser cannot read layout.css,
// so this is a copy; opengraph-image.test.jsx fails when the two differ.
const TOKENS = {
    '--color-primary': '#ffe000',
    '--color-danger': '#ff0000',
    '--color-ghost': 'rgba(255, 255, 255, 0.15)',
    '--color-faction-bugs-fill': 'rgba(232, 130, 42, 0.35)',
    '--color-faction-cyborgs-fill': 'rgba(139, 45, 45, 0.35)',
    '--color-faction-illuminate-fill': 'rgba(126, 200, 227, 0.35)',
};

const resolveToken = (color) =>
    color.replace(/var\((.*?)\)/, (_, token) => TOKENS[token]);

/**
 * SVG attributes for one area. A still picture cannot pulse, so an area with an
 * active event shows the red moment of the page's animation.
 */
function paint(mapState, faction, sector) {
    const look = sectorLook(mapState, faction, sector);
    const { fill, stroke, strokeWidth } =
        look.hasEvent ? EVENT_PEAK : { ...look, strokeWidth: 2 };
    const dash = look.dash ? ` stroke-dasharray="${look.dash}"` : '';
    return `fill="${resolveToken(fill)}" stroke="${resolveToken(stroke)}" stroke-width="${strokeWidth}"${dash}`;
}

/**
 * Materialise an ImageResponse so a rasterisation failure is catchable.
 *
 * `new ImageResponse(...)` returns immediately — satori and the sharp
 * rasteriser only run while the body streams, so a throw there lands on
 * Next's request-error boundary as a 500 and the social card 404s for the
 * crawler that asked. Awaiting `arrayBuffer()` pulls that work forward to
 * somewhere `tryCatch` can see it, at the cost of buffering ~80 KB.
 *
 * Sentry still receives the original error, so this degrades the card without
 * hiding the bug (#503).
 *
 * @param {import('next/og').ImageResponse} response - Unstreamed image response
 * @returns {Promise<Response>} The rendered PNG, or the fallback card
 */
async function renderOrFallback(response) {
    const { data, error } = await tryCatch(response.arrayBuffer());

    if (error) {
        reportError(error, {
            route: 'opengraph-image',
            stage: 'rasterisation',
            level: 'error',
        });
        return fallbackImage('rasterisation');
    }

    trackOgOutcome(OG_EVENT_RENDERED);

    return new Response(data, {
        headers: {
            'content-type': 'image/png',
            'Cache-Control': SUCCESS_CACHE_CONTROL,
        },
    });
}

/**
 * Serve the committed static fallback PNG as raw bytes (D-07) with a
 * `no-store` cache policy (D-08), so a single rasterisation failure can never
 * freeze a degraded card in front of every subsequent unauthenticated caller.
 * @param {string} stage - Why this invocation fell back (e.g. 'rasterisation',
 *   'data-fetch') — carried on the fallback telemetry event so the causes are
 *   separable in Umami without opening GlitchTip (D-09).
 * @returns {Promise<Response>} The static fallback image, uncacheable.
 */
async function fallbackImage(stage) {
    trackOgOutcome(OG_EVENT_FALLBACK, { stage });

    const { data, error } = await tryCatch(readFile(FALLBACK_PNG_PATH));

    if (error) {
        reportError(error, {
            route: 'opengraph-image',
            stage: 'fallback-read',
            level: 'error',
        });
    }

    return new Response(error ? TRANSPARENT_PIXEL_PNG : data, {
        headers: {
            'content-type': 'image/png',
            'Cache-Control': FALLBACK_CACHE_CONTROL,
        },
    });
}

function buildMapSvg(mapState) {
    const paths = [];

    for (let fi = 0; fi < FACTION_PATHS.length; fi++) {
        for (const path of FACTION_PATHS[fi]) {
            paths.push(`<path d="${path.d}" ${paint(mapState, fi, path.sector)}/>`);
        }
    }

    paths.push(
        `<circle cx="${superEarthCircle.cx}" cy="${superEarthCircle.cy}" r="${superEarthCircle.r}" ${paint(mapState, 3, 0)}/>`,
    );

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${paths.join('')}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export default async function Image() {
    const { data, error } = await tryCatch(getCampaign());

    // D-11: getCampaign() is the first link in the #503 chain, so its two
    // failure shapes get two different dispositions instead of one silent
    // fallback. A rejected query or a structurally wrong resolved value
    // (missing entirely, or missing its `status` array) is an incident —
    // something is actually broken, and the previous single guard reported
    // nothing at all here. A well-formed result whose `status` array is
    // simply empty (a season boundary, a freshly seeded database) is not an
    // incident — reporting it would train the maintainer to ignore the
    // route's alerts.
    if (error || !data || !data.status) {
        reportError(error ?? new Error('getCampaign() returned a malformed result'), {
            route: 'opengraph-image',
            stage: 'data-fetch',
            level: 'error',
        });
        return fallbackImage('query-failure');
    }

    if (data.status.length === 0) {
        return fallbackImage('empty-data');
    }

    // Two event lists:
    // - events: full list — needed for status text (includes completed events for WON/LOST display)
    // - mapState: derived from active events only — see computeLiveMapState
    const events = data.events || [];
    const mapState = computeLiveMapState(data);
    const mapDataUri = buildMapSvg(mapState);

    // A null faction slot (D-12) is dropped rather than rendered — it carries
    // no enemy id to key the bar on. Same null-slot bug class already fixed
    // in getWarOutcome.mjs's `.every` checks (STAB-05); `.filter(Boolean)`
    // is the equivalent guard for a `.map`.
    const factionStats = data.status.filter(Boolean).map((f) => {
        const idx = f.enemy;
        return {
            name: FACTION_NAMES[idx] || `FACTION ${idx}`,
            percent: f.points_max > 0 ? Math.round((f.points / f.points_max) * 100) : 0,
            textColor: FACTION_TEXT[idx] || COLORS.textDim,
            barColor: FACTION_BAR[idx] || COLORS.textDim,
            enemy: idx,
        };
    });

    // Determine status from live data and events
    let statusText = 'WAR IN PROGRESS';
    let statusColor = COLORS.yellow;

    const allDefeated =
        data.status.length === 3 &&
        data.status.every((f) => f?.status === CAMPAIGN_STATUS.DEFEATED);
    if (allDefeated) {
        statusText = 'VICTORY';
    } else if (events.length > 0) {
        const activeEvent = events.find((e) => e.status === EVENT_STATUS.ACTIVE);
        if (activeEvent) {
            const pace = evaluateProgress(activeEvent, Math.floor(Date.now() / 1000));
            const PACE_STATUS = {
                ahead: 'AHEAD',
                behind: 'BEHIND',
                on_track: 'ON TRACK',
            };
            statusText =
                pace ?
                    `${activeEvent.type.toUpperCase()} — ${PACE_STATUS[pace.status]}`
                :   'ACTIVE EVENT';
        } else {
            const lastEvent = events.toSorted((a, b) => b.end_time - a.end_time)[0];
            const won = lastEvent.status === EVENT_STATUS.SUCCESS;
            const verb = lastEvent.type === EVENT_TYPE.DEFEND ? 'DEFEND' : 'ATTACK';
            statusText = won ? `${verb} WON` : `${verb} LOST`;
            statusColor = won ? COLORS.yellow : COLORS.cyborgsText;
        }
    }

    return renderOrFallback(
        new ImageResponse(
            <div
                style={{
                    display: 'flex',
                    width: '100%',
                    height: '100%',
                    background: COLORS.bg,
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        width: '60%',
                        height: '100%',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            position: 'absolute',
                            left: 24,
                            top: 24,
                        }}
                    >
                        <span
                            style={{
                                fontSize: 18,
                                color: COLORS.textDim,
                                letterSpacing: 2,
                            }}
                        >
                            HELLDIVERS 1
                        </span>
                        <span
                            style={{
                                fontSize: 34,
                                color: COLORS.yellow,
                                fontWeight: 'bold',
                            }}
                        >
                            GALACTIC WAR
                        </span>
                    </div>
                    <img
                        src={mapDataUri}
                        width={600}
                        height={600}
                        style={{ objectFit: 'contain' }}
                    />
                </div>
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        width: '40%',
                        height: '100%',
                        padding: '40px 32px',
                        justifyContent: 'center',
                        gap: 16,
                    }}
                >
                    <span
                        style={{
                            fontSize: 24,
                            color: COLORS.yellow,
                            fontWeight: 'bold',
                            letterSpacing: 3,
                        }}
                    >
                        SEASON {data.season ?? '?'}
                    </span>
                    <span
                        style={{
                            fontSize: 44,
                            color: statusColor,
                            fontWeight: 'bold',
                        }}
                    >
                        {statusText}
                    </span>
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 20,
                            marginTop: 16,
                        }}
                    >
                        {factionStats.map((f) => (
                            <div
                                key={f.enemy}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 4,
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: 20,
                                        fontWeight: 'bold',
                                        color: f.textColor,
                                    }}
                                >
                                    <span>{f.name}</span>
                                    <span>{f.percent}%</span>
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        height: 14,
                                        background: COLORS.barBg,
                                        borderRadius: 5,
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: `${f.percent}%`,
                                            height: '100%',
                                            background: f.barColor,
                                            borderRadius: 5,
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                    <span
                        style={{
                            fontSize: 16,
                            color: COLORS.textMuted,
                            marginTop: 'auto',
                        }}
                    >
                        {new URL(SITE_URL).host}
                    </span>
                </div>
            </div>,
            { width: 1200, height: 630 },
        ),
    );
}
