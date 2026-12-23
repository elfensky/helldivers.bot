'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PAGES = [
    { href: '/profile', label: 'Account', track: 'profile-nav-account' },
    { href: '/profile/discord', label: 'Discord', track: 'profile-nav-discord' },
    { href: '/profile/api-keys', label: 'API keys', track: 'profile-nav-api-keys' },
];
const ADMIN = { href: '/profile/admin', label: 'Admin', track: 'profile-nav-admin' };

const hasUnsaved = () => Boolean(document.querySelector('form[data-unsaved]'));

/**
 * Ask before the visitor loses changes: at each link of the site, and at a reload or a
 * closed tab. ponytail: the Back button between two pages of the site does not ask,
 * because Next.js has no event for it.
 *
 * @returns {() => void} Stops the listeners.
 */
function guardChanges() {
    let agreed = false;
    /** @param {MouseEvent} event - A click, before `<Link>` gets it. */
    const onClick = (event) => {
        const link = /** @type {Element} */ (event.target).closest('a');
        const opensElsewhere =
            link?.target === '_blank' ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey;
        if (!link || opensElsewhere || link.pathname === window.location.pathname) return;
        if (!hasUnsaved()) return;
        agreed = window.confirm('You have unsaved changes. Leave this page?');
        if (agreed) return;
        event.preventDefault();
        event.stopPropagation();
    };
    /** @param {BeforeUnloadEvent} event - The browser shows its own question. */
    const onUnload = (event) => {
        if (hasUnsaved() && !agreed) event.preventDefault();
    };
    // A yes is for the changes of that moment. The row stays between the profile pages.
    const onInput = () => {
        agreed = false;
    };
    // `window` comes before `document`, where the Umami script takes each click on a tracked
    // link and opens it itself.
    window.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('input', onInput);
    return () => {
        window.removeEventListener('click', onClick, true);
        window.removeEventListener('beforeunload', onUnload);
        window.removeEventListener('input', onInput);
    };
}

/**
 * The links between the sub pages of the profile. The Admin link only saves a tap: the
 * page checks the role itself.
 *
 * @param {{ isAdmin: boolean }} props - `isAdmin` adds the Admin link.
 */
export default function ProfileNav({ isAdmin }) {
    const pathname = usePathname();
    // Here, because each profile page has this row exactly once.
    useEffect(guardChanges, []);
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
