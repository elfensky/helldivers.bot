import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import db from '@/db/db';
import {
    MAX_CHANNELS,
    STATE_COOKIE,
    STATE_PATH,
    callbackUrl,
    profileUrl,
} from '@/features/discord/connection.mjs';
import { requireSession } from '@/shared/utils/api/authGuards.mjs';
import { methodNotAllowed } from '@/shared/utils/api/methodNotAllowed.mjs';

/**
 * @param {string} location - Where the browser goes.
 * @returns {NextResponse}
 */
const redirect = (location) =>
    new NextResponse(null, { status: 302, headers: { Location: location } });

/**
 * Send the user to Discord's own menu for the server and the channel.
 *
 * @param {import('next/server').NextRequest} request - Can have `again`.
 * @returns {Promise<NextResponse>}
 */
export async function GET(request) {
    const { user, error } = await requireSession();
    if (error || !user) return redirect('/sign-in');

    const clientId = process.env.AUTH_DISCORD_ID;
    if (!clientId) return redirect(profileUrl('failed'));

    // `again` repairs a known channel, also with 10 channels. The callback counts the other
    // channels, so a new one is still refused there.
    if (!request.nextUrl.searchParams.has('again')) {
        const channels = await db.discord_webhook.count({ where: { user_id: user.id } });
        if (channels >= MAX_CHANNELS) return redirect(profileUrl('limit'));
    }

    const state = randomUUID();
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        // The webhook posts. The bot joins without permissions, to read the role names.
        scope: 'webhook.incoming bot',
        permissions: '0',
        redirect_uri: callbackUrl(),
        state,
    });
    const response = redirect(`https://discord.com/oauth2/authorize?${params}`);
    response.cookies.set(STATE_COOKIE, state, {
        httpOnly: true,
        sameSite: 'lax',
        secure: callbackUrl().startsWith('https:'),
        maxAge: 600,
        path: STATE_PATH,
    });
    return response;
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
