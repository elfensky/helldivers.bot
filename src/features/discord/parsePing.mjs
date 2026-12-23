/**
 * Read who gets the ping from the form.
 *
 * @param {unknown} choice - 'none', 'me', 'role' or 'user'.
 * @param {unknown} value - A pasted ID or mention, for 'role' and 'user'.
 * @param {string | null} ownDiscordId - Discord ID of the user, if they signed in with it.
 * @returns {{ ping_type: 'role' | 'user' | null, ping_id: string | null } | { error: string }}
 */
export function parsePing(choice, value, ownDiscordId) {
    if (choice === 'none') return { ping_type: null, ping_id: null };
    if (choice === 'me')
        return ownDiscordId ?
                { ping_type: 'user', ping_id: ownDiscordId }
            :   { error: 'Sign in with Discord to select "me".' };

    const text = typeof value === 'string' ? value.trim() : '';
    const mention = /^<@([&!]?)(\d{17,20})>$/.exec(text);
    if (mention)
        return { ping_type: mention[1] === '&' ? 'role' : 'user', ping_id: mention[2] };
    if ((choice === 'role' || choice === 'user') && /^\d{17,20}$/.test(text))
        return { ping_type: choice, ping_id: text };
    return { error: 'Paste an ID of 17 to 20 digits, not a name.' };
}
