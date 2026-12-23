import { auth } from '@/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import db from '@/db/db';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { getAvatarUrls } from '@/shared/utils/avatar.mjs';
import AdminSection from '@/features/admin/AdminSection';
import AccountSection from '@/features/account/AccountSection';
import DiscordSection from '@/features/discord/DiscordSection';
import { ROLE } from '@/shared/enums/roles.mjs';

/**
 * @param {{ searchParams: Promise<{ discord?: string | string[] }> }} props - `discord` is the result of a new channel connection.
 */
export default async function ProfilePage({ searchParams }) {
    if (!auth) redirect('/');

    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) redirect('/sign-in');
    const user = session.user;
    // `role` is a custom BetterAuth additionalField (and a real DB column) not
    // reflected in the inferred session-user type — see auth.js / prisma schema.
    const isAdmin = /** @type {{ role?: string }} */ (user).role === ROLE.ADMIN;

    const { data: accounts, error } = await tryCatch(
        db.account.findMany({
            where: { userId: user.id },
            select: { id: true, providerId: true },
        }),
    );
    if (error) throw error;

    const providers = accounts.map((a) => ({
        id: a.id,
        providerId: a.providerId,
    }));
    const avatarUrls = await getAvatarUrls(user);

    return (
        <div className="flex flex-col gap-6">
            {isAdmin && <AdminSection currentUserId={user.id} />}
            <AccountSection
                user={user}
                avatarUrls={avatarUrls}
                providers={providers}
                canUnlink={providers.length > 1}
            />
            {/* It asks Discord for the roles, and a slow Discord must not hold the page. */}
            <Suspense fallback={null}>
                <DiscordSection result={(await searchParams).discord} />
            </Suspense>
        </div>
    );
}
