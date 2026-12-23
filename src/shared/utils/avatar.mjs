import { getGravatarUrl } from '@/shared/utils/gravatar.mjs';

/**
 * The picture to show for a user: their Gravatar when they switched it on
 * (`gravatarOptIn`, profile page), else the sign-in provider's picture, else
 * null (`Avatar` then shows the initials). Gravatar receives a hash of the
 * email in the US without a transfer safeguard, so it needs explicit consent
 * (privacy notice § 15.7, #706); with the switch off nothing goes to gravatar.com.
 * @param {{ image?: string | null, email?: string | null, gravatarOptIn?: boolean }} user - The session user.
 * @returns {Promise<string | null>}
 */
export async function getAvatarUrl(user) {
    if (user.gravatarOptIn && user.email) return getGravatarUrl(user.email);
    return user.image || null;
}

/**
 * The first letter or digit of the first two words of a name, in upper case.
 * @param {string | null} [name] - The display name.
 * @returns {string} One or two characters, `?` when the name has none.
 */
export function getInitials(name) {
    const letters = (name ?? '')
        .split(/\s+/)
        .flatMap((word) => word.match(/[\p{L}\p{N}]/u) ?? []);
    return letters.slice(0, 2).join('').toUpperCase() || '?';
}
