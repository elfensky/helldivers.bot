// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import ProfileNav from '@/features/account/ProfileNav';

vi.mock('next/navigation', () => ({ usePathname: vi.fn(() => '/profile') }));
// `onNavigate` runs only inside the Next router, so the stub calls it on a click.
vi.mock('next/link', () => ({
    default: ({ onNavigate, prefetch: _, ...props }) => (
        <a
            {...props}
            onClick={(event) => {
                onNavigate(event);
                if (!event.defaultPrevented) opened(props.href);
                event.preventDefault();
            }}
        />
    ),
}));
const opened = vi.fn();
const links = () => screen.getAllByRole('link').map((a) => a.textContent);

afterEach(() => {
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

    test.each([
        ['stays when the user wants to keep the changes', false, 0],
        ['leaves when the user agrees', true, 1],
    ])('with unsaved changes it %s', (_name, answer, count) => {
        vi.spyOn(window, 'confirm').mockReturnValue(answer);
        render(
            <>
                <ProfileNav isAdmin={false} />
                <form data-unsaved />
            </>,
        );
        fireEvent.click(screen.getByRole('link', { name: 'API keys' }));
        expect(window.confirm).toHaveBeenCalledTimes(1);
        expect(opened).toHaveBeenCalledTimes(count);
    });
});
