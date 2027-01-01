// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

// NotificationToggle is a permission-flow state machine:
//   loading → { unsupported | denied | enabled | disabled }
// Plus an enable() / disable() flow that calls Notification.requestPermission,
// navigator.serviceWorker, pushManager, and POST/DELETE /api/notifications/subscribe.
// Tests mock every global it touches and assert state transitions + tracking
// calls + outgoing fetches.

const trackMock = vi.fn();
vi.mock('@/shared/hooks/useTrack.mjs', () => ({
    useTrack: () => trackMock,
}));

// tryCatch imports the same module, so this catches its reports too.
const reportErrorMock = vi.fn();
vi.mock('@/shared/utils/observability.mjs', () => ({
    reportError: (...args) => reportErrorMock(...args),
}));

import NotificationToggle from '@/features/notifications/NotificationToggle';

// Helper: set up a complete browser-API environment for one scenario.
function installBrowserAPIs({
    permission = 'default',
    requestPermissionResult = 'granted',
    hasSubscription = false,
    fetchOk = true,
    getSubscriptionRejection = null,
    subscribeRejection = null,
    withVapidKey = true,
} = {}) {
    // Notification
    globalThis.Notification = function () {};
    globalThis.Notification.permission = permission;
    globalThis.Notification.requestPermission = vi.fn(() =>
        Promise.resolve(requestPermissionResult),
    );

    // navigator.serviceWorker.ready -> { pushManager: { getSubscription, subscribe } }
    // The browser's subscription: subscribe() sets it, unsubscribe() clears it.
    let current = null;
    const makeSubscription = (endpoint) => ({
        endpoint,
        toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }),
        unsubscribe: vi.fn(() => {
            current = null;
            return Promise.resolve(true);
        }),
    });
    const subscription =
        hasSubscription ? makeSubscription('https://example.com/push/abc') : null;
    current = subscription;
    const newSubscription = makeSubscription('https://example.com/push/new');

    const subscribeMock = vi.fn(() => {
        if (subscribeRejection) return Promise.reject(subscribeRejection);
        current = newSubscription;
        return Promise.resolve(newSubscription);
    });

    const pushManager = {
        getSubscription: vi.fn(() =>
            getSubscriptionRejection ?
                Promise.reject(getSubscriptionRejection)
            :   Promise.resolve(current),
        ),
        subscribe: subscribeMock,
    };

    Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: {
            ready: Promise.resolve({ pushManager }),
            getRegistration: vi.fn(() => Promise.resolve(undefined)),
        },
    });

    // PushManager presence is detected via `'PushManager' in window`.
    // Defining the mock, not calling the API — this test simulates a browser that has it.
    // eslint-disable-next-line compat/compat
    globalThis.PushManager = function () {};

    // fetch
    globalThis.fetch = vi.fn(() =>
        Promise.resolve({ ok: fetchOk, status: fetchOk ? 200 : 500 }),
    );

    // VAPID key for subscribeToPush — callers can opt out to exercise the
    // missing-key error path without hand-editing this helper.
    if (withVapidKey) {
        vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'BAxyz-_=');
    }

    return { subscription, newSubscription, subscribeMock, pushManager };
}

// A worker that never gets ready; `installing` says whether one is still
// installing when the wait ends.
function stallServiceWorker({ installing = false } = {}) {
    Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: {
            ready: new Promise(() => {}),
            getRegistration: vi.fn(() =>
                Promise.resolve(installing ? { installing: {} } : undefined),
            ),
        },
    });
}

beforeEach(() => {
    trackMock.mockClear();
    reportErrorMock.mockClear();
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    delete globalThis.Notification;
    // Tearing down the mock defined above.
    // eslint-disable-next-line compat/compat
    delete globalThis.PushManager;
    delete globalThis.fetch;
    delete navigator.serviceWorker;
});

describe('NotificationToggle — render gates', () => {
    test('renders null while loading (before the mount effect resolves)', () => {
        installBrowserAPIs({
            permission: 'granted',
            // Block the effect: serviceWorker.ready never resolves.
        });
        stallServiceWorker();

        const { container } = render(<NotificationToggle />);
        // Initial render: state === 'loading' → null.
        expect(container.firstChild).toBeNull();
    });

    test('renders "Notifications unavailable" link when Notification API is missing', async () => {
        // Notification global NOT defined.
        const { container: _container } = render(<NotificationToggle />);

        await waitFor(() => {
            expect(screen.getByText('Notifications unavailable')).toBeInTheDocument();
        });
        const link = screen.getByText('Notifications unavailable');
        expect(link.tagName).toBe('A');
        expect(link.getAttribute('href')).toBe('/docs/faq');
        expect(link.getAttribute('data-umami-event')).toBe('notification-faq');
    });

    test('offers the install steps in a browser tab on an iPhone', async () => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone)');
        const onInstallHelp = vi.fn();
        render(<NotificationToggle onInstallHelp={onInstallHelp} />);

        const button = await screen.findByText('Get notifications');
        fireEvent.click(button);
        expect(onInstallHelp).toHaveBeenCalledOnce();
        // The card gives the focus back to it. Safari does not focus a pressed button.
        expect(button).toHaveFocus();
    });

    test('renders "Notifications blocked" link when permission is "denied"', async () => {
        installBrowserAPIs({ permission: 'denied' });

        render(<NotificationToggle />);

        await waitFor(() => {
            expect(screen.getByText('Notifications blocked')).toBeInTheDocument();
        });
        const link = screen.getByText('Notifications blocked');
        expect(link.getAttribute('href')).toBe('/docs/faq');
    });

    test('renders "Notifications on" button when permission is granted AND push subscription exists', async () => {
        installBrowserAPIs({ permission: 'granted', hasSubscription: true });

        render(<NotificationToggle />);

        await waitFor(() => {
            expect(screen.getByText('Notifications on')).toBeInTheDocument();
        });
    });

    test('renders "Enable notifications" button when permission is granted BUT no push subscription', async () => {
        installBrowserAPIs({ permission: 'granted', hasSubscription: false });

        render(<NotificationToggle />);

        await waitFor(() => {
            expect(screen.getByText('Enable notifications')).toBeInTheDocument();
        });
    });

    test('renders "Enable notifications" button when permission is "default"', async () => {
        installBrowserAPIs({ permission: 'default' });

        render(<NotificationToggle />);

        await waitFor(() => {
            expect(screen.getByText('Enable notifications')).toBeInTheDocument();
        });
    });
});

describe('NotificationToggle — enable flow (granted)', () => {
    test('clicking "Enable notifications" → requests permission → subscribes → tracks → flips to "Notifications on"', async () => {
        const { subscribeMock } = installBrowserAPIs({
            permission: 'default',
            requestPermissionResult: 'granted',
        });

        render(<NotificationToggle />);
        const button = await screen.findByText('Enable notifications');

        fireEvent.click(button);

        await waitFor(() => {
            expect(Notification.requestPermission).toHaveBeenCalledTimes(1);
        });

        // Push subscribe was called with the correct VAPID-derived applicationServerKey.
        await waitFor(() => {
            expect(subscribeMock).toHaveBeenCalledTimes(1);
        });
        const subscribeArg = subscribeMock.mock.calls[0][0];
        expect(subscribeArg.userVisibleOnly).toBe(true);
        expect(subscribeArg.applicationServerKey).toBeInstanceOf(Uint8Array);

        // POSTed the subscription to our backend.
        await waitFor(() => {
            expect(globalThis.fetch).toHaveBeenCalledWith(
                '/api/notifications/subscribe',
                expect.objectContaining({
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        endpoint: 'https://example.com/push/new',
                        keys: { p256dh: 'p', auth: 'a' },
                    }),
                }),
            );
        });

        // Tracked both events in order.
        expect(trackMock).toHaveBeenCalledWith('notification-enable');
        expect(trackMock).toHaveBeenCalledWith('push-subscribe');

        // UI flipped.
        await waitFor(() => {
            expect(screen.getByText('Notifications on')).toBeInTheDocument();
        });
    });
});

describe('NotificationToggle — enable flow (denied)', () => {
    test('user denies permission → tracks "notification-permission-denied", stays on "Enable notifications"', async () => {
        installBrowserAPIs({
            permission: 'default',
            requestPermissionResult: 'denied',
        });

        render(<NotificationToggle />);
        const button = await screen.findByText('Enable notifications');

        fireEvent.click(button);

        await waitFor(() => {
            expect(trackMock).toHaveBeenCalledWith('notification-permission-denied');
        });
        // Did NOT track the success path.
        expect(trackMock).not.toHaveBeenCalledWith('notification-enable');
        expect(trackMock).not.toHaveBeenCalledWith('push-subscribe');

        // Button label still "Enable notifications" — state did not flip.
        expect(screen.getByText('Enable notifications')).toBeInTheDocument();
    });
});

describe('NotificationToggle — disable flow', () => {
    test('clicking "Notifications on" → unsubscribes push + DELETEs the subscription + tracks → flips to "Enable notifications"', async () => {
        const { subscription } = installBrowserAPIs({
            permission: 'granted',
            hasSubscription: true,
        });

        render(<NotificationToggle />);
        const button = await screen.findByText('Notifications on');

        fireEvent.click(button);

        // pushManager subscription was unsubscribed.
        await waitFor(() => {
            expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
        });

        // Backend DELETE called with the endpoint.
        await waitFor(() => {
            expect(globalThis.fetch).toHaveBeenCalledWith(
                '/api/notifications/subscribe',
                expect.objectContaining({
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        endpoint: 'https://example.com/push/abc',
                        auth: 'a',
                    }),
                }),
            );
        });

        // Tracked both events.
        expect(trackMock).toHaveBeenCalledWith('notification-disable');
        expect(trackMock).toHaveBeenCalledWith('push-unsubscribe');

        // UI flipped back.
        await waitFor(() => {
            expect(screen.getByText('Enable notifications')).toBeInTheDocument();
        });
    });
});

describe('NotificationToggle — busy state', () => {
    test('the button is disabled and shows "..." while async work is in flight', async () => {
        // Make Notification.requestPermission hang so we observe the busy state.
        installBrowserAPIs({ permission: 'default' });
        let resolvePermission;
        Notification.requestPermission = vi.fn(
            () =>
                new Promise((res) => {
                    resolvePermission = res;
                }),
        );

        render(<NotificationToggle />);
        const button = await screen.findByText('Enable notifications');

        fireEvent.click(button);

        await waitFor(() => {
            expect(screen.getByText('...')).toBeInTheDocument();
        });
        // Button (now the "..." one) is disabled while busy.
        const busyBtn = screen.getByText('...').closest('button');
        expect(busyBtn.disabled).toBe(true);

        // Resolve so the test cleans up.
        resolvePermission('denied');
        await waitFor(() => {
            expect(screen.getByText('Enable notifications')).toBeInTheDocument();
        });
    });
});

describe('NotificationToggle — error state (hung/rejecting service worker)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('serviceWorker.ready never resolves -> after 5s renders error copy + Retry', async () => {
        installBrowserAPIs({ permission: 'granted' });
        stallServiceWorker();

        render(<NotificationToggle />);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(5000);
        });

        expect(screen.getByText('Notifications unavailable')).toBeInTheDocument();
        const retryButton = screen.getByRole('button', { name: /Retry/i });
        expect(retryButton).toBeInTheDocument();
    });

    test('getSubscription() rejects -> renders error copy + Retry without waiting for the timeout', async () => {
        installBrowserAPIs({
            permission: 'granted',
            getSubscriptionRejection: new Error('getSubscription boom'),
        });

        render(<NotificationToggle />);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(screen.getByText('Notifications unavailable')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    });

    test('clicking Retry re-runs init against a now-healthy environment and reaches a terminal state', async () => {
        installBrowserAPIs({ permission: 'granted' });
        stallServiceWorker();

        render(<NotificationToggle />);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(5000);
        });
        const retryButton = screen.getByRole('button', { name: /Retry/i });

        // Repair the environment before retrying.
        installBrowserAPIs({ permission: 'granted', hasSubscription: false });

        fireEvent.click(retryButton);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(screen.getByText('Enable notifications')).toBeInTheDocument();
    });

    test('timeout fires, then a late serviceWorker.ready resolution does not overwrite the error state', async () => {
        installBrowserAPIs({ permission: 'granted' });
        let resolveReady;
        Object.defineProperty(navigator, 'serviceWorker', {
            configurable: true,
            value: {
                ready: new Promise((resolve) => {
                    resolveReady = resolve;
                }),
                getRegistration: () => Promise.resolve(undefined),
            },
        });

        render(<NotificationToggle />);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(5000);
        });
        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();

        // Late resolution arrives after the timeout already won the race.
        await act(async () => {
            resolveReady({
                pushManager: { getSubscription: () => Promise.resolve(null) },
            });
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        expect(screen.queryByText('Enable notifications')).not.toBeInTheDocument();
    });

    test('Enable with a worker that never gets ready -> after 30s renders error copy + Retry and reports', async () => {
        const { subscribeMock } = installBrowserAPIs({ permission: 'default' });
        stallServiceWorker();

        render(<NotificationToggle />);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });
        fireEvent.click(screen.getByText('Enable notifications'));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(29999);
        });
        expect(screen.queryByRole('button', { name: /Retry/i })).not.toBeInTheDocument();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1);
        });
        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        expect(subscribeMock).not.toHaveBeenCalled();
        expect(trackMock).toHaveBeenCalledWith('notification-error');
        expect(reportErrorMock).toHaveBeenCalledTimes(1);
        const [error, context] = reportErrorMock.mock.calls[0];
        expect(error).toBeInstanceOf(Error);
        // No level: the default `error`, as for every user-visible failure point.
        expect(context).toEqual({
            source: 'NotificationToggle',
            stage: 'subscribeToPush',
        });
    });

    test('Enable while a worker is still installing -> after 30s renders Retry without a GlitchTip report', async () => {
        const { subscribeMock } = installBrowserAPIs({ permission: 'default' });
        stallServiceWorker({ installing: true });

        render(<NotificationToggle />);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });
        fireEvent.click(screen.getByText('Enable notifications'));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(30000);
        });
        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        expect(subscribeMock).not.toHaveBeenCalled();
        expect(reportErrorMock).not.toHaveBeenCalled();
    });

    test('Disable with a worker that stops being ready -> after 30s renders error copy + Retry', async () => {
        const { subscription } = installBrowserAPIs({
            permission: 'granted',
            hasSubscription: true,
        });

        render(<NotificationToggle />);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });
        stallServiceWorker();
        fireEvent.click(screen.getByText('Notifications on'));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(5000);
        });
        expect(screen.queryByRole('button', { name: /Retry/i })).not.toBeInTheDocument();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(25000);
        });
        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        expect(subscription.unsubscribe).not.toHaveBeenCalled();
        expect(trackMock).not.toHaveBeenCalledWith('push-unsubscribe');
    });

    test('clicking Retry twice in quick succession leaves exactly one terminal state', async () => {
        installBrowserAPIs({ permission: 'granted' });
        stallServiceWorker();

        render(<NotificationToggle />);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(5000);
        });
        const retryButton = screen.getByRole('button', { name: /Retry/i });

        installBrowserAPIs({ permission: 'granted', hasSubscription: false });
        fireEvent.click(retryButton);
        fireEvent.click(retryButton);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(screen.getByText('Enable notifications')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Retry/i })).not.toBeInTheDocument();
    });
});

describe('NotificationToggle — missing VAPID key (D-15)', () => {
    test('clicking Enable with NEXT_PUBLIC_VAPID_PUBLIC_KEY unset leaves the component in the error state', async () => {
        installBrowserAPIs({ permission: 'default', withVapidKey: false });

        render(<NotificationToggle />);
        const button = await screen.findByText('Enable notifications');

        fireEvent.click(button);

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
    });

    test('with the key unset, the component does not claim to be enabled', async () => {
        installBrowserAPIs({ permission: 'default', withVapidKey: false });

        render(<NotificationToggle />);
        const button = await screen.findByText('Enable notifications');

        fireEvent.click(button);

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(screen.queryByText('Notifications on')).not.toBeInTheDocument();
    });

    test('with the key set, the existing enable flow still reaches enabled and still POSTs the subscription', async () => {
        const { subscribeMock } = installBrowserAPIs({
            permission: 'default',
            requestPermissionResult: 'granted',
        });

        render(<NotificationToggle />);
        const button = await screen.findByText('Enable notifications');

        fireEvent.click(button);

        await waitFor(() => {
            expect(subscribeMock).toHaveBeenCalledTimes(1);
        });
        await waitFor(() => {
            expect(screen.getByText('Notifications on')).toBeInTheDocument();
        });
    });
});

describe('NotificationToggle — rejected push calls', () => {
    test('a rejected pushManager.subscribe clears busy and shows the error state + Retry', async () => {
        const rejection = new Error('subscribe boom');
        installBrowserAPIs({ permission: 'default', subscribeRejection: rejection });

        render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Enable notifications'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(screen.queryByText('...')).not.toBeInTheDocument();
        expect(screen.queryByText('Notifications on')).not.toBeInTheDocument();
        expect(globalThis.fetch).not.toHaveBeenCalled();
        expect(trackMock).not.toHaveBeenCalledWith('push-subscribe');
        // tryCatch's safety-net copy at `warning`, then the toggle's own report at the default `error`.
        expect(reportErrorMock.mock.calls).toEqual([
            [rejection, { source: 'tryCatch', level: 'warning' }],
            [rejection, { source: 'NotificationToggle', stage: 'subscribeToPush' }],
        ]);
    });

    test('a rejected permission request clears busy and shows the error state + Retry', async () => {
        const rejection = new Error('requestPermission boom');
        installBrowserAPIs({ permission: 'default' });
        Notification.requestPermission = vi.fn(() => Promise.reject(rejection));

        render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Enable notifications'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(screen.queryByText('...')).not.toBeInTheDocument();
        expect(globalThis.fetch).not.toHaveBeenCalled();
        expect(reportErrorMock).toHaveBeenCalledWith(rejection, {
            source: 'NotificationToggle',
            stage: 'requestPermission',
        });
    });
});

describe('NotificationToggle — HTTP errors from the subscription endpoint', () => {
    test('Enable with a non-OK POST drops the browser subscription and shows the error state; Retry subscribes and POSTs again', async () => {
        const { subscribeMock, newSubscription, pushManager } = installBrowserAPIs({
            permission: 'default',
            fetchOk: false,
        });

        render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Enable notifications'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(newSubscription.unsubscribe).toHaveBeenCalledTimes(1);
        await expect(pushManager.getSubscription()).resolves.toBeNull();
        expect(screen.queryByText('Notifications on')).not.toBeInTheDocument();
        expect(trackMock).not.toHaveBeenCalledWith('push-subscribe');
        expect(reportErrorMock.mock.calls).toEqual([
            [
                expect.objectContaining({ message: expect.stringContaining('500') }),
                { source: 'NotificationToggle', stage: 'subscribeToPush' },
            ],
        ]);

        // The server answers now. Retry repeats Enable.
        globalThis.fetch.mockResolvedValue({ ok: true, status: 201 });
        fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

        await waitFor(() => {
            expect(screen.getByText('Notifications on')).toBeInTheDocument();
        });
        expect(subscribeMock).toHaveBeenCalledTimes(2);
        const posts = globalThis.fetch.mock.calls.filter(
            ([, init]) => init.method === 'POST',
        );
        expect(posts).toHaveLength(2);
    });

    test('a failed POST in a stale tab keeps a subscription another tab created', async () => {
        const { newSubscription, pushManager } = installBrowserAPIs({
            permission: 'default',
            fetchOk: false,
        });

        render(<NotificationToggle />);
        const enable = await screen.findByText('Enable notifications');
        // Another tab subscribes while this tab still shows "Enable".
        await pushManager.subscribe();
        fireEvent.click(enable);

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(newSubscription.unsubscribe).not.toHaveBeenCalled();
        await expect(pushManager.getSubscription()).resolves.toBe(newSubscription);
    });

    test('Disable with a non-OK DELETE keeps the browser subscription; Retry DELETEs again', async () => {
        const { subscription } = installBrowserAPIs({
            permission: 'granted',
            hasSubscription: true,
            fetchOk: false,
        });

        render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Notifications on'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(subscription.unsubscribe).not.toHaveBeenCalled();
        expect(trackMock).not.toHaveBeenCalledWith('push-unsubscribe');

        globalThis.fetch.mockResolvedValue({ ok: true, status: 200 });
        fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

        await waitFor(() => {
            expect(screen.getByText('Enable notifications')).toBeInTheDocument();
        });
        const deletes = globalThis.fetch.mock.calls.filter(
            ([, init]) => init.method === 'DELETE',
        );
        expect(deletes).toHaveLength(2);
        expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
    });

    test('a reload after a failed Enable shows "Enable notifications", not "Notifications on"', async () => {
        installBrowserAPIs({ permission: 'default', fetchOk: false });

        const { unmount } = render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Enable notifications'));
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        unmount();

        // The permission stays granted after a reload.
        Notification.permission = 'granted';
        render(<NotificationToggle />);

        expect(await screen.findByText('Enable notifications')).toBeInTheDocument();
        expect(screen.queryByText('Notifications on')).not.toBeInTheDocument();
    });

    test('a failed unsubscribe after a non-OK POST keeps the POST error as the reported failure', async () => {
        const { newSubscription } = installBrowserAPIs({
            permission: 'default',
            fetchOk: false,
        });
        const unsubscribeError = new Error('unsubscribe boom');
        newSubscription.unsubscribe.mockRejectedValue(unsubscribeError);

        render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Enable notifications'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(screen.queryByText('...')).not.toBeInTheDocument();
        expect(reportErrorMock.mock.calls).toEqual([
            [unsubscribeError, { source: 'tryCatch', level: 'warning' }],
            [
                expect.objectContaining({ message: expect.stringContaining('POST') }),
                { source: 'NotificationToggle', stage: 'subscribeToPush' },
            ],
        ]);
    });

    test('a 429 from the POST shows the error state + Retry without a GlitchTip report', async () => {
        const { newSubscription } = installBrowserAPIs({ permission: 'default' });
        globalThis.fetch.mockResolvedValue({ ok: false, status: 429 });

        render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Enable notifications'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(newSubscription.unsubscribe).toHaveBeenCalledTimes(1);
        expect(trackMock).toHaveBeenCalledWith('notification-error');
        expect(reportErrorMock).not.toHaveBeenCalled();
    });

    test('a 429 from the DELETE shows the error state + Retry without a GlitchTip report', async () => {
        const { subscription } = installBrowserAPIs({
            permission: 'granted',
            hasSubscription: true,
        });
        globalThis.fetch.mockResolvedValue({ ok: false, status: 429 });

        render(<NotificationToggle />);
        fireEvent.click(await screen.findByText('Notifications on'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
        });
        expect(subscription.unsubscribe).not.toHaveBeenCalled();
        expect(trackMock).toHaveBeenCalledWith('notification-error');
        expect(reportErrorMock).not.toHaveBeenCalled();
    });
});
