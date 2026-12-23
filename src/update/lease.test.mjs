import { vi, describe, test, expect, beforeEach } from 'vitest';
import db from '@/db/db';
import {
    claimLease,
    persistPollerState,
    makeHolderId,
    HOLDER_ID,
    WORKER_TYPE,
} from '@/update/lease.mjs';

describe('claimLease', () => {
    beforeEach(() => {
        vi.mocked(db.$queryRaw).mockReset();
        vi.mocked(db.$queryRaw).mockResolvedValue([]);
    });

    test('returns the persisted poller state when the row comes back (lease held)', async () => {
        const prev = [{ event_id: 1, status: 'active' }];
        vi.mocked(db.$queryRaw).mockResolvedValue([
            { holder_id: 'h1', prev_events: prev, last_season_observed: 156 },
        ]);
        const state = await claimLease('h1');
        expect(state).toEqual({
            prevEvents: prev,
            lastSeasonObserved: 156,
            prevFronts: null,
            lastWarPushed: null,
        });
    });

    test('returns the fronts and the push marker of the row', async () => {
        const fronts = { season: 163, factions: [{ status: 'active', held: 4 }] };
        vi.mocked(db.$queryRaw).mockResolvedValue([
            { holder_id: 'h1', prev_fronts: fronts, last_war_pushed: 162 },
        ]);
        expect(await claimLease('h1')).toMatchObject({
            prevFronts: fronts,
            lastWarPushed: 162,
        });
    });

    test('returns null when no row comes back (another instance holds the lease)', async () => {
        vi.mocked(db.$queryRaw).mockResolvedValue([]);
        expect(await claimLease('h1')).toBeNull();
    });

    test('a fresh row has null state, not undefined', async () => {
        vi.mocked(db.$queryRaw).mockResolvedValue([
            { holder_id: 'h1', prev_events: null, last_season_observed: null },
        ]);
        expect(await claimLease('h1')).toEqual({
            prevEvents: null,
            lastSeasonObserved: null,
            prevFronts: null,
            lastWarPushed: null,
        });
    });

    test('HOLDER_ID names this process (hostname + pid) so the dashboard can show who polls', () => {
        expect(HOLDER_ID).toContain(String(process.pid));
        expect(HOLDER_ID.split(':').length).toBeGreaterThanOrEqual(3);
    });

    test('makeHolderId prefers the orchestrator-given name over the container hostname', () => {
        // In a container os.hostname() is the container ID — useless on a
        // dashboard. Swarm hands the node name in via SENTRY_SERVER_NAME.
        expect(makeHolderId({ SENTRY_SERVER_NAME: 'swarm02-1' }, 'c0ffee')).toMatch(
            /^swarm02-1:\d+:[0-9a-f]{8}$/,
        );
        expect(makeHolderId({}, 'c0ffee')).toMatch(/^c0ffee:\d+:[0-9a-f]{8}$/);
    });
});

describe('persistPollerState', () => {
    test('writes only through a holder-guarded updateMany, never an unconditional upsert', async () => {
        const prev = [{ event_id: 2, status: 'success' }];
        await persistPollerState('h1', { prevEvents: prev, lastSeasonObserved: 157 });
        expect(db.worker_heartbeat.updateMany).toHaveBeenCalledWith({
            where: { worker_type: WORKER_TYPE, holder_id: 'h1' },
            data: { prev_events: prev, last_season_observed: 157 },
        });
        expect(db.worker_heartbeat.upsert).not.toHaveBeenCalled();
    });

    test('omits fields that were not supplied', async () => {
        await persistPollerState('h1', { lastSeasonObserved: 3 });
        expect(db.worker_heartbeat.updateMany).toHaveBeenLastCalledWith({
            where: { worker_type: WORKER_TYPE, holder_id: 'h1' },
            data: { last_season_observed: 3 },
        });
    });

    test('persists only the fields it gets', async () => {
        await persistPollerState('h1', { lastWarPushed: 162 });
        expect(db.worker_heartbeat.updateMany).toHaveBeenLastCalledWith({
            where: { worker_type: WORKER_TYPE, holder_id: 'h1' },
            data: { last_war_pushed: 162 },
        });
    });

    test.each([
        [1, true],
        [0, false],
    ])(
        '%i rows written tells whether this holder still has the lease',
        async (count, held) => {
            vi.mocked(db.worker_heartbeat.updateMany).mockResolvedValueOnce({ count });
            expect(await persistPollerState('h1', { lastWarPushed: 162 })).toBe(held);
        },
    );

    test('persists the fronts baseline', async () => {
        const fronts = { season: 163, factions: [] };
        await persistPollerState('h1', { prevFronts: fronts });
        expect(db.worker_heartbeat.updateMany).toHaveBeenLastCalledWith({
            where: { worker_type: WORKER_TYPE, holder_id: 'h1' },
            data: { prev_fronts: fronts },
        });
    });
});
