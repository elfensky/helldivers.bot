import {
    countOutcomes,
    isCapture,
    sortEventsByRecent,
} from '@/shared/utils/game/eventFilters.mjs';

describe('isCapture', () => {
    const won = { type: 'attack', status: 'success', points: 100, points_max: 100 };

    test('is true for a won attack with a full bar, or without bar values', () => {
        expect(isCapture(won)).toBe(true);
        expect(isCapture({ type: 'attack', status: 'success' })).toBe(true);
    });

    test('is false for an attack that HD1 closed as success before its bar was full', () => {
        // Season 159, the attack that ran when Super Earth fell.
        expect(isCapture({ ...won, points: 3949, points_max: 34691 })).toBe(false);
    });

    test('is false for a lost attack and for a defend', () => {
        expect(isCapture({ ...won, status: 'fail' })).toBe(false);
        expect(isCapture({ ...won, type: 'defend' })).toBe(false);
    });
});

describe('sortEventsByRecent', () => {
    test('sorts by start_time descending', () => {
        const events = [
            { id: 1, start_time: 100 },
            { id: 2, start_time: 300 },
            { id: 3, start_time: 200 },
        ];
        expect(sortEventsByRecent(events).map((e) => e.id)).toEqual([2, 3, 1]);
    });

    test('does not mutate input', () => {
        const events = [
            { id: 1, start_time: 100 },
            { id: 2, start_time: 200 },
        ];
        const before = [...events];
        sortEventsByRecent(events);
        expect(events).toEqual(before);
    });
});

describe('countOutcomes', () => {
    test('counts success as wins and fail as losses', () => {
        const events = [{ status: 'success' }, { status: 'success' }, { status: 'fail' }];
        expect(countOutcomes(events)).toEqual({ wins: 2, losses: 1 });
    });

    test('ignores unknown statuses — no off-by-one, no loose matching', () => {
        const events = [
            { status: 'success' },
            { status: 'active' },
            { status: 'won' }, // NOT a valid DB status
            { status: 'lost' }, // NOT a valid DB status
            { status: 'SUCCESS' }, // case-sensitive — should NOT match
            { status: 'fail' },
        ];
        expect(countOutcomes(events)).toEqual({ wins: 1, losses: 1 });
    });

    test('handles empty array', () => {
        expect(countOutcomes([])).toEqual({ wins: 0, losses: 0 });
    });
});
