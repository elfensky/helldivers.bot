import ApiDashboard from '@/features/account/ApiDashboard';
import AccountActions from '@/features/account/AccountActions';

export default function AccountSection({ user, avatarUrls, providers, canUnlink }) {
    return (
        <div className="flex flex-col gap-4">
            <h2>Profile</h2>
            <AccountActions
                user={user}
                avatarUrls={avatarUrls}
                providers={providers}
                canUnlink={canUnlink}
            />
            <ApiDashboard user={user} />
        </div>
    );
}
