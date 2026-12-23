import { beforeEach, describe, expect, test, vi } from 'vitest';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import {
    requireProfileAdmin,
    requireProfileUser,
} from '@/features/account/requireProfileUser.mjs';

vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));
// The real `redirect` throws, so nothing after it runs.
vi.mock('next/navigation', () => ({
    redirect: vi.fn((to) => {
        throw new Error(`redirect ${to}`);
    }),
}));

const signIn = (user) =>
    vi.mocked(auth.api.getSession).mockResolvedValue(user ? { user } : null);

beforeEach(() => vi.clearAllMocks());

describe.each([
    ['requireProfileUser', requireProfileUser],
    ['requireProfileAdmin', requireProfileAdmin],
])('%s', (_name, guard) => {
    test('sends a visitor without a session to the sign-in page', async () => {
        signIn(null);
        await expect(guard()).rejects.toThrow('redirect /sign-in');
    });

    test('ends the sessions of a banned user, also of an admin', async () => {
        signIn({ id: 'u1', role: 'admin', banned: true });
        await expect(guard()).rejects.toThrow(/^redirect \/$/);
        expect(auth.api.revokeSessions).toHaveBeenCalledTimes(1);
    });

    test('gives an admin', async () => {
        signIn({ id: 'u1', role: 'admin' });
        expect(await guard()).toMatchObject({ id: 'u1' });
        expect(redirect).not.toHaveBeenCalled();
    });
});

test('a user is not an admin', async () => {
    signIn({ id: 'u1', role: 'user' });
    expect(await requireProfileUser()).toMatchObject({ id: 'u1' });
    await expect(requireProfileAdmin()).rejects.toThrow('redirect /profile');
});
