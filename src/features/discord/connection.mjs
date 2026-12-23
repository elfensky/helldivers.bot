import db from '@/db/db';
import { deleteWebhook } from '@/shared/utils/discordApi.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { startMarker } from '@/update/warChanges.mjs';
import { readWars } from '@/update/warState.mjs';

/** The cookie that ties the answer of Discord to the browser that asked. */
export const STATE_COOKIE = 'discord_oauth_state';
export const STATE_PATH = '/api/discord';
export const MAX_CHANNELS = 10;

/**
 * Discord compares this with the redirect URLs of the application, character by character.
 *
 * @returns {string}
 */
export const callbackUrl = () => `${process.env.BETTER_AUTH_URL}/api/discord/callback`;

/**
 * @param {string} userId - Owner of the new connection.
 * @param {import('@/shared/utils/discordApi.mjs').NewWebhook} hook - The new webhook.
 * @returns {Promise<'connected' | 'limit'>}
 */
async function store(userId, hook) {
    const { id, token, guild_id, channel_id, name } = hook;
    const others = await db.discord_webhook.count({
        where: { user_id: userId, channel_id: { not: channel_id } },
    });
    if (others >= MAX_CHANNELS) return 'limit';

    const old = await db.discord_webhook.findUnique({
        where: { channel_id },
        select: { id: true, token: true, user_id: true, ping_type: true },
    });
    const last_war = startMarker(await readWars());
    const connection = { id, token, guild_id, user_id: userId };
    await db.discord_webhook.upsert({
        where: { channel_id },
        create: { ...connection, channel_id, label: name || 'Hellbot', last_war },
        update: {
            ...connection,
            // The ID of a person must not pass to another owner.
            ...(old?.user_id !== userId &&
                old?.ping_type === 'user' && { ping_type: null, ping_id: null }),
        },
    });
    if (old && old.id !== id) await deleteWebhook(old);
    return 'connected';
}

/**
 * Store the webhook that Discord just made. A channel has one connection: a second one
 * replaces the webhook and the owner, and keeps the settings. Only the ping of a person
 * goes away when the owner changes. If nothing is stored, the new
 * webhook is deleted in Discord.
 *
 * @param {string} userId - Owner of the new connection.
 * @param {import('@/shared/utils/discordApi.mjs').NewWebhook} hook - The new webhook.
 * @returns {Promise<'connected' | 'limit' | 'failed'>}
 */
export async function storeConnection(userId, hook) {
    // Not `tryCatch`: a Prisma message can contain the arguments, and one is the token.
    const result = await store(userId, hook).then(
        (value) => value,
        (error) => {
            console.error('Discord channel not stored:', error?.code);
            reportError(new Error('Discord channel not stored'), {
                stage: 'discord-connect',
                code: error?.code,
            });
            return /** @type {const} */ ('failed');
        },
    );
    if (result !== 'connected') await deleteWebhook(hook);
    return result;
}
