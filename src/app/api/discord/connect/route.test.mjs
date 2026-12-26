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
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', 'bot-token');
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
        expect(res.headers.get('location')).toBe(
            '/profile/discord?discord=limit#servers',
        );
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
        expect(state).toMatch(/^channel\.[0-9a-f-]{36}$/);
        expect(cookie).toContain(`discord_oauth_state=${state};`);
        expect(cookie).toContain('Path=/api/discord');
        expect(cookie).toContain('Max-Age=600');
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain('Secure');
        expect(cookie).toMatch(/SameSite=lax/i);

        const next = new URL((await connect()).headers.get('location'));
        expect(next.searchParams.get('state')).not.toBe(state);
    });

    test('asks Discord to add Hellbot to the player', async () => {
        const res = await connect('?for=me');
        const url = new URL(res.headers.get('location'));
        const { state, ...params } = Object.fromEntries(url.searchParams);
        expect(url.origin + url.pathname).toBe('https://discord.com/oauth2/authorize');
        expect(params).toEqual({
            response_type: 'code',
            client_id: 'app-id',
            scope: 'identify applications.commands',
            integration_type: '1',
            redirect_uri: 'https://helldivers.bot/api/discord/callback',
        });
        expect(state).toMatch(/^me\.[0-9a-f-]{36}$/);
        expect(res.headers.get('set-cookie')).toContain(`discord_oauth_state=${state};`);
    });

    test('10 channels do not stop a player', async () => {
        vi.mocked(db.discord_webhook.count).mockResolvedValue(10);
        const res = await connect('?for=me');
        expect(res.headers.get('location')).toMatch(/^https:\/\/discord\.com\//);
        expect(db.discord_webhook.count).not.toHaveBeenCalled();
    });

    test('without the bot token a player cannot start', async () => {
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', '');
        const res = await connect('?for=me');
        expect(res.headers.get('location')).toBe('/profile/discord?discord=failed');
        expect(res.headers.get('set-cookie')).toBeNull();
    });

    test('another value of for is a channel', async () => {
        const url = new URL((await connect('?for=x')).headers.get('location'));
        expect(url.searchParams.get('scope')).toBe('webhook.incoming bot');
        expect(url.searchParams.get('state')).toMatch(/^channel\./);
    });

    test('the cookie also works on http://localhost', async () => {
        vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
        expect((await connect()).headers.get('set-cookie')).not.toContain('Secure');
    });

    test('other methods get 405', async () => {
        expect((await POST()).status).toBe(405);
    });
});
