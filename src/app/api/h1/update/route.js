import crypto from 'node:crypto';
import { after } from 'next/server';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { performance } from 'perf_hooks';
import { roundedPerformanceTime } from '@/shared/utils/time.mjs';
import { errorResponse, successResponse } from '@/shared/utils/api/responses.mjs';
import { methodNotAllowed } from '@/shared/utils/api/methodNotAllowed.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import db from '@/db/db';
//update
import { updateStatus } from '@/update/status.mjs';
import { updateSeason } from '@/update/season.mjs';
import { loadWars } from '@/update/warState.mjs';
import { detectWarChanges, startMarker } from '@/update/warChanges.mjs';
import { notifyPush } from '@/update/pushNotifier.mjs';
import { notifyDiscord } from '@/update/discordNotifier.mjs';
import { notifyDirect } from '@/update/directNotifier.mjs';
import { computeBucket } from '@/shared/utils/bucketing.mjs';
import { cleanupRateLimitWindows } from '@/shared/utils/api/rateLimit.mjs';
import { isWorkerEnabled } from '@/shared/utils/initializeWorker.mjs';
import { HOLDER_ID, claimLease, persistPollerState } from '@/update/lease.mjs';
import { pruneInstances } from '@/update/instance.mjs';
import { purgeEndedSessions } from '@/update/sessionRetention.mjs';

// Custom header set on the very first poll of a worker session so the
// handler can run a one-time startup pass (e.g. backfill missing seasons).
// Mirror of WORKER_STARTUP_HEADER in public/workers/cronLogic.js — the test
// in src/__tests__/unit/public/workers/cronLogic.test.mjs asserts the two stay aligned.
// HTTP header names are case-insensitive; we read it lowercase here to
// match what `request.headers.get(...)` normalises to.
export const WORKER_STARTUP_HEADER = 'x-worker-startup';

// The season observed on the previous poll (to detect a transition and run
// one closing updateSeason() pass on the outgoing season — HD1 writes a final
// snapshot a few minutes after the transition) and the previous event
// snapshot (push-notification baseline) both live in the lease row, not in
// this process — see src/update/lease.mjs (#517). A holder that just took
// over inherits them, so a transition across a handover is not missed.

// Throttle for the rate-limit window cleanup. The worker polls every
// UPDATE_INTERVAL seconds (20 on both stacks), so we run the purge at most
// hourly (tracked here, not per-restart) to keep the api_rate_limit table tiny
// without a DELETE on every poll. The 0 default makes it fire on the first poll
// after boot. The same hourly pass prunes app_instance and deletes sessions
// that ended more than 90 days ago (#705).
let lastRateLimitCleanup = 0;
const RATE_LIMIT_CLEANUP_INTERVAL_MS = 3_600_000;

// A slow pass can still run when the next poll ends. That poll then leaves its changes to the
// poll after it: two passes with the same baselines would send the same message twice.
// Every call to Discord has a time limit, so a pass always ends.
let announcing = false;

/**
 * Find what changed since the last poll and hand the list to each sender.
 *
 * The baselines come from a new claim, not from the start of the poll: another pass can have
 * moved them since. They are saved before anything is sent: a crash in between loses one message,
 * and the other order would send it twice.
 */
async function announceChanges() {
    const lease = await claimLease();
    if (!lease) return;
    const { prevEvents, prevFronts, lastWarPushed } = lease;
    const wars = await loadWars();
    if (wars.length === 0) return;

    const { changes, events, fronts } = detectWarChanges({
        prevEvents,
        prevFronts,
        wars,
    });
    const lastWar = lastWarPushed ?? startMarker(wars);
    const results = changes.flatMap((c) =>
        c.kind === 'war_won' || c.kind === 'war_lost' ? [c.season] : [],
    );
    const saved = await persistPollerState(HOLDER_ID, {
        prevEvents: events,
        prevFronts: fronts,
        lastWarPushed: Math.max(lastWar, ...results),
    });
    // Another replica took the lease during this poll. It finds the same changes.
    if (!saved) return;

    // Not part of the pass: anyone can register a slow push endpoint, and it must not hold Discord.
    after(() => runSender('push-notify', notifyPush(changes, lastWar)));
    // Also not part of it: 1,000 direct messages take 100 seconds. It reports its own errors.
    after(() => notifyDirect(changes));
    await runSender('discord-notify', notifyDiscord(changes));
}

/**
 * Wait for a sender and report its error, so one sender never stops the other.
 *
 * @param {string} stage - Name of the sender in the error report.
 * @param {Promise<void>} sending - The running sender.
 */
async function runSender(stage, sending) {
    const { error } = await tryCatch(sending);
    if (!error) return;
    console.error(`${stage} error:`, error.message);
    reportError(error, { route: '/api/h1/update', stage });
}

/**
 * Holder-guarded: the row is created by claimLease(), and started_at is
 * reset there whenever the holder changes, so this only ever updates.
 * @param {number} start - performance.now() timestamp when the poll began.
 * @param {string | null} [errorMsg] - Last error message to record, if any.
 */
async function writeHeartbeat(start, errorMsg = null) {
    const { error } = await tryCatch(
        db.worker_heartbeat.updateMany({
            where: { worker_type: 'cron_api_poller', holder_id: HOLDER_ID },
            data: {
                last_beat: new Date(),
                poll_duration_ms: Math.round(performance.now() - start),
                last_error: errorMsg?.slice(0, 500) ?? null,
            },
        }),
    );
    if (error) console.error('Heartbeat write failed:', error.message);
}

export async function GET(request) {
    //INITIALIZE
    const start = performance.now();
    const header = request.headers.get('authorization');
    const key = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!key) return errorResponse(401, start);
    // UPDATE_KEY is a required env var (see .example.env / CLAUDE.md); treat it
    // as a guaranteed string. If it were ever unset the hash comparison below
    // would throw and the request would 500 — same as today.
    const secret = /** @type {string} */ (process.env.UPDATE_KEY);
    const actual = crypto.createHash('sha256').update(key).digest();
    const expected = crypto.createHash('sha256').update(secret).digest();
    if (!crypto.timingSafeEqual(actual, expected)) return errorResponse(401, start);

    // A replica started with WORKER_ENABLED=false opted out and never runs the
    // update. The poller state lives in the lease row (see above and
    // src/update/lease.mjs, #517), so this guard is an operator choice, not a
    // correctness need.
    if (!isWorkerEnabled())
        return errorResponse(403, start, 'worker disabled on this instance');

    // Claim (or renew) the poller lease. Every replica polls; only the
    // holder does the work. A standby answer is deliberately cheap and
    // touches nothing — the holder's heartbeat row must stay the holder's.
    const { data: lease, error: leaseError } = await tryCatch(claimLease());
    if (leaseError) {
        reportError(leaseError, { route: '/api/h1/update', stage: 'lease' });
        return errorResponse(500, start, leaseError.message);
    }
    if (!lease)
        return successResponse(200, start, { role: 'standby', holder: HOLDER_ID });
    const { lastSeasonObserved } = lease;

    // Periodic rate-limit window cleanup (at most hourly), off the response path.
    const nowMs = Date.now();
    if (nowMs - lastRateLimitCleanup > RATE_LIMIT_CLEANUP_INTERVAL_MS) {
        lastRateLimitCleanup = nowMs;
        after(async () => {
            const { error } = await tryCatch(cleanupRateLimitWindows());
            if (error) {
                reportError(error, {
                    route: '/api/h1/update',
                    stage: 'ratelimit-cleanup',
                    level: 'warning',
                });
            }
            const { error: pruneError } = await tryCatch(pruneInstances());
            if (pruneError) {
                reportError(pruneError, {
                    route: '/api/h1/update',
                    stage: 'instance-prune',
                    level: 'warning',
                });
            }
            const { error: sessionError } = await tryCatch(purgeEndedSessions());
            if (sessionError) {
                reportError(sessionError, {
                    route: '/api/h1/update',
                    stage: 'session-purge',
                    level: 'warning',
                });
            }
        });
    }

    //STATUS
    const { data: statusData, error: statusError } = await tryCatch(updateStatus());
    if (statusError) {
        console.error(statusError?.message, statusError?.cause);
        reportError(statusError, { route: '/api/h1/update', stage: 'status' });
        await writeHeartbeat(start, statusError?.message);
        return errorResponse(500, start, statusError?.message);
    }
    const statusTime = roundedPerformanceTime(start);

    //SEASON TRANSITION CLOSING PASS
    // If the current poll's season is higher than the one observed on the
    // previous poll, we've just crossed a transition boundary. Run
    // updateSeason() once on the outgoing season to capture the closing
    // snapshot HD1 writes a few minutes after the transition. Non-fatal on
    // error — the current season's update is more critical, and the admin
    // can always recover missing snapshots via the /archives refresh button.
    if (lastSeasonObserved !== null && lastSeasonObserved < statusData.season) {
        console.info(
            `Season transition detected: ${lastSeasonObserved} → ${statusData.season}. Running closing pass on outgoing season.`,
        );
        const { error: closingError } = await tryCatch(updateSeason(lastSeasonObserved));
        if (closingError) {
            console.error(
                `Closing pass for season ${lastSeasonObserved} failed:`,
                closingError.message,
            );
            reportError(closingError, {
                route: '/api/h1/update',
                stage: 'season-closing',
                outgoingSeason: lastSeasonObserved,
                level: 'warning',
            });
        }
    }
    await persistPollerState(HOLDER_ID, { lastSeasonObserved: statusData.season });

    //SEASON
    // Protect the bucket updateStatus() just wrote — stale snapshots from
    // get_snapshots must not overwrite the fresher get_campaign_status data.
    const protectedBucket = computeBucket(statusData.time);
    const { data: seasonData, error: seasonError } = await tryCatch(
        updateSeason(statusData.season, { protectedBucket }),
    );
    if (seasonError) {
        console.error(seasonError?.message, seasonError?.cause);
        reportError(seasonError, {
            route: '/api/h1/update',
            stage: 'season',
            season: statusData.season,
        });
        await writeHeartbeat(start, seasonError?.message);
        return errorResponse(500, start, seasonError?.message);
    }
    const seasonTime = roundedPerformanceTime(start);

    // Non-fatal warnings the orchestrators collected (upsertEventProgress and
    // per-snapshot status upserts). A throw on this path reaches four channels —
    // GlitchTip, the worker_heartbeat error the admin dashboard renders, a 500 that
    // reddens the uptime monitor, and console.error — but a warning used to reach
    // only console.warn, and the response body that carries them is postMessage'd
    // into the void by the cron worker. Report them so a degrading import is visible
    // before it becomes a failing one.
    for (const warning of [
        ...(statusData?.warnings ?? []),
        ...(seasonData?.warnings ?? []),
    ]) {
        console.warn('[update] warning:', warning.stage, warning.message);
        reportError(new Error(warning.message), {
            route: '/api/h1/update',
            stage: warning.stage,
            level: 'warning',
        });
    }

    // Deferred via after(): find the war changes and send them without blocking the
    // response, with error reporting tied to the request lifecycle.
    after(async () => {
        if (announcing) return;
        announcing = true;
        const { error } = await tryCatch(announceChanges());
        announcing = false;
        if (!error) return;
        console.error('War changes error:', error.message);
        reportError(error, { route: '/api/h1/update', stage: 'war-changes' });
    });

    //RESPONSE
    await writeHeartbeat(start);
    return successResponse(200, start, {
        updated: {
            status: statusData,
            season: seasonData,
        },
        timing: {
            statusMs: statusTime,
            seasonMs: seasonTime,
        },
    });
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
