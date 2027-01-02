import { FACTION_SLUG_BY_ID } from '@/shared/enums/factions.mjs';
import { CAMPAIGN_STATUS, EVENT_STATUS, EVENT_TYPE } from '@/shared/enums/events.mjs';
import { HOMEWORLD_REGION, SECTOR_COUNT } from '@/shared/enums/worlds.mjs';
import { campaignFront } from '@/shared/utils/game/campaignFront.mjs';
import { countOutcomes } from '@/shared/utils/game/eventFilters.mjs';
import { getEventRegionLabel } from '@/shared/utils/game/getEventRegionLabel.mjs';
import { seasonRecord } from '@/shared/utils/game/seasonRecord.mjs';
import { groupBy } from '@/shared/utils/groupBy.mjs';
import { isoTime } from '@/shared/utils/time.mjs';
import { eventKey, warTimeline } from './warTimeline.mjs';

const WAR_STATUS = { victory: 'won', defeat: 'lost', running: 'running' };
const EVENT_RESULT = {
    [EVENT_STATUS.ACTIVE]: 'active',
    [EVENT_STATUS.SUCCESS]: 'won',
    [EVENT_STATUS.FAIL]: 'lost',
};
const ALL_DEFEATED = [0, 1, 2].map(() => ({ status: CAMPAIGN_STATUS.DEFEATED }));

/**
 * The result of a war, from the same function as the archive pages.
 *
 * @param {import('@/db/queries/getWars.mjs').WarRow} war - One war.
 * @param {number} current - Number of the newest war.
 * @param {Array<{ time: number, data: object[] }>} [snapshots] - Default: only the closing one,
 *   which is all that the result needs.
 * @returns {ReturnType<typeof seasonRecord>}
 */
export function warRecord(
    war,
    current,
    snapshots = [{ time: war.won ?? war.ended, data: war.won ? ALL_DEFEATED : [] }],
) {
    return seasonRecord(
        { events: war.events, snapshots, war_start: war.started },
        { isCurrent: war.season === current },
    );
}

/**
 * The battles of a war, none of which ends after a closed war. An attack that the end of the
 * war closed has a later end time in the source (wars 107 and 159).
 *
 * @param {ReturnType<typeof seasonRecord>} record - From `warRecord`.
 * @param {number} end - End of the war, or the last snapshot while it runs.
 * @returns {any[]}
 */
export const warEvents = ({ outcome, events }, end) =>
    outcome === 'running' ? events : (
        events.map((e) => ({ ...e, end_time: Math.min(e.end_time, end) }))
    );

/**
 * @param {import('@/db/queries/getWars.mjs').WarRow} war - One war.
 * @param {ReturnType<typeof seasonRecord>} record - Its `warRecord`.
 * @returns {object} An item of `GET /api/h1/wars`.
 */
export function projectWar(war, record) {
    const running = record.outcome === 'running';
    const defends = countOutcomes(
        record.events.filter((e) => e.type === EVENT_TYPE.DEFEND),
    );
    const attacks = countOutcomes(
        record.events.filter((e) => e.type === EVENT_TYPE.ATTACK),
    );
    return {
        war: war.season,
        status: WAR_STATUS[record.outcome ?? 'running'],
        startedAt: isoTime(war.started),
        endedAt: running || record.end === null ? null : isoTime(record.end),
        durationSeconds: running ? null : record.durationSec,
        decidedBy: record.faction === null ? null : FACTION_SLUG_BY_ID[record.faction],
        counts: {
            defendsWon: defends.wins,
            defendsLost: defends.losses,
            attacksWon: attacks.wins,
            attacksLost: attacks.losses,
        },
        snapshotSeconds: war.step,
        hasStatistics: war.has_statistics,
    };
}

/**
 * @param {import('@/shared/enums/events.mjs').Event & { players_at_start?: number | null }} event - One battle.
 * @param {Array<{ time: number, points: number }> | undefined} progress - Its stored course.
 * @returns {object}
 */
function projectEvent(event, progress) {
    return {
        id: eventKey(event),
        type: event.type,
        faction: FACTION_SLUG_BY_ID[event.enemy],
        sector: event.region,
        sectorName: getEventRegionLabel(event),
        status: EVENT_RESULT[event.status],
        startedAt: isoTime(event.start_time ?? 0),
        endsAt: isoTime(event.end_time ?? 0),
        points: event.points,
        pointsMax: event.points_max,
        playersAtStart: event.players_at_start ?? null,
        progress:
            progress?.map(({ time, points }) => ({ time: isoTime(time), points })) ??
            null,
    };
}

const STATISTICS = {
    players: 'players',
    missions: 'missions',
    missionsWon: 'successful_missions',
    kills: 'kills',
    deaths: 'deaths',
    accidentals: 'accidentals',
    shots: 'shots',
    hits: 'hits',
};

/**
 * @param {Record<string, unknown> | undefined} row - One faction in `h1_statistic`.
 * @returns {Record<string, number | null>} null where nothing is stored.
 */
export const projectStatistics = (row) =>
    Object.fromEntries(
        Object.entries(STATISTICS).map(([name, column]) => [
            name,
            row?.[column] == null ? null : Number(row[column]),
        ]),
    );

/**
 * The state of each faction in the last snapshot.
 *
 * @param {object} state - One war.
 * @param {Array<{ time: number, data: Array<{ points: number, status: string }> }>} state.snapshots -
 *   Snapshots up to the end of the war, oldest first.
 * @param {number[]} state.pointsMax - Points of the ten sectors, indexed by enemy id.
 * @param {object[]} state.events - Battles.
 * @param {any[]} state.statistics - Last statistics row per faction; empty if not stored.
 * @returns {object[]}
 */
export function projectFactions({ snapshots, pointsMax, events, statistics }) {
    const last = snapshots[snapshots.length - 1];
    return (last?.data ?? []).map(({ points, status }, enemy) => {
        const joined = snapshots.find(
            (s) => s.data[enemy].status !== CAMPAIGN_STATUS.HIDDEN,
        );
        const max = pointsMax[enemy] ?? 0;
        const front = campaignFront(points, max, (sector) =>
            events.some(
                (e) =>
                    e.type === EVENT_TYPE.DEFEND &&
                    e.status === EVENT_STATUS.ACTIVE &&
                    e.enemy === enemy &&
                    e.region === sector,
            ),
        );
        const active = status === CAMPAIGN_STATUS.ACTIVE && max > 0;
        const row = statistics.find((s) => s.enemy === enemy);
        return {
            faction: FACTION_SLUG_BY_ID[enemy],
            status,
            joinedAt: joined ? isoTime(joined.time) : null,
            points,
            pointsMax: max || null,
            sectorsHeld:
                status === CAMPAIGN_STATUS.DEFEATED ? SECTOR_COUNT
                : active ? Math.min(SECTOR_COUNT, front.held)
                : null,
            front:
                active ?
                    front.held < SECTOR_COUNT ?
                        {
                            sector: front.sector,
                            percent: Math.round(front.percent * 100) / 100,
                        }
                        // Some old wars have more points than the maximum.
                    :   { sector: HOMEWORLD_REGION, percent: 0 }
                :   null,
            ...projectStatistics(row),
        };
    });
}

/**
 * @param {import('@/db/queries/getWars.mjs').WarRow} row - One war.
 * @param {Awaited<ReturnType<typeof import('@/db/queries/getWars.mjs').getWarDetails>>} details - The rest of it.
 * @param {number} current - Number of the newest war.
 * @returns {object} The data of `GET /api/h1/wars/{war}`.
 */
export function projectWarDetails(row, details, current) {
    // A poll between the two queries moves the time of the newest snapshot, so all times come
    // from the snapshots, and none from the row.
    const war = { ...row, started: details.snapshots[0]?.time ?? row.started };
    const record = warRecord(war, current, details.snapshots);
    const end = record.end ?? war.ended;
    const snapshots = /** @type {typeof details.snapshots} */ (record.snapshots);
    const events = warEvents(record, end);
    const progress = groupBy(details.progress, eventKey);
    return {
        ...projectWar(war, record),
        factions: projectFactions({
            snapshots,
            pointsMax: war.points_max,
            events,
            statistics: details.statistics,
        }),
        events: events.map((e) => projectEvent(e, progress.get(eventKey(e)))),
        timeline: warTimeline({
            season: war.season,
            pointsMax: war.points_max,
            snapshots,
            events,
            outcome: record.outcome,
            end,
        }),
    };
}
