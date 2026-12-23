import { getDiscordChannels } from '@/features/discord/actions.mjs';
import DiscordChannelForm from '@/features/discord/DiscordChannelForm';

/** What the callback route puts in `/profile?discord=…`. */
const RESULTS = new Map([
    ['connected', { ok: true, text: 'Channel connected. Its alerts are listed below.' }],
    ['cancelled', { ok: false, text: 'Cancelled. No channel is connected.' }],
    [
        'limit',
        { ok: false, text: 'You have 10 channels, the maximum. Remove one first.' },
    ],
    ['failed', { ok: false, text: 'Discord did not connect the channel. Try again.' }],
]);

/**
 * Connect Discord channels and manage them.
 *
 * @param {object} props - Component props.
 * @param {string | string[] | undefined} props.result - Result of the last connection.
 */
export default async function DiscordSection({ result }) {
    const { data } = await getDiscordChannels();
    const message = typeof result === 'string' ? RESULTS.get(result) : undefined;

    return (
        <section className="flex flex-col gap-4" aria-labelledby="discord-heading">
            <h2 id="discord-heading">Discord announcements</h2>
            <p className="max-w-prose text-body text-text-muted">
                Hellbot joins your Discord server and posts war news in one channel. You
                need the permission Manage Server. Discord asks you for the server and the
                channel.
            </p>
            <p className="max-w-prose text-body text-text-muted">
                Keep Hellbot in your server. If you remove it, the announcements stop, and
                you must connect the channel again.
            </p>
            {/* Not <Link>: Next.js would prefetch it, and each visit starts a sign-in. */}
            <a
                href="/api/discord/connect"
                data-umami-event="discord-connect"
                className="self-start border border-primary px-4 py-2 text-body font-semibold text-primary transition-colors hover:bg-primary hover:text-surface-0"
            >
                Add to Discord
            </a>
            {message && (
                <p
                    role={message.ok ? 'status' : 'alert'}
                    className={`text-body ${message.ok ? 'text-success' : 'text-danger'}`}
                >
                    {message.text}
                </p>
            )}
            {data?.channels.map((channel) => (
                <DiscordChannelForm
                    key={channel.id}
                    channel={channel}
                    ownDiscordId={data.ownDiscordId}
                />
            ))}
        </section>
    );
}
