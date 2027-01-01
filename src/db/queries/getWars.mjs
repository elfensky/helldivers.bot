import db from '@/db/db';
import { groupBy } from '@/shared/utils/groupBy.mjs';

const MAX_INT4 = 2_147_483_647;

/**
 * What an ETag needs, without the data: the two newest wars and the last write to the requested
 * wars. A season without `last_updated` is an import that did not finish, so it does not exist.
 *
 * @param {number | null} [war] - War number, or null for all wars.
 * @returns {Promise<{ current: number, previous: number, updatedAt: Date } | null>} `previous` is
 *   the stored war before `current`, which is not always one less. null if no such war is stored.
 */
export async function getWarVersion(war = null) {
    const stamped = { last_updated: { not: null } };
    const [[newest, previous = newest], row] = await Promise.all([
        db.h1_season.findMany({
            where: stamped,
            orderBy: { season: 'desc' },
            take: 2,
            select: { season: true },
        }),
        db.h1_season.findFirst({
            where: war === null ? stamped : { ...stamped, season: war },
            orderBy: { last_updated: 'desc' },
            select: { last_updated: true },
        }),
    ]);
    if (!newest || !row?.last_updated) return null;
    return {
        current: newest.season,
        previous: previous.season,
        updatedAt: row.last_updated,
    };
}

/**
 * @typedef {object} WarRow
 * @property {number} season - War number.
 * @property {number[]} points_max - Points of the ten sectors, indexed by enemy id.
 * @property {number} started - First snapshot.
 * @property {number} ended - Last snapshot.
 * @property {number | null} won - The snapshot in which all three factions are defeated.
 * @property {number | null} step - Median seconds between two snapshots; null with only one.
 * @property {boolean} has_statistics - Whether kills, missions and players are stored.
 * @property {import('@/shared/enums/events.mjs').Event[]} events - Battles, oldest first.
 */

/**
 * One row per war with its battles, newest war first. Measured with 163 wars: 90 ms for all,
 * 20 ms for the longest one.
 *
 * @param {number | null} [war] - War number, or null for all wars.
 * @returns {Promise<WarRow[]>}
 */
export async function getWars(war = null) {
    // A range, and not `war IS NULL OR season = war`: each form of the query can use the index.
    const first = war ?? 0;
    const last = war ?? MAX_INT4;
    const [rows, events] = await Promise.all([
        db.$queryRaw`
            SELECT w.season, w.points_max, s.started, s.ended, s.won, s.step,
              -- min() and not EXISTS, which reads the whole table for each war without rows.
              (SELECT min(bucket) FROM h1_statistic t WHERE t.season = w.season)
                IS NOT NULL AS has_statistics
            FROM h1_season w
            JOIN (
              SELECT season,
                min(time) AS started,
                max(time) AS ended,
                min(time) FILTER (WHERE defeated = 3) AS won,
                percentile_disc(0.5) WITHIN GROUP (ORDER BY gap) AS step
              FROM (
                SELECT season, max(time) AS time,
                  bucket - lag(bucket) OVER (PARTITION BY season ORDER BY bucket) AS gap,
                  count(*) FILTER (WHERE status = 'defeated') AS defeated
                FROM h1_status
                WHERE season BETWEEN ${first} AND ${last}
                GROUP BY season, bucket
                HAVING count(*) = 3
              ) b
              GROUP BY season
            ) s USING (season)
            WHERE w.last_updated IS NOT NULL
            ORDER BY w.season DESC
        `,
        // Raw, because the client needs three times as long for the 6,300 battles of all wars.
        db.$queryRaw`
            SELECT season, type, event_id, start_time, end_time, region, enemy,
              points, points_max, status, players_at_start
            FROM h1_event
            WHERE season BETWEEN ${first} AND ${last}
            ORDER BY start_time, event_id
        `,
    ]);
    const bySeason = groupBy(events, (event) => event.season);
    return rows.map((row) => ({ ...row, events: bySeason.get(row.season) ?? [] }));
}

/**
 * The parts of one war that the list of wars does not have.
 *
 * @param {number} war - War number.
 * @returns {Promise<{
 *   snapshots: Array<{ time: number, data: Array<{ points: number, status: string }> }>,
 *   statistics: any[],
 *   progress: Array<{ type: string, event_id: number, time: number, points: number }>,
 * }>} `snapshots` has one entry for each stored moment, indexed by enemy id. `statistics` has
 *   the newest row of each faction.
 */
export async function getWarDetails(war) {
    const [rows, statistics, progress] = await Promise.all([
        // Grouped in the database: a third of the rows, and one war has up to 16,500.
        db.$queryRaw`
            SELECT max(time) AS time,
              array_agg(points ORDER BY enemy) AS points,
              array_agg(status ORDER BY enemy) AS status
            FROM h1_status
            WHERE season = ${war}
            GROUP BY bucket
            HAVING count(*) = 3
            ORDER BY bucket
        `,
        // For each faction apart: a poll writes them one by one, so the newest bucket can be
        // incomplete. LATERAL, because DISTINCT ON reads all rows of the war.
        db.$queryRaw`
            SELECT s.*
            FROM (VALUES (0), (1), (2)) f (enemy)
            CROSS JOIN LATERAL (
              SELECT * FROM h1_statistic
              WHERE season = ${war} AND enemy = f.enemy
              ORDER BY bucket DESC
              LIMIT 1
            ) s
        `,
        db.h1_event_progress.findMany({
            where: { linked_event: { season: war } },
            orderBy: { bucket: 'asc' },
            select: { type: true, event_id: true, time: true, points: true },
        }),
    ]);
    return {
        snapshots: rows.map(({ time, points, status }) => ({
            time,
            data: points.map((value, enemy) => ({
                points: value,
                status: status[enemy],
            })),
        })),
        statistics,
        progress,
    };
}
