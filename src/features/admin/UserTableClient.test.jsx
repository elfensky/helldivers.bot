// @vitest-environment jsdom
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/features/admin/actions.mjs', () => ({
    updateUserRole: vi.fn(),
    toggleUserBan: vi.fn(),
}));

import UserTableClient from '@/features/admin/UserTableClient';

const row = { role: 'user', banned: false, accounts: [], _count: { apiKeys: 0 } };
const image = 'https://cdn.discordapp.com/avatars/1/old.png';
const users = [
    {
        ...row,
        id: 'a',
        name: 'Dead Picture',
        email: 'a@example.com',
        avatarUrls: [image],
    },
    { ...row, id: 'b', name: 'No Picture', email: 'b@example.com', avatarUrls: [] },
];

describe('UserTableClient avatars', () => {
    test('shows the initials for a picture that does not load and for no picture', () => {
        render(<UserTableClient users={users} adminCount={1} currentUserId="x" />);
        fireEvent.error(document.querySelector(`img[src="${image}"]`));
        expect(screen.getByText('DP')).toBeInTheDocument();
        expect(screen.getByText('NP')).toBeInTheDocument();
    });
});
