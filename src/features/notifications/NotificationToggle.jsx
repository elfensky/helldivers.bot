'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTrack } from '@/shared/hooks/useTrack.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

// navigator.serviceWorker.ready gets this long before the mount effect gives
// up and moves to the 'error' state (D-14). Not measured — a chosen constant;
// revisit if it fires for healthy users after release.
const SERVICE_WORKER_READY_TIMEOUT_MS = 5000;
// Enable and Disable wait longer: on a first visit the worker registers after
// the `load` event and downloads the precache (~10 MB) before `ready` resolves.
const SERVICE_WORKER_INSTALL_TIMEOUT_MS = 30000;
// The wait ended while a worker was still installing: expected on a slow
// first visit, so it shows the retryable error state but is not reported.
const INSTALLING_ERROR = 'ServiceWorkerInstallingError';

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(base64);
    const output = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
        output[i] = raw.charCodeAt(i);
    }
    return output;
}

/**
 * `navigator.serviceWorker.ready`, bounded by `timeoutMs`. A worker that never
 * installs leaves `ready` pending forever; without the bound the mount check,
 * Enable and Disable would never end. When the wait ends while a worker is
 * still installing, the error is named INSTALLING_ERROR.
 * @param {number} [timeoutMs] how long to wait for `ready`
 * @returns {Promise<{registration: ServiceWorkerRegistration, error: null} | {registration: null, error: Error}>}
 */
async function serviceWorkerReady(timeoutMs = SERVICE_WORKER_READY_TIMEOUT_MS) {
    let timerId;
    const timeout = new Promise((resolve) => {
        timerId = setTimeout(resolve, timeoutMs, null);
    });
    const registration = await Promise.race([
        navigator.serviceWorker.ready,
        timeout,
    ]).finally(() => clearTimeout(timerId));
    if (registration) return { registration, error: null };
    const error = new Error(
        `navigator.serviceWorker.ready did not resolve within ${timeoutMs}ms`,
    );
    const pending = await navigator.serviceWorker.getRegistration();
    if (pending?.installing) error.name = INSTALLING_ERROR;
    return { registration: null, error };
}

/**
 * Reports a toggle failure to GlitchTip, except a worker still installing.
 * @param {Error} error the failure to report
 * @param {{stage?: string}} [context] the step that failed
 */
function reportFailure(error, context = {}) {
    if (error.name === INSTALLING_ERROR) return;
    reportError(error, { source: 'NotificationToggle', level: 'warning', ...context });
}

/**
 * Subscribes the current service worker registration to push and POSTs the
 * subscription to our backend.
 *
 * Returns `{ error: null }` for both a successful subscribe AND the
 * legitimate "this browser has no push support" no-op — those two outcomes
 * are indistinguishable to the caller by design (web notifications alone
 * still work). Returns `{ error: Error }` only when push IS supported but
 * the deploy has no VAPID public key configured (D-15) — a misconfiguration
 * the caller must not present as success — or when the worker is not ready
 * in time. A rejected subscribe or POST rejects; the caller wraps it in
 * tryCatch.
 * @returns {Promise<{error: Error|null}>}
 */
async function subscribeToPush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window))
        return { error: null };
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
        return {
            error: new Error(
                'Push is supported by this browser but NEXT_PUBLIC_VAPID_PUBLIC_KEY is not configured',
            ),
        };
    }

    const { registration, error } = await serviceWorkerReady(
        SERVICE_WORKER_INSTALL_TIMEOUT_MS,
    );
    if (error) return { error };
    const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });

    await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
    });

    return { error: null };
}

/**
 * Unsubscribes push and DELETEs the subscription on our backend.
 * Returns `{ error: Error }` only when the worker is not ready in time. A
 * rejected unsubscribe or DELETE rejects; the caller wraps it in tryCatch.
 * @returns {Promise<{error: Error|null}>}
 */
async function unsubscribeFromPush() {
    if (!('serviceWorker' in navigator)) return { error: null };
    const { registration, error } = await serviceWorkerReady(
        SERVICE_WORKER_INSTALL_TIMEOUT_MS,
    );
    if (error) return { error };
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return { error: null };

    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    await fetch('/api/notifications/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
    });
    return { error: null };
}

export default function NotificationToggle() {
    const [state, setState] = useState('loading'); // loading | unsupported | denied | enabled | disabled | error
    const [busy, setBusy] = useState(false);
    const [retryToken, setRetryToken] = useState(0);
    const track = useTrack();

    useEffect(() => {
        // Guards a single init attempt: once this effect is cleaned up
        // (unmount, or a new attempt started via Retry), any in-flight
        // promise resolution from THIS attempt must not touch state.
        let cancelled = false;

        function guardedSetState(next) {
            if (!cancelled) setState(next);
        }

        function enterError(error) {
            // A cancelled attempt's timeout still fires: it must not report.
            if (cancelled) return;
            reportFailure(error);
            track('notification-error');
            guardedSetState('error');
        }

        function init() {
            if (typeof Notification === 'undefined') {
                guardedSetState('unsupported');
                return;
            }
            if (Notification.permission === 'denied') {
                guardedSetState('denied');
                return;
            }
            if (Notification.permission === 'granted') {
                // Check if push is also subscribed
                if ('serviceWorker' in navigator && 'PushManager' in window) {
                    serviceWorkerReady()
                        .then(({ registration, error }) => {
                            if (error) {
                                enterError(error);
                                return;
                            }
                            return registration.pushManager
                                .getSubscription()
                                .then((sub) => {
                                    guardedSetState(sub ? 'enabled' : 'disabled');
                                });
                        })
                        .catch((error) => {
                            enterError(/** @type {Error} */ (error));
                        });
                } else {
                    guardedSetState('enabled'); // web notifications only, no push support
                }
            } else {
                guardedSetState('disabled');
            }
        }

        init();

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- track() is a stable useCallback identity
    }, [retryToken]);

    if (state === 'loading') return null;

    if (state === 'unsupported' || state === 'denied') {
        const label =
            state === 'denied' ? 'Notifications blocked' : 'Notifications unavailable';
        return (
            <Link
                href="/docs/faq"
                prefetch={false}
                data-umami-event="notification-faq"
                className="font-mono text-small text-[var(--color-text-muted)] opacity-50 hover:opacity-80"
                title="How to enable notifications"
            >
                {label}
            </Link>
        );
    }

    function retry() {
        track('notification-retry');
        setRetryToken((t) => t + 1);
    }

    if (state === 'error') {
        return (
            <span className="inline-flex items-center gap-2 font-mono text-small text-[var(--color-text-muted)]">
                <span className="opacity-50">Notifications unavailable</span>
                <button
                    type="button"
                    onClick={retry}
                    className="underline decoration-dotted hover:text-[var(--color-text)]"
                >
                    Retry
                </button>
            </span>
        );
    }

    function fail(error, stage) {
        reportFailure(error, { stage });
        track('notification-error');
        setState('error');
    }

    async function enable() {
        setBusy(true);
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
            track('notification-enable');
            // tryCatch turns a rejected subscribe or POST into an error, so busy clears.
            const { data, error: thrown } = await tryCatch(subscribeToPush());
            const error = thrown ?? data?.error;
            if (error) {
                fail(error, 'subscribeToPush');
            } else {
                track('push-subscribe');
                setState('enabled');
            }
        } else if (permission === 'denied') {
            track('notification-permission-denied');
        }
        setBusy(false);
    }

    async function disable() {
        setBusy(true);
        // tryCatch turns a rejected unsubscribe or DELETE into an error, so busy clears.
        const { data, error: thrown } = await tryCatch(unsubscribeFromPush());
        const error = thrown ?? data?.error;
        if (error) {
            fail(error, 'unsubscribeFromPush');
        } else {
            track('notification-disable');
            track('push-unsubscribe');
            setState('disabled');
        }
        setBusy(false);
    }

    if (state === 'enabled') {
        return (
            <button
                onClick={disable}
                disabled={busy}
                className="font-mono text-small text-[var(--color-text-muted)] underline decoration-dotted hover:text-[var(--color-text)] disabled:opacity-50"
            >
                {busy ? '...' : 'Notifications on'}
            </button>
        );
    }

    return (
        <button
            onClick={enable}
            disabled={busy}
            className="font-mono text-small text-[var(--color-text-muted)] underline decoration-dotted hover:text-[var(--color-text)] disabled:opacity-50"
        >
            {busy ? '...' : 'Enable notifications'}
        </button>
    );
}
