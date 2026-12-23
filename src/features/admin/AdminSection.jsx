import { Suspense } from 'react';
import SystemOverview from '@/features/admin/SystemOverview';
import DebugTools from '@/features/admin/DebugTools';
import RefreshButton from '@/features/admin/RefreshButton';
import UserTable from '@/features/admin/UserTable';
import AdminApiKeys from '@/features/admin/AdminApiKeys';
import Card from '@/shared/components/Card';

/** The admin tools. `data-wide`: the profile layout gives them the full width. */
export default function AdminSection({ currentUserId }) {
    return (
        <div
            data-wide
            // The text of the tables lines up with the titles of their cards.
            className="flex flex-col gap-6 [&_tr>:first-child]:pl-4 [&_tr>:last-child]:pr-4"
        >
            <div className="flex items-center justify-between gap-3">
                <h1>Admin</h1>
                <RefreshButton />
            </div>
            <Suspense fallback={<SectionSkeleton label="System" />}>
                <SystemOverview />
            </Suspense>
            <Suspense fallback={<SectionSkeleton label="Users" />}>
                <UserTable currentUserId={currentUserId} />
            </Suspense>
            <Suspense fallback={<SectionSkeleton label="API keys of all users" />}>
                <AdminApiKeys />
            </Suspense>
            <DebugTools />
        </div>
    );
}

function SectionSkeleton({ label }) {
    return (
        <Card title={label}>
            <div className="h-20 animate-pulse bg-surface-2 motion-reduce:animate-none" />
        </Card>
    );
}
