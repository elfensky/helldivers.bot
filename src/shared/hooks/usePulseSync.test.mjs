// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePulseSync } from '@/shared/hooks/usePulseSync.mjs';

// jsdom has no Web Animations, so `getAnimations` is a stub with plain objects.
let animations;

const animation = (animationName, startTime) => ({ animationName, startTime });

function start(added) {
    animations.push(added);
    const event = new Event('animationstart', { bubbles: true });
    document.body.dispatchEvent(
        Object.assign(event, { animationName: added.animationName }),
    );
}

beforeEach(() => {
    animations = [];
    document.getAnimations = () => animations;
});
afterEach(() => {
    delete document.getAnimations;
});

test('pulses of the server HTML get one start moment at mount', () => {
    animations = [animation('map-pulse-red', 120), animation('action-flash', 340)];
    renderHook(() => usePulseSync());
    expect(animations.map((a) => a.startTime)).toEqual([0, 0]);
});

test('a pulse that starts later joins the same cycle', () => {
    renderHook(() => usePulseSync());
    start(animation('map-pulse-red', 5000));
    start(animation('action-flash', 7300));
    expect(animations.map((a) => a.startTime)).toEqual([0, 0]);
});

test('other animations keep their start', () => {
    animations = [animation('spin', 120)];
    renderHook(() => usePulseSync());
    start(animation('toast-enter', 900));
    start(animation('map-pulse-red', 950));
    expect(animations.map((a) => a.startTime)).toEqual([120, 900, 0]);
});

test('stops at unmount', () => {
    const { unmount } = renderHook(() => usePulseSync());
    unmount();
    start(animation('map-pulse-red', 5000));
    expect(animations[0].startTime).toBe(5000);
});

test('a browser without getAnimations keeps its own pulses', () => {
    delete document.getAnimations;
    expect(() => renderHook(() => usePulseSync())).not.toThrow();
});
