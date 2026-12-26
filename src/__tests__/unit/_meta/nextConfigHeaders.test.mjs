import { expect, test, vi } from 'vitest';
import { pathToRegexp } from 'next/dist/compiled/path-to-regexp';

/**
 * The `Cache-Control` that `headers()` in next.config.mjs gives a path. The last rule wins.
 *
 * @param {string} pathname - Path of a page.
 * @returns {Promise<string | undefined>} The header, if a rule sets one.
 */
async function cacheControlOf(pathname) {
    vi.stubEnv('SENTRY_AUTH_TOKEN', '');
    const { default: config } = await import('../../../../next.config.mjs');
    const rules = await config.headers();
    return rules
        .filter(({ source }) => pathToRegexp(source).test(pathname))
        .flatMap(({ headers }) => headers)
        .findLast(({ key }) => key === 'Cache-Control')?.value;
}

test.each(['/', '/archives', '/docs/infrastructure'])(
    'a shared cache can keep %s for a moment',
    async (pathname) => {
        expect(await cacheControlOf(pathname)).toContain('s-maxage=30');
    },
);

// These depend on the session. Without a rule, Next.js answers `private, no-store`.
test.each(['/profile', '/profile/discord', '/sign-in'])(
    'no rule lets a shared cache keep %s',
    async (pathname) => {
        expect(await cacheControlOf(pathname)).toBeUndefined();
    },
);
