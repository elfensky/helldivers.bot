// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import ProfileNav from '@/features/account/ProfileNav';

vi.mock('next/navigation', () => ({ usePathname: vi.fn(() => '/profile') }));
vi.mock('next/link', () => ({
    default: ({ prefetch: _, ...props }) => <a {...props} />,
}));
// Like the Umami script in production: it takes the click on `document`, before React.
const opened = vi.fn();
const tracker = (event) => {
    event.preventDefault();
    opened();
};
const links = () => screen.getAllByRole('link').map((a) => a.textContent);

beforeEach(() => document.addEventListener('click', tracker, true));
afterEach(() => {
    document.removeEventListener('click', tracker, true);
    vi.clearAllMocks();
    document.body.replaceChildren();
    cleanup();
});

describe('ProfileNav', () => {
    test('has the order Account, Discord, API keys', () => {
        render(<ProfileNav isAdmin={false} />);
        expect(links()).toEqual(['Account', 'Discord', 'API keys']);
    });

    test('an admin also gets Admin', () => {
        render(<ProfileNav isAdmin />);
        expect(links()).toEqual(['Account', 'Discord', 'API keys', 'Admin']);
    });

    test('marks only the current page', () => {
        vi.mocked(usePathname).mockReturnValue('/profile/discord');
        render(<ProfileNav isAdmin={false} />);
        const current = screen.getAllByRole('link', { current: 'page' });
        expect(current.map((a) => a.textContent)).toEqual(['Discord']);
    });

    const withForm = (unsaved) =>
        render(
            <>
                <a href="/archives">Archives</a>
                <a href="/archives" target="_blank">
                    New tab
                </a>
                <ProfileNav isAdmin={false} />
                <form data-unsaved={unsaved || undefined}>
                    <input aria-label="Name" />
                </form>
            </>,
        );
    const leave = () => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
    };

    test.each(['API keys', 'Archives'])('unsaved changes: %s asks first', (name) => {
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
        withForm(true);
        fireEvent.click(screen.getByRole('link', { name }));
        expect(confirm).toHaveBeenCalledTimes(1);
        expect(opened).not.toHaveBeenCalled();
        expect(leave()).toBe(true);

        confirm.mockReturnValue(true);
        fireEvent.click(screen.getByRole('link', { name }));
        expect(opened).toHaveBeenCalledTimes(1);
        expect(leave(), 'does not ask twice').toBe(false);

        fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'New' } });
        expect(leave(), 'asks again after a new edit').toBe(true);
    });

    test.each([
        ['without changes', false, 'API keys'],
        ['for a new tab', true, 'New tab'],
    ])('does not ask %s', (_name, unsaved, name) => {
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
        withForm(unsaved);
        fireEvent.click(screen.getByRole('link', { name }));
        expect(confirm).not.toHaveBeenCalled();
        expect(opened).toHaveBeenCalledTimes(1);
    });
});
