import { beforeEach, describe, test, expect, vi } from 'vitest';
import db from '@/db/db';
import { auth } from '@/auth';
import { deleteWebhook } from '@/shared/utils/discordApi.mjs';
import { exportUserData, deleteUserAccount } from '@/features/account/actions.mjs';

vi.mock('@/shared/utils/discordApi.mjs', () => ({ deleteWebhook: vi.fn() }));

const userId = '01908174-d3a5-7e50-b964-6f5e9e48c0a1';
const otherUserId = '01908174-d3a5-7e50-b964-6f5e9e48c0a2';
const email = 'test@example.com';
const session = { user: { id: userId, email } };

function createFormData(entries) {
    const fd = new FormData();
    for (const [key, value] of Object.entries(entries)) fd.append(key, value);
    return fd;
}

// ─── exportUserData ─────────────────────────────────────────────────

describe('exportUserData', () => {
    test('returns auth error when no session', async () => {
        const result = await exportUserData(userId);
        expect(result.errors.auth).toBeDefined();
    });

    test('returns auth error when user id does not match', async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(session);
        const result = await exportUserData(otherUserId);
        expect(result.errors.auth).toBeDefined();
    });

    test('returns user data on success', async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(session);
        const mockUser = {
            id: userId,
            name: 'Test',
            email,
            role: 'user',
            createdAt: new Date(),
            updatedAt: new Date(),
            accounts: [{ providerId: 'discord', accountId: '123' }],
            settings: null,
            apiKeys: [
                {
                    id: 'k1',
                    description: 'key',
                    visible: 'ab12',
                    createdAt: new Date(),
                    enabled: true,
                },
            ],
        };
        vi.mocked(db.user.findUnique).mockResolvedValue(mockUser);

        const result = await exportUserData(userId);
        expect(result.data).toBeDefined();
        expect(result.data.id).toBe(userId);
        expect(result.data.accounts).toHaveLength(1);
    });

    test('includes the Discord channels without the webhook token', async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(session);
        await exportUserData(userId);
        const { include } = vi.mocked(db.user.findUnique).mock.lastCall[0];
        expect(include.discordWebhooks).toEqual({
            select: {
                label: true,
                guild_id: true,
                channel_id: true,
                ping_type: true,
                ping_id: true,
                war_won: true,
                war_lost: true,
                war_started: true,
                factions: true,
                battles: true,
                sectors: true,
                created_at: true,
            },
        });
    });

    test('exports the direct messages', async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(session);
        await exportUserData(userId);
        const { include } = vi.mocked(db.user.findUnique).mock.lastCall[0];
        expect(include.discordDm).toEqual({
            select: {
                discord_id: true,
                channel_id: true,
                war_won: true,
                war_lost: true,
                war_started: true,
                factions: true,
                battles: true,
                sectors: true,
                last_war: true,
                connected_at: true,
                refused_at: true,
            },
        });
    });
});

// ─── deleteUserAccount ──────────────────────────────────────────────

describe('deleteUserAccount', () => {
    test('returns auth error when no session', async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(null);
        const result = await deleteUserAccount(null, createFormData({ userId }));
        expect(result.errors.auth).toBeDefined();
    });

    test('returns auth error when user id does not match', async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(session);
        const result = await deleteUserAccount(
            null,
            createFormData({ userId: otherUserId }),
        );
        expect(result.errors.auth).toBeDefined();
    });

    test('deletes user on success', async () => {
        vi.mocked(auth.api.getSession).mockResolvedValue(session);
        vi.mocked(db.discord_webhook.findMany).mockResolvedValue([]);
        vi.mocked(db.user.delete).mockResolvedValue({ id: userId });

        const result = await deleteUserAccount(null, createFormData({ userId }));
        expect(result.data).toBeDefined();
        expect(db.user.delete).toHaveBeenCalledWith({ where: { id: userId } });
    });

    describe('with connected Discord channels', () => {
        const HOOKS = [
            { id: '1', token: 'token-1' },
            { id: '2', token: 'token-2' },
        ];

        beforeEach(() => {
            vi.mocked(auth.api.getSession).mockResolvedValue(session);
            vi.mocked(db.discord_webhook.findMany).mockResolvedValue(HOOKS);
            vi.mocked(db.user.delete).mockReset().mockResolvedValue({ id: userId });
            vi.mocked(deleteWebhook).mockReset().mockResolvedValue(204);
        });

        test('deletes the webhooks in Discord before the user', async () => {
            await deleteUserAccount(null, createFormData({ userId }));

            expect(vi.mocked(db.discord_webhook.findMany).mock.lastCall[0].where).toEqual(
                { user_id: userId },
            );
            expect(vi.mocked(deleteWebhook).mock.calls).toEqual([[HOOKS[0]], [HOOKS[1]]]);
            const [userDeleted] = vi.mocked(db.user.delete).mock.invocationCallOrder;
            for (const order of vi.mocked(deleteWebhook).mock.invocationCallOrder)
                expect(order).toBeLessThan(userDeleted);
        });

        test('deletes the user when Discord does not answer', async () => {
            vi.mocked(deleteWebhook).mockResolvedValue(0);
            const result = await deleteUserAccount(null, createFormData({ userId }));
            expect(result.data).toEqual({ deleted: true });
            expect(db.user.delete).toHaveBeenCalledOnce();
        });
    });
});
