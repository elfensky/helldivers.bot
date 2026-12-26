// @vitest-environment jsdom
import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';

import HeaderNav from '@/shared/components/Navigation/HeaderNav';

describe('HeaderNav', () => {
    beforeEach(() => {
        vi.mocked(usePathname).mockReturnValue('/');
    });

    test('renders 4 navigation links', () => {
        render(<HeaderNav />);
        const links = screen.getAllByRole('link');
        expect(links).toHaveLength(4);
    });

    test('renders correct labels', () => {
        render(<HeaderNav />);
        expect(screen.getByText('Live')).toBeInTheDocument();
        expect(screen.getByText('Archives')).toBeInTheDocument();
        expect(screen.getByText('Docs')).toBeInTheDocument();
    });

    test('active link has "header-nav-link--active" class on home', () => {
        vi.mocked(usePathname).mockReturnValue('/');
        render(<HeaderNav />);
        const homeLink = screen.getByRole('link', { name: /Live/i });
        expect(homeLink.className).toContain('header-nav-link--active');
    });

    test('archives link has "header-nav-link--active" class when on archives', () => {
        vi.mocked(usePathname).mockReturnValue('/archives');
        render(<HeaderNav />);
        const archivesLink = screen.getByRole('link', { name: /Archives/i });
        expect(archivesLink.className).toContain('header-nav-link--active');

        const homeLink = screen.getByRole('link', { name: /Live/i });
        expect(homeLink.className).not.toContain('header-nav-link--active');
    });

    test('non-active links do not have "header-nav-link--active" class', () => {
        vi.mocked(usePathname).mockReturnValue('/docs');
        render(<HeaderNav />);
        const homeLink = screen.getByRole('link', { name: /Live/i });
        expect(homeLink.className).not.toContain('header-nav-link--active');

        const archivesLink = screen.getByRole('link', { name: /Archives/i });
        expect(archivesLink.className).not.toContain('header-nav-link--active');
    });

    test('names the pages without the dot, and marks the current one', () => {
        vi.mocked(usePathname).mockReturnValue('/');
        render(<HeaderNav />);
        const live = screen.getByRole('link', { name: 'Live' });
        expect(screen.getByRole('link', { current: 'page' })).toBe(live);
    });

    test('links have correct href attributes', () => {
        render(<HeaderNav />);
        expect(screen.getByRole('link', { name: /Live/i })).toHaveAttribute('href', '/');
        expect(screen.getByRole('link', { name: /Archives/i })).toHaveAttribute(
            'href',
            '/archives',
        );
        expect(screen.getByRole('link', { name: /Stats/i })).toHaveAttribute(
            'href',
            '/stats',
        );
        expect(screen.getByRole('link', { name: /Docs/i })).toHaveAttribute(
            'href',
            '/docs',
        );
    });
});
