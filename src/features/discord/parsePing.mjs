/**
 * Read who gets the ping from the form.
 *
 * @param {unknown} choice - 'none', 'me' or the ID of a role.
 * @param {string | null} ownDiscordId - Discord ID of the user, if they signed in with it.
 * @returns {{ ping_type: 'role' | 'user' | null, ping_id: string | null } | { error: string }}
 */
export function parsePing(choice, ownDiscordId) {
    if (choice === 'none') return { ping_type: null, ping_id: null };
    if (choice === 'me')
        return ownDiscordId ?
                { ping_type: 'user', ping_id: ownDiscordId }
            :   { error: 'Sign in with Discord to select "Me".' };
    if (typeof choice === 'string' && /^\d{17,20}$/.test(choice))
        return { ping_type: 'role', ping_id: choice };
    return { error: 'Select nobody, yourself or a role.' };
}
