'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PAGES = [
    { href: '/profile', label: 'Account', track: 'profile-nav-account' },
    { href: '/profile/discord', label: 'Discord', track: 'profile-nav-discord' },
    { href: '/profile/api-keys', label: 'API keys', track: 'profile-nav-api-keys' },
];
const ADMIN = { href: '/profile/admin', label: 'Admin', track: 'profile-nav-admin' };

/** @param {{ preventDefault: () => void }} event - Sent before the page changes. */
function keepChanges(event) {
    if (
        document.querySelector('form[data-unsaved]') &&
        !window.confirm('You have unsaved changes. Leave this page?')
    )
        event.preventDefault();
}

/**
 * The links between the sub pages of the profile. The Admin link only saves a tap: the
 * page checks the role itself.
 *
 * @param {{ isAdmin: boolean }} props - `isAdmin` adds the Admin link.
 */
export default function ProfileNav({ isAdmin }) {
    const pathname = usePathname();
    return (
        <nav
            aria-label="Profile"
            className="flex flex-wrap gap-x-6 border-b border-ghost text-small tracking-wider uppercase"
        >
            {[...PAGES, ...(isAdmin ? [ADMIN] : [])].map(({ href, label, track }) => {
                const active = pathname === href;
                return (
                    <Link
                        key={href}
                        href={href}
                        prefetch={false}
                        onNavigate={keepChanges}
                        aria-current={active ? 'page' : undefined}
                        data-umami-event={track}
                        className={`-mb-px flex min-h-11 items-center border-b-2 whitespace-nowrap hover:text-primary ${
                            active ?
                                'border-primary text-primary'
                            :   'border-transparent text-text'
                        } ${href === ADMIN.href ? 'ml-auto' : ''}`}
                    >
                        {label}
                    </Link>
                );
            })}
        </nav>
    );
}
