import { describe, test, expect } from 'vitest';
import {
    isPrivatePath,
    purgePrivateCaches,
    purgeRuntimeCaches,
} from '@/shared/utils/purgePrivateCaches.mjs';

const ORIGIN = 'https://helldivers.bot';

/** A CacheStorage fake: cache name -> set of request URLs. */
function fakeCacheStorage(contents) {
    const store = new Map(
        Object.entries(contents).map(([name, paths]) => [
            name,
            new Set(paths.map((p) => ORIGIN + p)),
        ]),
    );
    return {
        keys: async () => [...store.keys()],
        delete: async (name) => store.delete(name),
        open: async (name) => {
            const urls = store.get(name);
            return {
                keys: async () => [...urls].map((url) => ({ url })),
                delete: async (request) => urls.delete(request.url),
            };
        },
        /** What is left, as cache name -> paths. */
        snapshot: () =>
            Object.fromEntries(
                [...store].map(([name, urls]) => [
                    name,
                    [...urls].map((u) => u.slice(ORIGIN.length)),
                ]),
            ),
    };
}

describe('isPrivatePath', () => {
    test('matches /profile and its subpaths only', () => {
        expect(isPrivatePath('/profile')).toBe(true);
        expect(isPrivatePath('/profile/keys')).toBe(true);
        expect(isPrivatePath('/profiles')).toBe(false);
        expect(isPrivatePath('/')).toBe(false);
    });
});

describe('purgePrivateCaches', () => {
    test('deletes the legacy hd1-shell-v3 cache whole', async () => {
        const storage = fakeCacheStorage({
            'hd1-shell-v3': ['/', '/profile', '/icon.svg'],
            pages: ['/'],
        });

        await purgePrivateCaches(storage);

        expect(storage.snapshot()).toEqual({ pages: ['/'] });
    });

    test('deletes /profile requests, query and subpaths included, from every runtime cache', async () => {
        const storage = fakeCacheStorage({
            pages: ['/', '/profile', '/legal'],
            'pages-rsc': ['/profile?_rsc=abc', '/archive?_rsc=def'],
            'pages-rsc-prefetch': ['/profile?_rsc=ghi'],
            others: ['/profile/keys', '/profiles'],
        });

        await purgePrivateCaches(storage);

        expect(storage.snapshot()).toEqual({
            pages: ['/', '/legal'],
            'pages-rsc': ['/archive?_rsc=def'],
            'pages-rsc-prefetch': [],
            others: ['/profiles'],
        });
    });

    test('leaves every cache whose name contains "precache" untouched', async () => {
        const storage = fakeCacheStorage({
            'serwist-precache-v2-https://helldivers.bot/': ['/profile', '/sw.js'],
        });

        await purgePrivateCaches(storage);

        expect(storage.snapshot()).toEqual({
            'serwist-precache-v2-https://helldivers.bot/': ['/profile', '/sw.js'],
        });
    });

    test('works when the legacy cache is absent and no cache exists', async () => {
        const storage = fakeCacheStorage({});

        await expect(purgePrivateCaches(storage)).resolves.toBeUndefined();
        expect(storage.snapshot()).toEqual({});
    });
});

describe('purgeRuntimeCaches', () => {
    test('deletes every runtime cache and keeps the precache', async () => {
        const storage = fakeCacheStorage({
            'serwist-precache-v2-https://helldivers.bot/': ['/sw.js'],
            pages: ['/', '/archives'],
            'pages-rsc': ['/archives?_rsc=abc'],
            others: ['/legal'],
        });

        await purgeRuntimeCaches(storage);

        expect(storage.snapshot()).toEqual({
            'serwist-precache-v2-https://helldivers.bot/': ['/sw.js'],
        });
    });
});
