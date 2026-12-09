import { getGravatarUrl } from '@/shared/utils/gravatar.mjs';

/** Self-hosted picture for an account without a provider picture or Gravatar opt-in. */
export const DEFAULT_AVATAR = '/images/avatar-default.svg';

/**
 * The avatar to show for a user: the sign-in provider's picture, else their
 * Gravatar only when they switched it on (`gravatarOptIn`, profile page), else
 * the self-hosted default. Gravatar receives a hash of the email in the US
 * without a transfer safeguard, so it needs explicit consent (privacy notice
 * § 15.7, #706); with the switch off nothing goes to gravatar.com.
 * @param {{ image?: string | null, email?: string | null, gravatarOptIn?: boolean }} user - The session user.
 * @returns {Promise<string>}
 */
export async function getAvatarUrl(user) {
    if (user.image) return user.image;
    if (user.gravatarOptIn && user.email) return getGravatarUrl(user.email);
    return DEFAULT_AVATAR;
}
