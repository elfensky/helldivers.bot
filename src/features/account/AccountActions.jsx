'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { exportUserData, deleteUserAccount } from '@/features/account/actions.mjs';
import { linkSocial, unlinkAccount, setGravatarOptIn } from '@/auth-client';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import Button from '@/shared/components/Button/Button';
import Card, { CardBody, CardRow } from '@/shared/components/Card';

const PROVIDERS = [
    { id: 'discord', name: 'Discord' },
    { id: 'github', name: 'GitHub' },
    { id: 'google', name: 'Google' },
];

/**
 * The settings of the account: ways to sign in, picture, data and deletion.
 *
 * @param {object} props - Component props.
 * @param {{ id: string, gravatarOptIn?: boolean }} props.user - The signed-in user.
 * @param {{ id: string, providerId: string }[]} props.providers - The linked accounts.
 * @param {boolean} [props.linkFailed] - The visitor is back from a sign-in service that was not added.
 */
export default function AccountActions({ user, providers, linkFailed = false }) {
    return (
        <>
            <SignInMethods providers={providers} linkFailed={linkFailed} />
            <ProfilePicture user={user} />
            <DownloadData userId={user.id} />
            <DeleteAccount userId={user.id} />
        </>
    );
}

function SignInMethods({ providers, linkFailed }) {
    const router = useRouter();
    const [loading, setLoading] = useState(/** @type {string | null} */ (null));
    const [linkError, setLinkError] = useState(
        linkFailed ?
            'This service was not added. It may belong to another account on this site.'
        :   null,
    );

    // better-auth answers `{ error }` instead of throwing; a network failure throws.
    const handleLink = async ({ id, name }) => {
        setLoading(id);
        setLinkError(null);
        const { data, error } = await tryCatch(linkSocial(id));
        // Without an error, the browser now goes to the service.
        if (!error && !data?.error) return;
        setLinkError(`Could not add ${name}. Please try again.`);
        setLoading(null);
    };

    const handleUnlink = async ({ id, name }, accountId) => {
        if (!window.confirm(`Stop using ${name} to sign in?`)) return;
        setLoading(id);
        setLinkError(null);
        const { data, error } = await tryCatch(unlinkAccount(accountId));
        setLoading(null);
        if (error || data?.error) {
            setLinkError(
                data?.error?.code === 'SESSION_NOT_FRESH' ?
                    `For your safety, sign out, sign in again and then remove ${name}.`
                :   `Could not remove ${name}. Please try again.`,
            );
            return;
        }
        router.refresh();
    };

    return (
        <Card title="Ways to sign in">
            {PROVIDERS.map((provider) => {
                const { id, name } = provider;
                const linked = providers.find((p) => p.providerId === id);
                const isOnly = linked && providers.length === 1;
                return (
                    <CardRow
                        key={id}
                        label={name}
                        hint={
                            isOnly ?
                                'In use. It is your only way to sign in, so you cannot remove it.'
                            : linked ?
                                'In use'
                            :   'Not in use'
                        }
                    >
                        {!isOnly && (
                            <Button
                                variant={linked ? 'quiet' : 'outline'}
                                size="touch"
                                onClick={() =>
                                    linked ?
                                        handleUnlink(provider, linked.id)
                                    :   handleLink(provider)
                                }
                                disabled={loading === id}
                                aria-label={`${linked ? 'Remove' : 'Add'} ${name}`}
                                data-umami-event={`profile-${linked ? 'unlink' : 'link'}-${id}`}
                            >
                                {linked ?
                                    loading === id ?
                                        'Removing…'
                                    :   'Remove'
                                : loading === id ?
                                    'Adding…'
                                :   'Add'}
                            </Button>
                        )}
                    </CardRow>
                );
            })}
            {linkError && (
                <p role="alert" className="mb-0! bg-danger-tint px-4 py-3 text-danger">
                    {linkError}
                </p>
            )}
        </Card>
    );
}

function ProfilePicture({ user }) {
    const router = useRouter();
    const [gravatar, setGravatar] = useState(Boolean(user.gravatarOptIn));
    const [saving, setSaving] = useState(false);

    const handleGravatar = async () => {
        const next = !gravatar;
        setSaving(true);
        const { data, error } = await tryCatch(setGravatarOptIn(next));
        setSaving(false);
        if (error || data?.error) {
            toast.error('Could not save the Gravatar choice. Please try again.');
            return;
        }
        setGravatar(next);
        router.refresh();
    };

    return (
        <Card title="Profile picture">
            <CardBody>
                <p className="mb-0!">
                    Your picture comes from the service you last used to sign in. To
                    change it, change it there and sign in here again.
                </p>
                <label className="flex cursor-pointer items-start gap-3">
                    <input
                        type="checkbox"
                        role="switch"
                        checked={gravatar}
                        onChange={handleGravatar}
                        disabled={saving}
                        data-umami-event="profile-gravatar-toggle"
                        className="mt-0.5 size-5 shrink-0 accent-primary"
                    />
                    <span>
                        Use my Gravatar picture
                        <span className="mt-1 block text-small text-text/75">
                            Gravatar is a service that keeps one profile picture for many
                            sites. Our server sends a hash of your email address to
                            Gravatar (Automattic Inc., United States). The EU-U.S. Data
                            Privacy Framework does not cover Gravatar, so EU data
                            protection may not apply there.
                        </span>
                    </span>
                </label>
            </CardBody>
        </Card>
    );
}

function DownloadData({ userId }) {
    const handleExport = async () => {
        const { data: result } = await tryCatch(exportUserData(userId));
        if (!result?.data) {
            toast.error('Could not export account data. Please refresh and try again.');
            return;
        }
        const blob = new Blob([JSON.stringify(result.data, null, 2)], {
            type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `helldivers-bot-data-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Card title="Your data">
            <CardRow
                label="Download my data"
                hint="One file with your account, API keys, Discord channels and direct message settings"
            >
                <Button
                    variant="outline"
                    size="touch"
                    onClick={handleExport}
                    aria-label="Download my data"
                    data-umami-event="profile-export"
                >
                    Download
                </Button>
            </CardRow>
        </Card>
    );
}

function DeleteAccount({ userId }) {
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState(/** @type {string | null} */ (null));

    const handleDelete = async () => {
        if (
            !window.confirm(
                'Permanently delete your account and all data? This cannot be undone.',
            )
        )
            return;
        setDeleting(true);
        setDeleteError(null);
        const fd = new FormData();
        fd.append('userId', userId);
        const { data: result } = await tryCatch(deleteUserAccount(null, fd));
        if (result?.data?.deleted) {
            window.location.href = '/';
            return;
        }
        if (result?.errors) {
            setDeleteError(Object.values(result.errors).flat().join(', '));
        } else {
            toast.error('Could not delete account. Please refresh and try again.');
        }
        setDeleting(false);
    };

    return (
        <Card
            title="Delete account"
            className="border-r-(length:--card-accent-width) border-r-danger"
        >
            <CardBody>
                <p className="mb-0!">
                    This removes your account, your API keys, your Discord channels and
                    your direct message settings. Hellbot stops posting in the channels
                    and messaging you. You cannot undo it.
                </p>
                <Button
                    variant="danger"
                    size="touch"
                    className="bg-danger-tint"
                    onClick={handleDelete}
                    disabled={deleting}
                    data-umami-event="profile-delete-account"
                >
                    {deleting ? 'Deleting…' : 'Delete account'}
                </Button>
                {deleteError && (
                    <p role="alert" className="mb-0! text-danger">
                        {deleteError}
                    </p>
                )}
            </CardBody>
        </Card>
    );
}
