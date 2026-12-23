import { computeFrontier } from '@/features/galaxy/EventCard';
import { describeFront } from '@/features/galaxy/describeFront.mjs';
import { attackForecast, sectorForecast } from '@/features/dashboard/attackForecast.mjs';
import { eventForecast } from '@/features/dashboard/eventForecast.mjs';
import { evaluateProgress } from '@/features/stats/evaluateProgress.mjs';
import { sortEventsByRecent } from '@/shared/utils/game/eventFilters.mjs';
import { eventPulseDelay } from '@/shared/utils/game/pulseDelays.mjs';
import factions from '@/shared/enums/factions.mjs';
import { HOMEWORLD_REGION } from '@/shared/enums/worlds.mjs';
import { CAMPAIGN_STATUS, EVENT_TYPE, EVENT_STATUS } from '@/shared/enums/events.mjs';

/** @typedef {import('./DashboardClient').LiveEvent} LiveEvent */

/**
 * Decide which card each faction shows on the live page and everything the card says.
 * An event takes the card over: Super Earth's defense, then the homeworld assault, then
 * the defense at the front. Faction ("campaign") view is about the campaign, so there a
 * front defense only sets `alert`. The other two keep their event card in both views.
 *
 * @param {object} data - Live campaign data.
 * @param {object} mapState - Live map state, keyed by faction and region.
 * @param {string} view - `'sector'` or `'campaign'`.
 * @param {number} now - Unix seconds.
 * @returns {Array<{ key: string, faction: number, sector: number | null, attacker?: number, isDefeated?: boolean, card: any }>}
 *   Cards in display order. `faction` and `sector` name the map area of the card (3 and 0
 *   for Super Earth), `attacker` the faction that attacks Super Earth. `card` holds the
 *   props of EventCard, or of DefeatedCard when `isDefeated`.
 */
export function factionCards(data, mapState, view, now) {
    const events = /** @type {LiveEvent[]} */ (sortEventsByRecent(data.events));
    const isCampaign = view === 'campaign';

    const activeEvent = (type, match) =>
        events.find(
            (e) => e.type === type && e.status === EVENT_STATUS.ACTIVE && match(e),
        );
    const eventCard = (event) => ({
        percent: (event.points / event.points_max) * 100,
        points: event.points,
        pointsMax: event.points_max,
        pace: evaluateProgress(event, now),
        endTime: event.end_time,
        eventEta: eventForecast(event, now),
        pulseDelay: eventPulseDelay(event),
    });

    const superEarth = activeEvent(EVENT_TYPE.DEFEND, (e) => e.region === 0);

    function frontCard(index) {
        const key = `frontier-${index}`;
        if (superEarth?.enemy === index) {
            const card = {
                factionIndex: index,
                now,
                action: 'defending',
                barLabel: 'SUPER_EARTH_DEFENSE',
                region: 'Super Earth',
                ...eventCard(superEarth),
            };
            return { key, faction: 3, sector: 0, attacker: index, card };
        }

        const campaign = data.status?.find((l) => l.enemy === index);
        if (campaign?.status === CAMPAIGN_STATUS.DEFEATED) {
            const own = events.filter((e) => e.enemy === index);
            const conquest = own.find(
                (e) => e.type === EVENT_TYPE.ATTACK && e.status === EVENT_STATUS.SUCCESS,
            );
            const card = {
                factionIndex: index,
                // Newest first, so the last one is the earliest.
                startTime: own.at(-1)?.start_time ?? null,
                endTime: conquest?.end_time ?? null,
                view,
            };
            return { key, faction: index, sector: null, isDefeated: true, card };
        }

        const front = computeFrontier(campaign, mapState[index]);
        if (!front) return null;
        const isDefending = front.event === EVENT_STATUS.ACTIVE;
        const defense =
            isDefending ?
                activeEvent(EVENT_TYPE.DEFEND, (e) => e.enemy === index)
            :   undefined;

        const card = {
            factionIndex: index,
            now,
            action: isDefending ? 'defending' : 'capturing',
            region: front.region,
            view,
            ...(isCampaign ?
                {
                    barLabel: 'FACTION_PROGRESS',
                    points: campaign.points,
                    pointsMax: campaign.points_max,
                    factionMap: mapState[index],
                    etaForecast: attackForecast(data, index, now),
                    alert: !!defense,
                    pulseDelay: defense && eventPulseDelay(defense),
                }
            :   {
                    barLabel: isDefending ? 'CAPITAL_DEFENSE' : 'SECTOR_PROGRESS',
                    percent: front.percent,
                    points: front.points,
                    pointsMax: front.pointsMax,
                    etaForecast: sectorForecast(data, index, now),
                    ...(defense && eventCard(defense)),
                }),
        };
        return { key, faction: index, sector: front.sector, card };
    }

    function homeworldCard(index) {
        const homeworld = mapState[index]?.[HOMEWORLD_REGION];
        if (superEarth?.enemy === index || homeworld?.event !== EVENT_STATUS.ACTIVE) {
            return null;
        }
        const assault = activeEvent(EVENT_TYPE.ATTACK, (e) => e.enemy === index);
        const card = {
            factionIndex: index,
            now,
            action: 'capturing',
            barLabel: 'HOMEWORLD_ASSAULT',
            region: homeworld.region,
            ...(assault ?
                { view: 'sector', ...eventCard(assault) }
            :   {
                    // The map is older than the events: only the map knows of the assault.
                    view,
                    percent: homeworld.percent,
                    points: homeworld.points,
                    pointsMax: homeworld.points_max,
                    factionMap: mapState[index],
                }),
        };
        return { key: `attack-${index}`, faction: index, sector: HOMEWORLD_REGION, card };
    }

    return [...[0, 1, 2].map(frontCard), ...[0, 1, 2].map(homeworldCard)].filter(
        (c) => c !== null,
    );
}

/**
 * The links from the map to the cards. A link says what its card says, so it follows the
 * live data, also while the map shows a past event. A faction without a card has no link.
 *
 * @param {object} data - Live campaign data.
 * @param {object} mapState - Live map state, keyed by faction and region.
 * @param {number} now - Unix seconds.
 * @returns {Array<{ cardId: string, label: string } | null>} By map area: 0-2 the enemies,
 *   3 Super Earth. `cardId` is the `key` of a card, which is also its DOM id.
 */
export function mapLinks(data, mapState, now) {
    // The view changes what a card says, not which cards there are.
    const cards = factionCards(data, mapState, 'sector', now);
    return [0, 1, 2, 3].map((area) => {
        // An assault card comes after the front card, and it is the one with the event.
        const card = cards.findLast((c) => c.faction === area || c.attacker === area);
        if (!card) return null;
        const label =
            area === 3 ? 'Super Earth: under attack'
            : card.attacker === area ? `${factions[area].name}: attacking Super Earth`
            : describeFront(mapState, area);
        return { cardId: card.key, label };
    });
}
