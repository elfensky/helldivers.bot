import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
    STATE_COOKIE,
    STATE_PATH,
    callbackUrl,
    kindOf,
    profileUrl,
    storeConnection,
} from '@/features/discord/connection.mjs';
import { storeDirectMessages } from '@/features/discord/directMessages.mjs';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { methodNotAllowed } from '@/shared/utils/api/methodNotAllowed.mjs';
import { checkRateLimit } from '@/shared/utils/api/rateLimit.mjs';
import { exchangeCode, exchangeIdentity } from '@/shared/utils/discordApi.mjs';

/**
 * @param {string | null | undefined} a - One state.
 * @param {string | null | undefined} b - The other state.
 * @returns {boolean} False when one is missing.
 */
function sameState(a, b) {
    if (!a || !b) return false;
    const [left, right] = [Buffer.from(a), Buffer.from(b)];
    return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * @param {string} userId - The signed-in player.
 * @param {string | null} code - The code of Discord.
 * @returns {Promise<string>} Where the browser goes next.
 */
async function connectPlayer(userId, code) {
    // The same limit as the other subscriptions: a player can open a conversation only so often.
    const limit = await checkRateLimit('push', userId);
    if (!limit.ok || !code) return profileUrl('failed');
    const discordId = await exchangeIdentity(code, callbackUrl());
    if (!discordId) return profileUrl('failed');
    return profileUrl(await storeDirectMessages(userId, discordId));
}

/**
 * @param {string} userId - Owner of the new connection.
 * @param {string | null} code - The code of Discord.
 * @returns {Promise<string>} Where the browser goes next.
 */
async function connectChannel(userId, code) {
    const hook = code ? await exchangeCode(code, callbackUrl()) : null;
    if (!hook) return profileUrl('failed');
    const result = await storeConnection(userId, hook);
    return profileUrl(result, result === 'connected' ? hook.id : undefined);
}

/**
 * @param {import('next/server').NextRequest} request - The user, back from Discord.
 * @returns {Promise<string>} Where the browser goes next.
 */
async function connect(request) {
    const { user, error } = await requireSession();
    if (error || !user) return '/sign-in';

    const query = request.nextUrl.searchParams;
    const state = query.get('state');
    if (!state || !sameState(state, request.cookies.get(STATE_COOKIE)?.value))
        return profileUrl('failed');
    // The state is the same as the cookie now, so its kind is the one that we made.
    const kind = kindOf(state);
    if (!kind) return profileUrl('failed');

    if (query.get('error') === 'access_denied')
        return profileUrl(kind === 'me' ? 'dm-cancelled' : 'cancelled');
    return kind === 'me' ?
            connectPlayer(user.id, query.get('code'))
        :   connectChannel(user.id, query.get('code'));
}

/**
 * The user comes back from Discord with a code for a new webhook, or for direct messages.
 *
 * @param {import('next/server').NextRequest} request - Has `code` and `state`, or `error`.
 * @returns {Promise<NextResponse>}
 */
export async function GET(request) {
    const response = new NextResponse(null, {
        status: 302,
        headers: { Location: await connect(request) },
    });
    response.cookies.set(STATE_COOKIE, '', { maxAge: 0, path: STATE_PATH });
    return response;
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
