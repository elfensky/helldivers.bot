// The pre-Serwist worker (live 2026-04-04 to 2026-04-07) stored every
// navigation, /profile included, in this cache with no expiry.
const LEGACY_SHELL_CACHE = 'hd1-shell-v3';

/**
 * True for `/profile` and its subpaths: the account page, which no cache may hold.
 * @param {string} pathname a URL pathname
 * @returns {boolean}
 */
export function isPrivatePath(pathname) {
    return pathname === '/profile' || pathname.startsWith('/profile/');
}

/**
 * Deletes the private-page copies that older workers left behind: the whole
 * legacy shell cache, and every `/profile` request in the runtime caches.
 * Serwist deletes only its own outdated precaches, and its runtime caches
 * expire an entry only on a later write. The precache holds no page, so it is
 * skipped.
 * @param {CacheStorage} cacheStorage the worker's `caches`
 * @returns {Promise<void>}
 */
export async function purgePrivateCaches(cacheStorage) {
    await cacheStorage.delete(LEGACY_SHELL_CACHE);
    for (const name of await cacheStorage.keys()) {
        if (name.includes('precache')) continue;
        const cache = await cacheStorage.open(name);
        for (const request of await cache.keys()) {
            if (isPrivatePath(new URL(request.url).pathname)) await cache.delete(request);
        }
    }
}

/**
 * Deletes every runtime cache, so no page rendered for a session (the admin
 * widget, the archive admin controls) outlives sign-out. The precache holds
 * only build assets, so it stays.
 * @param {CacheStorage} cacheStorage the page's or the worker's `caches`
 * @returns {Promise<void>}
 */
export async function purgeRuntimeCaches(cacheStorage) {
    for (const name of await cacheStorage.keys()) {
        if (!name.includes('precache')) await cacheStorage.delete(name);
    }
}
