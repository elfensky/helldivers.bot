import { getCampaign } from '@/db/queries/getCampaign.mjs';
import { getPlayersAvg24h } from '@/db/queries/getPlayersAvg24h.mjs';
import { getKillsTrend } from '@/db/queries/getKillsTrend.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

const BASELINE_TTL_MS = 60_000;

/** @type {{ key: string, value: Promise<object> }} */
let baselines = { key: '', value: Promise.resolve({}) };

/**
 * The 24h baselines of a season, read at most once a minute. Every open page polls each
 * 10 s, and the baselines move only when a 15-minute bucket starts or fills.
 *
 * The key holds the minute, so an old value is never served, also not to the first
 * visitor after a quiet hour. `unstable_cache` would serve it once and refresh after.
 *
 * The state is per replica, and Next.js bundles pages and API routes apart, so each of
 * the two has its own copy.
 *
 * @param {number} season - Season number
 * @returns {Promise<object>} `{ playersAvg24h, killsTrend }`, each null if unknown
 */
function getBaselines(season) {
    const key = `${season}:${Math.floor(Date.now() / BASELINE_TTL_MS)}`;
    if (baselines.key !== key) {
        baselines = { key, value: readBaselines(season) };
    }
    return baselines.value;
}

async function readBaselines(season) {
    // A failed baseline hides its subtitle. It must not hide the campaign.
    const [players, kills] = await Promise.all([
        tryCatch(getPlayersAvg24h(season)),
        tryCatch(getKillsTrend(season)),
    ]);
    // Do not keep a failure for the rest of the minute.
    if (players.error || kills.error) baselines.key = '';
    return { playersAvg24h: players.data ?? null, killsTrend: kills.data ?? null };
}

/**
 * The current campaign plus its 24h baselines. The server render and each live poll use
 * this one function, so "last 24h" always ends now and not when the page was opened.
 *
 * @returns {Promise<object | null>} Campaign data, or null if no season exists
 */
export async function getLiveCampaign() {
    const campaign = await getCampaign();
    if (!campaign) return null;
    return { ...campaign, ...(await getBaselines(campaign.season)) };
}
