import Link from 'next/link';
import db from '@/db/db';
import AccountActions from '@/features/account/AccountActions';
import ConnectLink from '@/features/discord/ConnectLink';
import { requireProfileUser } from '@/features/account/requireProfileUser.mjs';
import { buttonClass } from '@/shared/components/Button/Button';
import Card, { CardBody, CardRow } from '@/shared/components/Card';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

/**
 * The account, with the way to Discord on top.
 *
 * @param {{ searchParams: Promise<{ error?: string | string[] }> }} props - `error` comes from better-auth when a sign-in service was not added.
 */
export default async function AccountPage({ searchParams }) {
    const user = await requireProfileUser();

    const { data, error } = await tryCatch(
        Promise.all([
            db.account.findMany({
                where: { userId: user.id },
                select: { id: true, providerId: true },
            }),
            db.discord_webhook.count({ where: { user_id: user.id } }),
            db.ApiKey.count({ where: { userId: user.id } }),
        ]),
    );
    if (error) throw error;
    const [accounts, channels, keys] = data;

    return (
        <div className="flex flex-col gap-6">
            <h1>Account</h1>

            <Card title="War news in your Discord server">
                <CardBody>
                    <p className="mb-0!">
                        {channels ?
                            `${channels} ${channels === 1 ? 'channel is' : 'channels are'} connected.`
                        :   'Hellbot posts in a channel of your choice when a war is won, and more if you want.'
                        }
                    </p>
                    {channels ?
                        <Link
                            href="/profile/discord"
                            prefetch={false}
                            data-umami-event="profile-open-discord"
                            className={buttonClass('solid', 'touch')}
                        >
                            Manage channels
                        </Link>
                    :   <ConnectLink variant="solid">Add to a server</ConnectLink>}
                </CardBody>
            </Card>

            <Card title="For developers">
                <CardRow label="API keys" hint={`${keys} of 5 in use`}>
                    <Link
                        href="/profile/api-keys"
                        prefetch={false}
                        aria-label="Open API keys"
                        data-umami-event="profile-open-api-keys"
                        className={buttonClass('outline', 'touch')}
                    >
                        Open
                    </Link>
                </CardRow>
            </Card>

            <AccountActions
                user={{ id: user.id, gravatarOptIn: user.gravatarOptIn }}
                providers={accounts}
                linkFailed={Boolean((await searchParams).error)}
            />
        </div>
    );
}
