// @vitest-environment jsdom
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const { getSession, signIn } = vi.hoisted(() => ({
    getSession: vi.fn(),
    signIn: vi.fn(),
}));

vi.mock('@/auth-client', () => ({ signIn }));
vi.mock('@/auth', () => ({ auth: { api: { getSession } } }));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));
vi.mock('next/navigation', () => ({
    redirect: vi.fn((to) => {
        throw new Error(to);
    }),
}));

import SignInPage from '@/app/sign-in/page';

const TARGET = '/profile/discord?card=me';

/** @param {Record<string, unknown>} [query] - The search params. */
const show = async (query = {}) => {
    render(await SignInPage({ searchParams: Promise.resolve(query) }));
};

beforeEach(() => vi.clearAllMocks());

describe('SignInPage', () => {
    test('renders Discord sign-in button', async () => {
        await show();
        expect(
            screen.getByRole('button', { name: /sign in with discord/i }),
        ).toBeInTheDocument();
    });

    test('renders GitHub sign-in button', async () => {
        await show();
        expect(
            screen.getByRole('button', { name: /sign in with github/i }),
        ).toBeInTheDocument();
    });

    test('renders Google sign-in button', async () => {
        await show();
        expect(
            screen.getByRole('button', { name: /sign in with google/i }),
        ).toBeInTheDocument();
    });

    test('Google button has correct umami tracking', async () => {
        await show();
        const button = screen.getByRole('button', { name: /sign in with google/i });
        expect(button).toHaveAttribute('data-umami-event', 'auth-signin-google');
    });

    test('buttons are in alphabetical order: Discord, GitHub, Google', async () => {
        await show();
        const buttons = screen.getAllByRole('button');
        expect(buttons[0]).toHaveTextContent(/discord/i);
        expect(buttons[1]).toHaveTextContent(/github/i);
        expect(buttons[2]).toHaveTextContent(/google/i);
    });

    test('a signed-in player goes to the open card', async () => {
        getSession.mockResolvedValue({ user: { id: 'u1' } });
        await expect(show({ to: 'discord' })).rejects.toThrow(TARGET);
    });

    test('a signed-out player goes there after the sign-in', async () => {
        getSession.mockResolvedValue(null);
        await show({ to: 'discord' });
        fireEvent.click(screen.getByRole('button', { name: /github/i }));
        expect(signIn).toHaveBeenCalledWith('github', { callbackURL: TARGET });
    });

    test.each([[undefined], ['https://evil.example'], ['toString'], [['discord', 'x']]])(
        'an unknown target %s changes nothing',
        async (to) => {
            getSession.mockResolvedValue({ user: { id: 'u1' } });
            await show({ to });
            fireEvent.click(screen.getByRole('button', { name: /discord/i }));
            expect(signIn).toHaveBeenCalledWith('discord', { callbackURL: '/profile' });
            expect(getSession).not.toHaveBeenCalled();
        },
    );
});

describe('SignInPage without auth', () => {
    test('works without auth', async () => {
        vi.resetModules();
        vi.doMock('@/auth', () => ({ auth: null }));
        vi.doMock('@/auth-client', () => ({ signIn }));
        const { default: Page } = await import('@/app/sign-in/page');
        render(await Page({ searchParams: Promise.resolve({ to: 'discord' }) }));
        expect(screen.getAllByRole('button')).toHaveLength(3);
    });
});
