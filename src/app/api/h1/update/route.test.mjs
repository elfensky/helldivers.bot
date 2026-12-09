import { vi } from 'vitest';
import { GET, POST, PUT, DELETE, PATCH, OPTIONS } from '@/app/api/h1/update/route';
import { updateStatus } from '@/update/status.mjs';
import { updateSeason } from '@/update/season.mjs';
import { expectSuccessEnvelope, expectErrorEnvelope } from '@test-utils';
import { reportError } from '@/shared/utils/observability.mjs';

vi.mock('@/update/status', () => ({ updateStatus: vi.fn() }));
vi.mock('@/update/season', () => ({ updateSeason: vi.fn() }));
vi.mock('@/update/pushNotifier', () => ({
    checkAndNotify: vi.fn().mockResolvedValue(undefined),
}));
// The lease decides whether this instance is the poller. Default: held, fresh
// state — the shape a single-instance deploy sees on its first poll.
vi.mock('@/update/lease.mjs', () => ({
    HOLDER_ID: 'test-host:1:abcd',
    claimLease: vi.fn().mockResolvedValue({ prevEvents: null, lastSeasonObserved: null }),
    persistPollerState: vi.fn().mockResolvedValue(undefined),
}));
import { claimLease, persistPollerState } from '@/update/lease.mjs';
import { after } from 'next/server';
import { checkAndNotify } from '@/update/pushNotifier';
import db from '@/db/db';

describe('GET /api/h1/update', () => {
    beforeEach(() => {
        vi.stubEnv('UPDATE_KEY', 'test-secret-key');
        // Mocks are reset between tests; restore the "lease held, fresh state"
        // default so the holder path is what these tests exercise.
        vi.mocked(claimLease).mockResolvedValue({
            prevEvents: null,
            lastSeasonObserved: null,
        });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('returns 401 with full error envelope when no authorization header', async () => {
        const req = new Request('http://localhost/api/h1/update');
        const res = await GET(req);
        expect(res.status).toBe(401);
        expectErrorEnvelope(await res.json(), { code: 401 });
        // Auth gate must short-circuit BEFORE any work happens.
        expect(updateStatus).not.toHaveBeenCalled();
        expect(updateSeason).not.toHaveBeenCalled();
    });

    test('returns 401 when authorization header has no Bearer prefix', async () => {
        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'test-secret-key' },
        });
        const res = await GET(req);
        expect(res.status).toBe(401);
        expectErrorEnvelope(await res.json(), { code: 401 });
        expect(updateStatus).not.toHaveBeenCalled();
        expect(updateSeason).not.toHaveBeenCalled();
    });

    test('returns 401 when key does not match', async () => {
        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer wrong-key' },
        });
        const res = await GET(req);
        expect(res.status).toBe(401);
        expectErrorEnvelope(await res.json(), { code: 401 });
        expect(updateStatus).not.toHaveBeenCalled();
        expect(updateSeason).not.toHaveBeenCalled();
    });

    test('returns 403 on a web-only replica (WORKER_ENABLED=false) before any work', async () => {
        vi.stubEnv('WORKER_ENABLED', 'false');
        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });
        const res = await GET(req);
        expect(res.status).toBe(403);
        expectErrorEnvelope(await res.json(), { code: 403 });
        expect(updateStatus).not.toHaveBeenCalled();
        expect(updateSeason).not.toHaveBeenCalled();
    });

    test('standby replica (lease not acquired) answers 200 and does no work', async () => {
        vi.mocked(claimLease).mockResolvedValueOnce(null);
        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });
        const res = await GET(req);
        expect(res.status).toBe(200);
        const body = await res.json();
        expectSuccessEnvelope(body, { code: 200 });
        expect(body.data.role).toBe('standby');
        expect(updateStatus).not.toHaveBeenCalled();
        expect(updateSeason).not.toHaveBeenCalled();
        expect(checkAndNotify).not.toHaveBeenCalled();
        expect(persistPollerState).not.toHaveBeenCalled();
    });

    test('holder purges ended sessions in the hourly maintenance pass; standby does not', async () => {
        // The pass is throttled by module state, so move the clock past the hour.
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(Date.now() + 2 * 3_600_000);
        const deferred = [];
        vi.mocked(after).mockImplementation((fn) => deferred.push(fn()));
        vi.mocked(updateStatus).mockResolvedValue({ season: 5, time: 1000 });
        vi.mocked(updateSeason).mockResolvedValue({});
        const req = () =>
            new Request('http://localhost/api/h1/update', {
                headers: { Authorization: 'Bearer test-secret-key' },
            });

        vi.mocked(claimLease).mockResolvedValueOnce(null);
        await GET(req());
        await Promise.all(deferred);
        expect(db.session.deleteMany).not.toHaveBeenCalled();

        await GET(req());
        await Promise.all(deferred);
        vi.useRealTimers();
        expect(db.session.deleteMany).toHaveBeenCalledOnce();
        expect(db.session.deleteMany).toHaveBeenCalledWith({
            where: { expiresAt: { lt: expect.any(Date) } },
        });
    });

    test('holder diffs against the prevEvents from the lease row and persists the new snapshot', async () => {
        const prev = [{ event_id: 1, status: 'active' }];
        const next = [{ event_id: 1, status: 'success' }];
        vi.mocked(claimLease).mockResolvedValueOnce({
            prevEvents: prev,
            lastSeasonObserved: 5,
        });
        vi.mocked(checkAndNotify).mockResolvedValueOnce(next);
        vi.mocked(updateStatus).mockResolvedValue({ season: 5, time: 1000 });
        vi.mocked(updateSeason).mockResolvedValue({});
        // `after` is a no-op stub globally; run the deferred work here so the
        // notify + persist step is observable.
        let deferred;
        vi.mocked(after).mockImplementation((fn) => {
            deferred = fn();
        });

        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });
        const res = await GET(req);
        await deferred;
        expect(res.status).toBe(200);
        expect(checkAndNotify).toHaveBeenCalledWith(prev);
        expect(persistPollerState).toHaveBeenCalledWith('test-host:1:abcd', {
            prevEvents: next,
        });
        expect(persistPollerState).toHaveBeenCalledWith('test-host:1:abcd', {
            lastSeasonObserved: 5,
        });
    });

    test('returns 200 with correct key and update data', async () => {
        const mockStatusData = { season: 5, time: 1000 };
        const mockSeasonData = { campaign_status: [] };
        vi.mocked(updateStatus).mockResolvedValue(mockStatusData);
        vi.mocked(updateSeason).mockResolvedValue(mockSeasonData);

        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });
        const res = await GET(req);

        expect(res.status).toBe(200);
        const body = await res.json();
        expectSuccessEnvelope(body, { code: 200 });
        expect(body.data.updated.status).toEqual(mockStatusData);
        expect(body.data.updated.season).toEqual(mockSeasonData);
        expect(body.data.timing).toHaveProperty('statusMs');
        expect(body.data.timing).toHaveProperty('seasonMs');
        expect(updateSeason).toHaveBeenCalledWith(5, { protectedBucket: 900 });
    });

    test('returns 500 with error envelope when updateStatus fails (does not call updateSeason)', async () => {
        vi.mocked(updateStatus).mockRejectedValue(new Error('API down'));

        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });
        const res = await GET(req);

        expect(res.status).toBe(500);
        expectErrorEnvelope(await res.json(), { code: 500 });
        expect(updateSeason).not.toHaveBeenCalled();
    });

    test('reports non-fatal ingest warnings so they are not console-only', async () => {
        // A throw on this path reaches GlitchTip, the heartbeat the admin dashboard
        // reads, and the uptime monitor. A warning used to reach only console.warn,
        // and the response body carrying it is postMessage'd into the void by the
        // cron worker — so a degrading import was invisible until it started failing.
        vi.mocked(updateStatus).mockResolvedValue({
            season: 5,
            time: 1000,
            warnings: [
                { stage: 'upsertEventProgress[defend]', message: 'progress row failed' },
            ],
        });
        vi.mocked(updateSeason).mockResolvedValue({
            warnings: [
                {
                    stage: 'upsertStatus.snapshot[season=5]',
                    message: 'snapshot row failed',
                },
            ],
        });

        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });
        const res = await GET(req);

        expect(res.status).toBe(200);
        expect(reportError).toHaveBeenCalledTimes(2);
        for (const [err, ctx] of vi.mocked(reportError).mock.calls) {
            expect(err).toBeInstanceOf(Error);
            expect(ctx.level).toBe('warning');
            expect(ctx.route).toBe('/api/h1/update');
        }
        expect(vi.mocked(reportError).mock.calls.map(([, c]) => c.stage)).toEqual([
            'upsertEventProgress[defend]',
            'upsertStatus.snapshot[season=5]',
        ]);
    });

    test('returns 500 with error envelope when updateSeason fails', async () => {
        vi.mocked(updateStatus).mockResolvedValue({ season: 5, time: 1000 });
        vi.mocked(updateSeason).mockRejectedValue(new Error('DB write failed'));

        const req = new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });
        const res = await GET(req);

        expect(res.status).toBe(500);
        expectErrorEnvelope(await res.json(), { code: 500 });
    });
});

describe('GET /api/h1/update — season transition detection', () => {
    // The previous season lives in the lease row (worker_heartbeat), not in
    // the process — a fresh holder inherits it from the row it just claimed.
    beforeEach(() => {
        vi.stubEnv('UPDATE_KEY', 'test-secret-key');
        vi.mocked(claimLease).mockResolvedValue({
            prevEvents: null,
            lastSeasonObserved: null,
        });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    const makeReq = () =>
        new Request('http://localhost/api/h1/update', {
            headers: { Authorization: 'Bearer test-secret-key' },
        });

    test('runs closing pass on outgoing season when current season is higher than the row says', async () => {
        vi.mocked(claimLease).mockResolvedValueOnce({
            prevEvents: null,
            lastSeasonObserved: 156,
        });
        vi.mocked(updateStatus).mockResolvedValueOnce({ season: 157, time: 1010 });
        vi.mocked(updateSeason).mockResolvedValue({ season: 0 });

        await GET(makeReq());
        expect(updateSeason).toHaveBeenCalledTimes(2);
        expect(updateSeason).toHaveBeenNthCalledWith(1, 156); // closing pass — no protectedBucket
        expect(updateSeason).toHaveBeenNthCalledWith(2, 157, { protectedBucket: 900 });
        expect(persistPollerState).toHaveBeenCalledWith('test-host:1:abcd', {
            lastSeasonObserved: 157,
        });
    });

    test('no closing pass when the row has no prior season (fresh lease) or the season is unchanged', async () => {
        vi.mocked(claimLease)
            .mockResolvedValueOnce({ prevEvents: null, lastSeasonObserved: null })
            .mockResolvedValueOnce({ prevEvents: null, lastSeasonObserved: 157 });
        vi.mocked(updateStatus).mockResolvedValue({ season: 157, time: 1000 });
        vi.mocked(updateSeason).mockResolvedValue({ season: 0 });

        await GET(makeReq());
        await GET(makeReq());

        expect(updateSeason).toHaveBeenCalledTimes(2);
        expect(updateSeason).toHaveBeenNthCalledWith(1, 157, { protectedBucket: 900 });
        expect(updateSeason).toHaveBeenNthCalledWith(2, 157, { protectedBucket: 900 });
    });

    test('closing pass failure is non-fatal and current season still processes', async () => {
        vi.mocked(claimLease).mockResolvedValueOnce({
            prevEvents: null,
            lastSeasonObserved: 156,
        });
        vi.mocked(updateStatus).mockResolvedValueOnce({ season: 157, time: 1010 });
        vi.mocked(updateSeason)
            .mockRejectedValueOnce(new Error('closing pass API error'))
            .mockResolvedValueOnce({ season: 0 });
        const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

        const res = await GET(makeReq());
        expect(res.status).toBe(200);
        expect(updateSeason).toHaveBeenCalledTimes(2);
        expect(updateSeason).toHaveBeenNthCalledWith(2, 157, { protectedBucket: 900 });
        consoleErrorSpy.mockRestore();
        consoleLogSpy.mockRestore();
    });
});

describe('disallowed methods on /api/h1/update', () => {
    test.each([
        ['POST', POST],
        ['PUT', PUT],
        ['DELETE', DELETE],
        ['PATCH', PATCH],
        ['OPTIONS', OPTIONS],
    ])('%s returns 405 with the standard error envelope', async (_name, handler) => {
        const res = await handler();
        expect(res.status).toBe(405);
        const body = await res.json();
        expectErrorEnvelope(body, { code: 405 });
        expect(body.message).toBe('Method not allowed');
    });
});
