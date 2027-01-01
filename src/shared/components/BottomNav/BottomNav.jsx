'use client';
import './BottomNav.css';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import StatusDot from '@/shared/components/StatusDot';

// `icon` is the path of a 20 x 20 line icon.
const tabs = [
    {
        href: '/',
        label: 'Live',
        live: true,
        // Radio waves around the status dot
        icon: 'M6.2 13.8a5.4 5.4 0 0 1 0-7.6M13.8 6.2a5.4 5.4 0 0 1 0 7.6M3.9 16.1a8.6 8.6 0 0 1 0-12.2M16.1 3.9a8.6 8.6 0 0 1 0 12.2',
        track: 'nav-live',
    },
    {
        href: '/archives',
        label: 'Archives',
        // Archive box
        icon: 'M2 3.5h16v4H2zM3.5 7.5v9h13v-9M8 11h4',
        track: 'nav-archives',
    },
    {
        href: '/stats',
        label: 'Stats',
        // Bar chart
        icon: 'M2 17.5h16M4.5 14.5v-4M10 14.5v-11M15.5 14.5v-7',
        track: 'nav-stats',
    },
    {
        href: '/docs',
        label: 'Docs',
        // Open book
        icon: 'M10 5.5C8 3.8 5 3.3 2 3.5v12c3-.2 6 .3 8 2 2-1.7 5-2.2 8-2v-12c-3-.2-6 .3-8 2zM10 5.5v12',
        track: 'nav-docs',
    },
];

export default function BottomNav() {
    const pathname = usePathname();

    return (
        <nav className="bottom-nav" aria-label="Main">
            {tabs.map(({ href, label, icon, live, track }) => {
                const isActive =
                    href === '/' ? pathname === '/' : pathname.startsWith(href);
                return (
                    <Link
                        key={href}
                        href={href}
                        prefetch={false}
                        data-umami-event={track}
                        aria-current={isActive ? 'page' : undefined}
                        className={`bottom-nav-tab ${isActive ? 'active' : ''}`}
                    >
                        <span className="bottom-nav-icon">
                            <svg viewBox="0 0 20 20" aria-hidden="true">
                                <path d={icon} />
                            </svg>
                            {live && <StatusDot />}
                        </span>
                        <span className="bottom-nav-label">{label}</span>
                    </Link>
                );
            })}
        </nav>
    );
}
