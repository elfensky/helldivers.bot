import { SECTOR_COUNT } from '@/shared/enums/worlds.mjs';

/**
 * Where the front of a faction is. The map, the cards and the forecasts all use this rule.
 *
 * Exactly on a sector border, the attacker decides. The Helldivers push into the next
 * sector, but an enemy attack hits the sector that is full. The game does the same: the
 * attacked sector was the front in all 326 defend events of wars 157-163.
 *
 * @param {number} points - Campaign points of the faction.
 * @param {number} pointsMax - Points for all ten sectors.
 * @param {(sector: number) => boolean} [isAttacked] - Whether a defend runs on a sector.
 * @returns {{ held: number, sector: number, sectorPoints: number, sectorSize: number, percent: number }}
 *   `held`: full sectors behind the front. `sector`: the front, 11 when all ten are held.
 */
export function campaignFront(points, pointsMax, isAttacked = () => false) {
    const sectorSize = (pointsMax > 0 ? pointsMax : 1) / SECTOR_COUNT;
    const full = Math.trunc(points / sectorSize);
    const onBorder = full > 0 && points === full * sectorSize;
    const held = onBorder && isAttacked(full) ? full - 1 : full;
    const sectorPoints = points - held * sectorSize;
    return {
        held,
        sector: held + 1,
        sectorPoints,
        sectorSize,
        percent: (sectorPoints / sectorSize) * 100,
    };
}
