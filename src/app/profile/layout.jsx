import ProfileNav from '@/features/account/ProfileNav';
import { requireProfileUser } from '@/features/account/requireProfileUser.mjs';
import { SignOut } from '@/shared/components/Auth/Auth';
import Avatar from '@/shared/components/Avatar/Avatar';
import { buttonClass } from '@/shared/components/Button/Button';
import { ROLE } from '@/shared/enums/roles.mjs';
import { getAvatarUrls } from '@/shared/utils/avatar.mjs';

export const metadata = {
    title: 'Profile | Helldivers Bot',
    description: 'Manage your account, API keys, and settings',
    robots: { index: false, follow: false },
};

/**
 * Who is signed in and the links between the sub pages. The guard here covers the first
 * load only, so each page calls it too.
 */
export default async function ProfileLayout({ children }) {
    const user = await requireProfileUser();

    return (
        <div className="flex gutters flex-col gap-6 py-6 *:mx-auto *:w-full *:max-w-3xl has-data-wide:*:max-w-none">
            <div className="flex items-center gap-3">
                <Avatar srcs={await getAvatarUrls(user)} name={user.name} size={44} />
                <div className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">
                        {user.name || 'Anonymous'}
                    </span>
                    <span className="block text-small break-words text-text/75">
                        {user.email}
                    </span>
                </div>
                {/* From 640 px the site header has Sign Out. */}
                <span className="sm:hidden">
                    <SignOut className={buttonClass('outline', 'touch')} />
                </span>
            </div>
            <ProfileNav isAdmin={user.role === ROLE.ADMIN} />
            {children}
        </div>
    );
}
