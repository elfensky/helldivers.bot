import map from '@/shared/enums/map.mjs';
import factions from '@/shared/enums/factions.mjs';
import { SECTOR_COUNT } from '@/shared/enums/worlds.mjs';
import { CAMPAIGN_STATUS, EVENT_STATUS, EVENT_TYPE } from '@/shared/enums/events.mjs';
import { campaignFront } from '@/shared/utils/game/campaignFront.mjs';
import { detectChanges } from '@/shared/utils/game/detectChanges.mjs';
import { isCapture } from '@/shared/utils/game/eventFilters.mjs';
import { getEventRegionLabel } from '@/shared/utils/game/getEventRegionLabel.mjs';
import { getWarOutcome } from '@/shared/utils/game/getWarOutcome.mjs';

/**
 * The one detector of war changes. Web push and Discord both send from its list. It is pure
 * and knows neither of them.
 *
 * @typedef {import('@/shared/enums/events.mjs').Event} Event
 *
 * @typedef {object} Front
 * @property {string} status - Campaign status of the faction.
 * @property {number | null} held - Sectors that the Helldivers hold; null while unknown.
 *
 * @typedef {{ season: number, factions: Front[] }} Fronts - `factions` is indexed by enemy id.
 *
 * @typedef {object} WarState
 * @property {number} season - War number.
 * @property {Array<{ enemy: number, status: string, points: number, points_max: number }>} status - Latest row per faction.
 * @property {Event[]} events - All events of the war.
 *
 * @typedef {{ kind: 'event_started'|'event_won'|'event_lost', event: Event }} BattleChange
 * @typedef {{ kind: 'war_won'|'war_lost', season: number, enemy: number | null }} WarResult
 * @typedef {{ kind: 'war_started', season: number }} WarStart
 * @typedef {{ kind: 'faction_joined'|'faction_defeated', enemy: number }} FactionChange
 * @typedef {{ kind: 'sector_captured'|'sector_lost', enemy: number, region: number }} SectorChange
 * @typedef {BattleChange | WarResult | WarStart | FactionChange | SectorChange} WarChange
 */

/**
 * The result of a war, or null without a clear signal. `isCurrent: true` turns off the
 * "ended without a win, so lost" fallback of `getWarOutcome`: a false "war lost" is worse
 * than no message.
 *
 * @param {WarState} war - One war.
 * @returns {WarResult | null}
 */
export function warResult({ season, status, events }) {
    const result = getWarOutcome({ status, events }, { isCurrent: true });
    if (result?.outcome === 'victory')
        return { kind: 'war_won', season, enemy: result.faction };
    if (result?.outcome === 'defeat')
        return { kind: 'war_lost', season, enemy: result.faction };
    return null;
}

/**
 * @param {WarState['status'][number] | undefined} row - Latest status of the faction.
 * @param {Front | undefined} prev - Its baseline in the same war.
 * @param {Event | undefined} attack - Defend event that runs, or that was won in this poll.
 * @returns {Front}
 */
function nextFront(row, prev, attack) {
    // HD1 can report a fallen faction as active once more after the last snapshot (war 162).
    if (
        row?.status === CAMPAIGN_STATUS.DEFEATED ||
        prev?.status === CAMPAIGN_STATUS.DEFEATED
    )
        return { status: CAMPAIGN_STATUS.DEFEATED, held: SECTOR_COUNT };
    if (!row || row.status === CAMPAIGN_STATUS.HIDDEN)
        return { status: CAMPAIGN_STATUS.HIDDEN, held: 0 };
    // A faction joins with sectors that the Helldivers hold already, so its 0 was not a count.
    let held = prev?.status === CAMPAIGN_STATUS.HIDDEN ? null : (prev?.held ?? null);
    // HD1 can leave out the maximum. Without it the sectors cannot be counted.
    if (!(row.points_max > 0)) return { status: row.status, held };
    if (!attack)
        return {
            status: row.status,
            held: Math.min(SECTOR_COUNT, campaignFront(row.points, row.points_max).held),
        };
    // An attack takes points from its sector at once, but the sector falls only when the
    // defence is lost. Until then it keeps its owner; the sectors behind it are held.
    if (held !== null && attack.region > 0)
        // SECTOR_COUNT bounds the result: the loops of diffFront run once for each sector, and a
        // stored region number can be wrong.
        held = Math.min(SECTOR_COUNT, attack.region, Math.max(attack.region - 1, held));
    return { status: row.status, held };
}

/**
 * @param {Front} prev - Baseline.
 * @param {Front} next - State of this poll.
 * @param {number} enemy - Faction id.
 * @returns {Array<FactionChange | SectorChange>}
 */
function diffFront(prev, next, enemy) {
    if (prev.status !== next.status) {
        if (next.status === CAMPAIGN_STATUS.DEFEATED)
            return [{ kind: 'faction_defeated', enemy }];
        if (prev.status === CAMPAIGN_STATUS.HIDDEN)
            return [{ kind: 'faction_joined', enemy }];
    }
    /** @type {SectorChange[]} */
    const changes = [];
    if (prev.held === null || next.held === null) return changes;
    for (let region = prev.held + 1; region <= next.held; region++)
        changes.push({ kind: 'sector_captured', enemy, region });
    for (let region = prev.held; region > next.held; region--)
        changes.push({ kind: 'sector_lost', enemy, region });
    return changes;
}

/**
 * HD1 closes an attack that still runs when the war ends as a success (war 159). Until its
 * bar is full it counts as active, so it never gives a false capture.
 *
 * @param {Event} event - Any event.
 * @returns {Event['status']}
 */
const battleStatus = (event) =>
    (
        event.type === EVENT_TYPE.ATTACK &&
        event.status === EVENT_STATUS.SUCCESS &&
        !isCapture(event)
    ) ?
        /** @type {Event['status']} */ (EVENT_STATUS.ACTIVE)
    :   event.status;

/**
 * Find what changed since the last poll.
 *
 * A war result is in the list on each poll while its war is one of the two newest, because a
 * sender can need a retry. Each sender compares `season` with its own marker. All other
 * changes come once.
 *
 * @param {object} state - Baselines and wars.
 * @param {object[] | null} state.prevEvents - Event baseline; null gives no battle changes.
 * @param {Fronts | null} state.prevFronts - Front baseline; null gives no war start, faction
 *   or sector changes.
 * @param {WarState[]} state.wars - The newest wars, newest first; at least one.
 * @returns {{ changes: WarChange[], events: object[], fronts: Fronts }} `events` and
 *   `fronts` are the next baselines.
 */
export function detectWarChanges({ prevEvents, prevFronts, wars }) {
    const [current] = wars;
    const sameWar = prevFronts?.season === current.season;
    const prev = sameWar ? prevFronts?.factions : undefined;

    // The points come from the first HD1 call of a poll and the results from the second. The
    // points of a defence that was just won can thus be older than its result.
    /** @param {Event} event - Battle of the current war. */
    const justWon = (event) =>
        event.status === EVENT_STATUS.SUCCESS &&
        prevEvents?.some(
            (e) =>
                e.type === event.type &&
                e.event_id === event.event_id &&
                e.status === EVENT_STATUS.ACTIVE,
        );
    const next = [0, 1, 2].map((enemy) =>
        nextFront(
            current.status.find((row) => row.enemy === enemy),
            prev?.[enemy],
            current.events.find(
                (e) =>
                    e.type === EVENT_TYPE.DEFEND &&
                    e.enemy === enemy &&
                    (e.status === EVENT_STATUS.ACTIVE || justWon(e)),
            ),
        ),
    );
    const moves = prev ? next.flatMap((front, i) => diffFront(prev[i], front, i)) : [];
    // Both wars: a battle that ends with its war can get its result after the next war starts.
    const events = wars.toReversed().flatMap((war) =>
        war.events.map((event) => ({
            type: event.type,
            event_id: event.event_id,
            status: battleStatus(event),
            enemy: event.enemy,
            region: event.region,
            season: event.season ?? war.season,
        })),
    );
    // After an outage, a battle can be over before it is seen. It is too late to announce its start.
    const battles = detectChanges(
        /** @type {Event[] | null} */ (prevEvents),
        events,
    ).filter(
        ({ kind, event }) =>
            kind !== 'event_started' ||
            // The status of HD1, not the one of `battleStatus`.
            current.events.some(
                (e) =>
                    e.type === event.type &&
                    e.event_id === event.event_id &&
                    e.status === EVENT_STATUS.ACTIVE,
            ),
    );
    const started = prevFronts != null && prevFronts.season < current.season;

    return {
        changes: [
            ...wars
                .toReversed()
                .map(warResult)
                .filter((result) => result !== null),
            ...(started ?
                [{ kind: /** @type {const} */ ('war_started'), season: current.season }]
            :   []),
            ...moves.filter((c) => c.kind.startsWith('faction_')),
            ...battles,
            ...moves.filter((c) => c.kind.startsWith('sector_')),
        ],
        events,
        fronts: { season: current.season, factions: next },
    };
}

/**
 * The first value of a "last war" marker, so that an old war is never announced.
 *
 * @param {WarState[]} wars - The newest wars, newest first.
 * @returns {number}
 */
export function startMarker(wars) {
    const [newest] = wars;
    if (!newest) return 0;
    return warResult(newest) ? newest.season : newest.season - 1;
}

/**
 * Drop each change that a stronger change in the same list already tells. A sender calls
 * this after its own filter.
 *
 * @param {WarChange[]} changes - The changes that the sender wants.
 * @returns {WarChange[]}
 */
export function withoutRepeats(changes) {
    return changes.filter((change) => {
        if (change.kind === 'event_won' && change.event.type === EVENT_TYPE.ATTACK)
            return !changes.some(
                (c) => c.kind === 'faction_defeated' && c.enemy === change.event.enemy,
            );
        if (change.kind === 'sector_lost')
            return !changes.some(
                (c) =>
                    c.kind === 'event_lost' &&
                    c.event.type === EVENT_TYPE.DEFEND &&
                    c.event.enemy === change.enemy &&
                    c.event.region === change.region,
            );
        return true;
    });
}

/**
 * The words for a change, the same in each sender.
 *
 * @param {WarChange} change - Any change of the list.
 * @returns {{ title: string, body: string }}
 */
export function changeText(change) {
    switch (change.kind) {
        case 'war_won':
            return {
                title: `War ${change.season} is won`,
                body: 'All enemy factions are defeated. Super Earth prevails.',
            };
        case 'war_lost':
            return {
                title: `War ${change.season} is lost`,
                body: 'Super Earth has fallen.',
            };
        case 'war_started':
            return {
                title: `War ${change.season} has begun`,
                body: 'Report for duty, Helldiver.',
            };
        case 'faction_joined':
            return {
                title: `${factions[change.enemy].name} join the war`,
                body: 'A new front is open.',
            };
        case 'faction_defeated':
            return {
                title: `${factions[change.enemy].name} are defeated`,
                body: 'Their homeworld is captured.',
            };
        case 'sector_captured':
        case 'sector_lost': {
            const captured = change.kind === 'sector_captured';
            return {
                title: `${map[change.enemy][change.region].region} ${captured ? 'captured' : 'lost'}`,
                body: `${factions[change.enemy].name} ${captured ? 'lose' : 'gain'} ground.`,
            };
        }
        default:
            return battleText(change);
    }
}

/**
 * @param {BattleChange} change - A battle change.
 * @returns {{ title: string, body: string }}
 */
function battleText({ kind, event }) {
    const region = getEventRegionLabel(event);
    const isDefend = event.type === EVENT_TYPE.DEFEND;
    const type = isDefend ? 'Defend' : 'Attack';
    switch (kind) {
        case 'event_started':
            return {
                title: isDefend ? `${region} under attack` : `Capturing ${region}`,
                body: `${type} event started`,
            };
        case 'event_won':
            return {
                title: isDefend ? `${region} defended` : `${region} captured`,
                body: `${type} event won!`,
            };
        case 'event_lost':
            return {
                title: isDefend ? `${region} lost` : `${region} held`,
                body: `${type} event lost`,
            };
        default:
            return { title: 'Campaign Update', body: `Season ${event.season || ''}` };
    }
}
