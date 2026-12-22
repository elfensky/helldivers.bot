// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

// Real hooks, real event log and real cascade log. Only the parts that need a
// canvas, a server or map data are stubs.
vi.mock('@/features/archives/ArchiveStats', () => ({ default: () => null }));
vi.mock('@/features/archives/ArchivesHeader', () => ({ default: () => null }));
vi.mock('@/features/archives/FactionHealthChartLoader', () => ({ default: () => null }));
vi.mock('@/features/archives/SeasonSelector', () => ({ default: () => null }));
vi.mock('@/features/archives/RefreshSeasonButton', () => ({ default: () => null }));
vi.mock('@/features/stats/StatGrid', () => ({ default: () => null }));
vi.mock('@/shared/components/FactionTabs', () => ({ default: () => null }));
vi.mock('@/features/archives/ArchiveMap', () => ({
    default: ({ selectedEvent }) => (
        <div data-testid="map">{selectedEvent?.event_id ?? 'none'}</div>
    ),
}));

import ArchivesClient from '@/features/archives/ArchivesClient';

// One cascade: regions 9 → 6 lost within an hour of each other.
const START = 1_700_000_000;
const events = [9, 8, 7, 6].map((region, i) => ({
    type: 'defend',
    status: 'fail',
    event_id: i + 1,
    season: 157,
    enemy: 0,
    region,
    start_time: START + i * 3600,
    end_time: START + i * 3600 + 1800,
    points: 10,
    points_max: 100,
}));
const LINKED = '4';

beforeEach(() => {
    window.location.hash = '';
    vi.stubGlobal('requestAnimationFrame', (cb) => {
        cb();
        return 1;
    });
    // jsdom has no layout: every card but the linked one is on the anchor line.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
        const top = this.dataset?.eventKey === `defend-${LINKED}` ? 2000 : 300;
        return { top, bottom: top + 100, height: 100 };
    });
    Element.prototype.scrollIntoView = () => window.dispatchEvent(new Event('scroll'));
});
afterEach(() => {
    delete Element.prototype.scrollIntoView;
    window.location.hash = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const renderPage = () =>
    render(
        <ArchivesClient
            data={{ season: 157, war_start: START, events, snapshots: [] }}
            seasons={[157]}
            currentSeason={157}
        />,
    );

test('a click on a cascade puts its last event on the map', () => {
    renderPage();
    expect(screen.getByTestId('map').textContent).not.toBe(LINKED);
    fireEvent.click(document.querySelector('[data-umami-event="cascade-card-click"]'));
    expect(screen.getByTestId('map').textContent).toBe(LINKED);
    act(() => {
        window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('map').textContent).toBe(LINKED);
});

test('a direct link puts its event on the map', () => {
    window.location.hash = `#defend-${LINKED}`;
    renderPage();
    expect(screen.getByTestId('map').textContent).toBe(LINKED);
});
