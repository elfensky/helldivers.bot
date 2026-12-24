import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { ROLE } from '@/shared/enums/roles.mjs';

/**
 * The guard of `/profile` and its sub pages. Each page calls it, not only the layout: a
 * layout does not run again when a visitor moves between sub pages. `cache` makes the
 * layout and the page share one check for each request.
 *
 * `role`, `banned` and `gravatarOptIn` are real columns that the inferred session type lacks.
 *
 * @returns {Promise<NonNullable<typeof auth>['$Infer']['Session']['user'] & { role?: string, banned?: boolean, gravatarOptIn?: boolean }>}
 *   The signed-in user. Everyone else is redirected.
 */
export const requireProfileUser = cache(async () => {
    if (!auth) redirect('/');

    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect('/sign-in');

    const user = /** @type {any} */ (session.user);
    if (user.banned) {
        await auth.api.revokeSessions({ headers: await headers() });
        redirect('/');
    }
    return user;
});

/**
 * The guard of `/profile/admin`.
 *
 * @returns {ReturnType<typeof requireProfileUser>} The admin. Other users go to their profile.
 */
export async function requireProfileAdmin() {
    const user = await requireProfileUser();
    if (user.role !== ROLE.ADMIN) redirect('/profile');
    return user;
}
