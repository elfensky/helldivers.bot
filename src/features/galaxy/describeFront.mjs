import factions from '@/shared/enums/factions.mjs';
import { EVENT_STATUS, MAP_STATUS } from '@/shared/enums/events.mjs';
import { HOMEWORLD_REGION, SECTOR_COUNT } from '@/shared/enums/worlds.mjs';
import { countCapturedRegions } from '@/shared/utils/game/countCapturedRegions.mjs';

/**
 * What the map shows for one faction, in words for a screen reader.
 *
 * @param {Record<number, Record<number, {region?: string, status?: string, event?: string}>>} mapState - From computeMapState.
 * @param {number} faction - 0 Bugs, 1 Cyborgs, 2 Illuminate
 * @returns {string} For example "Cyborgs: 4 of 10 sectors captured, fighting for Horolium System".
 */
export function describeFront(mapState, faction) {
    const { name } = factions[faction];
    const areas = mapState[faction];
    const homeworld = areas[HOMEWORLD_REGION];
    if (homeworld.status === MAP_STATUS.CAPTURED) return `${name}: defeated`;
    if (homeworld.status === MAP_STATUS.ABSENT) return `${name}: not in the war yet`;

    const { captured, inProgressRegion } = countCapturedRegions(areas);
    const count = `${name}: ${captured} of ${SECTOR_COUNT} sectors captured`;
    if (inProgressRegion === null) return count;

    const front = areas[inProgressRegion];
    const action =
        inProgressRegion === HOMEWORLD_REGION ? 'assault on'
        : front.event === EVENT_STATUS.ACTIVE ? 'defending'
        : 'fighting for';
    return `${count}, ${action} ${front.region}`;
}
