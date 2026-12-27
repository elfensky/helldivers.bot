// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusDot from '@/shared/components/StatusDot';
import { useLiveDataContext } from '@/shared/providers/LiveDataContext.mjs';

vi.mock('@/shared/providers/LiveDataContext.mjs', () => ({
    useLiveDataContext: vi.fn(),
}));

/**
 * What a screen reader gets while the connection goes through these states.
 *
 * @param {string[]} states - `status` of the live data, in order.
 * @returns {string[]} The text of the live region after each change of it.
 */
function spoken(states) {
    vi.mocked(useLiveDataContext).mockReturnValue({ status: states[0] });
    const { rerender } = render(<StatusDot />);
    const region = screen.getByRole('status');
    const texts = [];
    const observer = new MutationObserver(() => {});
    observer.observe(region, {
        attributes: true,
        characterData: true,
        childList: true,
        subtree: true,
    });
    for (const status of states.slice(1)) {
        vi.mocked(useLiveDataContext).mockReturnValue({ status });
        rerender(<StatusDot />);
        if (observer.takeRecords().length) texts.push(region.textContent);
    }
    return texts;
}

describe('StatusDot', () => {
    test('is silent while the polls succeed', () => {
        expect(spoken(['polling', 'live', 'polling', 'live'])).toEqual([]);
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
        expect(screen.getByRole('status')).not.toHaveAttribute('aria-label');
    });

    // Each poll of an outage goes to "polling" and back to "offline".
    test('says once that the connection is lost, also in a long outage', () => {
        expect(
            spoken(['live', 'polling', 'offline', 'polling', 'offline', 'polling']),
        ).toEqual(['Connection lost']);
    });

    test('takes the text away when the connection is back', () => {
        expect(spoken(['live', 'offline', 'polling', 'live'])).toEqual([
            'Connection lost',
            '',
        ]);
    });
});
