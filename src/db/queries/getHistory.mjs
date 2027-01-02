import db from '@/db/db';

/**
 * The last complete stored state of each war in each interval, oldest first. Two wars that share
 * an interval have one entry each.
 *
 * @param {object} range - Which entries.
 * @param {number | null} range.war - War number, or null for all wars.
 * @param {number} range.interval - Seconds; a multiple of the bucket size.
 * @param {number} range.from - First entry, as unix seconds on an interval.
 * @param {number} range.to - End, as unix seconds on an interval. Not included.
 * @param {{ time: number, war: number } | null} range.after - The last entry of the page before.
 * @param {number} range.limit - Most entries to read.
 * @returns {Promise<Array<{ time: number, war: number, factions: any[] }>>} `factions` is indexed by
 *   enemy id. `players` and the counters are null where no statistics are stored.
 */
export async function getHistory({ war, interval, from, to, after, limit }) {
    const first = war ?? 0;
    const last = war ?? 2_147_483_647;
    // The last bucket of a war: the victory, because a poll can store one 'active' row after it
    // (war 162), and the last stamp, because a poll stamps the war after it stored all rows.
    const rows = await db.$queryRaw`
        WITH won AS (
          SELECT season, min(bucket) AS bucket
          FROM (
            SELECT season, bucket
            FROM h1_status
            WHERE season BETWEEN ${first} AND ${last} AND status = 'defeated'
            GROUP BY season, bucket
            HAVING count(*) = 3
          ) d
          GROUP BY season
        ), moments AS (
          SELECT season, bucket, bucket - bucket % ${interval}::int AS time
          FROM h1_status
          WHERE season BETWEEN ${first} AND ${last}
            AND bucket >= ${Math.max(from, after?.time ?? 0)} AND bucket < ${to}
          GROUP BY season, bucket
          HAVING count(*) = 3
        ), entries AS (
          SELECT time, season, max(m.bucket) AS bucket
          FROM moments m
          JOIN h1_season w USING (season)
          LEFT JOIN won USING (season)
          WHERE w.last_updated IS NOT NULL
            AND m.bucket <= least(extract(epoch FROM w.last_updated), won.bucket)
            AND (time, season) > (${after?.time ?? -1}::int, ${after?.war ?? 0}::int)
          GROUP BY time, season
          ORDER BY time, season
          LIMIT ${limit}
        )
        SELECT e.time AS entry, s.season, s.status, s.points, s.points_taken,
          t.players, t.missions, t.successful_missions, t.kills, t.deaths, t.accidentals,
          t.shots, t.hits
        FROM entries e
        JOIN h1_status s USING (season, bucket)
        LEFT JOIN h1_statistic t USING (season, bucket, enemy)
        ORDER BY e.time, s.season, s.enemy
    `;
    const entries = [];
    for (let i = 0; i < rows.length; i += 3)
        entries.push({
            time: rows[i].entry,
            war: rows[i].season,
            factions: rows.slice(i, i + 3),
        });
    return entries;
}
