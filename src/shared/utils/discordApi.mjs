import * as Sentry from '@sentry/nextjs';
import { z } from 'zod';

/**
 * The only file that calls Discord.
 *
 * A webhook token is part of the URL, and the server traces the URL of each outgoing
 * request to GlitchTip. Each call therefore runs in `suppressTracing`. Failures do not go
 * through `tryCatch`, because that reports them, and an unreachable Discord is expected.
 *
 * @typedef {{ id: string, token: string }} WebhookRef
 * @typedef {WebhookRef & { guild_id: string, channel_id: string, name: string | null }} NewWebhook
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
});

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
    if (!response?.ok) return null;
    const body = await response.json().then(
        (value) => value,
        () => null,
    );
    return tokenAnswer.safeParse(body).data?.webhook ?? null;
}
