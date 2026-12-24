'use client';
import Link from 'next/link';
import { signOut } from '@/auth-client';

/**
 * Sign-in button. Triggers OAuth flow via BetterAuth client.
 * @param {{ className?: string }} props - optional CSS class for the link
 */
export function SignIn({ className }) {
    return (
        <Link
            href="/sign-in"
            className={`header-nav-link ${className ?? ''}`}
            data-umami-event="auth-signin"
        >
            Sign In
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
