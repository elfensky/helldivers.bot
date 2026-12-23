import Link from 'next/link';
import ApiDashboard from '@/features/account/ApiDashboard';
import { requireProfileUser } from '@/features/account/requireProfileUser.mjs';

export const metadata = { title: 'API keys | Helldivers Bot' };

export default async function ApiKeysPage() {
    const user = await requireProfileUser();

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h1>API keys</h1>
                <p className="mt-2 mb-0!">
                    For developers. A key lets your own program read our war data. You do
                    not need one for Discord.{' '}
                    <Link
                        href="/docs/api"
                        prefetch={false}
                        data-umami-event="profile-open-api-docs"
                        className="text-primary underline"
                    >
                        Read the API docs
                    </Link>
                </p>
            </div>
            <ApiDashboard userId={user.id} />
        </div>
    );
}
