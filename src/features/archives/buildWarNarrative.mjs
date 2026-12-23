import { EVENT_TYPE, EVENT_STATUS } from '@/shared/enums/events.mjs';
import factions from '@/shared/enums/factions.mjs';
import { warMoments } from '@/shared/utils/game/warMoments.mjs';
import { seasonRecord } from '@/shared/utils/game/seasonRecord.mjs';
import { getEventRegionLabel } from '@/shared/utils/game/getEventRegionLabel.mjs';
import {
    PHRASES,
    pickVariant,
    PHRASE_KEY,
} from '@/features/archives/narrativePhrasing.mjs';
import { formatNumber } from '@/shared/utils/format/formatNumber.mjs';
import { dayOf, SECONDS_PER_DAY } from '@/shared/utils/game/warClock.mjs';

function factionName(enemy) {
    return (factions[enemy]?.name ?? 'Unknown forces').replace(/^The\s+/i, '');
}

const SURGE_FACTOR = 1.4; // a peak ≥ 1.4× baseline is a "rally"
const COLLAPSE_FACTOR = 0.6; // a trough ≤ 0.6× baseline is "the front grows quiet"

function median(nums) {
    if (nums.length === 0) return 0;
    const s = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Player surge/collapse beats from the per-bucket player timeseries. The single
 * most extreme surge and the single most extreme collapse (past the opening
 * ramp) are emitted when they clear their thresholds — at most 2 beats.
 *
 * @param {Array<{ time:number, day:number, total:number }>} playerTimeseries - per-bucket player count samples
 * @param {number} season - phrasing seed
 * @returns {Array<{ time:number, day:number, kind:'surge'|'collapse', text:string }>}
 */
function buildPlayerBeats(playerTimeseries, season) {
    const series = playerTimeseries ?? [];
    if (series.length < 2) return [];

    const baseline = median(series.map((p) => p.total));
    if (baseline <= 0) return [];

    /** @type {Array<{ time:number, day:number, kind:'surge'|'collapse', text:string }>} */
    const beats = [];

    // Surge: global max, anywhere.
    const peak = series.reduce((a, b) => (b.total > a.total ? b : a));
    if (peak.total >= SURGE_FACTOR * baseline) {
        beats.push({
            time: peak.time,
            day: peak.day,
            kind: 'surge',
            text: pickVariant(
                PHRASES.surge,
                season,
                peak.time | 0,
            )(formatNumber(peak.total)),
        });
    }

    // Collapse: global min, skipping the first (opening-ramp) bucket.
    const tail = series.slice(1);
    const trough = tail.reduce((a, b) => (b.total < a.total ? b : a));
    if (trough.total <= COLLAPSE_FACTOR * baseline) {
        beats.push({
            time: trough.time,
            day: trough.day,
            kind: 'collapse',
            text: pickVariant(
                PHRASES.collapse,
                season,
                trough.time | 0,
            )(formatNumber(trough.total)),
        });
    }

    return beats;
}

/**
 * One "war by the numbers" beat from the season telemetry totals, anchored at
 * `lastTime` (the end of the war) so the orchestrator can order it just before the
 * closing outcome beat. Returns `null` for telemetry-less seasons.
 *
 * @param {{ kills:number, missions:number, accidentals:number } | null} telemetry season telemetry totals
 * @param {number} lastTime end of the war, for anchoring
 * @param {number} day season day number
 * @param {number} season season number for phrase variant selection
 * @returns {{ time:number, day:number, kind:'numbers', text:string } | null} beat object or null if no telemetry
 */
function buildNumbersBeat(telemetry, lastTime, day, season) {
    if (!telemetry) return null;
    const text = pickVariant(PHRASES.numbers, season, PHRASE_KEY.numbers)(
        formatNumber(telemetry.kills),
        formatNumber(telemetry.missions),
        formatNumber(telemetry.accidentals),
    );
    return { time: lastTime, day, kind: 'numbers', text };
}

/** One Ministry-voice field report for a resolved event, via seeded phrasing. */
function describeEvent(e, season) {
    const region = getEventRegionLabel(e);
    const enemy = factionName(e.enemy);
    if (e.type === EVENT_TYPE.ATTACK) {
        if (e.status === EVENT_STATUS.SUCCESS)
            return pickVariant(PHRASES.attackWon, season, e.event_id)(region, enemy);
        if (e.status === EVENT_STATUS.FAIL)
            return pickVariant(PHRASES.attackLost, season, e.event_id)(region, enemy);
        return '';
    }
    if (e.type === EVENT_TYPE.DEFEND) {
        if (e.status === EVENT_STATUS.SUCCESS)
            return pickVariant(PHRASES.defendWon, season, e.event_id)(region, enemy);
        if (e.status === EVENT_STATUS.FAIL)
            return pickVariant(PHRASES.defendLost, season, e.event_id)(region, enemy);
        return '';
    }
    return '';
}

/** One Ministry-voice line for a war moment; '' = not told. */
function describeMoment(m, record, season) {
    const enemy = factionName(m.enemy);
    if (m.kind === 'arrival') {
        // The opening beat covers the faction that started the war.
        if (m.isWarStart) return '';
        return pickVariant(PHRASES.arrival, season, m.enemy + 1)(enemy);
    }
    if (m.kind === 'assault')
        return pickVariant(PHRASES.breakthrough, season, m.enemy)(enemy);
    if (m.kind === 'cascade') {
        const { regions, durationSec, length, startTime } = m.cascade;
        const span = Math.max(1, Math.round(durationSec / SECONDS_PER_DAY));
        const home =
            regions[regions.length - 1] <= 0 ?
                ' The breach reached the inner regions; the Ministry calls this a controlled withdrawal.'
            :   '';
        return pickVariant(PHRASES.cascade, season, startTime | 0)(
            enemy,
            length,
            span === 1 ? 'in a single day' : `over ${span} days`,
            home,
        );
    }
    if (m.isFirstCapture)
        return pickVariant(PHRASES.homeworldFalls, season, m.enemy + 10)(enemy);
    // The closing beat tells the fall of Super Earth.
    const { type, region, status } = m.event;
    if (
        type === EVENT_TYPE.DEFEND &&
        region === 0 &&
        status === EVENT_STATUS.FAIL &&
        record.outcome === 'defeat' &&
        record.faction === m.enemy
    )
        return '';
    return describeEvent(m.event, season);
}

/** The closing victory/defeat beat, via seeded phrasing. */
function describeOutcome(outcome, season) {
    if (outcome.outcome === 'victory') {
        const enemy = outcome.faction != null ? factionName(outcome.faction) : null;
        const attribution = enemy ? ` The ${enemy} were the last to fall.` : '';
        return pickVariant(PHRASES.victory, season, PHRASE_KEY.victory)(attribution);
    }
    const enemy = outcome.faction != null ? factionName(outcome.faction) : null;
    if (enemy) return pickVariant(PHRASES.defeat, season, PHRASE_KEY.defeat)(enemy);
    return pickVariant(PHRASES.defeatGeneric, season, PHRASE_KEY.defeat)();
}

/**
 * After chronological sort, drops the LATER of two adjacent opposite-sentiment
 * highlight beats (surge↔collapse, same day) — surge/collapse are the global
 * max/min of one series so same-day adjacency is near-impossible; this is a
 * cheap safety net. Per-event/opening/outcome beats (no `kind`) are never dropped.
 */
// Only surge↔collapse are opposites; numbers beats are intentionally never suppressed.
const OPPOSITE = { surge: 'collapse', collapse: 'surge' };
function coherenceGuard(beats) {
    const out = [];
    for (const beat of beats) {
        const prev = out[out.length - 1];
        if (
            prev &&
            beat.kind &&
            prev.kind &&
            OPPOSITE[beat.kind] === prev.kind &&
            beat.day === prev.day
        ) {
            continue; // skip this one — keep the earlier (already-placed) beat
        }
        out.push(beat);
    }
    return out;
}

/**
 * Build the ordered War Narrative beats for a season. Deterministic (no
 * Math.random) so the server-rendered output is stable.
 *
 * @param {object} data - getCampaign shape: events[], status[], snapshots[],
 *   introduction_order.order[], points_max.points[], playerTimeseries[], war_start.
 * @param {{ kills:number, missions:number, accidentals:number } | null} [telemetry]
 *   - season telemetry totals (seasonTelemetry); null ⇒ no numbers beat.
 * @param {{ outcome: string|null, faction: number|null, end: number|null }} [record] - seasonRecord output.
 * @returns {Array<{ day:number, text:string }>}
 */
export function buildWarNarrative(data, telemetry = null, record = seasonRecord(data)) {
    const events = data?.events ?? [];
    if (events.length === 0) return [];

    const season = data?.season ?? 0;
    const warStart =
        data?.war_start ??
        events.reduce((m, e) => Math.min(m, e.start_time ?? Infinity), Infinity);
    if (!Number.isFinite(warStart)) return [];

    /** @type {Array<{ time:number, day:number, order:number, kind?:string, text:string }>} */
    const beats = [];
    let seq = 0;

    // Opening.
    beats.push({
        time: warStart,
        day: 1,
        order: seq++,
        text: pickVariant(PHRASES.opening, season, PHRASE_KEY.opening)(),
    });

    // Nothing is told after the end of the war: the closing beat has the last word.
    const lastTime = Math.max(record.end ?? warStart, warStart);
    const lastDay = dayOf(lastTime, warStart);

    for (const m of warMoments(data, lastTime)) {
        const text = describeMoment(m, record, season);
        if (!text) continue;
        beats.push({ time: m.time, day: dayOf(m.time, warStart), order: seq++, text });
    }

    // Player beats carry a `kind`; clamp their time so none sorts after the closing beat.
    for (const pb of buildPlayerBeats(data?.playerTimeseries ?? [], season)) {
        beats.push({
            ...pb,
            time: Math.min(pb.time, lastTime),
            day: Math.min(pb.day, lastDay),
            order: seq++,
        });
    }

    // Outcome (caps the chronicle) + the numbers beat just before it.
    const numbers = buildNumbersBeat(telemetry, lastTime, lastDay, season);
    if (numbers) beats.push({ ...numbers, order: seq++ });
    if (record.outcome && record.outcome !== 'running') {
        beats.push({
            time: lastTime,
            day: lastDay,
            order: seq,
            text: describeOutcome(record, season),
        });
    }

    beats.sort((a, b) => a.time - b.time || a.order - b.order);
    return coherenceGuard(beats).map(({ day, text }) => ({ day, text }));
}
