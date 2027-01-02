import { FACTION_SLUG_BY_ID } from '@/shared/enums/factions.mjs';
import { isoTime } from '@/shared/utils/time.mjs';
import { projectStatistics } from '../wars/warProjection.mjs';

/**
 * @param {Awaited<ReturnType<typeof import('@/db/queries/getHistory.mjs').getHistory>>} entries -
 *   One more than `limit` if there is a next page.
 * @param {number} limit - Most entries on a page.
 * @returns {{ data: object[], nextCursor: string | null }} The body of `GET /api/h1/history`.
 */
export function projectHistory(entries, limit) {
    const page = entries.slice(0, limit);
    const last = page[page.length - 1];
    return {
        data: page.map(({ time, war, factions }) => ({
            time: isoTime(time),
            war,
            factions: Object.fromEntries(
                factions.map((row, enemy) => [
                    FACTION_SLUG_BY_ID[enemy],
                    {
                        status: row.status,
                        points: row.points,
                        pointsTaken: row.points_taken,
                        ...projectStatistics(row),
                    },
                ]),
            ),
        })),
        nextCursor: entries.length > limit ? `${last.time}-${last.war}` : null,
    };
}
