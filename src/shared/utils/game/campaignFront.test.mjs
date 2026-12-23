import { describe, expect, test } from 'vitest';
import { campaignFront } from '@/shared/utils/game/campaignFront.mjs';

describe('campaignFront', () => {
    test('inside a sector', () => {
        expect(campaignFront(55000, 100000)).toEqual({
            held: 5,
            sector: 6,
            sectorPoints: 5000,
            sectorSize: 10000,
            percent: 50,
        });
    });

    test('exactly on a border, the next sector is the front', () => {
        expect(campaignFront(50000, 100000)).toMatchObject({ held: 5, sector: 6 });
    });

    test('exactly on a border, an attack on the full sector makes it the front', () => {
        const front = campaignFront(50000, 100000, (sector) => sector === 5);
        expect(front).toMatchObject({ held: 4, sector: 5, percent: 100 });
    });

    test('one point past the border, an attack on the sector behind changes nothing', () => {
        const front = campaignFront(50001, 100000, (sector) => sector === 5);
        expect(front).toMatchObject({ held: 5, sector: 6 });
    });

    test('all ten sectors held: sector 11 is the front', () => {
        expect(campaignFront(100000, 100000)).toMatchObject({ held: 10, sector: 11 });
    });

    test('never fewer than zero held sectors', () => {
        expect(campaignFront(0, 100000, () => true)).toMatchObject({
            held: 0,
            sector: 1,
        });
    });

    test('works without points_max', () => {
        expect(campaignFront(0, 0)).toMatchObject({ held: 0, sector: 1, percent: 0 });
    });
});
