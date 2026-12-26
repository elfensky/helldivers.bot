import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import SignInButtons from './SignInButtons';

/** Where `?to=<key>` continues. The key picks an entry; the value never comes from the address. */
const TARGETS = new Map([['discord', '/profile/discord?card=me']]);

/**
 * Sign-in page with Discord, GitHub, and Google OAuth buttons. A known `to` sends a
 * signed-in player on, and the others after the sign-in. Without one, nothing is read.
 *
 * @param {{ searchParams: Promise<{ to?: string | string[] }> }} props - The query of the address.
 */
export default async function SignInPage({ searchParams }) {
    const { to } = await searchParams;
    const target = typeof to === 'string' ? TARGETS.get(to) : undefined;
    if (!target) return <SignInButtons callbackURL="/profile" />;

    const session = auth ? await auth.api.getSession({ headers: await headers() }) : null;
    if (session?.user) redirect(target);
    return <SignInButtons callbackURL={target} />;
}
