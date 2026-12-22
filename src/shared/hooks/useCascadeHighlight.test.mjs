// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCascadeHighlight } from '@/shared/hooks/useCascadeHighlight.mjs';

const ev = (id) => ({ type: 'defend', event_id: id });
const cascades = [{ events: [ev(1), ev(2), ev(3)] }];

describe('useCascadeHighlight', () => {
    beforeEach(() => {
        window.location.hash = '';
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        window.location.hash = '';
    });

    it('pinCascade sets highlightedKeys to every event key in the cascade', () => {
        const railRef = { current: null };
        const { result } = renderHook(() => useCascadeHighlight(cascades, railRef));
        expect(result.current.highlightedKeys).toBeNull();
        act(() => {
            result.current.pinCascade(cascades[0]);
        });
        expect([...result.current.highlightedKeys].sort()).toEqual([
            'defend-1',
            'defend-2',
            'defend-3',
        ]);
    });

    it('resolves an existing location.hash on mount', () => {
        window.location.hash = '#defend-2';
        const railRef = { current: null };
        const { result } = renderHook(() => useCascadeHighlight(cascades, railRef));
        expect(result.current.highlightedKeys?.has('defend-2')).toBe(true);
    });

    it('ignores a hash that matches no cascade', () => {
        window.location.hash = '#defend-999';
        const railRef = { current: null };
        const { result } = renderHook(() => useCascadeHighlight(cascades, railRef));
        expect(result.current.highlightedKeys).toBeNull();
    });

    it.each([
        { reduced: false, behavior: 'smooth' },
        { reduced: true, behavior: 'auto' },
    ])(
        'scrolls to the event with behavior $behavior when reduced motion is $reduced',
        ({ reduced, behavior }) => {
            vi.stubGlobal('matchMedia', (query) => ({
                matches: query === '(prefers-reduced-motion: reduce)' && reduced,
            }));
            vi.stubGlobal('requestAnimationFrame', (cb) => cb());
            const rail = document.createElement('div');
            const card = document.createElement('div');
            card.dataset.eventKey = 'defend-1';
            const scrolls = [];
            card.scrollIntoView = (options) => scrolls.push(options);
            rail.append(card);

            const railRef = { current: rail };
            const { result } = renderHook(() => useCascadeHighlight(cascades, railRef));
            act(() => {
                result.current.pinCascade(cascades[0]);
            });

            expect(scrolls).toEqual([{ block: 'start', behavior }]);
        },
    );
});
