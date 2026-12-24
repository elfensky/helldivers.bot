import { afterEach, describe, expect, test, vi } from 'vitest';

/**
 * `src/auth.js` evaluates its ternary at MODULE LOAD time, so every scenario
 * needs a fresh module graph. `vi.resetModules()` + `vi.doUnmock('@/auth')`
 * defeats the global `vi.mock('@/auth')` in vitest.setup.mjs — the same pattern
 * `db.test.mjs` uses to reach the real module.
 */
async function loadAuth({ secret } = {}) {
    vi.resetModules();
    vi.doUnmock('@/auth');
    vi.unstubAllEnvs();

    const betterAuth = vi.fn((config) => ({ marker: 'better-auth-instance', config }));
    const prismaAdapter = vi.fn(() => ({ marker: 'prisma-adapter' }));
    vi.doMock('better-auth', () => ({ betterAuth }));
    vi.doMock('better-auth/adapters/prisma', () => ({ prismaAdapter }));

    // An empty string is falsy, matching "unset" for the ternary under test.
    vi.stubEnv('BETTER_AUTH_SECRET', secret ?? '');

    const mod = await import('@/auth');
    return { mod, betterAuth, prismaAdapter };
}

/** Loads the module with auth enabled and returns the config passed to betterAuth(). */
async function loadAuthConfig() {
    const { betterAuth } = await loadAuth({ secret: 'test-secret' });
    return betterAuth.mock.calls[0][0];
}

afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@/auth');
    vi.doUnmock('better-auth');
    vi.doUnmock('better-auth/adapters/prisma');
    vi.unstubAllEnvs();
});

describe('auth module wiring', () => {
    test('exports null and never constructs BetterAuth when BETTER_AUTH_SECRET is absent', async () => {
        const { mod, betterAuth, prismaAdapter } = await loadAuth({ secret: undefined });

        expect(mod.auth).toBeNull();
        expect(betterAuth).not.toHaveBeenCalled();
        expect(prismaAdapter).not.toHaveBeenCalled();
    });

    test('constructs BetterAuth with the configured secret when one is present', async () => {
        const { mod, betterAuth, prismaAdapter } = await loadAuth({
            secret: 'test-secret',
        });

        expect(mod.auth).not.toBeNull();
        expect(betterAuth).toHaveBeenCalledTimes(1);
        expect(prismaAdapter).toHaveBeenCalledTimes(1);
        expect(betterAuth.mock.calls[0][0].secret).toBe('test-secret');
    });
});

describe('auth privilege escalation guards', () => {
    test('role is server-controlled — clients cannot submit it at sign-up', async () => {
        const config = await loadAuthConfig();
        const role = config.user.additionalFields.role;

        // `input: false` is the single line that stops a sign-up request from
        // carrying `role: 'admin'` straight into the user row. If it is ever
        // dropped or flipped to true, self-promotion to admin becomes a POST.
        expect(role.input).toBe(false);
        expect(role.type).toBe('string');
        expect(role.defaultValue).toBe('user');
    });

    test('a ban reaches the guards, and a client cannot change it', async () => {
        const config = await loadAuthConfig();
        const { parseUserOutput } = await vi.importActual('better-auth/db');

        // The real output filter: it drops each column that the config does not declare.
        expect(parseUserOutput(config, { id: 'u1', banned: true }).banned).toBe(true);
        expect(config.user.additionalFields.banned.input).toBe(false);
    });

    test('the Gravatar opt-in is off by default; the user may set it (#706)', async () => {
        const config = await loadAuthConfig();
        expect(config.user.additionalFields.gravatarOptIn).toEqual({
            type: 'boolean',
            defaultValue: false,
            input: true,
        });
    });

    test('account linking trusts no provider', async () => {
        const config = await loadAuthConfig();
        const linking = config.account.accountLinking;

        // With no trusted provider, a sign-in links to an existing user only on an address that
        // the provider reports as verified (better-auth, oauth2/link-account).
        expect(linking.trustedProviders ?? []).toEqual([]);
        expect(linking.allowDifferentEmails).toBe(true);
    });

    test('provider tokens are encrypted before they are stored', async () => {
        const config = await loadAuthConfig();
        expect(config.account.encryptOAuthTokens).toBe(true);
    });

    test('a sign-in stores the picture only, never the name or the email of the provider', async () => {
        const config = await loadAuthConfig();
        expect(config.user.validateUserInfo.name).toBe('storeProviderPicture');
        for (const provider of Object.values(config.socialProviders)) {
            expect(provider.overrideUserInfoOnSignIn).toBeUndefined();
        }
    });

    test('exposes exactly the three expected social providers', async () => {
        const config = await loadAuthConfig();

        expect(Object.keys(config.socialProviders).sort()).toEqual([
            'discord',
            'github',
            'google',
        ]);
    });
});
