import { vi } from 'vitest';
import { GET, POST, PUT, DELETE, PATCH, OPTIONS } from '@/app/api/h1/update/route';
import { updateStatus } from '@/update/status.mjs';
import { updateSeason } from '@/update/season.mjs';
import { expectSuccessEnvelope, expectErrorEnvelope } from '@test-utils';
import { reportError } from '@/shared/utils/observability.mjs';

vi.mock('@/update/status', () => ({ updateStatus: vi.fn() }));
vi.mock('@/update/season', () => ({ updateSeason: vi.fn() }));
vi.mock('@/update/pushNotifier.mjs', () => ({ notifyPush: vi.fn() }));
vi.mock('@/update/discordNotifier.mjs', () => ({ notifyDiscord: vi.fn() }));
vi.mock('@/update/directNotifier.mjs', () => ({ notifyDirect: vi.fn() }));
vi.mock('@/update/warState.mjs', () => ({ loadWars: vi.fn() }));
// The lease decides whether this instance is the poller. Default: held, fresh
// state — the shape a single-instance deploy sees on its first poll.
vi.mock('@/update/lease.mjs', () => ({
    HOLDER_ID: 'test-host:1:abcd',
    claimLease: vi.fn().mockResolvedValue({ prevEvents: null, lastSeasonObserved: null }),
    persistPollerState: vi.fn().mockResolvedValue(true),
}));
import { claimLease, persistPollerState } from '@/update/lease.mjs';
import { after } from 'next/server';
import { notifyPush } from '@/update/pushNotifier.mjs';
import { notifyDiscord } from '@/update/discordNotifier.mjs';
import { notifyDirect } from '@/update/directNotifier.mjs';
import { loadWars } from '@/update/warState.mjs';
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
        expect(loadWars).not.toHaveBeenCalled();
        expect(notifyPush).not.toHaveBeenCalled();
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

describe('GET /api/h1/update — war changes', () => {
    const capture = (event_id, enemy) => ({
        type: 'attack',
        event_id,
        enemy,
        region: 11,
        status: 'success',
        points: 10,
        points_max: 10,
        end_time: event_id,
        season: 162,
    });
    const WON = [capture(1, 0), capture(2, 1), capture(3, 2)];
    /** War 163 runs, war 162 has these events. */
    const wars = (oldEvents) => [
        { season: 163, status: [], events: [] },
        { season: 162, status: [], events: oldEvents },
    ];

    /** Run one poll with its deferred work. */
    async function poll({ loaded, ...lease }) {
        vi.mocked(claimLease).mockResolvedValue({
            prevEvents: null,
            prevFronts: null,
            lastSeasonObserved: 163,
            lastWarPushed: null,
            ...lease,
        });
        vi.mocked(loadWars).mockResolvedValue(loaded);
        const deferred = [];
        vi.mocked(after).mockImplementation((fn) => deferred.push(fn()));
        const res = await GET(
            new Request('http://localhost/api/h1/update', {
                headers: { Authorization: 'Bearer test-secret-key' },
            }),
        );
        // Deferred work can defer more work.
        for (const work of deferred) await work;
        return res;
    }
    /** The write that holds the baselines of the detector. */
    const saved = () =>
        vi
            .mocked(persistPollerState)
            .mock.calls.map(([, state]) => state)
            .filter((state) => 'prevEvents' in state);

    beforeEach(() => {
        vi.stubEnv('UPDATE_KEY', 'test-secret-key');
        vi.mocked(updateStatus).mockResolvedValue({ season: 163, time: 1000 });
        vi.mocked(updateSeason).mockResolvedValue({});
        vi.mocked(notifyPush).mockResolvedValue(undefined);
        vi.mocked(notifyDiscord).mockResolvedValue(undefined);
        vi.mocked(notifyDirect).mockResolvedValue(undefined);
        vi.mocked(persistPollerState).mockResolvedValue(true);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('compares with the baselines of the lease row and saves the new ones before it sends', async () => {
        const event = {
            type: 'defend',
            event_id: 9,
            enemy: 1,
            region: 3,
            season: 163,
        };
        await poll({
            prevEvents: [{ ...event, status: 'active' }],
            prevFronts: { season: 162, factions: [] },
            lastWarPushed: 162,
            loaded: [
                { season: 163, status: [], events: [{ ...event, status: 'success' }] },
            ],
        });

        const [changes, lastWar] = vi.mocked(notifyPush).mock.calls[0];
        expect(changes.map((c) => c.kind)).toEqual(['war_started', 'event_won']);
        expect(lastWar).toBe(162);
        expect(saved()).toEqual([
            {
                prevEvents: [{ ...event, status: 'success' }],
                prevFronts: expect.objectContaining({ season: 163 }),
                lastWarPushed: 162,
            },
        ]);
        const saveOrder = vi
            .mocked(persistPollerState)
            .mock.calls.findIndex(([, state]) => 'prevEvents' in state);
        expect(
            vi.mocked(persistPollerState).mock.invocationCallOrder[saveOrder],
        ).toBeLessThan(vi.mocked(notifyPush).mock.invocationCallOrder[0]);
    });

    test.each([
        ['the first run never sends the last war', null, WON, 162, 162],
        ['the first run also skips an unclear last war', null, [], 162, 162],
        ['a new result moves the marker', 161, WON, 161, 162],
        ['an unclear war does not move the marker', 161, [], 161, 161],
        ['the marker never goes down', 200, WON, 200, 200],
    ])('%s', async (_name, lastWarPushed, oldEvents, given, kept) => {
        await poll({ lastWarPushed, loaded: wars(oldEvents) });

        expect(vi.mocked(notifyPush).mock.calls[0][1]).toBe(given);
        expect(saved()[0].lastWarPushed).toBe(kept);
    });

    test('an empty database saves and sends nothing', async () => {
        await poll({ loaded: [] });
        expect(saved()).toEqual([]);
        expect(notifyPush).not.toHaveBeenCalled();
    });

    test('does not send when the baselines cannot be saved', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(persistPollerState).mockImplementation(async (_holder, state) => {
            if ('prevEvents' in state) throw new Error('DB is down');
        });
        await poll({ loaded: wars(WON), lastWarPushed: 161 });
        expect(notifyPush).not.toHaveBeenCalled();
    });

    test('does not send after another replica took the lease', async () => {
        vi.mocked(persistPollerState).mockResolvedValue(false);
        await poll({ loaded: wars(WON), lastWarPushed: 161 });
        expect(notifyPush).not.toHaveBeenCalled();
    });

    test('a poll during a running pass leaves the changes to that pass', async () => {
        let finish;
        const slow = new Promise((resolve) => (finish = resolve));
        const first = poll({ loaded: slow, lastWarPushed: 161 });
        await vi.waitFor(() => expect(loadWars).toHaveBeenCalledTimes(1));
        await poll({ loaded: wars(WON), lastWarPushed: 161 });
        expect(notifyPush).not.toHaveBeenCalled();

        finish(wars(WON));
        await first;
        expect(notifyPush).toHaveBeenCalledTimes(1);

        await poll({ loaded: wars(WON), lastWarPushed: 162 });
        expect(notifyPush).toHaveBeenCalledTimes(2);
    });

    test('slow push services do not hold the Discord messages of the next poll', async () => {
        let finish;
        vi.mocked(notifyPush).mockReturnValue(
            new Promise((resolve) => (finish = resolve)),
        );
        const first = poll({ loaded: wars(WON), lastWarPushed: 161 });
        await vi.waitFor(() => expect(notifyDiscord).toHaveBeenCalledTimes(1));

        const second = poll({ loaded: wars(WON), lastWarPushed: 162 });
        await vi.waitFor(() => expect(notifyDiscord).toHaveBeenCalledTimes(2));

        finish();
        await Promise.all([first, second]);
    });

    test('a slow direct sender holds neither the channels nor the next pass', async () => {
        let finish;
        vi.mocked(notifyDirect).mockReturnValue(
            new Promise((resolve) => (finish = resolve)),
        );
        const first = poll({ loaded: wars(WON), lastWarPushed: 161 });
        await vi.waitFor(() => expect(notifyDirect).toHaveBeenCalledTimes(1));
        await vi.waitFor(() => expect(notifyDiscord).toHaveBeenCalledTimes(1));

        const second = poll({ loaded: wars(WON), lastWarPushed: 162 });
        await vi.waitFor(() => expect(notifyDirect).toHaveBeenCalledTimes(2));
        await vi.waitFor(() => expect(notifyDiscord).toHaveBeenCalledTimes(2));

        finish();
        await Promise.all([first, second]);
    });

    test('a slow Discord pass holds the next one', async () => {
        let finish;
        vi.mocked(notifyDiscord).mockReturnValue(
            new Promise((resolve) => (finish = resolve)),
        );
        const first = poll({ loaded: wars(WON), lastWarPushed: 161 });
        await vi.waitFor(() => expect(notifyDiscord).toHaveBeenCalledTimes(1));
        await poll({ loaded: wars(WON), lastWarPushed: 162 });
        expect(notifyDiscord).toHaveBeenCalledTimes(1);

        finish();
        await first;
    });

    test('uses the baselines from the start of the pass, not of the poll', async () => {
        const row = { prevEvents: null, prevFronts: null, lastSeasonObserved: 163 };
        const pending = poll({ loaded: wars(WON), lastWarPushed: 161 });
        // Another pass ends while this poll still reads the API.
        vi.mocked(claimLease).mockResolvedValue({ ...row, lastWarPushed: 162 });
        await pending;
        expect(vi.mocked(notifyPush).mock.calls[0][1]).toBe(162);
    });

    test('push and Discord get the same list', async () => {
        await poll({ loaded: wars(WON), lastWarPushed: 161 });
        const [changes] = vi.mocked(notifyPush).mock.calls[0];
        expect(changes).toEqual([{ kind: 'war_won', season: 162, enemy: 2 }]);
        expect(notifyDiscord).toHaveBeenCalledExactlyOnceWith(changes);
    });

    test('the direct sender gets the same list', async () => {
        await poll({ loaded: wars(WON), lastWarPushed: 161 });
        const [changes] = vi.mocked(notifyDiscord).mock.calls[0];
        expect(notifyDirect).toHaveBeenCalledExactlyOnceWith(changes);
    });

    test.each([
        ['push-notify', notifyPush, notifyDiscord],
        ['discord-notify', notifyDiscord, notifyPush],
    ])(
        'a failed %s is reported and stops neither the other sender nor the poll',
        async (stage, failing, other) => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            vi.mocked(failing).mockRejectedValue(new Error('is down'));
            const res = await poll({ loaded: wars(WON), lastWarPushed: 161 });
            expect(res.status).toBe(200);
            expect(other).toHaveBeenCalledTimes(1);
            expect(reportError).toHaveBeenCalledWith(
                expect.objectContaining({ message: 'is down' }),
                { route: '/api/h1/update', stage },
            );
        },
    );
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
