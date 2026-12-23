import { describeFront } from '@/features/galaxy/describeFront.mjs';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';

const mapOf = (campaign, events = []) =>
    computeLiveMapState({
        status: [
            { enemy: 1, points: 45, points_max: 100, status: 'active', ...campaign },
        ],
        events: events.map((e) => ({ enemy: 1, status: 'active', points: 1, ...e })),
    });

describe('describeFront', () => {
    test('a quiet front: the count and the sector', () => {
        expect(describeFront(mapOf({}), 1)).toBe(
            'Cyborgs: 4 of 10 sectors captured, fighting for Horolium System',
        );
    });

    test('a defended front', () => {
        expect(describeFront(mapOf({}, [{ type: 'defend', region: 5 }]), 1)).toBe(
            'Cyborgs: 4 of 10 sectors captured, defending Horolium System',
        );
    });

    test('exactly on a sector border, the attacked sector does not count as captured', () => {
        const label = describeFront(
            mapOf({ points: 40 }, [{ type: 'defend', region: 4 }]),
            1,
        );
        expect(label).toMatch(/^Cyborgs: 3 of 10 sectors captured, defending /);
    });

    test('an assault on the homeworld', () => {
        const map = mapOf({ points: 100 }, [{ type: 'attack', region: 11 }]);
        expect(describeFront(map, 1)).toBe(
            `Cyborgs: 10 of 10 sectors captured, assault on ${map[1][11].region}`,
        );
    });

    test('a defeated faction', () => {
        expect(describeFront(mapOf({ status: 'defeated' }), 1)).toBe('Cyborgs: defeated');
    });

    test('a faction that has not joined, on a past map', () => {
        const map = mapOf({});
        for (const region of Object.values(map[1])) region.status = 'absent';
        expect(describeFront(map, 1)).toBe('Cyborgs: not in the war yet');
    });
});
