// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import db from '@/db/db';
import AccountPage from '@/app/profile/page';
import AdminPage from '@/app/profile/admin/page';
import ApiKeysPage from '@/app/profile/api-keys/page';
import DiscordPage from '@/app/profile/discord/page';
import ProfileLayout from '@/app/profile/layout';

const guard = vi.hoisted(() => ({
    requireProfileUser: vi.fn(),
    requireProfileAdmin: vi.fn(),
}));
vi.mock('@/features/account/requireProfileUser.mjs', () => guard);
vi.mock('@/features/discord/DiscordSection', () => ({ default: vi.fn() }));
vi.mock('@/features/account/AccountActions', () => ({ default: () => null }));

const OFF = 'Off. Hellbot can message you when a war is won';
const props = { searchParams: Promise.resolve({}), children: null };

beforeEach(() => {
    vi.clearAllMocks();
    guard.requireProfileUser.mockRejectedValue(new Error('stopped'));
    guard.requireProfileAdmin.mockRejectedValue(new Error('stopped'));
});

// A layout does not run again between sub pages, so each page needs its own guard.
test.each([
    ['the layout', ProfileLayout, 'requireProfileUser'],
    ['Account', AccountPage, 'requireProfileUser'],
    ['Discord', DiscordPage, 'requireProfileUser'],
    ['API keys', ApiKeysPage, 'requireProfileUser'],
    ['Admin', AdminPage, 'requireProfileAdmin'],
])('%s stops at its guard before it reads data', async (_name, page, name) => {
    await expect(page(props)).rejects.toThrow('stopped');
    expect(guard[name]).toHaveBeenCalledTimes(1);
    expect(db.account.findMany).not.toHaveBeenCalled();
});

test('Discord passes the three keys of its address to the section', async () => {
    guard.requireProfileUser.mockResolvedValue({});
    const searchParams = Promise.resolve({ discord: 'dm-on', channel: '1', card: 'me' });
    const page = await DiscordPage({ searchParams });
    expect(page.props).toEqual({ result: 'dm-on', connectedId: '1', card: 'me' });
});

describe('War news in Discord, on the account page', () => {
    beforeEach(() => {
        guard.requireProfileUser.mockResolvedValue({ id: 'u1' });
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', 'token');
    });
    afterEach(() => vi.unstubAllEnvs());

    /**
     * @param {{ messages?: number, channels?: number }} counts - Rows of the user.
     * @returns {Promise<Element>} The card.
     */
    const show = async ({ messages = 0, channels = 0 }) => {
        db.discord_dm.count.mockResolvedValue(messages);
        db.discord_webhook.count.mockResolvedValue(channels);
        render(await AccountPage(props));
        const card = screen
            .getByRole('heading', { name: 'War news in Discord' })
            .closest('section');
        if (!card) throw new Error('no card');
        return card;
    };

    test.each([
        [{}, OFF, 'No channel is connected', 'Set up war news'],
        [{ messages: 1 }, 'On', 'No channel is connected', 'Manage'],
        [{ channels: 1 }, OFF, '1 channel is connected', 'Manage'],
        [{ messages: 1, channels: 2 }, 'On', '2 channels are connected', 'Manage'],
    ])('%o', async (counts, messages, servers, button) => {
        const card = await show(counts);
        expect(card).toHaveTextContent(
            `Direct messages${messages}Your servers${servers}${button}`,
        );
        const links = card.querySelectorAll('a');
        expect(links).toHaveLength(1);
        expect(links[0]).toHaveTextContent(button);
        expect(links[0]).toHaveAttribute('href', '/profile/discord');
        expect(links[0]).toHaveAttribute('data-umami-event', 'profile-open-discord');
    });

    test('counts only the rows of the session user', async () => {
        await show({});
        const query = { where: { user_id: 'u1' } };
        expect(db.discord_dm.count).toHaveBeenCalledWith(query);
        expect(db.discord_webhook.count).toHaveBeenCalledWith(query);
    });

    test('without the bot token there is no row for direct messages', async () => {
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', '');
        const card = await show({ messages: 1 });
        expect(card).not.toHaveTextContent('Direct messages');
        expect(card).toHaveTextContent('No channel is connected');
        // Messages that cannot be sent are not on.
        expect(screen.getByRole('link', { name: 'Set up war news' })).toBeInTheDocument();
    });
});
