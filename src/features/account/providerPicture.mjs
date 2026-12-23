import { z } from 'zod';
import db from '@/db/db';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

/** An https picture address. Discord's `/embed/avatars/` stands for "no picture". */
const pictureSchema = z
    .url({ protocol: /^https$/ })
    .refine((url) => !url.includes('/embed/avatars/'));

/**
 * Stores the provider's current picture at each returning sign-in, so the last login
 * wins and a dead Discord address is repaired. It is better-auth's
 * `user.validateUserInfo` hook: the one place that gets the fresh provider profile
 * with the id of our user. `overrideUserInfoOnSignIn` would also overwrite the name
 * and the email. It returns nothing, so it never rejects a sign-in.
 * @param {{ user: { id?: string, image?: unknown }, source: { action: string } }} data - The provider's profile and the reason of the call.
 * @returns {Promise<void>}
 */
export async function storeProviderPicture({ user, source }) {
    if (source.action !== 'sign-in' || !user.id) return;
    const picture = pictureSchema.safeParse(user.image);
    if (!picture.success) return;
    await tryCatch(
        db.user.update({ where: { id: user.id }, data: { image: picture.data } }),
    );
}
