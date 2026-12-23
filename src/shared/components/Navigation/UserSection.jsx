'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from '@/auth-client';
import { SignIn, SignOut } from '@/shared/components/Auth/Auth';
import Avatar from '@/shared/components/Avatar/Avatar';
import { getAvatarUrls } from '@/shared/utils/avatar.mjs';
import { useLiveDataContext } from '@/shared/providers/LiveDataContext.mjs';

export default function UserSection() {
    const { status } = useLiveDataContext();
    const pathname = usePathname();
    const isProfileActive = pathname.startsWith('/profile');
    const { data: session, isPending } = useSession();
    // undefined until `getAvatarUrls` answers; an empty list means no picture.
    const [avatarUrls, setAvatarUrls] = useState(
        /** @type {string[] | undefined} */ (undefined),
    );
    const identifiedRef = useRef(false);

    const user = session?.user;
    useEffect(() => {
        if (user) getAvatarUrls(user).then(setAvatarUrls);
    }, [user]);

    useEffect(() => {
        if (session?.user?.id && !identifiedRef.current && window.umami) {
            identifiedRef.current = true;
            const provider =
                session.user.image?.includes('discord') ? 'discord'
                : session.user.image?.includes('github') ? 'github'
                : 'unknown';
            window.umami.identify(session.user.id, { provider });
        }
    }, [session?.user?.id, session?.user?.image]);

    if (status === 'offline') {
        return null;
    }

    if (isPending) {
        return <div className="user-section-skeleton" />;
    }

    if (!session?.user) {
        return (
            <div className="user-section-content">
                <SignIn
                    className={pathname === '/sign-in' ? 'header-nav-link--active' : ''}
                />
            </div>
        );
    }

    if (avatarUrls === undefined) {
        return <div className="user-section-skeleton" />;
    }

    return (
        <div className="user-section-content flex items-center gap-3">
            <Link
                href="/profile"
                prefetch={false}
                data-umami-event="nav-profile"
                className="-m-2.5 flex items-center p-2.5 opacity-70 transition-[opacity,transform] hover:opacity-100 active:scale-95"
            >
                <Avatar
                    srcs={avatarUrls}
                    name={session.user.name}
                    size={24}
                    className={isProfileActive ? 'ring-2 ring-primary' : ''}
                    priority
                />
            </Link>
            {/* On a phone, Sign out is on the profile page. */}
            <span className="hidden sm:block">
                <SignOut />
            </span>
        </div>
    );
}
