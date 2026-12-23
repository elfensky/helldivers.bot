'use client';
import { Suspense, startTransition, use, useActionState, useId, useState } from 'react';
import {
    removeDiscordChannel,
    saveDiscordChannel,
    testDiscordChannel,
} from '@/features/discord/actions.mjs';
import ConnectLink from '@/features/discord/ConnectLink';
import { TOGGLES } from '@/features/discord/toggles.mjs';
import Button from '@/shared/components/Button/Button';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

/** @typedef {import('@/features/discord/actions.mjs').DiscordActionState} DiscordActionState */

const ACTIONS = {
    save: saveDiscordChannel,
    test: testDiscordChannel,
    remove: removeDiscordChannel,
};
const FIELD =
    'min-h-11 w-full border border-text-muted bg-surface-2 px-3 py-2 text-text disabled:opacity-50';
const HELP = 'mt-1 block text-small text-text/75';

/**
 * @param {DiscordActionState | null} state - Previous result.
 * @param {FormData} formData - `intent` is the button that was used.
 * @returns {Promise<DiscordActionState>}
 */
async function run(state, formData) {
    const intent = /** @type {keyof typeof ACTIONS} */ (formData.get('intent'));
    // Without this, a lost connection replaces the page with the error page.
    const { data, error } = await tryCatch(ACTIONS[intent](state, formData));
    if (!error) return data;
    return {
        errors: {
            general:
                // After a deploy, the server does not know the actions of an old page.
                'The page did not get an answer. Check your connection and try again. If that does not help, reload the page and make your changes again.',
        },
    };
}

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
 * One connected channel: a closed card with a summary, and its settings inside.
 *
 * @param {object} props - Component props.
 * @param {Channel} props.channel - Row of `getDiscordChannels`.
 * @param {string | null} props.ownDiscordId - Discord ID of the user, for the choice "me".
 * @param {boolean} [props.isConnected] - The user just connected this channel, so it is open.
 */
export default function DiscordChannelForm({
    channel,
    ownDiscordId,
    isConnected = false,
}) {
    const [unsaved, setUnsaved] = useState(false);
    const [state, dispatch, pending] = useActionState(
        /**
         * @param {DiscordActionState | null} previous - Previous result.
         * @param {FormData} formData - The form.
         */
        async (previous, formData) => {
            const result = await run(previous, formData);
            if (result.data?.saved) setUnsaved(false);
            return result;
        },
        /** @type {DiscordActionState | null} */ (null),
    );
    const general = state?.errors?.general ?? state?.errors?.auth;
    const alert = general && (
        <p role="alert" className="mb-0! text-danger">
            {general}
        </p>
    );

    if (state?.removed)
        return alert ?
                <div
                    data-removed
                    className="flex flex-col items-start gap-3 border border-ghost bg-danger-tint p-4"
                >
                    {alert}
                    {/* The list still counts this channel, so at the maximum it has no button. */}
                    <ConnectLink variant="outline">Add to Discord</ConnectLink>
                </div>
            :   null;

    // Not `<form action>`: React resets the form after an action, also after an error.
    const submit = (event) => {
        event.preventDefault();
        const { submitter } = event.nativeEvent;
        if (
            submitter?.value === 'remove' &&
            !window.confirm(
                'Stop the announcements in this channel? Your other channels do not change.',
            )
        )
            return;
        const formData = new FormData(event.currentTarget, submitter);
        startTransition(() => dispatch(formData));
    };

    return (
        <details
            name="discord-channel"
            open={isConnected}
            className="group/channel border border-ghost bg-surface-1"
        >
            <summary
                data-umami-event="discord-channel-toggle"
                className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_var(--card-accent-width)] hover:bg-surface-2 [&::-webkit-details-marker]:hidden"
            >
                <div className="py-3 pl-4">
                    <h2 className="font-body text-body! font-semibold! break-words normal-case!">
                        {channel.label}{' '}
                        {isConnected && (
                            <span className="self-start bg-primary px-1.5 text-small text-surface-0">
                                Just connected
                            </span>
                        )}
                    </h2>
                    <span className="block text-small text-text/75">
                        {summaryOf(channel)}
                    </span>
                    {unsaved && (
                        <span className="block text-small text-warning">
                            Not saved yet
                        </span>
                    )}
                    <Suspense fallback={null}>
                        <NoRolesNote roles={channel.roles} />
                    </Suspense>
                </div>
                <span
                    aria-hidden="true"
                    className="flex items-center px-4 font-mono text-h2 font-bold text-primary"
                >
                    <span className="group-open/channel:hidden">+</span>
                    <span className="hidden group-open/channel:inline">−</span>
                </span>
                <span className="bg-ghost group-open/channel:bg-primary group-has-[[data-no-roles]]/channel:bg-warning!" />
            </summary>

            <form
                onSubmit={submit}
                onChange={() => setUnsaved(true)}
                data-unsaved={unsaved || undefined}
                className="border-t border-ghost p-4"
            >
                {/* No change during a request: the answer would not contain it. */}
                <fieldset disabled={pending} className="flex flex-col gap-5">
                    <input type="hidden" name="id" value={channel.id} />
                    <fieldset>
                        <legend className="mb-2 font-semibold">
                            What should Hellbot post?
                        </legend>
                        <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                            {TOGGLES.map(({ name, label, hint }) => (
                                <label
                                    key={name}
                                    className="flex min-h-11 cursor-pointer items-start gap-3 py-1"
                                >
                                    <input
                                        type="checkbox"
                                        name={name}
                                        defaultChecked={channel[name]}
                                        data-umami-event={`discord-toggle-${name}`}
                                        className="mt-0.5 size-5 shrink-0 accent-primary"
                                    />
                                    <span>
                                        {label}
                                        <span className="block text-small text-text/75">
                                            {hint}
                                        </span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    {/* A connection by another owner can change the stored values, so new values
                    restart these fields. */}
                    <PingAndLabel
                        key={JSON.stringify([
                            channel.label,
                            channel.ping_type,
                            channel.ping_id,
                        ])}
                        channel={channel}
                        ownDiscordId={ownDiscordId}
                        errors={state?.errors}
                    />

                    <div className="flex flex-wrap items-center gap-3 border-t border-ghost pt-4">
                        <p
                            role="status"
                            className={`mb-0! basis-full text-small ${
                                unsaved ? 'text-warning'
                                : state?.data ? 'text-success'
                                : 'text-text/75'
                            }`}
                        >
                            {unsaved ?
                                'Not saved yet. Save first, then you can send a test.'
                            : state?.data?.saved ?
                                'Saved. Hellbot now uses these settings.'
                            : state?.data?.sent ?
                                'Test sent. Look in your channel.'
                            :   `The test goes to this channel only. ${
                                    channel.ping_type === 'user' ? 'It pings you.'
                                    : channel.ping_type ? 'It pings the role you chose.'
                                    : 'Nobody gets a ping.'
                                }`
                            }
                        </p>
                        <Button
                            type="submit"
                            name="intent"
                            value="save"
                            variant={unsaved ? 'solid' : 'outline'}
                            size="touch"
                            disabled={pending}
                            data-umami-event="discord-save"
                        >
                            Save
                        </Button>
                        <Button
                            type="submit"
                            name="intent"
                            value="test"
                            variant="outline"
                            size="touch"
                            disabled={pending || unsaved}
                            data-umami-event="discord-test"
                        >
                            Send a test
                        </Button>
                        <Button
                            type="submit"
                            name="intent"
                            value="remove"
                            variant="quiet"
                            size="touch"
                            className="ml-auto"
                            disabled={pending}
                            data-umami-event="discord-remove"
                        >
                            Stop news in this channel
                        </Button>
                    </div>
                    {alert}
                </fieldset>
            </form>
        </details>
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
