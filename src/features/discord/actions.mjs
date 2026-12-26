'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import db from '@/db/db';
import { parsePing } from '@/features/discord/parsePing.mjs';
import { TOGGLES } from '@/features/discord/toggles.mjs';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { checkRateLimit } from '@/shared/utils/api/rateLimit.mjs';
import {
    deleteWebhook,
    getGuildRoles,
    isRefusal,
    isSent,
    postWebhook,
    sendDm,
} from '@/shared/utils/discordApi.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { directBody, discordBody } from '@/update/discordNotifier.mjs';

/**
 * @typedef {object} DiscordActionState
 * @property {{ auth?: string, general?: string, label?: string, ping?: string }} [errors] - What went wrong.
 * @property {{ saved?: boolean, sent?: boolean, removed?: boolean }} [data] - What was done.
 * @property {boolean} [removed] - The channel is not connected any more.
 */

const labelSchema = z.string().trim().min(1).max(80);
const NOT_CONNECTED = { errors: { general: 'This channel is not connected.' } };
const DM_OFF = { errors: { general: 'Direct messages are off. Reload the page.' } };

/**
 * @param {string} userId - The user of the session.
 * @returns {Promise<string | null>} Their Discord ID, if they signed in with Discord.
 */
async function getOwnDiscordId(userId) {
    const account = await db.account.findFirst({
        where: { userId, providerId: 'discord' },
        select: { accountId: true },
    });
    return account?.accountId ?? null;
}

/**
 * The filter for one channel of the user. The user comes from the session, never the form.
 *
 * @param {FormData} formData - Has `id`.
 * @param {string} userId - The user of the session.
 */
const own = (formData, userId) => ({ id: String(formData.get('id')), user_id: userId });

/**
 * The roles of each server. Discord blocks an IP address after too many refused calls, so
 * each call counts against the limit of the user.
 *
 * @param {string} userId - The user of the session.
 * @param {string[]} guildIds - Servers, with duplicates.
 * @returns {Promise<Map<string, import('@/shared/utils/discordApi.mjs').Role[] | null>>}
 */
async function getRoles(userId, guildIds) {
    const entries = [...new Set(guildIds)].map(async (guildId) => {
        const { ok } = await checkRateLimit('discord_roles', userId);
        return /** @type {const} */ ([guildId, ok ? await getGuildRoles(guildId) : null]);
    });
    return new Map(await Promise.all(entries));
}

/**
 * The connected channels of the user, without the token. `roles` is a promise, because
 * Discord can be slow and must not hold the page. It gives null if Discord does not give
 * the roles of the server, and it never rejects.
 */
export async function getDiscordChannels() {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error } };

    const [channels, ownDiscordId] = await Promise.all([
        db.discord_webhook.findMany({
            where: { user_id: user.id },
            orderBy: { created_at: 'asc' },
            select: {
                id: true,
                guild_id: true,
                channel_id: true,
                label: true,
                ping_type: true,
                ping_id: true,
                war_won: true,
                war_lost: true,
                war_started: true,
                factions: true,
                battles: true,
                sectors: true,
            },
        }),
        getOwnDiscordId(user.id),
    ]);
    const roles = tryCatch(
        getRoles(
            user.id,
            channels.map(({ guild_id }) => guild_id),
        ),
    );
    return {
        data: {
            channels: channels.map((channel) => ({
                ...channel,
                roles: roles.then(({ data }) => data?.get(channel.guild_id) ?? null),
            })),
            ownDiscordId,
        },
    };
}

/**
 * Save the label, the ping and the toggles of a channel.
 *
 * @param {unknown} _ - Previous state.
 * @param {FormData} formData - id, label, pingChoice and the toggles.
 * @returns {Promise<DiscordActionState>}
 */
export async function saveDiscordChannel(_, formData) {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error ?? undefined } };

    const label = labelSchema.safeParse(formData.get('label'));
    if (!label.success) return { errors: { label: 'Use 1 to 80 characters.' } };
    const ping = parsePing(formData.get('pingChoice'), await getOwnDiscordId(user.id));
    if ('error' in ping) return { errors: { ping: ping.error } };

    const where = own(formData, user.id);
    const channel = await db.discord_webhook.findFirst({
        where,
        select: { guild_id: true },
    });
    if (!channel) return NOT_CONNECTED;
    // The role @everyone has the ID of the server.
    if (ping.ping_id === channel.guild_id)
        return { errors: { ping: 'Hellbot does not ping @everyone.' } };

    const toggles = Object.fromEntries(
        TOGGLES.map(({ name }) => [name, formData.has(name)]),
    );
    const { count } = await db.discord_webhook.updateMany({
        where,
        data: { label: label.data, ...ping, ...toggles },
    });
    if (count === 0) return NOT_CONNECTED;
    revalidatePath('/profile', 'layout');
    return { data: { saved: true } };
}

/**
 * Post a test message with the saved ping.
 *
 * @param {unknown} _ - Previous state.
 * @param {FormData} formData - id.
 * @returns {Promise<DiscordActionState>}
 */
export async function testDiscordChannel(_, formData) {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error ?? undefined } };

    const limit = await checkRateLimit('push', user.id);
    if (!limit.ok)
        return {
            errors: {
                general: `Too many tests. Try again in ${limit.retryAfter} seconds.`,
            },
        };

    const where = own(formData, user.id);
    const channel = await db.discord_webhook.findFirst({
        where,
        select: { id: true, token: true, ping_type: true, ping_id: true },
    });
    if (!channel) return NOT_CONNECTED;

    const { ping_type: type, ping_id: id } = channel;
    const status = await postWebhook(
        channel,
        discordBody(
            ['**Test message** Hellbot is on duty in this channel.'],
            type && id ? { type, id } : null,
        ),
    );
    if (status >= 200 && status < 300) return { data: { sent: true } };
    if (status === 401 || status === 404) {
        await db.discord_webhook.deleteMany({ where });
        // Else the browser shows the old card after Back. The card keeps this message.
        revalidatePath('/profile', 'layout');
        return {
            errors: {
                general:
                    'This webhook no longer exists in Discord, so the channel is disconnected. Add it again to get messages.',
            },
            removed: true,
        };
    }
    return {
        errors: {
            general: `Discord did not accept the message (${status || 'no answer'}). Try again later.`,
        },
    };
}

/**
 * Delete the webhook in Discord and the channel here.
 *
 * @param {unknown} _ - Previous state.
 * @param {FormData} formData - id.
 * @returns {Promise<DiscordActionState>}
 */
export async function removeDiscordChannel(_, formData) {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error ?? undefined } };

    const where = own(formData, user.id);
    const channel = await db.discord_webhook.findFirst({
        where,
        select: { id: true, token: true },
    });
    if (!channel) return NOT_CONNECTED;

    const status = await deleteWebhook(channel);
    await db.discord_webhook.deleteMany({ where });
    // Else the browser shows the old card after Back. The card keeps how it ended.
    revalidatePath('/profile', 'layout');
    const gone = (status >= 200 && status < 300) || status === 401 || status === 404;
    if (!gone)
        return {
            errors: {
                general:
                    'Disconnected here, but Discord did not answer. Also delete the webhook in Discord: Server Settings > Integrations > Webhooks.',
            },
            removed: true,
        };
    return { data: { removed: true }, removed: true };
}

/**
 * The direct messages of the user. Never the Discord ID.
 *
 * @returns {Promise<{ errors: { auth?: string } } | { data: { isAvailable: boolean, row: Record<string, string | boolean> | null } }>}
 */
export async function getDirectMessages() {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error ?? undefined } };

    // Without the bot token nothing can be sent, so the page does not offer it.
    if (!process.env.AUTH_DISCORD_BOT_TOKEN)
        return { data: { isAvailable: false, row: null } };
    const row = await db.discord_dm.findUnique({
        where: { user_id: user.id },
        select: {
            channel_id: true,
            ...Object.fromEntries(TOGGLES.map(({ name }) => [name, true])),
        },
    });
    return { data: { isAvailable: true, row } };
}

/**
 * Save the toggles of the direct messages.
 *
 * @param {unknown} _ - Previous state.
 * @param {FormData} formData - The toggles.
 * @returns {Promise<DiscordActionState>}
 */
export async function saveDirectMessages(_, formData) {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error ?? undefined } };

    const toggles = Object.fromEntries(
        TOGGLES.map(({ name }) => [name, formData.has(name)]),
    );
    const { count } = await db.discord_dm.updateMany({
        where: { user_id: user.id },
        data: toggles,
    });
    if (count === 0) return DM_OFF;
    revalidatePath('/profile', 'layout');
    return { data: { saved: true } };
}

/**
 * Send a test message as a direct message.
 *
 * @param {unknown} _ - Previous state.
 * @param {FormData} _formData - Not used.
 * @returns {Promise<DiscordActionState>}
 */
export async function testDirectMessages(_, _formData) {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error ?? undefined } };

    const limit = await checkRateLimit('push', user.id);
    if (!limit.ok)
        return {
            errors: {
                general: `Too many tests. Try again in ${limit.retryAfter} seconds.`,
            },
        };

    const row = await db.discord_dm.findUnique({
        where: { user_id: user.id },
        select: { channel_id: true, connected_at: true },
    });
    if (!row) return DM_OFF;

    const answer = await sendDm(
        row.channel_id,
        directBody(['**Test message** Hellbot is on duty here.']),
    );
    if (isSent(answer)) {
        await db.discord_dm.updateMany({
            where: { user_id: user.id },
            data: { refused_at: null },
        });
        return { data: { sent: true } };
    }
    if (isRefusal(answer)) {
        // A player who switched on again during the test has a new `connected_at` and stays.
        await db.discord_dm.deleteMany({
            where: { user_id: user.id, connected_at: row.connected_at },
        });
        // Else the browser shows the old card after Back. The card keeps this message.
        revalidatePath('/profile', 'layout');
        return {
            errors: {
                general:
                    'Discord does not let Hellbot message you any more. This happens when you remove or block Hellbot. If you blocked it, unblock it first. Then switch the messages on again. Your choices start again.',
            },
            removed: true,
        };
    }
    return {
        errors: {
            general:
                answer.status ?
                    `Discord did not accept the message (${answer.status}). Try again later.`
                    // The message can still have arrived.
                :   'Discord did not answer in time. Look in your Discord messages before you try again.',
        },
    };
}

/**
 * Stop the direct messages. Discord has nothing to delete.
 *
 * @param {unknown} _ - Previous state.
 * @param {FormData} _formData - Not used.
 * @returns {Promise<DiscordActionState>}
 */
export async function stopDirectMessages(_, _formData) {
    const { user, error } = await requireSession();
    if (error || !user) return { errors: { auth: error ?? undefined } };

    await db.discord_dm.deleteMany({ where: { user_id: user.id } });
    // Else the browser shows the old card after Back. The card keeps "Stopped".
    revalidatePath('/profile', 'layout');
    return { data: { removed: true }, removed: true };
}
