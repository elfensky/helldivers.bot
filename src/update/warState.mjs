import db from '@/db/db';
import { EVENT_STATUS } from '@/shared/enums/events.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { updateSeason } from '@/update/season.mjs';
import { warResult } from '@/update/warChanges.mjs';

// HD1 writes the last snapshot of a war a few minutes after the next war starts.
const CLOSING_PASS_WINDOW_S = 900;

/**
 * Read the two newest imported wars with the latest status of each faction.
 *
 * @returns {Promise<import('@/update/warChanges.mjs').WarState[]>} Newest first.
 */
export async function readWars() {
    const seasons = await db.h1_season.findMany({
        where: { last_updated: { not: null } },
        orderBy: { season: 'desc' },
        take: 2,
        select: {
            season: true,
            points_max: true,
            events: {
                // Messages go out in this order.
                orderBy: [{ start_time: 'asc' }, { event_id: 'asc' }],
                select: {
                    type: true,
                    event_id: true,
                    status: true,
                    enemy: true,
                    region: true,
                    season: true,
                    points: true,
                    points_max: true,
                    end_time: true,
                },
            },
        },
    });
    if (seasons.length === 0) return [];

    const rows = await db.$queryRaw`
        SELECT DISTINCT ON (season, enemy) season, enemy, status, points
        FROM h1_status
        WHERE season >= ${seasons[seasons.length - 1].season}
        ORDER BY season, enemy, bucket DESC
    `;
    return seasons.map(({ season, points_max, events }) => ({
        season,
        events,
        status: rows
            .filter((row) => row.season === season)
            .map(({ enemy, status, points }) => ({
                enemy,
                status,
                points,
                points_max: points_max[enemy],
            })),
    }));
}

/**
 * Load the wars for the change detector.
 *
 * The one closing pass at a war change can come before HD1 has the last snapshot. While the
 * new war is young and the old one has no clear result, or a battle without a result, this
 * repeats that pass.
 *
 * @param {number} [nowSec] - Unix time in seconds.
 * @returns {Promise<import('@/update/warChanges.mjs').WarState[]>} Newest first.
 */
export async function loadWars(nowSec = Math.floor(Date.now() / 1000)) {
    const wars = await readWars();
    const [current, previous] = wars;
    if (!previous) return wars;
    const open = previous.events.some((e) => e.status === EVENT_STATUS.ACTIVE);
    if (warResult(previous) && !open) return wars;

    const first = await db.h1_status.findFirst({
        where: { season: current.season },
        orderBy: { time: 'asc' },
        select: { time: true },
    });
    if (!first || nowSec - first.time > CLOSING_PASS_WINDOW_S) return wars;

    const { error } = await tryCatch(updateSeason(previous.season));
    if (error) {
        console.error('Closing pass failed:', previous.season, error.message);
        return wars;
    }
    return readWars();
}
