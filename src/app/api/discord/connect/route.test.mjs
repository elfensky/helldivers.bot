import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import db from '@/db/db';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { GET, POST } from '@/app/api/discord/connect/route';

vi.mock('@/shared/utils/api/authGuards.mjs', () => ({ requireSession: vi.fn() }));

const connect = (query = '') =>
    GET(new NextRequest(`http://localhost:3000/api/discord/connect${query}`));

describe('GET /api/discord/connect', () => {
    beforeEach(() => {
        vi.stubEnv('AUTH_DISCORD_ID', 'app-id');
        vi.stubEnv('BETTER_AUTH_URL', 'https://helldivers.bot');
        vi.mocked(requireSession).mockResolvedValue({ user: { id: 'u1' }, error: null });
        vi.mocked(db.discord_webhook.count).mockResolvedValue(9);
    });
    afterEach(() => vi.unstubAllEnvs());

    test('without a session it goes to the sign-in page', async () => {
        vi.mocked(requireSession).mockResolvedValue({ user: null, error: 'no' });
        const res = await connect();
        expect(res.status).toBe(302);
        expect(res.headers.get('location')).toBe('/sign-in');
        expect(res.headers.get('set-cookie')).toBeNull();
    });

    test('a user with 10 channels cannot start', async () => {
        vi.mocked(db.discord_webhook.count).mockResolvedValue(10);
        const res = await connect();
        expect(res.headers.get('location')).toBe('/profile/discord?discord=limit');
        expect(db.discord_webhook.count).toHaveBeenCalledWith({
            where: { user_id: 'u1' },
        });
    });

    test('a user with 10 channels can repair one of them', async () => {
        vi.mocked(db.discord_webhook.count).mockResolvedValue(10);
        const res = await connect('?again=1');
        expect(res.headers.get('location')).toMatch(/^https:\/\/discord\.com\//);
    });

    test('without the Discord application it fails', async () => {
        vi.stubEnv('AUTH_DISCORD_ID', '');
        const res = await connect();
        expect(res.headers.get('location')).toBe('/profile/discord?discord=failed');
    });

    test('opens the channel menu of Discord with a one-time state', async () => {
        const res = await connect();
        const url = new URL(res.headers.get('location'));
        const { state, ...params } = Object.fromEntries(url.searchParams);
        expect(url.origin + url.pathname).toBe('https://discord.com/oauth2/authorize');
        expect(params).toEqual({
            response_type: 'code',
            client_id: 'app-id',
            scope: 'webhook.incoming bot',
            permissions: '0',
            redirect_uri: 'https://helldivers.bot/api/discord/callback',
        });

        const cookie = res.headers.get('set-cookie');
        expect(state.length).toBeGreaterThanOrEqual(32);
        expect(cookie).toContain(`discord_oauth_state=${state};`);
        expect(cookie).toContain('Path=/api/discord');
        expect(cookie).toContain('Max-Age=600');
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain('Secure');
        expect(cookie).toMatch(/SameSite=lax/i);

        const next = new URL((await connect()).headers.get('location'));
        expect(next.searchParams.get('state')).not.toBe(state);
    });

    test('the cookie also works on http://localhost', async () => {
        vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
        expect((await connect()).headers.get('set-cookie')).not.toContain('Secure');
    });

    test('other methods get 405', async () => {
        expect((await POST()).status).toBe(405);
    });
});
