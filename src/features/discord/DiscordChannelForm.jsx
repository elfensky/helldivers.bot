'use client';
import { startTransition, useActionState, useId, useState } from 'react';
import {
    removeDiscordChannel,
    saveDiscordChannel,
    testDiscordChannel,
} from '@/features/discord/actions.mjs';
import { TOGGLES } from '@/features/discord/toggles.mjs';
import Button from '@/shared/components/Button/Button';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

/** @typedef {import('@/features/discord/actions.mjs').DiscordActionState} DiscordActionState */

const ACTIONS = {
    save: saveDiscordChannel,
    test: testDiscordChannel,
    remove: removeDiscordChannel,
};
const FIELD = 'w-full border border-ghost bg-surface-2 px-3 py-2 text-body text-text';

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
                'The page did not get an answer. Check your connection and try again.',
        },
    };
}

/**
 * The settings of one connected channel.
 *
 * @param {object} props - Component props.
 * @param {Record<string, any>} props.channel - Row of `getDiscordChannels`.
 * @param {string | null} props.ownDiscordId - Discord ID of the user, for the choice "me".
 */
export default function DiscordChannelForm({ channel, ownDiscordId }) {
    const [state, dispatch, pending] = useActionState(
        run,
        /** @type {DiscordActionState | null} */ (null),
    );
    const general = state?.errors?.general ?? state?.errors?.auth;
    const alert = general && (
        <p role="alert" className="text-body text-danger">
            {general}
        </p>
    );

    if (state?.removed)
        return alert ? <div className="bg-surface-1 p-4">{alert}</div> : null;

    // Not `<form action>`: React resets the form after an action, also after an error.
    const submit = (event) => {
        event.preventDefault();
        const { submitter } = event.nativeEvent;
        if (
            submitter?.value === 'remove' &&
            !window.confirm('Stop the announcements in this channel?')
        )
            return;
        const formData = new FormData(event.currentTarget, submitter);
        startTransition(() => dispatch(formData));
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-4 bg-surface-1 p-4">
            <input type="hidden" name="id" value={channel.id} />
            {/* The server can store another ping type than the selected one (a pasted
                mention tells its own type), so new stored values restart these fields. */}
            <LabelAndPing
                key={JSON.stringify([channel.label, channel.ping_type, channel.ping_id])}
                channel={channel}
                ownDiscordId={ownDiscordId}
                errors={state?.errors}
            />

            <fieldset>
                <legend className="mb-2 text-body text-text">Announce</legend>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {TOGGLES.map(({ name, label, hint }) => (
                        <label
                            key={name}
                            className="flex cursor-pointer items-start gap-2"
                        >
                            <input
                                type="checkbox"
                                name={name}
                                defaultChecked={channel[name]}
                                data-umami-event={`discord-toggle-${name}`}
                                className="mt-1 accent-primary"
                            />
                            <span className="text-body text-text">
                                {label}
                                <span className="block text-small text-text-muted">
                                    {hint}
                                </span>
                            </span>
                        </label>
                    ))}
                </div>
            </fieldset>

            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="submit"
                    name="intent"
                    value="save"
                    variant="primary"
                    size="lg"
                    disabled={pending}
                    data-umami-event="discord-save"
                >
                    Save
                </Button>
                <Button
                    type="submit"
                    name="intent"
                    value="test"
                    size="lg"
                    disabled={pending}
                    data-umami-event="discord-test"
                >
                    Send test
                </Button>
                <Button
                    type="submit"
                    name="intent"
                    value="remove"
                    variant="danger"
                    size="lg"
                    disabled={pending}
                    data-umami-event="discord-remove"
                >
                    Remove
                </Button>
                {state?.data && (
                    <p role="status" className="text-body text-success">
                        {state.data.saved ? 'Saved.' : 'Test sent with the saved ping.'}
                    </p>
                )}
            </div>
            {alert}
        </form>
    );
}

/**
 * @param {object} props - Component props.
 * @param {Record<string, any>} props.channel - Row of `getDiscordChannels`.
 * @param {string | null} props.ownDiscordId - Discord ID of the user.
 * @param {DiscordActionState['errors']} props.errors - Errors of the last action.
 */
function LabelAndPing({ channel, ownDiscordId, errors }) {
    const id = useId();
    const { label, guild_id, channel_id, ping_type, ping_id } = channel;
    const isMe = ping_type === 'user' && ping_id === ownDiscordId;
    const [choice, setChoice] = useState(isMe ? 'me' : (ping_type ?? 'none'));
    const needsId = choice === 'role' || choice === 'user';

    return (
        <div className="grid items-start gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-label`} className="text-body text-text">
                    Label
                </label>
                <input
                    id={`${id}-label`}
                    type="text"
                    name="label"
                    defaultValue={label}
                    maxLength={80}
                    aria-invalid={Boolean(errors?.label)}
                    aria-describedby={errors?.label ? `${id}-label-error` : undefined}
                    data-umami-event="discord-label"
                    className={FIELD}
                />
                {errors?.label && (
                    <p
                        id={`${id}-label-error`}
                        role="alert"
                        className="text-small text-danger"
                    >
                        {errors.label}
                    </p>
                )}
                <a
                    href={`https://discord.com/channels/${guild_id}/${channel_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-umami-event="discord-open-channel"
                    className="self-start text-small text-primary underline"
                >
                    Open the channel in Discord
                </a>
            </div>

            <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-ping`} className="text-body text-text">
                    Ping
                </label>
                <select
                    id={`${id}-ping`}
                    name="pingChoice"
                    value={choice}
                    onChange={(event) => setChoice(event.target.value)}
                    aria-describedby={`${id}-ping-help`}
                    data-umami-event="discord-ping"
                    className={FIELD}
                >
                    <option value="none">Nobody</option>
                    {ownDiscordId && <option value="me">Me</option>}
                    <option value="role">A role</option>
                    <option value="user">A user</option>
                </select>
                <p id={`${id}-ping-help`} className="text-small text-text-muted">
                    Only when a war is won or lost. Send test uses the saved ping, so save
                    a change first.
                </p>
                {needsId && (
                    <>
                        <label htmlFor={`${id}-value`} className="text-body text-text">
                            ID
                        </label>
                        <input
                            id={`${id}-value`}
                            type="text"
                            name="pingValue"
                            defaultValue={isMe ? '' : (ping_id ?? '')}
                            autoComplete="off"
                            aria-invalid={Boolean(errors?.ping)}
                            aria-describedby={`${id}-value-help`}
                            data-umami-event="discord-ping-id"
                            className={`${FIELD} font-mono`}
                        />
                        <p id={`${id}-value-help`} className="text-small text-text-muted">
                            In Discord, turn on Developer Mode (User Settings {'>'}{' '}
                            Advanced). Then right-click the {choice} and select{' '}
                            {choice === 'role' ?
                                'Copy Role ID. Any role works, also one that members cannot mention.'
                            :   'Copy User ID.'}
                        </p>
                    </>
                )}
                {errors?.ping && (
                    <p role="alert" className="text-small text-danger">
                        {errors.ping}
                    </p>
                )}
            </div>
        </div>
    );
}
