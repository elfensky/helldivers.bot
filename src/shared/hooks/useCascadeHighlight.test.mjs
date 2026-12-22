// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCascadeHighlight } from '@/shared/hooks/useCascadeHighlight.mjs';

const ev = (id) => ({ type: 'defend', event_id: id });
const cascades = [{ events: [ev(1), ev(2), ev(3)] }];

let showEvent;
let release;
const mount = () => renderHook(() => useCascadeHighlight(cascades, showEvent, release));

describe('useCascadeHighlight', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        showEvent = vi.fn();
        release = vi.fn();
        window.location.hash = '';
    });
    afterEach(() => {
        vi.useRealTimers();
        window.location.hash = '';
    });

    it('pinCascade highlights every event and shows the last one', () => {
        const { result } = mount();
        expect(result.current.highlightedKeys).toBeNull();
        act(() => {
            result.current.pinCascade(cascades[0]);
        });
        expect([...result.current.highlightedKeys].sort()).toEqual([
            'defend-1',
            'defend-2',
            'defend-3',
        ]);
        expect(showEvent.mock.calls).toEqual([['defend-3']]);
        expect(window.location.hash).toBe('#defend-3');
    });

    it('resolves an existing location.hash on mount and shows that event', () => {
        window.location.hash = '#defend-2';
        const { result } = mount();
        expect(result.current.highlightedKeys?.has('defend-2')).toBe(true);
        expect(showEvent.mock.calls).toEqual([['defend-2']]);
        expect(window.location.hash).toBe('#defend-2');
    });

    it('ignores a hash that matches no cascade', () => {
        window.location.hash = '#defend-999';
        const { result } = mount();
        expect(result.current.highlightedKeys).toBeNull();
        expect(showEvent).not.toHaveBeenCalled();
    });

    describe('release', () => {
        const fire = (...types) =>
            act(() => types.forEach((type) => window.dispatchEvent(new Event(type))));
        const pin = () => {
            const { result } = mount();
            act(() => {
                result.current.pinCascade(cascades[0]);
            });
            return result;
        };
        const afterGrace = () => vi.setSystemTime(Date.now() + 701);

        it.each([
            ['the wheel', ['wheel']],
            ['touch', ['touchmove']],
            ['the keyboard', ['keydown', 'scroll']],
            ['the scrollbar', ['pointerdown', 'scroll']],
        ])('gives the map back when the user scrolls with %s', (_name, types) => {
            const result = pin();
            afterGrace();
            fire(...types);
            expect(release).toHaveBeenCalledTimes(1);
            expect(result.current.highlightedKeys).toBeNull();
        });

        it.each([
            ['the page scrolls without the user', ['scroll']],
            ['the user presses a key and nothing scrolls', ['keydown']],
            ['the user clicks and nothing scrolls', ['pointerdown']],
        ])('keeps the event when %s', (_name, types) => {
            const result = pin();
            afterGrace();
            fire(...types);
            expect(release).not.toHaveBeenCalled();
            expect(result.current.highlightedKeys).not.toBeNull();
        });

        it('keeps the event during the grace window, then releases a drag that began in it', () => {
            const result = pin();
            fire('wheel', 'pointerdown', 'scroll');
            expect(release).not.toHaveBeenCalled();
            expect(result.current.highlightedKeys).not.toBeNull();
            afterGrace();
            fire('scroll');
            expect(release).toHaveBeenCalledTimes(1);
        });
    });
});
