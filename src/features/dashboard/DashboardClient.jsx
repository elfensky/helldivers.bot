'use client';
import { startTransition, useState } from 'react';
import './DashboardClient.css';
import Hijackable from '@/features/ministry/Hijackable';
import NotificationToggle from '@/features/notifications/NotificationToggle';
import InstallCard from '@/features/notifications/InstallCard';
import LastUpdated from '@/shared/components/LastUpdated';
import EventCard from '@/features/galaxy/EventCard';
import { factionCards } from '@/features/dashboard/factionCards.mjs';
import DefeatedCard from '@/features/galaxy/DefeatedCard';
import { highlightSector, clearSectorHighlight } from '@/features/galaxy/sectorLink.mjs';
import FactionTabs from '@/shared/components/FactionTabs';
import RegionsViewToggle from '@/features/dashboard/RegionsViewToggle';
import StatGrid from '@/features/stats/StatGrid';
import { useLiveDataContext } from '@/shared/providers/LiveDataContext.mjs';
import { sortEventsByRecent } from '@/shared/utils/game/eventFilters.mjs';
import ComponentErrorBoundary from '@/shared/components/ComponentErrorBoundary';
import { usePersistedState } from '@/shared/hooks/usePersistedState.mjs';
import { FACTION_KEY } from '@/shared/preferences/faction.mjs';
import { REGIONS_VIEW_KEY } from '@/shared/preferences/regionsView.mjs';

/**
 * Shape of a single live event as returned by `getCampaign()`'s
 * `h1_event.findMany` select. `sortEventsByRecent` is typed to its sort
 * key alone (`{ start_time }`), so we restate the full shape here to read
 * the other fields off each event without losing them to that narrow type.
 * Unlike the optional-field `Event` typedef in enums/events.mjs, the live
 * select always returns these columns as concrete values.
 *
 * @typedef {object} LiveEvent
 * @property {import('@/shared/enums/events.mjs').EventType} type - Event type (`defend` or `attack`).
 * @property {number} start_time - Unix-seconds event start.
 * @property {number} end_time - Unix-seconds event end.
 * @property {number} region - Galaxy-map region (sector 1-10, or 11 for homeworld).
 * @property {number} enemy - Faction index (0-2).
 * @property {number} points - Current event progress points.
 * @property {number} points_max - Points required to complete the event.
 * @property {import('@/shared/enums/events.mjs').EventStatus} status - Event status (active/success/fail).
 */

/**
 * Hover props for a region card's `<li>`: `data-*` attributes that key the
 * card to its galaxy-map sector, plus handlers that light the matching map
 * area on hover (faction territory faint, active sector strong). The `data-*`
 * attributes also let the map find the card (#185). For that, the Super Earth
 * card also gets the attacking faction in `data-attacker-index`.
 *
 * @param {number} factionIndex - 0-2 faction, or 3 for Super Earth
 * @param {number | null} [sector] - Active sector (1-11; 0 for Super Earth);
 *   omitted for a defeated faction with no single active sector
 * @returns {object} Props to spread onto the card's `<li>`
 */
function sectorHoverProps(factionIndex, sector = null) {
    return {
        'data-faction-index': factionIndex,
        ...(sector != null && { 'data-sector': sector }),
        onMouseEnter: () => highlightSector(factionIndex, sector),
        onMouseLeave: clearSectorHighlight,
    };
}

/**
 * @param {object} props - Component props.
 * @param {string} [props.initialFaction] - Server-read active faction tab.
 * @param {string} [props.initialRegionsView] - Server-read regions view mode.
 */
export default function DashboardClient({
    initialFaction = 'global',
    initialRegionsView = 'sector',
}) {
    const { data, mapState, now } = useLiveDataContext();
    const [faction, setFaction] = usePersistedState(FACTION_KEY, initialFaction);
    const [regionsView, setRegionsView] = usePersistedState(
        REGIONS_VIEW_KEY,
        initialRegionsView,
    );

    const [isHelpOpen, setIsHelpOpen] = useState(false);

    if (!data) {
        return (
            <div className="flex min-h-full w-full flex-col items-center justify-center py-12">
                <Hijackable as="h1" category="heading" text="SIGNAL LOST" />
                <p>
                    Communication with Super Earth High Command has been disrupted. This
                    is not cause for alarm. Remain calm and await further instructions.
                </p>
            </div>
        );
    }

    const events = /** @type {LiveEvent[]} */ (sortEventsByRecent(data?.events));

    // DashboardClient renders a Fragment — its children sit as direct
    // flex items of HomeClient's `.home-sidebar`, so the sidebar's
    // `gap: 0.5rem` provides uniform spacing for every block (hero
    // intro, regions, stats) and the event log that follows.
    return (
        <>
            <section className="flex flex-col gap-2">
                <Hijackable
                    as="h1"
                    category="heading"
                    text="Track Managed Democracy Across the Galaxy"
                    className="font-display text-body text-primary"
                />
                <p className="mb-0! text-small text-text-muted">
                    Don&apos;t miss a moment of the action! Follow the Helldivers&apos;
                    campaign progress as they battle the Bugs, Cyborgs, and Illuminate for
                    peace, liberty, and managed democracy.
                </p>
                <div className="flex flex-col items-start gap-2">
                    <LastUpdated lastUpdated={data.last_updated} />
                    <NotificationToggle onInstallHelp={() => setIsHelpOpen(true)} />
                    <InstallCard
                        isRequested={isHelpOpen}
                        onClose={() => setIsHelpOpen(false)}
                    />
                </div>
            </section>

            <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                    <Hijackable
                        as="h2"
                        category="heading"
                        text={`Season ${data.season}`}
                    />
                    <RegionsViewToggle value={regionsView} onChange={setRegionsView} />
                </div>
                <ComponentErrorBoundary name="Regions">
                    <ul className="sector-grid list-none p-0">
                        {factionCards(data, mapState, regionsView, now).map((c) => (
                            <li
                                key={c.key}
                                // The map links to the card and moves the focus to it.
                                id={c.key}
                                tabIndex={-1}
                                className="scroll-mt-24"
                                {...sectorHoverProps(c.faction, c.sector)}
                                data-attacker-index={c.attacker}
                            >
                                {c.isDefeated ?
                                    <DefeatedCard {...c.card} />
                                :   <EventCard {...c.card} />}
                            </li>
                        ))}
                    </ul>
                </ComponentErrorBoundary>
            </section>
            <section className="flex flex-col gap-2">
                <ComponentErrorBoundary name="Stats">
                    <div className="flex items-center justify-between gap-2">
                        <Hijackable as="h2" category="heading" text="Stats" />
                        <FactionTabs
                            active={faction}
                            onChange={(id) =>
                                // Switching the faction tab fans a re-render
                                // out to ~10 react-slot-counter instances
                                // (~41ms of work). startTransition marks it
                                // non-urgent so React can yield through that
                                // render instead of blocking the interaction
                                // frame in one chunk.
                                startTransition(() => setFaction(id))
                            }
                        />
                    </div>
                    <StatGrid
                        live={data.status}
                        faction={faction}
                        events={events}
                        playersAvg24h={data.playersAvg24h}
                        killsTrend={data.killsTrend}
                        seasonDuration={data.season_duration}
                        warStart={data.war_start}
                    />
                </ComponentErrorBoundary>
            </section>
        </>
    );
}
