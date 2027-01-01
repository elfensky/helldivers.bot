// @vitest-environment jsdom
import { render, screen, fireEvent, act } from '@testing-library/react';

const trackMock = vi.fn();
vi.mock('@/shared/hooks/useTrack.mjs', () => ({ useTrack: () => trackMock }));
vi.mock('@/shared/utils/observability.mjs', () => ({ reportError: vi.fn() }));
const visit = vi.hoisted(() => ({ isReturnVisit: true }));
vi.mock('@/shared/hooks/useLiveData.mjs', () => visit);

const { default: InstallCard } = await import('@/features/notifications/InstallCard');
const { captureInstallPrompt } =
    await import('@/features/notifications/installPrompt.mjs');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Safari/604.1';
const DAY = 24 * 60 * 60 * 1000;

function installEvent(outcome = 'accepted') {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = vi.fn(() => Promise.resolve());
    event.userChoice = Promise.resolve({ outcome });
    return event;
}

const show = (props) =>
    render(<InstallCard isRequested={false} onClose={() => {}} {...props} />);
const press = (name) => act(async () => fireEvent.click(screen.getByText(name)));
const title = () => screen.queryByRole('heading');

beforeEach(() => {
    visit.isReturnVisit = true;
    localStorage.clear();
    window.installPrompt = null;
    window.umami = { track: vi.fn(), identify: vi.fn() };
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    delete navigator.standalone;
    delete window.umami;
});

describe('InstallCard — Chrome and Edge', () => {
    test('stays closed until the browser can install', () => {
        show();
        expect(title()).toBeNull();
        act(() => void window.dispatchEvent(installEvent()));
        expect(title()).toHaveTextContent('Install Helldivers Bot');
        expect(screen.getByText(/get notifications when a battle/)).toBeInTheDocument();
        expect(trackMock).toHaveBeenCalledWith('install-show', {
            platform: 'chromium',
            source: 'auto',
        });
    });

    test('counts a card that opened before the tracker was there, once', () => {
        vi.useFakeTimers();
        trackMock.mockClear();
        const { umami } = window;
        delete window.umami;
        window.installPrompt = installEvent();
        show();
        vi.advanceTimersByTime(2000);
        expect(trackMock).not.toHaveBeenCalled();
        window.umami = umami;
        vi.advanceTimersByTime(2000);
        expect(trackMock).toHaveBeenCalledOnce();
    });

    test('stays closed on the first visit, and stores nothing', () => {
        visit.isReturnVisit = false;
        window.installPrompt = installEvent();
        show();
        expect(title()).toBeNull();
        expect(localStorage).toHaveLength(0);
    });

    test('Install opens the question of the browser once', async () => {
        const event = installEvent();
        window.installPrompt = event;
        show();
        await press('Install');
        expect(event.prompt).toHaveBeenCalledOnce();
        expect(window.installPrompt).toBeNull();
        expect(title()).toBeNull();
        expect(trackMock).toHaveBeenCalledWith('install-accept', {
            platform: 'chromium',
        });
        expect(localStorage).toHaveLength(0);
    });

    test('a "no" to the browser counts as "later"', async () => {
        window.installPrompt = installEvent('dismissed');
        show();
        await press('Install');
        expect(trackMock).toHaveBeenCalledWith('install-decline', {
            platform: 'chromium',
        });
        expect(Number(localStorage.getItem('install-prompt'))).toBeGreaterThan(
            Date.now(),
        );
        // The browser can send a new event after the answer.
        act(() => void window.dispatchEvent(installEvent()));
        expect(title()).toBeNull();
    });
});

describe('InstallCard — answers', () => {
    test.each([
        ['Remind me later', 'install-later', 13, false],
        ['Remind me later', 'install-later', 15, true],
        ["Don't remind me again", 'install-never', 4000, false],
    ])('%s (%s), %i days later: shows = %s', async (name, event, days, isBack) => {
        vi.useFakeTimers();
        window.installPrompt = installEvent();
        const { unmount } = show();
        await press(name);
        expect(title()).toBeNull();
        expect(trackMock).toHaveBeenCalledWith(event, { platform: 'chromium' });
        unmount();

        vi.setSystemTime(Date.now() + days * DAY);
        show();
        expect(title() !== null).toBe(isBack);
    });

    test('an answer in another tab closes the card', () => {
        window.installPrompt = installEvent();
        show();
        act(
            () =>
                void window.dispatchEvent(new StorageEvent('storage', { key: 'other' })),
        );
        expect(title()).not.toBeNull();
        act(
            () =>
                void window.dispatchEvent(
                    new StorageEvent('storage', { key: 'install-prompt' }),
                ),
        );
        expect(title()).toBeNull();
    });

    test('Escape counts as "later"', async () => {
        window.installPrompt = installEvent();
        show();
        await act(async () => fireEvent.keyDown(title(), { key: 'Escape' }));
        expect(title()).toBeNull();
        expect(trackMock).toHaveBeenCalledWith('install-later', {
            platform: 'chromium',
        });
    });
});

describe('InstallCard — iPhone and iPad', () => {
    test('shows the steps and no Install button', () => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
        show();
        expect(screen.getByText('Add to Home Screen')).toBeInTheDocument();
        expect(screen.queryByText('Install')).toBeNull();
    });

    test('stays closed in the installed app', () => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
        navigator.standalone = true;
        show();
        expect(title()).toBeNull();
    });

    test('a requested card opens after "never", takes the focus and only closes', async () => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
        localStorage.setItem('install-prompt', 'never');
        const onClose = vi.fn();
        const { rerender } = show({ onClose });
        expect(title()).toBeNull();

        rerender(<InstallCard isRequested onClose={onClose} />);
        expect(title()).toHaveFocus();
        expect(screen.queryByText('Remind me later')).toBeNull();
        await press('Close');
        expect(onClose).toHaveBeenCalledOnce();
        expect(localStorage.getItem('install-prompt')).toBe('never');
    });

    test('Close counts as "later" when the offer was open', async () => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
        show({ isRequested: true });
        await press('Close');
        expect(Number(localStorage.getItem('install-prompt'))).toBeGreaterThan(
            Date.now(),
        );
    });
});

describe('captureInstallPrompt', () => {
    test('keeps the event, blocks the bar of the browser and tracks the install', () => {
        captureInstallPrompt();
        const event = installEvent();
        window.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        expect(window.installPrompt).toBe(event);

        window.dispatchEvent(new Event('appinstalled'));
        expect(window.installPrompt).toBeNull();
        expect(window.umami.track).toHaveBeenCalledWith('install-complete');
    });
});
