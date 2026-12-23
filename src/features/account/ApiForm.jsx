'use client';
import { useActionState, useState } from 'react';
import Form from 'next/form';
import { generateApiKey, deleteApiKey } from '@/features/account/actions.mjs';
import Button from '@/shared/components/Button/Button';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

const MIN_DESCRIPTION_LENGTH = 3;
const MAX_DESCRIPTION_LENGTH = 32;

/**
 * Make a key and show it once.
 *
 * @param {object} props - Component props.
 * @param {string} props.userId - The signed-in user.
 * @param {string[]} props.keyIds - The keys of the user. A new key shows only while it exists.
 * @param {boolean} [props.isFull] - The user has the maximum number of keys.
 */
export function GenerateApiKeyForm({ userId, keyIds, isFull = false }) {
    /** @type {[import('@/features/account/actions.mjs').ApiKeyActionState | null, (formData: FormData) => void, boolean]} */
    const [state, formAction, pending] = useActionState(generateApiKey, null);
    const [descLength, setDescLength] = useState(0);
    const errors = state?.errors;
    const newKey = keyIds.includes(String(state?.data?.id)) ? state?.data?.key : null;
    const general = errors?.general ?? errors?.auth;

    return (
        <>
            {newKey && <NewKey key={newKey} value={newKey} />}
            {general && (
                <p role="alert" className="mb-0! text-danger">
                    {general}
                </p>
            )}
            {isFull ?
                <p className="mb-0!">You have 5 keys, the maximum. Delete one first.</p>
            :   <Form
                    action={formAction}
                    // React empties the field after the action, without a change event.
                    onReset={() => setDescLength(0)}
                    className="w-full"
                >
                    <input type="hidden" name="userId" value={userId} />
                    <label htmlFor="description" className="mb-2 block font-semibold">
                        What is the key for?
                    </label>
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                            type="text"
                            id="description"
                            name="description"
                            placeholder="e.g. Clan website"
                            required
                            minLength={MIN_DESCRIPTION_LENGTH}
                            maxLength={MAX_DESCRIPTION_LENGTH}
                            onChange={(e) => setDescLength(e.target.value.length)}
                            aria-describedby="description-help"
                            aria-invalid={Boolean(errors?.description)}
                            data-umami-event="api-key-name"
                            className="min-h-11 w-full border border-text-muted bg-surface-2 px-3 py-2 text-text placeholder:text-text/75"
                        />
                        <Button
                            type="submit"
                            variant="solid"
                            size="touch"
                            className="shrink-0"
                            disabled={pending}
                            data-umami-event="api-key-create"
                        >
                            {pending ? 'Creating…' : 'Create key'}
                        </Button>
                    </div>
                    <p
                        id="description-help"
                        className={`mt-1 mb-0! text-small ${errors?.description ? 'text-danger' : 'text-text/75'}`}
                    >
                        Use {MIN_DESCRIPTION_LENGTH} to {MAX_DESCRIPTION_LENGTH}{' '}
                        characters ({descLength}/{MAX_DESCRIPTION_LENGTH}).
                    </p>
                </Form>
            }
        </>
    );
}

/** @param {{ value: string }} props - The new key, in plain text. */
function NewKey({ value }) {
    const [copied, setCopied] = useState(/** @type {boolean | null} */ (null));
    // `clipboard` is missing on a page without https, and the browser can refuse.
    const copy = async () => {
        const { error } = await tryCatch(
            (async () => navigator.clipboard.writeText(value))(),
        );
        setCopied(!error);
    };

    return (
        <div className="w-full border border-success p-4">
            <p role="status" className="mb-2!">
                <b className="text-success">Your new key.</b> Copy it now. You cannot see
                it again.
            </p>
            <code className="block bg-surface-3 p-3 font-mono break-all select-all">
                {value}
            </code>
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                    variant="outline"
                    size="touch"
                    onClick={copy}
                    data-umami-event="api-key-copy"
                >
                    Copy key
                </Button>
                {copied !== null && (
                    <span role="status" className="text-small">
                        {copied ? 'Copied.' : 'Select the key and copy it yourself.'}
                    </span>
                )}
            </div>
        </div>
    );
}

/**
 * @param {object} props - Component props.
 * @param {string} props.userId - The signed-in user.
 * @param {string} props.apikeyId - The key to delete.
 * @param {string} props.name - Its name, for the question and for a screen reader.
 */
export function DeleteApiKeyForm({ userId, apikeyId, name }) {
    /** @type {[import('@/features/account/actions.mjs').ApiKeyActionState | null, (formData: FormData) => void, boolean]} */
    const [state, formAction, pending] = useActionState(deleteApiKey, null);

    return (
        <Form
            action={formAction}
            onSubmit={(event) => {
                if (
                    !window.confirm(
                        `Delete the key "${name}"? Programs that use it stop working.`,
                    )
                )
                    event.preventDefault();
            }}
        >
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="apikeyId" value={apikeyId} />
            <Button
                type="submit"
                variant="quiet"
                size="touch"
                disabled={pending}
                aria-label={`Delete ${name}`}
                data-umami-event="api-key-delete"
            >
                Delete
            </Button>
            {state?.errors?.auth && (
                <span role="alert" className="block text-small text-danger">
                    {state.errors.auth}
                </span>
            )}
        </Form>
    );
}
