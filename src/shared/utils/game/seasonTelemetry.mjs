/**
 * @typedef {object} TelemetryRow
 * @property {number} kills - Enemies killed.
 * @property {number} accidentals - Helldivers killed by their own side.
 * @property {number} missions - Missions played.
 * @property {number} successful_missions - Missions won.
 * @property {number} total_mission_difficulty - Sum of the difficulty (1-15) of the won missions.
 * @property {number} peak_players - Most players online at once.
 */

const FACTIONS = ['bugs', 'cyborgs', 'illuminate'];

/**
 * A season's player statistics, or null when none were ever recorded (seasons before 157).
 * getCampaign writes 0 for a missing row because the public API answers so. Read this, not
 * those zeros, to know whether a number is real.
 *
 * @param {object | null | undefined} data - getCampaign shape.
 * @returns {{ global: TelemetryRow, factions: Array<TelemetryRow | null> } | null}
 *   `factions[enemy]` is null when nobody fought that faction.
 */
export function seasonTelemetry(data) {
    const series = data?.playerTimeseries ?? [];
    if (!series.length) return null;

    // The counters of the factions are disjoint, so their sum is the season total.
    const read = (rows, key) => {
        const sum = (field) => rows.reduce((n, r) => n + Number(r[field] ?? 0), 0);
        return {
            kills: sum('kills'),
            accidentals: sum('accidentals'),
            missions: sum('missions'),
            successful_missions: sum('successful_missions'),
            total_mission_difficulty: sum('total_mission_difficulty'),
            peak_players: series.reduce((m, p) => Math.max(m, p[key]), 0),
        };
    };
    const status = data.status ?? [];
    return {
        global: read(status, 'total'),
        factions: FACTIONS.map((key, enemy) => {
            const row = read(
                status.filter((r) => r.enemy === enemy),
                key,
            );
            return row.missions > 0 ? row : null;
        }),
    };
}
