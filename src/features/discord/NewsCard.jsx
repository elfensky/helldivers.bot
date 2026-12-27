'use client';
import { startTransition, useActionState, useState } from 'react';
import { TOGGLES } from '@/features/discord/toggles.mjs';
import Button from '@/shared/components/Button/Button';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

/** @typedef {import('@/features/discord/actions.mjs').DiscordActionState} DiscordActionState */
/** @typedef {(state: DiscordActionState | null, formData: FormData) => Promise<DiscordActionState>} NewsAction */

/**
 * @typedef {object} NewsTexts
 * @property {string} question - Legend of the toggles.
 * @property {string} saved - Status after a save.
 * @property {string} sent - Status after a test.
 * @property {string} idle - Status before either.
 * @property {string} stop - Text of the button that stops the news.
 * @property {string} confirm - Question before the news stops.
 */

/**
 * @param {DiscordActionState | null} state - Result of the last action.
 * @returns {string | undefined} The general error, or the one about the sign-in.
 */
export const generalErrorOf = (state) => state?.errors?.general ?? state?.errors?.auth;

/**
 * For the message that replaces a card, when the button that had the focus is gone with it. A
 * user who is in another card by then stays there. Outside the components, so that React calls
 * it only when the message appears.
 *
 * @param {HTMLElement | null} node - The message.
 */
export const focusOnMount = (node) => {
    if (document.activeElement === document.body) node?.focus();
};

/**
 * Holds the state of a card, so that the caller can show its own "removed" view.
 *
 * @param {{ save: NewsAction, test: NewsAction, remove: NewsAction }} actions - The
 *   server action of each button, by its `intent`.
 */
export function useNewsActions(actions) {
    const [unsaved, setUnsaved] = useState(false);
    const [state, dispatch, pending] = useActionState(
        /**
         * @param {DiscordActionState | null} previous - Previous result.
         * @param {FormData} formData - `intent` is the button that was used.
         * @returns {Promise<DiscordActionState>}
         */
        async (previous, formData) => {
            const intent = /** @type {keyof typeof actions} */ (formData.get('intent'));
            // Without this, a lost connection replaces the page with the error page.
            const { data, error } = await tryCatch(actions[intent](previous, formData));
            if (error)
                return {
                    errors: {
                        general:
                            // After a deploy, the server does not know the actions of an old page.
                            'The page did not get an answer. Check your connection and try again. If that does not help, reload the page and make your changes again.',
                    },
                };
            if (data.data?.saved) setUnsaved(false);
            return data;
        },
        /** @type {DiscordActionState | null} */ (null),
    );
    return { state, dispatch, pending, unsaved, setUnsaved };
}

/**
 * A closed card with a summary, and the six toggles and three buttons inside.
 *
 * Umami names start with `event`: `<event>-toggle` on the summary, `<event>-toggle-<name>` on
 * a checkbox, `<event>-save`, `<event>-test`, `<event>-remove`. `names` replaces the name of
 * the summary or of the button that stops the news, when it does not fit.
 *
 * @param {object} props - Component props.
 * @param {ReturnType<typeof useNewsActions>} props.news - Result of `useNewsActions`.
 * @param {Record<string, boolean>} props.row - The six toggles, by column name.
 * @param {import('react').ReactNode} props.title - Title of the card.
 * @param {string} props.summary - What the closed card says.
 * @param {string} [props.mark] - A mark beside the title: 'Just connected' or 'Just switched on'.
 * @param {boolean} [props.isOpen] - The card starts open.
 * @param {import('react').ReactNode} [props.note] - Below the summary. A `data-no-roles`
 *   node turns the bar of the card orange.
 * @param {string} props.event - Start of the Umami names.
 * @param {{ summary?: string, stop?: string }} [props.names] - Umami names that differ.
 * @param {NewsTexts} props.texts - Texts of the card.
 * @param {import('react').ReactNode} [props.children] - Extra fields, between the toggles and
 *   the buttons.
 */
export default function NewsCard({
    news,
    row,
    title,
    summary,
    mark,
    isOpen = false,
    note,
    event,
    names = {},
    texts,
    children,
}) {
    const { state, dispatch, pending, unsaved, setUnsaved } = news;
    const general = generalErrorOf(state);

    // Not `<form action>`: React resets the form after an action, also after an error.
    const submit = (submitEvent) => {
        submitEvent.preventDefault();
        if (pending) return;
        const { submitter } = submitEvent.nativeEvent;
        // Safari does not focus a button at a click, and Enter in a field leaves the focus
        // in a field that is disabled during the request.
        submitter?.focus();
        if (submitter?.value === 'remove' && !window.confirm(texts.confirm)) return;
        const formData = new FormData(submitEvent.currentTarget, submitter);
        startTransition(() => dispatch(formData));
    };

    return (
        <details
            name="discord-channel"
            open={isOpen}
            className="group/channel border border-ghost bg-surface-1"
        >
            <summary
                data-umami-event={names.summary ?? `${event}-toggle`}
                className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_var(--card-accent-width)] hover:bg-surface-2 [&::-webkit-details-marker]:hidden"
            >
                <div className="py-3 pl-4">
                    <h3 className="font-body text-body! font-semibold! break-words normal-case!">
                        {title}{' '}
                        {mark && (
                            <span className="self-start bg-primary px-1.5 text-small whitespace-nowrap text-surface-0">
                                {mark}
                            </span>
                        )}
                    </h3>
                    <span className="block text-small text-text/75">{summary}</span>
                    {unsaved && (
                        <span className="block text-small text-warning">
                            Not saved yet
                        </span>
                    )}
                    {note}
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
                className="flex flex-col gap-5 border-t border-ghost p-4"
            >
                {/* No change during a request: the answer would not contain it. */}
                <fieldset disabled={pending} className="flex flex-col gap-5">
                    <fieldset>
                        <legend className="mb-2 font-semibold">{texts.question}</legend>
                        <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                            {TOGGLES.map(({ name, label, hint }) => (
                                <label
                                    key={name}
                                    className="flex min-h-11 cursor-pointer items-start gap-3 py-1"
                                >
                                    <input
                                        type="checkbox"
                                        name={name}
                                        defaultChecked={row[name]}
                                        data-umami-event={`${event}-toggle-${name}`}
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

                    {children}
                </fieldset>

                {/* `aria-disabled`: a disabled button loses the focus. `submit` blocks a second use. */}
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
                            texts.saved
                        : state?.data?.sent ?
                            texts.sent
                        :   texts.idle}
                    </p>
                    <Button
                        type="submit"
                        name="intent"
                        value="save"
                        variant={unsaved ? 'solid' : 'outline'}
                        size="touch"
                        aria-disabled={pending}
                        data-umami-event={`${event}-save`}
                    >
                        Save
                    </Button>
                    <Button
                        type="submit"
                        name="intent"
                        value="test"
                        variant="outline"
                        size="touch"
                        disabled={unsaved}
                        aria-disabled={pending}
                        data-umami-event={`${event}-test`}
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
                        aria-disabled={pending}
                        data-umami-event={names.stop ?? `${event}-remove`}
                    >
                        {texts.stop}
                    </Button>
                </div>
                {general && (
                    <p role="alert" className="mb-0! text-danger">
                        {general}
                    </p>
                )}
            </form>
        </details>
    );
}
