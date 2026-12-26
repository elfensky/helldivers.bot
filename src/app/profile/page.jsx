import Link from 'next/link';
import db from '@/db/db';
import AccountActions from '@/features/account/AccountActions';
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
    // Without the bot token nothing can be sent, so direct messages are never on.
    const hasBot = Boolean(process.env.AUTH_DISCORD_BOT_TOKEN);

    const { data, error } = await tryCatch(
        Promise.all([
            db.account.findMany({
                where: { userId: user.id },
                select: { id: true, providerId: true },
            }),
            hasBot ? db.discord_dm.count({ where: { user_id: user.id } }) : 0,
            db.discord_webhook.count({ where: { user_id: user.id } }),
            db.ApiKey.count({ where: { userId: user.id } }),
        ]),
    );
    if (error) throw error;
    const [accounts, messages, channels, keys] = data;

    return (
        <div className="flex flex-col gap-6">
            <h1>Account</h1>

            <Card title="War news in Discord">
                {hasBot && (
                    <CardRow
                        label="Direct messages"
                        hint={
                            messages ? 'On' : (
                                'Off. Hellbot can message you when a war is won'
                            )
                        }
                    />
                )}
                <CardRow
                    label="Your servers"
                    hint={
                        channels ?
                            `${channels} ${channels === 1 ? 'channel is' : 'channels are'} connected`
                        :   'No channel is connected'
                    }
                />
                <CardBody>
                    <Link
                        href="/profile/discord"
                        prefetch={false}
                        data-umami-event="profile-open-discord"
                        className={buttonClass('solid', 'touch')}
                    >
                        {messages || channels ? 'Manage' : 'Set up war news'}
                    </Link>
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
