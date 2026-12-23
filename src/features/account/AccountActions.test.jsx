// @vitest-environment jsdom
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('sonner', () => ({
    toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('@/features/account/actions', () => ({
    exportUserData: vi.fn(),
    deleteUserAccount: vi.fn(),
}));

vi.mock('@/auth-client', () => ({
    linkSocial: vi.fn(),
    unlinkAccount: vi.fn(),
    setGravatarOptIn: vi.fn(),
}));

import { toast } from 'sonner';
import { exportUserData, deleteUserAccount } from '@/features/account/actions';
import { setGravatarOptIn } from '@/auth-client';
import AccountActions from '@/features/account/AccountActions';

describe('AccountActions', () => {
    const user = { id: 'user-123', name: 'Test User', email: 'test@example.com' };
    const avatarUrls = ['https://example.com/avatar.jpg'];
    const providers = ['discord'];
    const props = { user, avatarUrls, providers };

    beforeEach(() => {
        vi.mocked(toast.error).mockClear();
        vi.mocked(exportUserData).mockReset();
        vi.mocked(deleteUserAccount).mockReset();
        vi.mocked(setGravatarOptIn)
            .mockReset()
            .mockResolvedValue({ data: { status: true } });
    });

    describe('Gravatar switch (privacy notice § 15.7)', () => {
        const gravatarSwitch = () =>
            screen.getByRole('switch', { name: /use my gravatar picture/i });

        test('is off by default and says the email hash goes to Automattic in the US', () => {
            render(<AccountActions {...props} />);
            expect(gravatarSwitch()).not.toBeChecked();
            expect(gravatarSwitch()).toHaveAttribute(
                'data-umami-event',
                'profile-gravatar-toggle',
            );
            expect(
                screen.getByText(/Automattic Inc\., United States/),
            ).toBeInTheDocument();
            expect(screen.getByText(/Data Privacy Framework/)).toBeInTheDocument();
        });

        test('switching it on saves the choice with the user', async () => {
            render(<AccountActions {...props} />);
            fireEvent.click(gravatarSwitch());
            await waitFor(() => expect(gravatarSwitch()).toBeChecked());
            expect(setGravatarOptIn).toHaveBeenCalledWith(true);
        });

        test('switching it off saves the choice at once', async () => {
            render(<AccountActions {...props} user={{ ...user, gravatarOptIn: true }} />);
            expect(gravatarSwitch()).toBeChecked();
            fireEvent.click(gravatarSwitch());
            await waitFor(() => expect(gravatarSwitch()).not.toBeChecked());
            expect(setGravatarOptIn).toHaveBeenCalledWith(false);
        });

        test('a failed save keeps the old state and says so', async () => {
            vi.mocked(setGravatarOptIn).mockResolvedValue({
                error: { status: 500, message: 'boom' },
            });
            render(<AccountActions {...props} />);
            fireEvent.click(gravatarSwitch());
            await waitFor(() => expect(toast.error).toHaveBeenCalled());
            expect(gravatarSwitch()).not.toBeChecked();
        });
    });

    test('renders profile info', () => {
        render(<AccountActions {...props} />);
        expect(screen.getByText('Test User')).toBeInTheDocument();
        expect(screen.getByText('test@example.com')).toBeInTheDocument();
        expect(screen.getByText('discord')).toBeInTheDocument();
    });

    test('renders Download My Data button', () => {
        render(<AccountActions {...props} />);
        expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
    });

    test('renders Delete Account button', () => {
        render(<AccountActions {...props} />);
        expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    });

    test('renders Delete Account button next to Download', () => {
        render(<AccountActions {...props} />);
        const downloadBtn = screen.getByRole('button', { name: /download/i });
        const deleteBtn = screen.getByRole('button', { name: /delete/i });
        expect(downloadBtn.parentElement).toBe(deleteBtn.parentElement);
    });

    test('renders google provider', () => {
        render(<AccountActions {...props} />);
        expect(screen.getByText('google')).toBeInTheDocument();
    });

    test('handleExport shows toast when action returns errors envelope', async () => {
        vi.mocked(exportUserData).mockResolvedValue({
            errors: { auth: 'Not authorized' },
        });
        render(<AccountActions {...props} />);
        fireEvent.click(screen.getByRole('button', { name: /download/i }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
        expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/export/i));
    });

    test('handleDelete shows toast when action returns undefined', async () => {
        vi.mocked(deleteUserAccount).mockResolvedValue(undefined);
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        render(<AccountActions {...props} />);
        fireEvent.click(screen.getByRole('button', { name: /delete/i }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
        expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/delete/i));
    });
});
