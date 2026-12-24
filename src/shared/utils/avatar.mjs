import { getGravatarUrl } from '@/shared/utils/gravatar.mjs';

/**
 * The pictures to try for a user, best first: their Gravatar when they switched it
 * on (`gravatarOptIn`, profile page), then the sign-in provider's picture. `Avatar`
 * shows the initials when none loads. Gravatar receives a hash of the email in the
 * US without a transfer safeguard, so it needs explicit consent (privacy notice
 * § 15.7, #706); with the switch off nothing goes to gravatar.com.
 * @param {{ image?: string | null, email?: string | null, gravatarOptIn?: boolean }} user - The session user.
 * @returns {Promise<string[]>}
 */
export async function getAvatarUrls(user) {
    const urls = [];
    if (user.gravatarOptIn && user.email) urls.push(await getGravatarUrl(user.email));
    // Only an absolute https address goes to `next/image`, which throws for some other values.
    if (user.image && URL.parse(user.image)?.protocol === 'https:') urls.push(user.image);
    return urls;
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

/**
 * A background colour for the initials. It comes from the name, not from chance, so
 * the server and the browser agree and a user keeps their colour. The dark tone keeps
 * white text readable on every hue.
 * @param {string | null} [name] - The display name.
 * @returns {string} A CSS colour.
 */
export function getAvatarColor(name) {
    let hash = 0;
    for (const char of name ?? '') hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
    // 137° is close to the golden angle: names that differ little get distant hues.
    return `hsl(${(hash * 137) % 360}, 45%, 32%)`;
}
