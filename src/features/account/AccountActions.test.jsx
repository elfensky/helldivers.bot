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
import { linkSocial, setGravatarOptIn, unlinkAccount } from '@/auth-client';
import AccountActions from '@/features/account/AccountActions';

describe('AccountActions', () => {
    const user = { id: 'user-123' };
    const providers = [{ id: 'a1', providerId: 'discord' }];
    const props = { user, providers };

    beforeEach(() => {
        vi.mocked(toast.error).mockClear();
        vi.mocked(exportUserData).mockReset();
        vi.mocked(deleteUserAccount).mockReset();
        vi.mocked(linkSocial).mockReset();
        vi.mocked(unlinkAccount).mockReset();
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

    describe('ways to sign in', () => {
        const button = (name) => screen.getByRole('button', { name });
        const TWO = [
            { id: 'a1', providerId: 'discord' },
            { id: 'a2', providerId: 'github' },
        ];

        test('the only way cannot be removed, the others can be added', () => {
            render(<AccountActions {...props} />);
            expect(screen.queryByRole('button', { name: 'Remove Discord' })).toBeNull();
            expect(screen.getByText(/only way to sign in/)).toBeInTheDocument();
            expect(button('Add GitHub')).toBeInTheDocument();
            expect(button('Add Google')).toBeInTheDocument();
        });

        test('asks before it removes one', () => {
            vi.spyOn(window, 'confirm').mockReturnValue(false);
            render(<AccountActions {...props} providers={TWO} />);
            fireEvent.click(button('Remove GitHub'));
            expect(unlinkAccount).not.toHaveBeenCalled();
        });

        // better-auth answers `{ error }`; it does not throw.
        test.each([
            ['an old session', { code: 'SESSION_NOT_FRESH' }, /sign in again/],
            ['another error', { status: 500 }, /Could not remove GitHub/],
        ])('says why it was not removed: %s', async (_name, error, text) => {
            vi.spyOn(window, 'confirm').mockReturnValue(true);
            vi.mocked(unlinkAccount).mockResolvedValue({ error });
            render(<AccountActions {...props} providers={TWO} />);
            fireEvent.click(button('Remove GitHub'));
            expect(await screen.findByRole('alert')).toHaveTextContent(text);
            expect(unlinkAccount).toHaveBeenCalledWith('a2');
        });

        test('says that a service was not added', async () => {
            vi.mocked(linkSocial).mockResolvedValue({ error: { status: 500 } });
            render(<AccountActions {...props} />);
            fireEvent.click(button('Add Google'));
            expect(await screen.findByRole('alert')).toHaveTextContent(
                'Could not add Google',
            );
        });

        test('shows a message after a refused return', () => {
            render(<AccountActions {...props} linkFailed />);
            expect(screen.getByRole('alert')).toHaveTextContent('was not added');
        });
    });

    test('download and deletion name the channels and the direct messages', () => {
        render(<AccountActions {...props} />);
        expect(
            screen.getByText(
                /^One file with .*Discord channels and direct message settings$/,
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/^This removes .*Discord channels and your direct message/),
        ).toHaveTextContent('Hellbot stops posting in the channels and messaging you.');
    });

    test('each control is tracked', () => {
        const { container } = render(<AccountActions {...props} />);
        for (const control of container.querySelectorAll('a, button, input'))
            expect(control.dataset.umamiEvent, control.outerHTML).toMatch(/^profile-/);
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
