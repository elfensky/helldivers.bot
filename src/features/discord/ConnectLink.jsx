import { buttonClass } from '@/shared/components/Button/Button';

/** An open card has its own main button, Save, so it takes the yellow from each link here. */
const OUTLINE_WHILE_OPEN =
    'group-has-[details[open]]/page:border-text-muted group-has-[details[open]]/page:bg-transparent group-has-[details[open]]/page:text-text group-has-[details[open]]/page:hover:border-primary group-has-[details[open]]/page:hover:text-primary';

/**
 * Opens the page of Discord that asks for the server and the channel, or for the account.
 * Not `<Link>`: Next.js would prefetch it, and each visit starts a sign-in.
 *
 * @param {object} props - Component props.
 * @param {'channel' | 'me'} [props.to] - 'channel' asks for a server and a channel; 'me' connects
 *   direct messages to the user.
 * @param {string} props.variant - Look, a variant of `Button`. A 'solid' link is an outline
 *   while a card in `group/page` is open.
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
            className={`${buttonClass(variant, 'touch')} ${variant === 'solid' ? OUTLINE_WHILE_OPEN : ''} ${className}`}
        >
            {children}
        </a>
    );
}
