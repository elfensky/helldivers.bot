import https from 'node:https';
import * as webpush from 'web-push';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import factions from '@/shared/enums/factions.mjs';
import { changeText, withoutRepeats } from '@/update/warChanges.mjs';
import { isValidPushEndpoint } from '@/validators/isValidPushEndpoint.mjs';
import db from '@/db/db';

const MAX_CONCURRENT = 50;
let configured = false;

export function ensureVapid() {
    if (configured) return true;
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT;

    if (!publicKey || !privateKey || !subject) return false;

    webpush.setVapidDetails(subject, publicKey, privateKey);
    configured = true;
    return true;
}

/**
 * @param {import('@/update/warChanges.mjs').WarChange} change - The change to tell.
 * @returns {{ enemy: number | null, tag: string | undefined }} Faction of the icon (null: Super Earth) and notification tag.
 */
function iconAndTag(change) {
    if ('event' in change) {
        const { enemy, event_id } = change.event;
        return { enemy, tag: event_id != null ? `event-${event_id}` : undefined };
    }
    if ('season' in change) return { enemy: null, tag: `war-${change.season}` };
    return { enemy: change.enemy, tag: `faction-${change.enemy}` };
}

/**
 * @param {import('@/update/warChanges.mjs').WarChange} change - The change to tell.
 * @returns {string} JSON for the service worker.
 */
export function buildPayload(change) {
    const { enemy, tag } = iconAndTag(change);
    return JSON.stringify({
        ...changeText(change),
        icon: (enemy !== null && factions[enemy]?.icon) || '/icons/superearth.webp',
        badge: '/favicons/favicon-96x96.png',
        ...(tag && { tag, renotify: true }),
    });
}

// The other subscribers wait for the batch, so a push service must not hold it.
const SEND_TIMEOUT_MS = 10_000;

/**
 * Send one message with a total time limit. The `timeout` option of web-push counts only the
 * silence, and the subscriber selects the server: a slow answer could keep it open forever.
 *
 * @param {import('web-push').PushSubscription} subscription - Endpoint and keys.
 * @param {string} payload - The message as JSON.
 */
async function sendOne(subscription, payload) {
    const agent = new https.Agent();
    /** @type {NodeJS.Timeout | undefined} */
    let timer;
    const deadline = new Promise((_, reject) => {
        timer = setTimeout(
            () => reject(new Error('The push service was too slow')),
            SEND_TIMEOUT_MS,
        );
    });
    return Promise.race([
        webpush.sendNotification(subscription, payload, { agent }),
        deadline,
    ]).finally(() => {
        clearTimeout(timer);
        agent.destroy();
    });
}

export async function sendWithConcurrencyLimit(subscriptions, payload) {
    const staleEndpoints = [];
    let sentCount = 0;

    // A row can be older than the check of the subscribe route.
    const known = subscriptions.filter(
        (sub) => isValidPushEndpoint.safeParse(sub.endpoint).success,
    );
    if (known.length < subscriptions.length) {
        console.warn(
            `Skipped ${subscriptions.length - known.length} push subscriptions with an unknown push service`,
        );
    }

    for (let i = 0; i < known.length; i += MAX_CONCURRENT) {
        const batch = known.slice(i, i + MAX_CONCURRENT);
        const batchResults = await Promise.allSettled(
            batch.map((sub) =>
                sendOne(
                    {
                        endpoint: sub.endpoint,
                        keys: { p256dh: sub.keys_p256dh, auth: sub.keys_auth },
                    },
                    payload,
                ),
            ),
        );

        for (let j = 0; j < batchResults.length; j++) {
            const result = batchResults[j];
            if (result.status === 'fulfilled') {
                sentCount++;
            } else {
                // Reject — clean up stale (410 Gone / 404 Not Found); other
                // failures (network, 5xx) are counted as neither sent nor stale.
                const statusCode = result.reason?.statusCode;
                if (statusCode === 410 || statusCode === 404) {
                    staleEndpoints.push(batch[j].endpoint);
                }
            }
        }
    }

    // Delete stale subscriptions
    if (staleEndpoints.length > 0) {
        const { error } = await tryCatch(
            db.push_subscription.deleteMany({
                where: { endpoint: { in: staleEndpoints } },
            }),
        );
        if (error) {
            console.error('Failed to cleanup stale push subscriptions:', error.message);
        } else {
            console.info(`Cleaned up ${staleEndpoints.length} stale push subscriptions`);
        }
    }

    return {
        sent: sentCount,
        stale: staleEndpoints.length,
    };
}

/**
 * Send each change to all push subscribers. Sectors are too many for a push notification.
 *
 * @param {import('@/update/warChanges.mjs').WarChange[]} changes - The list of the detector.
 * @param {number} lastWar - The newest war whose result was sent.
 */
export async function notifyPush(changes, lastWar) {
    const wanted = withoutRepeats(
        changes.filter((change) => {
            if (change.kind === 'war_won' || change.kind === 'war_lost')
                return change.season > lastWar;
            return change.kind !== 'sector_captured' && change.kind !== 'sector_lost';
        }),
    );
    if (wanted.length === 0 || !ensureVapid()) return;

    const { data: subscriptions, error } = await tryCatch(
        db.push_subscription.findMany(),
    );
    if (error) {
        console.error('Failed to fetch push subscriptions:', error.message);
        return;
    }
    for (const change of wanted)
        await sendWithConcurrencyLimit(subscriptions, buildPayload(change));
}
