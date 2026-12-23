import { beforeEach, describe, expect, test, vi } from 'vitest';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';

vi.mock('@/db/db', () => ({ default: { user: { update: vi.fn() } } }));

import db from '@/db/db';
import { storeProviderPicture } from '@/features/account/providerPicture.mjs';

const image = 'https://cdn.discordapp.com/avatars/1/new.png';
const signIn = /** @type {const} */ ({
    action: 'sign-in',
    method: 'oauth',
    oauth: { providerId: 'discord' },
});

beforeEach(() => {
    vi.mocked(db.user.update).mockReset();
});

describe('storeProviderPicture', () => {
    test('stores the picture, and nothing else, at a returning sign-in', async () => {
        await storeProviderPicture({
            user: { id: 'u1', image, name: 'New Name', email: 'new@example.com' },
            source: signIn,
        });
        expect(db.user.update).toHaveBeenCalledExactlyOnceWith({
            where: { id: 'u1' },
            data: { image },
        });
    });

    test.each(['link-account', 'create-user'])('does nothing for %s', async (action) => {
        await storeProviderPicture({
            user: { id: 'u1', image },
            source: { ...signIn, action },
        });
        expect(db.user.update).not.toHaveBeenCalled();
    });

    test.each([
        ['no picture', undefined],
        ["Discord's default picture", 'https://cdn.discordapp.com/embed/avatars/3.png'],
        ['an address that is not https', 'http://cdn.discordapp.com/avatars/1/a.png'],
        ['text that is not an address', 'javascript'],
    ])('keeps the stored picture when the provider gives %s', async (_, value) => {
        await storeProviderPicture({ user: { id: 'u1', image: value }, source: signIn });
        expect(db.user.update).not.toHaveBeenCalled();
    });

    test('never blocks the sign-in: a failed write is not a rejection', async () => {
        vi.mocked(db.user.update).mockRejectedValue(new Error('db down'));
        await expect(
            storeProviderPicture({ user: { id: 'u1', image }, source: signIn }),
        ).resolves.toBeUndefined();
    });
});

describe('better-auth calls it as `user.validateUserInfo`', () => {
    test('the last login wins: the second sign-in gives the new picture of the same user', async () => {
        const profile = { email: 'a@example.com', name: 'A', emailVerified: true };
        const pictures = ['https://example.com/old.png', 'https://example.com/new.png'];
        const store = { user: [], session: [], account: [], verification: [] };
        const auth = betterAuth({
            secret: 'test-secret-test-secret-test-secret',
            baseURL: 'http://localhost:3000',
            database: memoryAdapter(store),
            user: { validateUserInfo: storeProviderPicture },
            socialProviders: {
                google: {
                    clientId: 'x',
                    clientSecret: 'x',
                    verifyIdToken: async () => true,
                    getUserInfo: async () => ({
                        user: { id: 'g1', ...profile, image: pictures.shift() },
                        data: { sub: 'g1' },
                    }),
                },
            },
        });
        const login = () =>
            auth.api.signInSocial({
                body: { provider: 'google', idToken: { token: 'x' } },
            });

        await login();
        expect(db.user.update).not.toHaveBeenCalled();
        await login();

        expect(store.user).toHaveLength(1);
        expect(db.user.update).toHaveBeenCalledExactlyOnceWith({
            where: { id: store.user[0].id },
            data: { image: 'https://example.com/new.png' },
        });
    });
});
