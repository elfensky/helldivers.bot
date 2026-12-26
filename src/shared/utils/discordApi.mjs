import * as Sentry from '@sentry/nextjs';
import { z } from 'zod';

/**
 * The only file that calls Discord.
 *
 * A webhook token is part of the URL, and the server traces the URL of each outgoing
 * request to GlitchTip. Each call therefore runs in `suppressTracing`. Failures do not go
 * through `tryCatch`, because that reports them, and an unreachable Discord is expected.
 *
 * Messages to channels go through webhooks. The bot token has two uses: the names of the
 * roles, and direct messages.
 *
 * @typedef {{ id: string, token: string }} WebhookRef
 * @typedef {{ id: string, name: string }} Role
 * @typedef {{ status: number, code?: number, retryAfter?: number }} DmAnswer - `status` 0: no answer. `code`: error code of Discord. `retryAfter`: seconds of a 429, missing if unreadable.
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
const idAnswer = z.object({ id: discordId });
const errorAnswer = z.object({
    code: z.number().optional().catch(undefined),
    retry_after: z.number().optional().catch(undefined),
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
 * @param {string} code - Code from the callback URL.
 * @param {string} redirectUri - The same URL as in the authorize request.
 * @returns {Promise<Response | null>} The answer of Discord to the code.
 */
function requestToken(code, redirectUri) {
    const { AUTH_DISCORD_ID, AUTH_DISCORD_SECRET } = process.env;
    return request(`${API}/oauth2/token`, {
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
    const response = await requestToken(code, redirectUri);
    const answer = await readAnswer(response, tokenAnswer);
    return answer && { ...answer.webhook, guildName: answer.guild?.name };
}

/**
 * Exchange the OAuth code for the Discord ID of the user. Only the ID is kept: the access
 * token is used once, and the rest of the profile is dropped.
 *
 * @param {string} code - Code from the callback URL.
 * @param {string} redirectUri - The same URL as in the authorize request.
 * @returns {Promise<string | null>} Null if Discord refuses or answers something else.
 */
export async function exchangeIdentity(code, redirectUri) {
    const token = await readAnswer(
        await requestToken(code, redirectUri),
        z.object({ access_token: z.string().min(1) }),
    );
    if (!token) return null;
    const me = await readAnswer(
        await request(`${API}/users/@me`, {
            headers: { Authorization: `Bearer ${token.access_token}` },
        }),
        idAnswer,
    );
    return me?.id ?? null;
}

/**
 * @param {string} path - Path below the API, built from checked parts.
 * @param {object} body - JSON body.
 * @returns {Promise<DmAnswer & { json?: unknown }>} Status, and the readable parts of the answer.
 */
async function callBot(path, body) {
    const token = process.env.AUTH_DISCORD_BOT_TOKEN;
    if (!token) return { status: 0 };
    const response = await request(`${API}${path}`, {
        method: 'POST',
        headers: {
            Authorization: `Bot ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
    });
    if (!response) return { status: 0 };
    const json = await response.json().then(
        (value) => value,
        () => null,
    );
    if (response.ok) return { status: response.status, json };
    // The message text of Discord can name the user, so only the numbers are kept.
    const { code, retry_after: retryAfter } = errorAnswer.safeParse(json).data ?? {};
    return {
        status: response.status,
        ...(code !== undefined && { code }),
        ...(retryAfter !== undefined && { retryAfter }),
    };
}

/**
 * Open the direct message conversation with a user. Discord gives the same one each time.
 *
 * @param {string} recipientId - Discord ID of the user.
 * @returns {Promise<DmAnswer & { channelId?: string }>} Status 0 without a token, for a bad ID or without an answer.
 */
export async function openDm(recipientId) {
    if (!discordId.safeParse(recipientId).success) return { status: 0 };
    const { json, ...answer } = await callBot('/users/@me/channels', {
        recipient_id: recipientId,
    });
    const channel = idAnswer.safeParse(json);
    return channel.success ? { ...answer, channelId: channel.data.id } : answer;
}

/**
 * Send a message into a conversation.
 *
 * @param {string} channelId - The conversation from `openDm`.
 * @param {object} body - Discord message.
 * @returns {Promise<DmAnswer>} Status 0 without a token, for a bad ID or without an answer.
 */
export async function sendDm(channelId, body) {
    if (!discordId.safeParse(channelId).success) return { status: 0 };
    const { json: _json, ...answer } = await callBot(
        `/channels/${channelId}/messages`,
        body,
    );
    return answer;
}

/**
 * The user closed the direct messages, or shares no server with the bot.
 *
 * @param {DmAnswer} answer - Answer of `openDm` or `sendDm`.
 * @returns {boolean} True for status 403 with code 50278 or 50007.
 */
export const isRefusal = ({ status, code }) =>
    status === 403 && (code === 50278 || code === 50007);

/**
 * @param {DmAnswer} answer - Any answer.
 * @returns {boolean} True for a 2xx status.
 */
export const isSent = ({ status }) => status >= 200 && status < 300;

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
