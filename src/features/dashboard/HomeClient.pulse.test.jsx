// @vitest-environment jsdom
/**
 * The map, the card and the toast of one event pulse together, and two enemies pulse
 * apart. Real page, real map, real cards. jsdom runs no CSS animation, so this reads
 * the offset that reaches each pulsing element.
 */
import { render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import HomeClient from '@/features/dashboard/HomeClient';
import { useLiveDataContext } from '@/shared/providers/LiveDataContext.mjs';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';

vi.mock('@/features/notifications/NotificationToggle', () => ({ default: () => null }));
vi.mock('@/features/timeline/EventLog', () => ({ default: () => null }));

const NOW = Date.UTC(2026, 11, 22, 12) / 1000;
const FRONT = { type: 'defend', region: 4 };
const HOMEWORLD = { type: 'attack', region: 11 };
const SUPER_EARTH = { type: 'defend', region: 0 };

/** Offset in seconds that `--pulse-delay` gives an element, inherited or its own. */
function offset(element) {
    for (let el = element; el; el = el.parentElement) {
        const value = el.style?.getPropertyValue('--pulse-delay');
        if (value) return parseFloat(value);
    }
    return 0;
}

/** Render the live page with these events. Returns the offset of each card and sector. */
function pulses(events) {
    const data = {
        season: 163,
        war_start: NOW - 30 * 86_400,
        status: [0, 1, 2].map((enemy) => {
            const { type } = events.find((e) => e.enemy === enemy) ?? {};
            return {
                enemy,
                points: type === 'attack' ? 5_000_000 : 1_600_000,
                points_max: 5_000_000,
                status: 'active',
            };
        }),
        events: events.map((e, i) => ({
            ...e,
            event_id: i + 1,
            status: 'active',
            start_time: NOW - 3600,
            end_time: NOW + 36_000,
            points: 200,
            points_max: 725,
        })),
    };
    vi.mocked(useLiveDataContext).mockReturnValue({
        data,
        mapState: computeLiveMapState(data),
        now: NOW,
        status: 'live',
    });
    const { container, unmount } = render(<HomeClient />);
    const read = (selector) => [...container.querySelectorAll(selector)].map(offset);
    const result = {
        cards: read('.sector-card-action-flash').sort(),
        sectors: read('#map .sector.active').sort(),
    };
    unmount();
    return result;
}

const enemies = [0, 1, 2];

test.each([
    ['front defense', FRONT],
    ['homeworld assault', HOMEWORLD],
    ['Super Earth defense', SUPER_EARTH],
])('%s: the card and its sector have the same offset', (_name, event) => {
    for (const enemy of enemies) {
        // A second event, so that the offset is not zero by chance.
        const other = { ...FRONT, enemy: (enemy + 1) % 3 };
        const { cards, sectors } = pulses([other, { ...event, enemy }]);
        expect(sectors).toHaveLength(2);
        expect(cards).toEqual(sectors);
        expect(new Set(sectors).size).toBe(2);
    }
});

test('the offset of an enemy does not change when another event starts or ends', () => {
    const alone = enemies.map((enemy) => pulses([{ ...FRONT, enemy }]).sectors[0]);
    const together = pulses(enemies.map((enemy) => ({ ...FRONT, enemy }))).sectors;
    expect(together).toEqual([...alone].sort());
    expect(new Set(alone).size).toBe(3);
});
