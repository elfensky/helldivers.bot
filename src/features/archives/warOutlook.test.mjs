import { describe, expect, test } from 'vitest';
import { OUTLOOK, warMood, warOutlook } from '@/features/archives/warOutlook.mjs';

const battle = { type: 'defend', region: 4, status: 'success' };
const siege = { type: 'defend', region: 0, status: 'active' };

describe('warMood', () => {
    test.each([
        ['winning', [100, 60, 40], [battle]],
        ['even', [40.5, 38.1, 81.7], [battle]],
        ['losing', [30, 20, 60], [battle]],
        ['siege', [100, 90, 80], [battle, siege]],
        // Factions that are not in the war yet do not count as lost ground.
        ['winning', [70, null, null], [battle]],
        ['even', [null, null, null], []],
        // A siege that is over.
        ['winning', [100, 90, 80], [{ ...siege, status: 'success' }]],
    ])('%s: conquest %j', (mood, conquest, events) => {
        expect(warMood({ conquest, events })).toBe(mood);
    });
});

test('warOutlook gives the same line for the same battles, and other lines later', () => {
    const at = (n) =>
        warOutlook({ conquest: [100, 60, 40], events: Array(n).fill(battle) }, 163);
    expect(at(5)).toBe(at(5));
    expect(new Set(Array.from({ length: 30 }, (_, n) => at(n)))).toEqual(
        new Set(OUTLOOK.winning),
    );
});
