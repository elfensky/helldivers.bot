'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTrack } from '@/shared/hooks/useTrack.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { isIosTab } from '@/features/notifications/installPrompt.mjs';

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
// The subscription endpoint answered 429 (its rate limit): expected, so it
// shows the retryable error state but is not reported.
const RATE_LIMITED_ERROR = 'RateLimitedError';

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
 * The error for a non-OK answer from the subscription endpoint, or null.
 * fetch resolves on 4xx/5xx (503 without VAPID keys, 429 from the rate limit).
 * @param {string} method the request method
 * @param {Response} response the endpoint's answer
 * @returns {Error|null}
 */
function httpError(method, response) {
    if (response.ok) return null;
    const error = new Error(`${method} /api/notifications/subscribe: ${response.status}`);
    if (response.status === 429) error.name = RATE_LIMITED_ERROR;
    return error;
}

/**
 * Reports a toggle failure to GlitchTip at the default `error` level, above
 * tryCatch's `warning` copy (see tryCatch.mjs). A worker still installing and
 * a 429 from the rate limit are not reported.
 * @param {Error} error the failure to report
 * @param {{stage?: string}} [context] the step that failed
 */
function reportFailure(error, context = {}) {
    if (error.name === INSTALLING_ERROR || error.name === RATE_LIMITED_ERROR) return;
    reportError(error, { source: 'NotificationToggle', ...context });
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
 * the caller must not present as success — when the worker is not ready in
 * time, or when the POST fails or rejects. After a failed POST it unsubscribes
 * the browser, so a reload does not show "on" for a subscription the server
 * never stored. A rejected subscribe rejects; the caller wraps it in tryCatch.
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
    // Another tab may already hold a working subscription; a failed POST here must not remove it.
    const existing = await registration.pushManager.getSubscription();
    const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });

    const { data: response, error: postError } = await tryCatch(
        fetch('/api/notifications/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(subscription.toJSON()),
        }),
    );
    const failure = postError ?? httpError('POST', response);
    if (failure) {
        // Undo only a subscription this click created. A failed unsubscribe is
        // reported by tryCatch; the POST error stays the result.
        if (!existing) await tryCatch(subscription.unsubscribe());
        return { error: failure };
    }
    return { error: null };
}

/**
 * DELETEs the subscription on our backend, then unsubscribes push. The DELETE
 * goes first: when it fails, the browser keeps its subscription, so the toggle
 * still finds it and a retry sends the DELETE again.
 * Returns `{ error: Error }` when the worker is not ready in time or the
 * DELETE answers with an HTTP error. A rejected DELETE or unsubscribe rejects;
 * the caller wraps it in tryCatch.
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

    const response = await fetch('/api/notifications/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            endpoint: subscription.endpoint,
            auth: subscription.toJSON().keys?.auth,
        }),
    });
    const deleteError = httpError('DELETE', response);
    if (deleteError) return { error: deleteError };
    await subscription.unsubscribe();
    return { error: null };
}

/**
 * @param {object} props - Component props.
 * @param {() => void} props.onInstallHelp - Shows how to install the app, on an iPhone or iPad.
 */
export default function NotificationToggle({ onInstallHelp }) {
    const [state, setState] = useState('loading'); // loading | install | unsupported | denied | enabled | disabled | error
    const [busy, setBusy] = useState(false);
    const [retryToken, setRetryToken] = useState(0);
    // The click that failed, if one did: Retry repeats it instead of re-checking.
    const failedActionRef = useRef(/** @type {'enable' | 'disable' | null} */ (null));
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
                guardedSetState(isIosTab() ? 'install' : 'unsupported');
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

    if (state === 'install') {
        return (
            <button
                type="button"
                onClick={(event) => {
                    // Safari does not focus a pressed button, and the card gives the focus back.
                    event.currentTarget.focus();
                    onInstallHelp();
                }}
                data-umami-event="notification-install-help"
                className="font-mono text-small text-[var(--color-text-muted)] underline decoration-dotted hover:text-[var(--color-text)]"
            >
                Get notifications
            </button>
        );
    }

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

    /**
     * @param {Error} error the failure
     * @param {string} stage the step that failed
     * @param {'enable' | 'disable'} action the click that Retry repeats
     */
    function fail(error, stage, action) {
        reportFailure(error, { stage });
        track('notification-error');
        failedActionRef.current = action;
        setState('error');
    }

    async function enable() {
        setBusy(true);
        // tryCatch turns a rejected permission request or subscribe into an error, so busy clears.
        const { data: permission, error: permissionError } = await tryCatch(
            Notification.requestPermission(),
        );
        if (permissionError) {
            fail(permissionError, 'requestPermission', 'enable');
        } else if (permission === 'granted') {
            track('notification-enable');
            const { data, error: thrown } = await tryCatch(subscribeToPush());
            const error = thrown ?? data?.error;
            if (error) {
                fail(error, 'subscribeToPush', 'enable');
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
        // tryCatch turns a rejected DELETE or unsubscribe into an error, so busy clears.
        const { data, error: thrown } = await tryCatch(unsubscribeFromPush());
        const error = thrown ?? data?.error;
        if (error) {
            fail(error, 'unsubscribeFromPush', 'disable');
        } else {
            track('notification-disable');
            track('push-unsubscribe');
            setState('disabled');
        }
        setBusy(false);
    }

    function retry() {
        track('notification-retry');
        const action = failedActionRef.current;
        failedActionRef.current = null;
        // After a failed DELETE, or a failed POST whose unsubscribe also failed,
        // the browser is still subscribed, so a fresh check would show "on":
        // repeat the click. Enable gets a subscription from
        // pushManager.subscribe() (the old one, if it is still there) and POSTs it.
        if (action === 'enable') {
            setState('disabled');
            enable();
        } else if (action === 'disable') {
            setState('enabled');
            disable();
        } else {
            setRetryToken((t) => t + 1);
        }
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
