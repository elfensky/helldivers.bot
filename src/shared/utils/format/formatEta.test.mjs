import { formatEtaHours, formatEtaRange } from '@/shared/utils/format/formatEta.mjs';

describe('formatEta', () => {
    test.each([
        [-1, '0m'],
        [0.5, '30m'],
        [1, '1h'],
        [47, '47h'],
        [48, '2d'],
    ])('%s hours reads %s', (hours, text) => {
        expect(formatEtaHours(hours)).toBe(text);
    });

    test('a range writes a shared unit once and a mixed unit twice', () => {
        expect(formatEtaRange(4, 16)).toBe('4-16h');
        expect(formatEtaRange(0.5, 2)).toBe('30m-2h');
    });
});
