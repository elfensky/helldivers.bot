import { getDiscordChannels } from '@/features/discord/actions.mjs';
import { MAX_CHANNELS } from '@/features/discord/connection.mjs';
import ConnectLink from '@/features/discord/ConnectLink';
import DiscordChannelForm from '@/features/discord/DiscordChannelForm';

/** What the callback route puts in `/profile/discord?discord=…`. */
const RESULTS = new Map([
    [
        'connected',
        { ok: true, title: 'Connected.', text: 'Choose what Hellbot posts, and save.' },
    ],
    ['cancelled', { ok: false, title: 'Cancelled.', text: 'No channel was added.' }],
    [
        'limit',
        {
            ok: false,
            title: 'Not connected.',
            text: 'You have 10 channels, the maximum. Stop the news in one first.',
        },
    ],
    [
        'failed',
        {
            ok: false,
            title: 'Not connected.',
            text: 'Discord did not connect the channel. Try again.',
        },
    ],
]);
const STEPS = [
    'Press Add to a server.',
    'Discord asks you for the server and the channel.',
    'You come back here and choose what Hellbot posts.',
];

/**
 * Connect Discord channels and manage them.
 *
 * @param {object} props - Component props.
 * @param {string | string[] | undefined} props.result - Result of the last connection.
 * @param {string | string[] | undefined} props.connectedId - The channel of that connection.
 */
export default async function DiscordSection({ result, connectedId }) {
    const { data } = await getDiscordChannels();
    const channels = data?.channels ?? [];
    // Only an own channel can match, because the list holds nothing else.
    const connected =
        result === 'connected' ?
            channels.find(({ id }) => id === connectedId)
        :   undefined;
    // The address keeps the result, also after the user removes a channel.
    const isOld =
        (result === 'connected' && !connected) ||
        (result === 'limit' && channels.length < MAX_CHANNELS);
    const message =
        typeof result === 'string' && !isOld ? RESULTS.get(result) : undefined;
    const sorted =
        connected ? [connected, ...channels.filter((c) => c !== connected)] : channels;

    return (
        <div className="group/list flex flex-col gap-6">
            <div>
                <h1>
                    {channels.length ?
                        'War news in Discord'
                    :   'War news in your Discord server'}
                </h1>
                <p className="mt-2 mb-0! group-has-data-removed/list:hidden">
                    {channels.length ?
                        'Hellbot posts war news in these channels.'
                    :   'Hellbot posts in a channel of your choice when a war is won. You can switch on more news, such as battles.'
                    }
                </p>
            </div>

            {message && (
                <p
                    role={message.ok ? 'status' : 'alert'}
                    className={`mb-0! border bg-surface-1 px-4 py-3 group-has-data-removed/list:hidden ${message.ok ? 'border-success' : 'border-warning'}`}
                >
                    <b className={message.ok ? 'text-success' : 'text-warning'}>
                        {message.title}
                    </b>{' '}
                    {message.text}
                </p>
            )}

            {channels.length === 0 ?
                <Intro />
            :   <>
                    {/* A removed card has its own button, and the count is old until a reload. */}
                    <div className="flex flex-wrap items-center justify-between gap-3 group-has-data-removed/list:hidden">
                        <span>
                            {channels.length} of {MAX_CHANNELS} channels
                        </span>
                        {channels.length < MAX_CHANNELS ?
                            // An open channel has its own main button, Save.
                            <ConnectLink
                                variant="solid"
                                className="group-has-[details[open]]/list:bg-transparent group-has-[details[open]]/list:text-primary"
                            >
                                Add another channel
                            </ConnectLink>
                        :   <span className="text-small text-text/75">
                                This is the maximum. Stop the news in one channel to add
                                another.
                            </span>
                        }
                    </div>
                    <div className="flex flex-col gap-3">
                        {sorted.map((channel) => (
                            <DiscordChannelForm
                                key={channel.id}
                                channel={channel}
                                ownDiscordId={data?.ownDiscordId ?? null}
                                isConnected={channel === connected}
                            />
                        ))}
                    </div>
                </>
            }

            <p className="mb-0! text-small text-text/75">
                {channels.length > 0 &&
                    'To add a channel, you need the permission Manage Server in that server. '}
                Keep Hellbot in your server. If you remove it, the announcements stop, and
                you must connect the channel again.
            </p>
        </div>
    );
}

/** What Hellbot does and how to start, for a user without a channel. */
function Intro() {
    return (
        <div className="flex flex-col items-start gap-4 border border-ghost bg-surface-1 p-4">
            <div className="w-full border border-ghost bg-surface-2 p-3">
                <b>Hellbot</b>{' '}
                <span className="bg-surface-3 px-1 text-small text-text">APP</span>
                <br />
                <b>War 161 is won</b> All enemy factions are defeated. Super Earth
                prevails.
            </div>
            <ol className="flex flex-col gap-2">
                {STEPS.map((step, i) => (
                    <li key={step} className="flex gap-3">
                        <span
                            aria-hidden="true"
                            className="font-mono font-bold text-primary"
                        >
                            {i + 1}
                        </span>
                        {step}
                    </li>
                ))}
            </ol>
            <ConnectLink variant="solid">Add to a server</ConnectLink>
            <p className="mb-0! text-small text-text/75">
                It must be your server, or the owner must give you the permission Manage
                Server.
            </p>
        </div>
    );
}
