'use client';
import { useActionState } from 'react';
import { updateUserRole, toggleUserBan } from '@/features/admin/actions.mjs';
import Avatar from '@/shared/components/Avatar/Avatar';
import Button from '@/shared/components/Button/Button';
import Card from '@/shared/components/Card';

// The last column stays in view when a phone scrolls the table sideways.
const ACTION_CELL = 'sticky right-0 bg-surface-1 p-3 text-right';

export default function UserTableClient({ users, adminCount, currentUserId }) {
    return (
        <Card title="Users" aside={users.length}>
            <div className="overflow-x-auto">
                <table className="w-full text-body">
                    <thead>
                        <tr className="text-left font-mono text-small text-text/75 uppercase">
                            <th className="p-3 pb-2">User</th>
                            <th className="p-3 pb-2">Providers</th>
                            <th className="p-3 pb-2">Keys</th>
                            <th className="p-3 pb-2">Role</th>
                            <th className={ACTION_CELL}>
                                <span className="sr-only">Actions</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map((u) => (
                            <UserRow
                                key={u.id}
                                user={u}
                                adminCount={adminCount}
                                currentUserId={currentUserId}
                            />
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    );
}

function UserRow({ user, adminCount, currentUserId }) {
    const [, roleAction, rolePending] = useActionState(updateUserRole, null);
    const [, banAction, banPending] = useActionState(toggleUserBan, null);

    const isBanned = user.banned;
    const isSelf = user.id === currentUserId;
    const isLastAdmin = user.role === 'admin' && adminCount === 1;
    const roleDisabled = rolePending || isSelf || isLastAdmin;
    const banDisabled = banPending || isLastAdmin;

    const providers = user.accounts?.map((a) => a.providerId) ?? [];

    // `title` is forwarded to the underlying <button> via Button's {...rest},
    // but Button's JSDoc doesn't declare it — cast so the prop is accepted.
    /** @type {{ title?: string }} */
    const banButtonProps = {
        title: isLastAdmin ? 'Cannot ban the last admin' : undefined,
    };

    return (
        <tr
            className={`border-t border-ghost/30 ${isBanned ? 'opacity-50' : ''} hover:bg-surface-2`}
        >
            <td className="p-3">
                <div className="flex items-center gap-2">
                    <Avatar srcs={user.avatarUrls} name={user.name} size={24} />
                    <div>
                        <div
                            className={`text-small text-text ${isBanned ? 'line-through' : ''}`}
                        >
                            {user.name ?? 'Anonymous'}
                        </div>
                        <div className="text-small text-text/75">{user.email}</div>
                    </div>
                </div>
            </td>
            <td className="p-3">
                <div className="flex gap-1">
                    {providers.map((p) => (
                        <span
                            key={p}
                            className="border border-ghost px-1.5 py-0.5 font-mono text-small text-text/75 capitalize"
                        >
                            {p}
                        </span>
                    ))}
                </div>
            </td>
            <td className="p-3 font-mono text-small text-text/75">
                {user._count.apiKeys}
            </td>
            <td className="p-3">
                <form action={roleAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <select
                        name="newRole"
                        aria-label={`Role of ${user.name ?? user.email}`}
                        data-umami-event="admin-user-role"
                        defaultValue={user.role}
                        onChange={(e) => e.target.form?.requestSubmit()}
                        disabled={roleDisabled}
                        title={
                            isSelf ? 'Cannot change your own role'
                            : isLastAdmin ?
                                'Cannot demote the last admin'
                            :   undefined
                        }
                        className={`bg-surface-2 px-2 py-0.5 font-mono text-small ${
                            roleDisabled ? 'cursor-not-allowed text-text/75' : 'text-text'
                        }`}
                    >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                    </select>
                </form>
            </td>
            <td className={ACTION_CELL}>
                {isSelf ? null : (
                    <form action={banAction}>
                        <input type="hidden" name="userId" value={user.id} />
                        <input
                            type="hidden"
                            name="banned"
                            value={isBanned ? 'false' : 'true'}
                        />
                        <Button
                            type="submit"
                            variant={isBanned ? 'success' : 'danger'}
                            disabled={banDisabled}
                            data-umami-event={
                                isBanned ? 'admin-user-unban' : 'admin-user-ban'
                            }
                            {...banButtonProps}
                        >
                            {isBanned ? 'Unban' : 'Ban'}
                        </Button>
                    </form>
                )}
            </td>
        </tr>
    );
}
