import { randomUUID } from 'node:crypto';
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
 * The one-time `state` also tells the callback what the user wanted.
 *
 * @param {'me' | 'channel'} kind - Direct messages to the player, or a channel.
 * @returns {string}
 */
export const newState = (kind) => `${kind}.${randomUUID()}`;

/**
 * Only call this with a `state` that matched the cookie.
 *
 * @param {string} state - A `state` made by `newState`.
 * @returns {'me' | 'channel' | null} Null when the state has no known kind.
 */
export const kindOf = (state) => {
    const kind = state.split('.', 1)[0];
    return state.includes('.') && (kind === 'me' || kind === 'channel') ? kind : null;
};

/**
 * The page that shows the result of a connection.
 *
 * @param {'connected' | 'cancelled' | 'limit' | 'failed' | 'dm-on' | 'dm-refused' | 'dm-cancelled'} result - What happened.
 * @param {string} [channel] - ID of the connected channel, so that the page can open it.
 * @returns {string}
 */
export const profileUrl = (result, channel) => {
    const url = `/profile/discord?discord=${result}${channel ? `&channel=${channel}` : ''}`;
    if (result.startsWith('dm-')) return `${url}#messages`;
    return result === 'failed' ? url : `${url}#servers`;
};

/**
 * @param {string} userId - Owner of the new connection.
 * @param {import('@/shared/utils/discordApi.mjs').NewWebhook} hook - The new webhook.
 * @returns {Promise<'connected' | 'limit'>}
 */
async function store(userId, hook) {
    const { id, token, guild_id, channel_id, name, guildName } = hook;
    // The name of the server tells the user more than the name of the webhook.
    const label = (guildName || name || 'Hellbot').slice(0, 80);
    const others = await db.discord_webhook.count({
        where: { user_id: userId, channel_id: { not: channel_id } },
    });
    if (others >= MAX_CHANNELS) return 'limit';

    const old = await db.discord_webhook.findUnique({
        where: { channel_id },
        select: { id: true, token: true, user_id: true },
    });
    const last_war = startMarker(await readWars());
    const isNewOwner = Boolean(old && old.user_id !== userId);
    // The old name is text of the old owner, so a new owner does not get it.
    const connection = {
        id,
        token,
        guild_id,
        user_id: userId,
        ...(isNewOwner && { label }),
    };
    const upsert = db.discord_webhook.upsert({
        where: { channel_id },
        create: { ...connection, channel_id, label, last_war },
        update: connection,
    });
    if (!isNewOwner) await upsert;
    // The ID of a person must not pass to another owner. This comes after the change of the
    // owner, when the old owner cannot save a ping any more.
    else
        await db.$transaction([
            upsert,
            db.discord_webhook.updateMany({
                where: { channel_id, ping_type: 'user' },
                data: { ping_type: null, ping_id: null },
            }),
        ]);
    if (old && old.id !== id) await deleteWebhook(old);
    return 'connected';
}

/**
 * Store the webhook that Discord just made. A channel has one connection: a second one
 * replaces the webhook and the owner, and keeps the settings. When the owner changes, the
 * ping of a person goes away and the name starts again. If nothing is stored, the new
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
