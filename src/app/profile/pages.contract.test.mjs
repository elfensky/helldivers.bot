import { beforeEach, expect, test, vi } from 'vitest';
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
