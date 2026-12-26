// @vitest-environment jsdom
import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusDot from '@/shared/components/StatusDot';
import { useLiveDataContext } from '@/shared/providers/LiveDataContext.mjs';

vi.mock('@/shared/providers/LiveDataContext.mjs', () => ({
    useLiveDataContext: vi.fn(),
}));

describe('StatusDot', () => {
    // A poll runs every few seconds, and a screen reader reads each change of a status.
    test.each(['live', 'polling'])('says nothing while the state is %s', (status) => {
        vi.mocked(useLiveDataContext).mockReturnValue({ status });
        render(<StatusDot />);
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
        expect(screen.getByRole('status')).not.toHaveAttribute('aria-label');
    });

    test('says that the connection is lost', () => {
        vi.mocked(useLiveDataContext).mockReturnValue({ status: 'offline' });
        render(<StatusDot />);
        expect(screen.getByRole('status')).toHaveTextContent('Connection lost');
    });
});
