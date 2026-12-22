import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/db/queries/getCampaign.mjs', () => ({ getCampaign: vi.fn() }));
vi.mock('@/db/queries/getPlayersAvg24h.mjs', () => ({ getPlayersAvg24h: vi.fn() }));
vi.mock('@/db/queries/getKillsTrend.mjs', () => ({ getKillsTrend: vi.fn() }));

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 11, 22, 12);

let getLiveCampaign, getCampaign, getPlayersAvg24h, getKillsTrend;

beforeEach(async () => {
    // The baselines live in module state, so each test loads a fresh module.
    vi.resetModules();
    ({ getCampaign } = await import('@/db/queries/getCampaign.mjs'));
    ({ getPlayersAvg24h } = await import('@/db/queries/getPlayersAvg24h.mjs'));
    ({ getKillsTrend } = await import('@/db/queries/getKillsTrend.mjs'));
    ({ getLiveCampaign } = await import('@/db/queries/getLiveCampaign.mjs'));
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    getCampaign.mockResolvedValue({ season: 163, events: [] });
    getPlayersAvg24h.mockResolvedValue({ global: 65 });
    getKillsTrend.mockResolvedValue({ global: { ago24h: 100, ago48h: 50 } });
});

afterEach(() => vi.useRealTimers());

describe('getLiveCampaign', () => {
    test('returns the campaign with its 24h baselines', async () => {
        expect(await getLiveCampaign()).toEqual({
            season: 163,
            events: [],
            playersAvg24h: { global: 65 },
            killsTrend: { global: { ago24h: 100, ago48h: 50 } },
        });
    });

    test('returns null without a season and reads no baselines', async () => {
        getCampaign.mockResolvedValue(null);
        expect(await getLiveCampaign()).toBeNull();
        expect(getKillsTrend).not.toHaveBeenCalled();
    });

    test('reads the baselines once for all requests in one minute, the campaign each time', async () => {
        await Promise.all([getLiveCampaign(), getLiveCampaign()]);
        vi.setSystemTime(T0 + MINUTE - 1);
        await getLiveCampaign();
        expect(getCampaign).toHaveBeenCalledTimes(3);
        expect(getPlayersAvg24h).toHaveBeenCalledTimes(1);
        expect(getKillsTrend).toHaveBeenCalledTimes(1);
    });

    test('the first request after 12 quiet hours gets new baselines, not the old ones', async () => {
        await getLiveCampaign();
        getKillsTrend.mockResolvedValue({ global: { ago24h: 900, ago48h: 100 } });
        vi.setSystemTime(T0 + 12 * 60 * MINUTE);
        expect((await getLiveCampaign()).killsTrend.global.ago24h).toBe(900);
    });

    test('a new season never gets the baselines of the old one', async () => {
        await getLiveCampaign();
        getCampaign.mockResolvedValue({ season: 164, events: [] });
        getKillsTrend.mockResolvedValue(null);
        expect((await getLiveCampaign()).killsTrend).toBeNull();
        expect(getKillsTrend).toHaveBeenLastCalledWith(164);
    });

    test('a failed baseline keeps the campaign and is tried again on the next request', async () => {
        getKillsTrend.mockRejectedValueOnce(new Error('timeout'));
        expect(await getLiveCampaign()).toMatchObject({
            season: 163,
            playersAvg24h: { global: 65 },
            killsTrend: null,
        });
        expect((await getLiveCampaign()).killsTrend.global.ago24h).toBe(100);
    });
});
