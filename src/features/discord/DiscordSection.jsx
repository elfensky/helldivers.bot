import { getDirectMessages, getDiscordChannels } from '@/features/discord/actions.mjs';
import { MAX_CHANNELS } from '@/features/discord/connection.mjs';
import ConnectLink from '@/features/discord/ConnectLink';
// With `.jsx`: macOS ignores case, so the name alone can find `directMessages.mjs`.
import DirectMessages from '@/features/discord/DirectMessages.jsx';
import DiscordChannelForm from '@/features/discord/DiscordChannelForm';

/** @typedef {{ tone: keyof typeof TONES, title: string, text: string }} Result */

const TONES = {
    success: { role: 'status', border: 'border-success', title: 'text-success' },
    neutral: { role: 'status', border: 'border-ghost', title: '' },
    problem: { role: 'alert', border: 'border-warning', title: 'text-warning' },
};

/**
 * What the callback route puts in `/profile/discord?discord=…`, by the place where it shows.
 *
 * @type {Record<'page' | 'messages' | 'servers', Map<unknown, Result>>}
 */
const RESULTS = {
    page: new Map([
        [
            'failed',
            {
                tone: 'problem',
                title: 'That did not work.',
                text: 'Nothing was switched on or connected. Try again in a minute.',
            },
        ],
    ]),
    messages: new Map([
        [
            'dm-on',
            {
                tone: 'success',
                title: 'Direct messages are on.',
                text: 'Hellbot just sent you the first one. Choose more news if you want, and save.',
            },
        ],
        [
            'dm-refused',
            {
                tone: 'problem',
                title: 'Not switched on.',
                text: 'Discord did not let Hellbot send you a message. If you blocked Hellbot, unblock it first. Then try again.',
            },
        ],
        [
            'dm-cancelled',
            { tone: 'neutral', title: 'Cancelled.', text: 'Nothing changed.' },
        ],
    ]),
    servers: new Map([
        [
            'connected',
            {
                tone: 'success',
                title: 'Connected.',
                text: 'Choose what Hellbot posts, and save.',
            },
        ],
        [
            'cancelled',
            { tone: 'neutral', title: 'Cancelled.', text: 'No channel was added.' },
        ],
        [
            'limit',
            {
                tone: 'problem',
                title: 'Not connected.',
                text: 'You have 10 channels, the maximum. Stop the news in one first.',
            },
        ],
    ]),
};
/** @type {Result} */
const NOTHING_TO_STOP = {
    tone: 'neutral',
    title: 'No messages are on for this account.',
    text: 'If Hellbot still messages you, you switched them on with another sign-in. Sign in that way, or remove Hellbot in Discord: User Settings, Connected Apps, helldivers.bot.',
};

/**
 * The page for war news in Discord: direct messages to the player, and channels of servers.
 *
 * At most one button is yellow. An open card takes the yellow from each `ConnectLink`, and
 * `data-repair` takes it from the button of the channels. `data-removed` hides what is old
 * after a removal, in its own section only.
 *
 * @param {object} props - Component props. All come from the address, so they can be anything.
 * @param {string | string[] | undefined} props.result - Result of the last connection.
 * @param {string | string[] | undefined} props.connectedId - The channel of that connection.
 * @param {string | string[] | undefined} props.card - 'me' from the link in a direct message.
 */
export default async function DiscordSection({ result, connectedId, card }) {
    const [{ data }, direct] = await Promise.all([
        getDiscordChannels(),
        getDirectMessages(),
    ]);
    const channels = data?.channels ?? [];
    const { isAvailable = false, row = null } = 'data' in direct ? direct.data : {};
    // Only an own channel can match, because the list holds nothing else.
    const connected =
        result === 'connected' ?
            channels.find(({ id }) => id === connectedId)
        :   undefined;
    // The address keeps the result, also after the user removes a channel or stops the messages.
    const isOld =
        (result === 'connected' && !connected) ||
        (result === 'limit' && channels.length < MAX_CHANNELS) ||
        (result === 'dm-on' && !row);
    const current = isOld ? undefined : result;
    const isNew = current === 'dm-on';
    const isExit = card === 'me' && !row;
    const failed = RESULTS.page.get(current);
    const messagesResult =
        RESULTS.messages.get(current) ?? (isExit ? NOTHING_TO_STOP : undefined);
    const serversResult = RESULTS.servers.get(current);

    return (
        <div className="group/page flex flex-col gap-6">
            <div>
                <h1>War news in Discord</h1>
                {isAvailable && (
                    <p className="mt-2 mb-0!">
                        Get a message yourself, post in your server, or do both.
                    </p>
                )}
            </div>

            {failed && (
                <ResultMessage
                    result={failed}
                    className="group-has-data-removed/page:hidden"
                />
            )}

            {isAvailable && (
                <section
                    id="messages"
                    aria-labelledby="messages-title"
                    className="group/messages flex scroll-mt-20 flex-col gap-3"
                >
                    <h2 id="messages-title">Direct messages</h2>
                    {messagesResult && (
                        <ResultMessage
                            result={messagesResult}
                            className="group-has-data-removed/messages:hidden"
                        />
                    )}
                    <DirectMessages
                        row={row}
                        hasChannels={channels.length > 0}
                        isNew={isNew}
                        isOpen={isNew || card === 'me'}
                        isExit={isExit}
                    />
                </section>
            )}

            <section
                id="servers"
                aria-labelledby="servers-title"
                className="group/servers flex scroll-mt-20 flex-col gap-3"
            >
                <h2 id="servers-title">Your servers</h2>
                {serversResult && (
                    <ResultMessage
                        result={serversResult}
                        className="group-has-data-removed/servers:hidden"
                    />
                )}
                {channels.length === 0 ?
                    <NoServers />
                :   <Channels
                        channels={channels}
                        connected={connected}
                        ownDiscordId={data?.ownDiscordId ?? null}
                    />
                }
            </section>
        </div>
    );
}

/** @param {{ result: Result, className: string }} props - The result, and when it hides. */
function ResultMessage({ result, className }) {
    const tone = TONES[result.tone];
    return (
        <p
            role={tone.role}
            className={`mb-0! border bg-surface-1 px-4 py-3 ${tone.border} ${className}`}
        >
            <b className={tone.title}>{result.title}</b> {result.text}
        </p>
    );
}

/**
 * @typedef {NonNullable<Awaited<ReturnType<typeof getDiscordChannels>>['data']>['channels'][number]} Channel
 */

/**
 * @param {object} props - Component props.
 * @param {Channel[]} props.channels - Rows of `getDiscordChannels`.
 * @param {Channel | undefined} props.connected - The channel that was just connected.
 * @param {string | null} props.ownDiscordId - Discord ID of the user.
 */
function Channels({ channels, connected, ownDiscordId }) {
    const sorted =
        connected ? [connected, ...channels.filter((c) => c !== connected)] : channels;
    return (
        <>
            {/* A removed card has its own button, and the count is old until a reload. */}
            <div className="flex flex-wrap items-center justify-between gap-3 group-has-data-removed/servers:hidden">
                <span>
                    {channels.length} of {MAX_CHANNELS} channels
                </span>
                {channels.length < MAX_CHANNELS ?
                    // After a refused test, the main button is the one that switches on again.
                    <ConnectLink
                        variant="solid"
                        className="group-has-data-repair/page:border-text-muted group-has-data-repair/page:bg-transparent group-has-data-repair/page:text-text group-has-data-repair/page:hover:border-primary group-has-data-repair/page:hover:text-primary"
                    >
                        Add another channel
                    </ConnectLink>
                :   <span className="text-small text-text/75">
                        This is the maximum. Stop the news in one channel to add another.
                    </span>
                }
            </div>
            <div className="flex flex-col gap-3">
                {sorted.map((channel) => (
                    <DiscordChannelForm
                        key={channel.id}
                        channel={channel}
                        ownDiscordId={ownDiscordId}
                        isConnected={channel === connected}
                    />
                ))}
            </div>
            <p className="mb-0! text-small text-text/75">
                To add a channel, you need the permission Manage Server in that server.
                Keep Hellbot in your server. If you remove it, the announcements stop, and
                you must connect the channel again.
            </p>
        </>
    );
}

/** How to start, for a user without a channel. */
function NoServers() {
    return (
        <div className="flex flex-col items-start gap-3 border border-ghost bg-surface-1 p-4">
            <p className="mb-0!">
                Hellbot posts in a channel of your choice, and can ping a role when a war
                is won or lost.
            </p>
            {/* Never yellow: most players cannot use it. */}
            <ConnectLink variant="outline">Add to a server</ConnectLink>
            <p className="mb-0! text-small text-text/75">
                It must be your server, or the owner must give you the permission Manage
                Server.
            </p>
        </div>
    );
}
