// @vitest-environment jsdom
/**
 * The server renders `/` on its own clock, the browser hydrates it later on another
 * one (cached HTML, a wrong visitor clock). Both renders must give the same text, or
 * React throws #418 and draws the page again.
 */
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import HomeClient from '@/features/dashboard/HomeClient';
import LiveDataProvider from '@/shared/providers/LiveDataProvider';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';

vi.unmock('@/shared/providers/LiveDataContext.mjs');
vi.mock('@/features/notifications/NotificationToggle', () => ({ default: () => null }));
vi.mock('@/features/notifications/LiveToasts', () => ({ default: () => null }));

const HOUR = 3600;
const NOON = Date.UTC(2026, 11, 22, 12) / 1000;
const BEFORE_MIDNIGHT = Date.UTC(2026, 11, 23) / 1000 - 10;

const DEFENSE = { type: 'defend', region: 4, status: 'active' };
const ASSAULT = { type: 'attack', region: 11, status: 'active' };
// No active event, so only the day label depends on the clock.
const LOST_DEFENSE = { ...DEFENSE, status: 'fail' };

/**
 * A war with one event against the Bugs that started 12 h ago. While the event is active,
 * the expected pace rises by 23 points per second, so a few seconds change the ▼ number.
 *
 * @param {number} now - Unix seconds of the server render
 * @param {{type: string, region: number, status: string}} kind - Event type, region and status
 * @returns {object} Live campaign payload
 */
function campaign(now, kind) {
    const points = kind.type === 'attack' ? 5_000_000 : 1_600_000;
    return {
        season: 163,
        war_start: now - 30 * 24 * HOUR,
        status: [points, 0, 0].map((p, enemy) => ({
            enemy,
            points: p,
            points_max: 5_000_000,
            status: 'active',
        })),
        events: [
            {
                ...kind,
                event_id: 1,
                enemy: 0,
                start_time: now - 12 * HOUR,
                end_time: now + (kind.status === 'active' ? 36 : -1) * HOUR,
                points: 400_000,
                points_max: 4_000_000,
            },
        ],
    };
}

/**
 * Render on the server clock, hydrate on the browser clock.
 *
 * @param {object} data - Live campaign payload
 * @param {number} serverNow - Unix seconds of the server render
 * @param {number} gap - Seconds the browser clock is ahead
 * @returns {Promise<{html: string, errors: string[]}>} Server HTML and hydration errors
 */
async function hydrateLater(data, serverNow, gap) {
    const ui = (
        <LiveDataProvider
            initialData={data}
            initialMapState={computeLiveMapState(data)}
            initialNow={serverNow}
        >
            <HomeClient />
        </LiveDataProvider>
    );
    vi.setSystemTime(serverNow * 1000);
    const html = renderToString(ui);
    const container = document.createElement('div');
    container.innerHTML = html;

    vi.setSystemTime((serverNow + gap) * 1000);
    /** @type {string[]} */
    const errors = [];
    const root = await act(async () =>
        hydrateRoot(container, ui, {
            onRecoverableError: (e) => errors.push(/** @type {Error} */ (e).message),
        }),
    );
    await act(async () => root.unmount());
    return { html, errors };
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.stubGlobal(
        'fetch',
        vi.fn(() => new Promise(() => {})),
    );
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    delete document.getAnimations;
});

test.each([
    ['front defense', DEFENSE],
    ['homeworld assault', ASSAULT],
])('%s: hydrates on a clock 20 s ahead', async (_name, kind) => {
    const { html, errors } = await hydrateLater(campaign(NOON, kind), NOON, 20);
    expect(html).toContain('▼');
    expect(errors).toEqual([]);
});

test('day labels: hydrates after midnight a page rendered before it', async () => {
    const data = campaign(BEFORE_MIDNIGHT, LOST_DEFENSE);
    const { html, errors } = await hydrateLater(data, BEFORE_MIDNIGHT, 20);
    expect(html).toContain('TODAY');
    expect(errors).toEqual([]);
});

test('pulses of the server HTML join one cycle after hydration', async () => {
    const pulse = { animationName: 'map-pulse-red', startTime: 840 };
    document.getAnimations = () => [pulse]; // jsdom has none
    await hydrateLater(campaign(NOON, DEFENSE), NOON, 20);
    expect(pulse.startTime).toBe(0);
});
