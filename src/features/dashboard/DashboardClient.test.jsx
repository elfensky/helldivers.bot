// @vitest-environment jsdom
import { vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { useLiveDataContext } from '@/shared/providers/LiveDataContext.mjs';

vi.mock('@/features/dashboard/DashboardClient.css', () => ({}));
vi.mock('@/features/notifications/NotificationToggle', () => ({
    default: () => null,
}));

// Sentinel forecasts distinguish which function DashboardClient called: real
// attackForecast/sectorForecast both need `data.snapshots` + a calibrated
// model, neither of which these fixtures carry, so without stubbing them out
// every fixture would collapse to the same `{mode:'hidden', reason:'no-data'}`
// regardless of which one ran.
vi.mock('@/features/dashboard/attackForecast.mjs', () => ({
    attackForecast: vi.fn(() => ({
        mode: 'window',
        p25: 1,
        p50: 2,
        p75: 3,
        remaining: 100,
        imminent: false,
    })),
    sectorForecast: vi.fn(() => ({
        mode: 'median',
        p50: 1,
        remaining: 10,
        imminent: false,
    })),
}));
vi.mock('@/features/dashboard/eventForecast.mjs', () => ({
    eventForecast: vi.fn(() => ({
        mode: 'verdict',
        etaHours: 2,
        onTrack: true,
        stalled: false,
    })),
}));

// Capture-style mock: each EventCard render emits a <div> carrying the
// props it received as JSON. Tests can then query and parse to inspect
// exactly what the parent passed in (view, points, factionMap, barLabel…).
// `computeFrontier` is preserved from the real module so tests exercise the
// actual frontier math (avoids drift between mock + production).
vi.mock('@/features/galaxy/EventCard', async () => {
    const actual = await vi.importActual('@/features/galaxy/EventCard');
    return {
        ...actual,
        default: (props) => (
            <div
                data-testid={`event-card-${props.factionIndex}-${props.barLabel ?? 'none'}`}
                data-props={JSON.stringify({
                    action: props.action,
                    region: props.region,
                    factionIndex: props.factionIndex,
                    barLabel: props.barLabel,
                    view: props.view,
                    points: props.points,
                    pointsMax: props.pointsMax,
                    hasFactionMap: props.factionMap != null,
                    etaForecastMode: props.etaForecast?.mode ?? null,
                    eventEtaMode: props.eventEta?.mode ?? null,
                    endTime: props.endTime ?? null,
                    alert: props.alert ?? false,
                })}
            />
        ),
    };
});

vi.mock('@/features/galaxy/DefeatedCard', () => ({
    default: (props) => (
        <div
            data-testid={`defeated-card-${props.factionIndex}`}
            data-props={JSON.stringify({
                factionIndex: props.factionIndex,
                startTime: props.startTime,
                endTime: props.endTime,
                view: props.view,
            })}
        />
    ),
}));

vi.mock('@/shared/components/FactionTabs', () => ({
    default: ({ active: _active, onChange }) => (
        <div data-testid="faction-tabs">
            <button onClick={() => onChange('bugs')}>Bugs</button>
        </div>
    ),
}));
vi.mock('@/features/stats/StatGrid', () => ({
    default: ({ faction, playersAvg24h, killsTrend }) => (
        <div
            data-testid="stat-grid"
            data-baselines={JSON.stringify({ playersAvg24h, killsTrend })}
        >
            {faction}
        </div>
    ),
}));
vi.mock('@/features/stats/evaluateProgress.mjs', () => ({
    evaluateProgress: vi.fn(() => null),
}));

import DashboardClient from '@/features/dashboard/DashboardClient';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';

function makeDashboardMap(overrides = {}) {
    const map = {};
    for (let r = 0; r <= 11; r++) {
        map[r] = { region: `Region ${r}`, status: 'lost', event: 'idle', percent: 0 };
    }
    for (const [key, val] of Object.entries(overrides)) {
        map[Number(key)] = { ...map[Number(key)], ...val };
    }
    return map;
}

const baseMapState = {
    0: makeDashboardMap(),
    1: makeDashboardMap(),
    2: makeDashboardMap(),
    3: makeDashboardMap(), // Super Earth
};

function getCardProps(testId) {
    const node = screen.queryByTestId(testId);
    if (!node) return null;
    return JSON.parse(node.getAttribute('data-props'));
}

describe('DashboardClient — base rendering', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 1_000_000,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'active' },
                ],
                events: [],
                last_updated: '2025-01-01',
                season: 42,
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });
    });

    afterEach(() => cleanup());

    test('renders child components', () => {
        render(<DashboardClient />);
        expect(screen.getByTestId('faction-tabs')).toBeInTheDocument();
        expect(screen.getByTestId('stat-grid')).toBeInTheDocument();
    });

    test('renders Stats heading', () => {
        render(<DashboardClient />);
        expect(screen.getByRole('heading', { name: 'Stats' })).toBeInTheDocument();
    });

    test('click Bugs tab updates stat-grid faction', () => {
        render(<DashboardClient />);
        fireEvent.click(screen.getByText('Bugs'));
        expect(screen.getByTestId('stat-grid').textContent).toBe('bugs');
    });

    test('shows SIGNAL LOST when data is null', () => {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: null,
            mapState: null,
            status: 'connecting',
            prevData: null,
            isLeader: false,
        });
        render(<DashboardClient />);
        expect(screen.getByText('SIGNAL LOST')).toBeInTheDocument();
    });

    test('renders Season header with view toggle', () => {
        render(<DashboardClient />);
        expect(screen.getByText('Season 42')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /sector|faction/i })).toBeDefined();
    });

    test('regions toggle defaults to sector view (EventCard receives view="sector")', () => {
        render(<DashboardClient />);
        const props = getCardProps('event-card-0-SECTOR_PROGRESS');
        expect(props).not.toBeNull();
        expect(props.view).toBe('sector');
    });
});

describe('DashboardClient — regions view toggle persistence', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 1_000_000,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'active' },
                ],
                events: [],
                last_updated: '2025-01-01',
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });
    });

    afterEach(() => cleanup());

    test('initializes regions view from initialRegionsView prop', () => {
        render(<DashboardClient initialRegionsView="campaign" />);
        const props = getCardProps('event-card-0-FACTION_PROGRESS');
        expect(props?.view).toBe('campaign');
    });

    test('clicking toggle persists new value to cookie', () => {
        render(<DashboardClient />);
        const toggle = screen.getByRole('button', { name: /switch to faction/i });
        fireEvent.click(toggle);
        expect(document.cookie).toContain('hd1-regions-view=campaign');
    });
});

describe('DashboardClient — defend event exactly on a sector border', () => {
    afterEach(() => cleanup());

    test('the card shows the running defend (war 160, event 5148)', () => {
        localStorage.clear();
        // The Illuminate have 9.0 sectors and attack sector 9.
        const data = {
            status: [
                { enemy: 0, points: 51712, points_max: 387510, status: 'active' },
                { enemy: 1, points: 196835, points_max: 289050, status: 'active' },
                { enemy: 2, points: 163098, points_max: 181220, status: 'active' },
            ],
            events: [
                {
                    type: 'defend',
                    event_id: 5148,
                    start_time: 1788736982,
                    end_time: 1788745982,
                    region: 9,
                    enemy: 2,
                    points: 380,
                    points_max: 786,
                    status: 'active',
                },
            ],
        };
        vi.mocked(useLiveDataContext).mockReturnValue({
            data,
            mapState: computeLiveMapState(data),
            now: 1788737395,
        });
        render(<DashboardClient />);

        expect(getCardProps('event-card-2-SECTOR_PROGRESS')).toBeNull();
        expect(getCardProps('event-card-2-CAPITAL_DEFENSE')).toMatchObject({
            action: 'defending',
            region: 'Canes Region',
            points: 380,
            pointsMax: 786,
            endTime: 1788745982,
        });
    });
});

describe('DashboardClient — Super Earth defense branch', () => {
    beforeEach(() => {
        localStorage.clear();
    });
    afterEach(() => cleanup());

    test('attacker shown as defending Super Earth in sector view regardless of toggle', () => {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 500_000,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    {
                        enemy: 1,
                        points: 0,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    {
                        enemy: 2,
                        points: 0,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                ],
                events: [
                    {
                        type: 'defend',
                        region: 0,
                        enemy: 0,
                        status: 'active',
                        start_time: 100,
                        end_time: Math.floor(Date.now() / 1000) + 3600,
                        points: 100,
                        points_max: 1000,
                    },
                ],
                last_updated: '2025-01-01',
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });

        render(<DashboardClient initialRegionsView="campaign" />);
        // Defender (enemy=0) should get the SUPER_EARTH_DEFENSE card, not a
        // campaign-view frontier card
        const seCard = getCardProps('event-card-0-SUPER_EARTH_DEFENSE');
        expect(seCard).not.toBeNull();
        expect(seCard.action).toBe('defending');
        expect(seCard.region).toBe('Super Earth');
        // SE card is event-focused — view prop stays undefined (defaults to 'sector')
        expect(seCard.view).toBeUndefined();

        // Non-defenders still get their normal frontier cards (campaign label
        // in campaign view)
        expect(getCardProps('event-card-1-FACTION_PROGRESS')).not.toBeNull();
        expect(getCardProps('event-card-2-FACTION_PROGRESS')).not.toBeNull();
    });
});

describe('DashboardClient — homeworld card suppression', () => {
    function setupHomeworldAttack() {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 5_000_000,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    {
                        enemy: 1,
                        points: 0,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    {
                        enemy: 2,
                        points: 0,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                ],
                events: [
                    {
                        type: 'attack',
                        region: 11,
                        enemy: 0,
                        status: 'active',
                        start_time: 100,
                        end_time: Math.floor(Date.now() / 1000) + 3600,
                        points: 300,
                        points_max: 1000,
                    },
                ],
                last_updated: '2025-01-01',
            },
            mapState: {
                ...baseMapState,
                0: makeDashboardMap({
                    11: {
                        event: 'active',
                        status: 'active',
                        points: 300,
                        points_max: 1000,
                    },
                }),
            },
            status: 'live',
            prevData: null,
            isLeader: true,
        });
    }

    beforeEach(() => {
        localStorage.clear();
    });
    afterEach(() => cleanup());

    test('sector view renders separate HOMEWORLD_ASSAULT card', async () => {
        setupHomeworldAttack();
        render(<DashboardClient initialRegionsView="sector" />);
        await waitFor(() =>
            expect(getCardProps('event-card-0-HOMEWORLD_ASSAULT')).not.toBeNull(),
        );
    });

    test('active attack keeps the card event-focused even in campaign view', async () => {
        setupHomeworldAttack();
        render(<DashboardClient initialRegionsView="campaign" />);
        // An active homeworld assault is an event-focused interrupt (like the
        // Super Earth defense card): single event bar, no 11-segment faction
        // overview, regardless of the view toggle.
        await waitFor(() => {
            const props = getCardProps('event-card-0-HOMEWORLD_ASSAULT');
            expect(props?.view).toBe('sector');
        });
        const props = getCardProps('event-card-0-HOMEWORLD_ASSAULT');
        expect(props.hasFactionMap).toBe(false);
        // The bar carries the EVENT's progress, and the verdict tracks it.
        expect(props.points).toBe(300);
        expect(props.pointsMax).toBe(1000);
        expect(props.eventEtaMode).toBe('verdict');
    });
});

describe('DashboardClient — campaign view passes cumulative points', () => {
    beforeEach(() => {
        localStorage.clear();
    });
    afterEach(() => cleanup());

    test('campaign view: EventCard receives points = campaignData.points (not per-sector)', async () => {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 3_200_000,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'active' },
                ],
                events: [],
                last_updated: '2025-01-01',
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });

        render(<DashboardClient initialRegionsView="campaign" />);
        await waitFor(() => {
            const props = getCardProps('event-card-0-FACTION_PROGRESS');
            expect(props?.view).toBe('campaign');
        });
        const props = getCardProps('event-card-0-FACTION_PROGRESS');
        expect(props.points).toBe(3_200_000);
        expect(props.pointsMax).toBe(5_000_000);
        // factionMap must be forwarded in campaign view so the card can
        // render the 11-segment bar
        expect(props.hasFactionMap).toBe(true);
    });

    test('sector view: EventCard receives per-sector points (frontier.points)', async () => {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 3_200_000,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'active' },
                ],
                events: [],
                last_updated: '2025-01-01',
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });

        render(<DashboardClient />);
        await waitFor(() => {
            const p = getCardProps('event-card-0-SECTOR_PROGRESS');
            expect(p?.view).toBe('sector');
        });
        const props = getCardProps('event-card-0-SECTOR_PROGRESS');
        // pointsPerSector = 500K; sectorsEarned = 6; pointsIntoFrontier = 200K
        expect(props.points).toBe(200_000);
        expect(props.pointsMax).toBe(500_000);
    });
});

describe('DashboardClient — 24h baselines', () => {
    afterEach(() => cleanup());

    test('StatGrid gets the baselines of the newest live update', () => {
        const update = (global, ago24h) =>
            vi.mocked(useLiveDataContext).mockReturnValue({
                data: {
                    status: [{ enemy: 0, points: 0, points_max: 1, status: 'active' }],
                    events: [],
                    season: 42,
                    playersAvg24h: { global },
                    killsTrend: { global: { ago24h, ago48h: 0 } },
                },
                mapState: baseMapState,
                status: 'live',
                prevData: null,
                isLeader: true,
            });
        const baselines = () =>
            JSON.parse(screen.getByTestId('stat-grid').dataset.baselines);

        update(65, 1000);
        const { rerender } = render(<DashboardClient />);
        expect(baselines().killsTrend.global.ago24h).toBe(1000);

        update(80, 4000);
        rerender(<DashboardClient key="next-poll" />);
        expect(baselines()).toEqual({
            playersAvg24h: { global: 80 },
            killsTrend: { global: { ago24h: 4000, ago48h: 0 } },
        });
    });
});

describe('DashboardClient — view-dependent ETA & event verdicts', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 1_000_000,
                        points_max: 5_000_000,
                        status: 'active',
                    },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'active' },
                ],
                events: [],
                last_updated: '2025-01-01',
                season: 42,
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });
    });

    afterEach(() => cleanup());

    test('passes the sector forecast in sector view and the attack forecast in campaign view', () => {
        // Sector view is the persisted default.
        render(<DashboardClient />);
        const sectorProps = getCardProps('event-card-0-SECTOR_PROGRESS');
        expect(sectorProps.etaForecastMode).toBe('median');

        cleanup();

        render(<DashboardClient initialRegionsView="campaign" />);
        const campaignProps = getCardProps('event-card-0-FACTION_PROGRESS');
        expect(campaignProps.etaForecastMode).toBe('window');
    });

    test('passes an event verdict for the active defend event', () => {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    {
                        enemy: 0,
                        points: 200_000,
                        points_max: 1_000_000,
                        status: 'active',
                    },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'active' },
                ],
                events: [
                    {
                        type: 'defend',
                        region: 3,
                        enemy: 0,
                        status: 'active',
                        start_time: 100,
                        end_time: Math.floor(Date.now() / 1000) + 3600,
                        points: 100,
                        points_max: 1000,
                    },
                ],
                last_updated: '2025-01-01',
                season: 42,
            },
            mapState: {
                ...baseMapState,
                0: makeDashboardMap({
                    3: { event: 'active', status: 'active', percent: 10 },
                }),
            },
            status: 'live',
            prevData: null,
            isLeader: true,
        });

        render(<DashboardClient />);
        const props = getCardProps('event-card-0-CAPITAL_DEFENSE');
        expect(props).not.toBeNull();
        expect(props.eventEtaMode).toBe('verdict');

        cleanup();

        // Faction view is about the campaign: no event verdict, no countdown,
        // no defend label — just the "!" that an event is running.
        render(<DashboardClient initialRegionsView="campaign" />);
        const campaign = getCardProps('event-card-0-FACTION_PROGRESS');
        expect(campaign).not.toBeNull();
        expect(campaign.eventEtaMode).toBeNull();
        expect(campaign.endTime).toBeNull();
        expect(campaign.alert).toBe(true);
        // The faction-level assault forecast is what the card predicts instead.
        expect(campaign.etaForecastMode).toBe('window');
    });
});

describe('DashboardClient — defeated faction branch', () => {
    beforeEach(() => {
        localStorage.clear();
    });
    afterEach(() => cleanup());

    test('renders DefeatedCard for a defeated faction in sector view', () => {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    { enemy: 0, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'defeated' },
                ],
                events: [
                    {
                        type: 'attack',
                        region: 11,
                        enemy: 2,
                        status: 'success',
                        start_time: 1000,
                        end_time: 2000,
                        points: 1000,
                        points_max: 1000,
                    },
                ],
                last_updated: '2025-01-01',
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });

        render(<DashboardClient />);
        const props = getCardProps('defeated-card-2');
        expect(props).not.toBeNull();
        expect(props.factionIndex).toBe(2);
        expect(props.endTime).toBe(2000);
        expect(props.startTime).toBe(1000);
        expect(props.view).toBe('sector');
    });

    test('passes view=campaign to DefeatedCard when toggle is active', async () => {
        vi.mocked(useLiveDataContext).mockReturnValue({
            data: {
                status: [
                    { enemy: 0, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 1, points: 0, points_max: 5_000_000, status: 'active' },
                    { enemy: 2, points: 0, points_max: 5_000_000, status: 'defeated' },
                ],
                events: [
                    {
                        type: 'attack',
                        region: 11,
                        enemy: 2,
                        status: 'success',
                        start_time: 1000,
                        end_time: 2000,
                        points: 1000,
                        points_max: 1000,
                    },
                ],
                last_updated: '2025-01-01',
            },
            mapState: baseMapState,
            status: 'live',
            prevData: null,
            isLeader: true,
        });

        render(<DashboardClient initialRegionsView="campaign" />);
        await waitFor(() => {
            const props = getCardProps('defeated-card-2');
            expect(props?.view).toBe('campaign');
        });
    });
});
