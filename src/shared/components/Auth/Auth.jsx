'use client';
import Link from 'next/link';
import { signOut } from '@/auth-client';

/**
 * Link to the sign-in page: a round icon on a phone, text from `sm` on.
 * @param {{ className?: string }} props - optional CSS class for the link
 */
export function SignIn({ className }) {
    return (
        <Link
            href="/sign-in"
            // `!`: the rules of .header-nav-link have no layer, so they beat plain utilities.
            className={`header-nav-link max-sm:-m-2.5 max-sm:border-0! max-sm:p-2.5! max-sm:opacity-70 max-sm:hover:opacity-100 max-sm:active:scale-95 ${className ?? ''}`}
            data-umami-event="auth-signin"
        >
            <svg
                viewBox="-4 -4 32 32"
                width="24"
                height="24"
                aria-hidden="true"
                className="fill-white in-[.header-nav-link--active]:fill-primary sm:hidden"
            >
                <circle cx="12" cy="12" r="16" />
                <g fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="8" r="4.5" />
                    <path d="M3.5 21a8.5 8.5 0 0 1 17 0" />
                </g>
            </svg>
            <span className="sr-only sm:not-sr-only">Sign In</span>
        </Link>
    );
}

/**
 * Sign-out button. Revokes session and redirects to '/'.
 * @param {{ className?: string }} props - look of the button; default: a link of the header
 */
export function SignOut({ className = 'header-nav-link cursor-pointer' }) {
    return (
        <button
            type="button"
            className={className}
            data-umami-event="auth-signout"
            onClick={() => signOut()}
        >
            Sign Out
        </button>
    );
}
