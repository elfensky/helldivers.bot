import { readFileSync } from 'node:fs';
import { describe, test, expect } from 'vitest';
import {
    eventPulseDelay,
    PULSE_CYCLE_S,
    pulseDelay,
    SUPER_EARTH_SLOT,
} from '@/shared/utils/game/pulseDelays.mjs';

const slots = [0, 1, 2, SUPER_EARTH_SLOT];

describe('pulseDelay', () => {
    test('spaces the four slots evenly across the cycle, negative offsets', () => {
        // Negative: a pulse starts part-way through its cycle, not after a wait.
        expect(slots.map(pulseDelay)).toEqual([-0, -0.375, -0.75, -1.125]);
    });

    test('the cycle has the length of the CSS animation', () => {
        const css = readFileSync('src/app/layout.css', 'utf8');
        const durations = [...css.matchAll(/--duration-pulse-fast:\s*([\d.]+)s;/g)];
        expect(durations.length).toBeGreaterThan(0);
        for (const [, seconds] of durations) expect(Number(seconds)).toBe(PULSE_CYCLE_S);
    });
});

describe('eventPulseDelay', () => {
    test.each([0, 1, 2])('enemy %i: its own slot, on the front and at home', (enemy) => {
        expect(eventPulseDelay({ enemy, region: 1 })).toBe(pulseDelay(enemy));
        expect(eventPulseDelay({ enemy, region: 11 })).toBe(pulseDelay(enemy));
    });

    test.each([0, 1, 2])('enemy %i at Super Earth: the Super Earth slot', (enemy) => {
        expect(eventPulseDelay({ enemy, region: 0 })).toBe(pulseDelay(SUPER_EARTH_SLOT));
    });
});
