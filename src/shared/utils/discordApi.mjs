import * as Sentry from '@sentry/nextjs';
import { z } from 'zod';

/**
 * The only file that calls Discord.
 *
 * A webhook token is part of the URL, and the server traces the URL of each outgoing
 * request to GlitchTip. Each call therefore runs in `suppressTracing`. Failures do not go
 * through `tryCatch`, because that reports them, and an unreachable Discord is expected.
 *
 * Messages go through webhooks. The bot token has one use: the names of the roles.
 *
 * @typedef {{ id: string, token: string }} WebhookRef
 * @typedef {{ id: string, name: string }} Role
 * @typedef {WebhookRef & { guild_id: string, channel_id: string, name: string | null, guildName?: string }} NewWebhook
 */

const API = 'https://discord.com/api/v10';
const TIMEOUT_MS = 5000;

export const discordId = z.string().regex(/^\d{17,20}$/);
const webhookRef = z.object({
    id: discordId,
    token: z.string().regex(/^[\w-]{20,200}$/),
});
const tokenAnswer = z.object({
    webhook: webhookRef.extend({
        guild_id: discordId,
        channel_id: discordId,
        name: z.string().nullable(),
    }),
    // Discord documents it for a bot that joins, not for this mix of scopes, so it is optional.
    guild: z.object({ name: z.string() }).optional().catch(undefined),
});
const rolesAnswer = z.array(
    z.object({
        id: discordId,
        name: z.string(),
        position: z.number(),
        tags: z.object({ bot_id: z.string().optional() }).optional(),
    }),
);

/**
 * @param {string} url - Full URL.
 * @param {RequestInit} init - Request without a signal.
 * @returns {Promise<Response | null>} Null for a network error or a timeout.
 */
function request(url, init) {
    return Sentry.suppressTracing(() =>
        fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }).then(
            (response) => response,
            () => null,
        ),
    );
}

/**
 * @template T
 * @param {Response | null} response - Answer of `request`.
 * @param {z.ZodType<T>} schema - What the answer must be.
 * @returns {Promise<T | null>} Null if Discord refuses or answers something else.
 */
async function readAnswer(response, schema) {
    if (!response?.ok) return null;
    const body = await response.json().then(
        (value) => value,
        () => null,
    );
    return schema.safeParse(body).data ?? null;
}

/**
 * @param {WebhookRef} ref - The webhook.
 * @param {string} query - Query string, or ''.
 * @param {RequestInit} init - Request.
 * @returns {Promise<number>} HTTP status; 0 for a network error, a timeout or a bad ref.
 */
async function callWebhook(ref, query, init) {
    // The URL is built from checked parts, so a stored value can never call another path.
    const { success, data } = webhookRef.safeParse(ref);
    if (!success) return 0;
    const response = await request(
        `${API}/webhooks/${data.id}/${data.token}${query}`,
        init,
    );
    return response?.status ?? 0;
}

/**
 * Post a message. Waits until Discord has stored it.
 *
 * @param {WebhookRef} ref - The webhook.
 * @param {object} body - Discord message.
 * @returns {Promise<number>} HTTP status, or 0.
 */
export function postWebhook(ref, body) {
    return callWebhook(ref, '?wait=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

/**
 * Delete the webhook in Discord.
 *
 * @param {WebhookRef} ref - The webhook.
 * @returns {Promise<number>} HTTP status, or 0.
 */
export function deleteWebhook(ref) {
    return callWebhook(ref, '', { method: 'DELETE' });
}

/**
 * Exchange the OAuth code for the webhook that the user made in Discord's own menu. The
 * access and refresh tokens in the answer are dropped.
 *
 * @param {string} code - Code from the callback URL.
 * @param {string} redirectUri - The same URL as in the authorize request.
 * @returns {Promise<NewWebhook | null>} Null if Discord refuses or answers something else.
 */
export async function exchangeCode(code, redirectUri) {
    const { AUTH_DISCORD_ID, AUTH_DISCORD_SECRET } = process.env;
    const response = await request(`${API}/oauth2/token`, {
        method: 'POST',
        headers: {
            Authorization: `Basic ${btoa(`${AUTH_DISCORD_ID}:${AUTH_DISCORD_SECRET}`)}`,
        },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
        }),
    });
    const answer = await readAnswer(response, tokenAnswer);
    return answer && { ...answer.webhook, guildName: answer.guild?.name };
}

/**
 * The roles that a message can ping, in the order of Discord. Without `@everyone`, and
 * without the roles that Discord makes for each bot.
 *
 * @param {string} guildId - The server. The bot must be a member.
 * @returns {Promise<Role[] | null>} Null if the bot is not a member or Discord does not answer.
 */
export async function getGuildRoles(guildId) {
    const token = process.env.AUTH_DISCORD_BOT_TOKEN;
    if (!token || !discordId.safeParse(guildId).success) return null;
    const response = await request(`${API}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${token}` },
    });
    const roles = await readAnswer(response, rolesAnswer);
    if (!roles) return null;
    return roles
        .filter(({ id, tags }) => id !== guildId && !tags?.bot_id)
        .sort((a, b) => b.position - a.position)
        .map(({ id, name }) => ({ id, name }));
}
