import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
    STATE_COOKIE,
    STATE_PATH,
    callbackUrl,
    profileUrl,
    storeConnection,
} from '@/features/discord/connection.mjs';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { methodNotAllowed } from '@/shared/utils/api/methodNotAllowed.mjs';
import { exchangeCode } from '@/shared/utils/discordApi.mjs';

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
 * @param {import('next/server').NextRequest} request - The user, back from Discord.
 * @returns {Promise<string>} Where the browser goes next.
 */
async function connect(request) {
    const { user, error } = await requireSession();
    if (error || !user) return '/sign-in';

    const query = request.nextUrl.searchParams;
    if (!sameState(query.get('state'), request.cookies.get(STATE_COOKIE)?.value))
        return profileUrl('failed');
    if (query.get('error') === 'access_denied') return profileUrl('cancelled');

    const code = query.get('code');
    const hook = code ? await exchangeCode(code, callbackUrl()) : null;
    if (!hook) return profileUrl('failed');
    const result = await storeConnection(user.id, hook);
    return profileUrl(result, result === 'connected' ? hook.id : undefined);
}

/**
 * The user comes back from Discord's menu with a code for the new webhook.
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
