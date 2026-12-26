import { buttonClass } from '@/shared/components/Button/Button';

/**
 * Opens Discord's own menu for the server and the channel. Not `<Link>`: Next.js would
 * prefetch it, and each visit starts a sign-in.
 *
 * @param {object} props - Component props.
 * @param {'channel' | 'me'} [props.to] - 'channel' asks for a server and a channel; 'me' connects
 *   direct messages to the user.
 * @param {string} props.variant - Look, a variant of `Button`.
 * @param {string} [props.className] - Extra classes.
 * @param {import('react').ReactNode} props.children - Text of the button.
 */
export default function ConnectLink({
    to = 'channel',
    variant,
    className = '',
    children,
}) {
    return (
        <a
            href={to === 'me' ? '/api/discord/connect?for=me' : '/api/discord/connect'}
            data-umami-event={to === 'me' ? 'discord-dm-connect' : 'discord-connect'}
            className={`${buttonClass(variant, 'touch')} ${className}`}
        >
            {children}
        </a>
    );
}
