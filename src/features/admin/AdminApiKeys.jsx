import { getAllApiKeys, adminRevokeApiKey } from '@/features/admin/actions.mjs';
import { timeSince } from '@/shared/utils/time.mjs';
import Button from '@/shared/components/Button/Button';
import Card from '@/shared/components/Card';

// The last column stays in view when a phone scrolls the table sideways.
const ACTION_CELL = 'sticky right-0 bg-surface-1 p-3 text-right';

export default async function AdminApiKeys() {
    const result = await getAllApiKeys();

    if (result.errors) {
        return <div className="text-body text-danger">Failed to load API keys.</div>;
    }

    const keys = result.data ?? [];

    return (
        <Card title="API keys of all users" aside={keys.length}>
            {keys.length === 0 ?
                <p className="mb-0! p-4 text-small text-text/75">No API keys.</p>
            :   <div className="overflow-x-auto">
                    <table className="w-full text-body">
                        <thead>
                            <tr className="text-left font-mono text-small text-text/75 uppercase">
                                <th className="p-3 pb-2">Key</th>
                                <th className="p-3 pb-2">User</th>
                                <th className="p-3 pb-2">Last used</th>
                                <th className="p-3 pb-2">Created</th>
                                <th className="p-3 pb-2">Status</th>
                                <th className={ACTION_CELL}>
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {keys.map((key) => (
                                <tr
                                    key={key.id}
                                    className="border-t border-ghost/30 hover:bg-surface-2"
                                >
                                    <td className="p-3 font-mono text-small text-text">
                                        ****{key.visible}
                                    </td>
                                    <td className="p-3 text-small text-text/75">
                                        {key.user.email}
                                    </td>
                                    <td className="p-3 text-small text-text/75">
                                        {key.lastUsedAt ?
                                            timeSince(key.lastUsedAt)
                                        :   'never'}
                                    </td>
                                    <td className="p-3 text-small text-text/75">
                                        {timeSince(key.createdAt)}
                                    </td>
                                    <td className="p-3 text-small">
                                        <span
                                            className={`inline-block h-1.5 w-1.5 rounded-full ${
                                                key.enabled ? 'bg-success' : 'bg-danger'
                                            }`}
                                        />{' '}
                                        {key.enabled ? 'Active' : 'Disabled'}
                                    </td>
                                    <td className={ACTION_CELL}>
                                        <form
                                            action={
                                                /** @type {(formData: FormData) => void} */ (
                                                    adminRevokeApiKey
                                                )
                                            }
                                        >
                                            <input
                                                type="hidden"
                                                name="apikeyId"
                                                value={key.id}
                                            />
                                            <Button
                                                type="submit"
                                                variant="danger"
                                                aria-label={`Revoke ****${key.visible}`}
                                                data-umami-event="admin-key-revoke"
                                            >
                                                Revoke
                                            </Button>
                                        </form>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            }
        </Card>
    );
}
