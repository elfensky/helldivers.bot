// @vitest-environment jsdom
import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';

vi.mock('@/shared/components/BottomNav/BottomNav.css', () => ({}));

import BottomNav from '@/shared/components/BottomNav/BottomNav';

describe('BottomNav', () => {
    beforeEach(() => {
        vi.mocked(usePathname).mockReturnValue('/');
    });

    test('renders 4 navigation links', () => {
        render(<BottomNav />);
        const links = screen.getAllByRole('link');
        expect(links).toHaveLength(4);
    });

    test('renders correct labels', () => {
        render(<BottomNav />);
        expect(screen.getByText('Live')).toBeInTheDocument();
        expect(screen.getByText('Archives')).toBeInTheDocument();
        expect(screen.getByText('Docs')).toBeInTheDocument();
    });

    test('home link is active when pathname is "/"', () => {
        vi.mocked(usePathname).mockReturnValue('/');
        render(<BottomNav />);
        const homeLink = screen.getByRole('link', { name: /Live/i });
        expect(homeLink.className).toContain('active');
    });

    test('archives link is active when pathname starts with /archives', () => {
        vi.mocked(usePathname).mockReturnValue('/archives');
        render(<BottomNav />);
        const archivesLink = screen.getByRole('link', { name: /Archives/i });
        expect(archivesLink.className).toContain('active');

        const homeLink = screen.getByRole('link', { name: /Live/i });
        expect(homeLink.className).not.toContain('active');
    });

    test('about link is active when pathname starts with /docs', () => {
        vi.mocked(usePathname).mockReturnValue('/docs');
        render(<BottomNav />);
        const aboutLink = screen.getByRole('link', { name: /Docs/i });
        expect(aboutLink.className).toContain('active');
    });

    test('a screen reader gets the page names, without the symbols or the dot', () => {
        render(<BottomNav />);
        expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
        for (const name of ['Live', 'Archives', 'Stats', 'Docs'])
            expect(screen.getByRole('link', { name })).toBeInTheDocument();
    });

    test('each link has an icon', () => {
        render(<BottomNav />);
        for (const link of screen.getAllByRole('link'))
            expect(link.querySelector('svg')).toBeInTheDocument();
    });

    test('only the link of the current page is marked as current', () => {
        vi.mocked(usePathname).mockReturnValue('/stats');
        render(<BottomNav />);
        expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Stats');
    });

    test('links have correct href attributes', () => {
        render(<BottomNav />);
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
