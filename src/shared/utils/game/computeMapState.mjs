import mapTemplate from '@/shared/enums/map.mjs';
import {
    EVENT_TYPE,
    EVENT_STATUS,
    CAMPAIGN_STATUS,
    MAP_STATUS,
} from '@/shared/enums/events.mjs';
import { HOMEWORLD_REGION } from '@/shared/enums/worlds.mjs';
import { campaignFront } from '@/shared/utils/game/campaignFront.mjs';

/**
 * Compute map state from faction data and events at a point in time.
 * Returns a NEW map object — never mutates the template.
 *
 * Sectors 1-10 are determined by campaign score (points / points_max).
 * Region 11 (homeworld) is only affected by attack events.
 *
 * Only active events are drawn. A finished event changes nothing, because the campaign
 * score already contains its result. For a past event, `computeMapStateAtEvent` first moves
 * the score to that moment.
 *
 * @param {Array} factionStates - Array of 3 objects: { enemy, points, points_taken, points_max, status }
 * @param {Array} events - Campaign events; the finished ones are ignored
 * @returns {object} Deep clone of map template with computed state
 */
export function computeMapState(factionStates, events = []) {
    const map = structuredClone(mapTemplate);

    // Process campaigns
    for (const campaign of factionStates) {
        const faction = campaign.enemy;
        const points = campaign.points;
        const front = campaignFront(points, campaign.points_max, (sector) =>
            events.some(
                (e) =>
                    e.type === EVENT_TYPE.DEFEND &&
                    e.status === EVENT_STATUS.ACTIVE &&
                    e.enemy === faction &&
                    e.region === sector,
            ),
        );
        const pointsPerSector = front.sectorSize;

        if (campaign.status === CAMPAIGN_STATUS.ACTIVE) {
            for (const regionKey of Object.keys(map[faction])) {
                const region = parseInt(regionKey);
                const totalPointsForSector = region * pointsPerSector;

                if (region === 11) {
                    // Homeworld — default to lost, overwritten by attack events below
                    map[faction][region].status = MAP_STATUS.LOST;
                    map[faction][region].percent = 0;
                } else if (region === front.sector) {
                    map[faction][region].status = MAP_STATUS.IN_PROGRESS;
                    map[faction][region].points = points;
                    map[faction][region].points_max = totalPointsForSector;
                    map[faction][region].points_sector = front.sectorPoints;
                    map[faction][region].points_sector_max = pointsPerSector;
                    map[faction][region].percent = front.percent;
                } else if (region <= front.held) {
                    map[faction][region].status = MAP_STATUS.CAPTURED;
                    map[faction][region].points = totalPointsForSector;
                    map[faction][region].points_max = totalPointsForSector;
                    map[faction][region].points_sector = pointsPerSector;
                    map[faction][region].points_sector_max = pointsPerSector;
                    map[faction][region].percent = 100;
                } else {
                    map[faction][region].status = MAP_STATUS.LOST;
                    map[faction][region].points = points;
                    map[faction][region].points_max = totalPointsForSector;
                    map[faction][region].points_sector = 0;
                    map[faction][region].points_sector_max = pointsPerSector;
                    map[faction][region].percent = 0;
                }
            }
        } else if (campaign.status === CAMPAIGN_STATUS.DEFEATED) {
            for (const regionKey of Object.keys(map[faction])) {
                map[faction][regionKey].status = MAP_STATUS.CAPTURED;
                map[faction][regionKey].percent = 100;
            }
        } else {
            // hidden or other — all lost
            for (const regionKey of Object.keys(map[faction])) {
                map[faction][regionKey].status = MAP_STATUS.LOST;
                map[faction][regionKey].percent = 0;
            }
        }
    }

    for (const event of events) {
        if (event.status !== EVENT_STATUS.ACTIVE) continue;

        if (event.type === EVENT_TYPE.ATTACK) {
            const homeworld = map[event.enemy][HOMEWORLD_REGION];
            homeworld.percent = (event.points / event.points_max) * 100;
            homeworld.points = event.points;
            homeworld.points_max = event.points_max;
            homeworld.status = EVENT_STATUS.ACTIVE;
            homeworld.event = EVENT_STATUS.ACTIVE;
        } else if (event.region === 0) {
            map[3][0].status = EVENT_STATUS.ACTIVE;
            map[3][0].event = EVENT_STATUS.ACTIVE;
            // A Super Earth defense freezes the attacker's campaign: no progress on its
            // sectors is possible in the game, so all of them are lost.
            for (const region of Object.values(map[event.enemy])) {
                region.status = MAP_STATUS.LOST;
                region.event = MAP_STATUS.IDLE;
                region.percent = 0;
            }
        } else if (event.region != null) {
            map[event.enemy][event.region].event = EVENT_STATUS.ACTIVE;
        }
    }

    return map;
}

/**
 * Single source of the "only active events" rule for live campaign data.
 * Returns BOTH the active-event list and the map it produces, so every caller
 * (the dashboard's `/api/h1/live` and the public `/api/v1/h1/map`) computes the
 * map the same way and can't drift by re-filtering events independently.
 *
 * @param {{ status: Array, events?: Array }} data - Live campaign payload
 * @returns {{ activeEvents: Array, mapState: object }} active events + map state
 */
export function computeLiveMap(data) {
    const activeEvents = (data?.events ?? []).filter(
        (e) => e.status === EVENT_STATUS.ACTIVE,
    );
    return { activeEvents, mapState: computeMapState(data?.status ?? [], activeEvents) };
}

/**
 * Compute map state for a live campaign payload. Thin wrapper over
 * `computeLiveMap` for call sites that only need the map.
 *
 * @param {{ status: Array, events?: Array }} data - Live campaign payload
 * @returns {object} Map state from computeMapState
 */
export function computeLiveMapState(data) {
    return computeLiveMap(data).mapState;
}
