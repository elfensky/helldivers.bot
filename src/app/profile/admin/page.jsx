import { requireProfileAdmin } from '@/features/account/requireProfileUser.mjs';
import AdminSection from '@/features/admin/AdminSection';

export const metadata = { title: 'Admin | Helldivers Bot' };

export default async function AdminPage() {
    const user = await requireProfileAdmin();
    return <AdminSection currentUserId={user.id} />;
}
