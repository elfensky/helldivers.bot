import { describe, test, expect, vi, afterEach } from 'vitest';

// vitest.setup.mjs mocks this module for every other test.
vi.unmock('@/auth-client');

// Runs the onSuccess hook the way better-fetch does after a revoked session.
vi.mock('better-auth/react', () => ({
    createAuthClient: () => ({
        signOut: async ({ fetchOptions }) => fetchOptions.onSuccess(),
    }),
}));

const reportErrorMock = vi.fn();
vi.mock('@/shared/utils/observability.mjs', () => ({
    reportError: (...args) => reportErrorMock(...args),
}));

import { signOut } from '@/auth-client';

afterEach(() => {
    vi.unstubAllGlobals();
    reportErrorMock.mockClear();
});

describe('signOut', () => {
    test('deletes the runtime caches before it redirects to /', async () => {
        const deleted = [];
        const window = { location: { href: '/archives' } };
        vi.stubGlobal('window', window);
        vi.stubGlobal('caches', {
            keys: async () => ['serwist-precache-v2', 'pages', 'pages-rsc'],
            delete: async (name) => {
                // The redirect must not have started yet.
                expect(window.location.href).toBe('/archives');
                deleted.push(name);
                return true;
            },
        });

        await signOut();

        expect(deleted).toEqual(['pages', 'pages-rsc']);
        expect(window.location.href).toBe('/');
    });

    test('without the caches API it redirects and reports nothing', async () => {
        const window = { location: { href: '/archives' } };
        vi.stubGlobal('window', window);
        vi.stubGlobal('caches', undefined);

        await signOut();

        expect(window.location.href).toBe('/');
        expect(reportErrorMock).not.toHaveBeenCalled();
    });
});
