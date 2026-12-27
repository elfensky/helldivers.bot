'use client';
import { Suspense, use, useId, useState } from 'react';
import {
    removeDiscordChannel,
    saveDiscordChannel,
    testDiscordChannel,
} from '@/features/discord/actions.mjs';
import NewsCard, {
    focusOnMount,
    generalErrorOf,
    useNewsActions,
} from '@/features/discord/NewsCard';
import { TOGGLES } from '@/features/discord/toggles.mjs';

/** @typedef {import('@/features/discord/actions.mjs').DiscordActionState} DiscordActionState */

const ACTIONS = {
    save: saveDiscordChannel,
    test: testDiscordChannel,
    remove: removeDiscordChannel,
};
const FIELD =
    'min-h-11 w-full border border-text-muted bg-surface-2 px-3 py-2 text-text disabled:opacity-50';
const HELP = 'mt-1 block text-small text-text/75';

/** @typedef {Record<string, any> & { roles: Promise<import('@/shared/utils/discordApi.mjs').Role[] | null> }} Channel */

/**
 * @param {Channel} channel - Row of `getDiscordChannels`.
 * @returns {string} What the closed card says.
 */
function summaryOf({ ping_type, ...channel }) {
    const news = TOGGLES.filter(({ name }) => channel[name]).map(({ label }) => label);
    if (!news.length) return 'Posts nothing. Choose at least one kind of news.';
    const ping =
        ping_type === 'user' ? ' Pings you.'
        : ping_type ? ' Pings a role.'
        : '';
    return `Posts: ${news.join(', ')}.${ping}`;
}

/**
 * One connected channel: a closed card with a summary and its settings inside, or how it ended.
 *
 * @param {object} props - Component props.
 * @param {Channel | undefined} props.channel - Row of `getDiscordChannels`, or undefined when
 *   the channel is gone.
 * @param {string | null} props.ownDiscordId - Discord ID of the user, for the choice "me".
 * @param {boolean} [props.isConnected] - The user just connected this channel, so it is open.
 */
export default function DiscordChannelForm({
    channel,
    ownDiscordId,
    isConnected = false,
}) {
    const news = useNewsActions(ACTIONS);
    const { state } = news;
    const general = generalErrorOf(state);
    // The message at the end names the channel, and `channel` is gone by then.
    const [label, setLabel] = useState(channel?.label);
    if (channel && channel.label !== label) setLabel(channel.label);

    // A refresh takes `channel` away, and these two views must stay, so they come first.
    if (state?.removed)
        return general ?
                <p
                    data-removed
                    role="alert"
                    tabIndex={-1}
                    ref={focusOnMount}
                    className="mb-0! border border-ghost bg-danger-tint p-4 break-words text-danger"
                >
                    <b>{label}:</b> {general}
                </p>
            :   <p
                    data-removed
                    role="status"
                    tabIndex={-1}
                    ref={focusOnMount}
                    className="mb-0! border border-success bg-surface-1 px-4 py-3 break-words"
                >
                    <b className="text-success">Stopped.</b> Hellbot posts nothing more in{' '}
                    {label}, and its settings are deleted. Hellbot stays in your server
                    until you remove it there.
                </p>;
    if (!channel) return null;

    return (
        <NewsCard
            news={news}
            row={channel}
            title={channel.label}
            summary={summaryOf(channel)}
            mark={isConnected ? 'Just connected' : undefined}
            isOpen={isConnected}
            note={
                <Suspense fallback={null}>
                    <NoRolesNote roles={channel.roles} />
                </Suspense>
            }
            event="discord"
            names={{ summary: 'discord-channel-toggle' }}
            texts={{
                question: 'What should Hellbot post?',
                saved: 'Saved. Hellbot now uses these settings.',
                sent: 'Test sent. Look in your channel.',
                idle: `The test goes to this channel only. ${
                    channel.ping_type === 'user' ? 'It pings you.'
                    : channel.ping_type ? 'It pings the role you chose.'
                    : 'Nobody gets a ping.'
                }`,
                stop: 'Stop news in this channel',
                confirm:
                    'Stop the announcements in this channel? Your other channels do not change.',
            }}
        >
            <input type="hidden" name="id" value={channel.id} />
            {/* A connection by another owner can change the stored values, so new values
                restart these fields. */}
            <PingAndLabel
                key={JSON.stringify([channel.label, channel.ping_type, channel.ping_id])}
                channel={channel}
                ownDiscordId={ownDiscordId}
                errors={state?.errors}
            />
        </NewsCard>
    );
}

/** @param {{ roles: Channel['roles'] }} props - The roles of the server, when Discord answers. */
function NoRolesNote({ roles }) {
    if (use(roles)) return null;
    return (
        <span data-no-roles className="block text-small text-warning">
            Hellbot cannot read the roles of this server now. Open to fix.
        </span>
    );
}

/**
 * @param {object} props - Component props.
 * @param {Channel} props.channel - Row of `getDiscordChannels`.
 * @param {string | null} props.ownDiscordId - Discord ID of the user.
 * @param {DiscordActionState['errors']} props.errors - Errors of the last action.
 */
function PingAndLabel({ channel, ownDiscordId, errors }) {
    const id = useId();
    const { label, guild_id, channel_id, ping_type, ping_id } = channel;
    const savedPing = ping_type === 'user' ? 'me' : (ping_id ?? 'none');

    return (
        <div className="grid items-start gap-4 sm:grid-cols-2">
            <div>
                <label htmlFor={`${id}-ping`} className="mb-2 block font-semibold">
                    Who gets a ping?
                </label>
                {/* The whole list waits for the roles. A list without the saved role would
                    select "Nobody", and Save would then remove the ping. */}
                <Suspense
                    fallback={
                        <>
                            <input type="hidden" name="pingChoice" value={savedPing} />
                            <select id={`${id}-ping`} disabled className={FIELD}>
                                <option>Loading roles…</option>
                            </select>
                        </>
                    }
                >
                    <PingSelect
                        id={`${id}-ping`}
                        channel={channel}
                        savedPing={savedPing}
                        ownDiscordId={ownDiscordId}
                        error={errors?.ping}
                    />
                </Suspense>
            </div>

            <div>
                <label htmlFor={`${id}-label`} className="mb-2 block font-semibold">
                    Name on this page
                </label>
                <input
                    id={`${id}-label`}
                    type="text"
                    name="label"
                    defaultValue={label}
                    maxLength={80}
                    aria-invalid={Boolean(errors?.label)}
                    aria-describedby={`${id}-label-help ${id}-label-error`}
                    data-umami-event="discord-label"
                    className={FIELD}
                />
                <span id={`${id}-label-help`} className={HELP}>
                    Only you see this name.
                </span>
                {errors?.label && (
                    <span
                        id={`${id}-label-error`}
                        role="alert"
                        className="block text-small text-danger"
                    >
                        {errors.label}
                    </span>
                )}
                <a
                    href={`https://discord.com/channels/${guild_id}/${channel_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-umami-event="discord-open-channel"
                    className="inline-flex min-h-11 items-center text-small text-primary underline"
                >
                    Open the channel in Discord
                </a>
            </div>
        </div>
    );
}

/**
 * @param {object} props - Component props.
 * @param {string} props.id - ID of the field.
 * @param {Channel} props.channel - Row of `getDiscordChannels`.
 * @param {string} props.savedPing - The stored choice.
 * @param {string | null} props.ownDiscordId - Discord ID of the user.
 * @param {string | undefined} props.error - Error of the last save.
 */
function PingSelect({ id, channel, savedPing, ownDiscordId, error }) {
    const roles = use(channel.roles);
    const { ping_type, ping_id } = channel;
    const isUnnamed = ping_type === 'role' && !roles?.some((role) => role.id === ping_id);

    return (
        <>
            <select
                id={id}
                name="pingChoice"
                defaultValue={savedPing}
                aria-invalid={Boolean(error)}
                aria-describedby={`${id}-help ${id}-error`}
                data-umami-event="discord-ping"
                className={FIELD}
            >
                <option value="none">Nobody</option>
                {(ownDiscordId || ping_type === 'user') && <option value="me">Me</option>}
                {isUnnamed && <option value={ping_id}>Saved role (name unknown)</option>}
                {roles?.map((role) => (
                    <option key={role.id} value={role.id}>
                        @{role.name}
                    </option>
                ))}
            </select>
            <span id={`${id}-help`} className={HELP}>
                Only when a war is won or lost.
                {!roles && (
                    <span className="mt-1 block text-warning">
                        If Hellbot is not in your server, no news arrives. If a reload
                        does not help,{' '}
                        <a
                            href="/api/discord/connect?again=1"
                            data-umami-event="discord-reconnect"
                            className="text-primary underline"
                        >
                            connect this channel again
                        </a>
                        , so that Hellbot joins the server.
                    </span>
                )}
            </span>
            {error && (
                <span
                    id={`${id}-error`}
                    role="alert"
                    className="block text-small text-danger"
                >
                    {error}
                </span>
            )}
        </>
    );
}
