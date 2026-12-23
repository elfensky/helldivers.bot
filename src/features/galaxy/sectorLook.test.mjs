import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { EVENT_PEAK, sectorLook } from '@/features/galaxy/sectorLook.mjs';

const look = (faction, status, event) =>
    sectorLook({ [faction]: { 4: { status, event } } }, faction, 4);

const YELLOW = 'rgba(255, 224, 0, 0.33)';
const FACTION_FILLS = [
    [0, 'var(--color-faction-bugs-fill)'],
    [1, 'var(--color-faction-cyborgs-fill)'],
    [2, 'var(--color-faction-illuminate-fill)'],
];

describe('sectorLook', () => {
    test.each(['', 'idle'])('captured, event "%s": yellow', (event) => {
        expect(look(0, 'captured', event)).toEqual({
            name: 'captured',
            hasEvent: false,
            fill: YELLOW,
            stroke: 'var(--color-primary)',
        });
    });

    test.each([
        ['lost', ''],
        ['lost', 'idle'],
        ['', ''], // the API sent no row for this faction
    ])('status "%s", event "%s": lost', (status, event) => {
        expect(look(0, status, event)).toEqual({
            name: 'lost',
            hasEvent: false,
            fill: 'rgba(255, 255, 255, 0.06)',
            stroke: 'var(--color-ghost)',
        });
    });

    test('a faction that has not joined: only a dashed outline', () => {
        expect(look(0, 'absent', 'idle')).toEqual({
            name: 'absent',
            hasEvent: false,
            fill: 'rgba(255, 255, 255, 0)',
            stroke: 'var(--color-ghost)',
            dash: '3 9',
        });
    });

    test('an area that is not in the map state looks lost', () => {
        expect(sectorLook([], 0, 4).name).toBe('lost');
    });

    test.each(FACTION_FILLS)(
        'faction %i in progress: faction colour',
        (faction, fill) => {
            expect(look(faction, 'in_progress', '')).toEqual({
                name: 'contested',
                hasEvent: false,
                fill,
                stroke: 'var(--color-primary)',
            });
        },
    );

    test.each(
        FACTION_FILLS.flatMap(([faction, fill]) =>
            [
                ['captured', 'active'],
                ['in_progress', 'active'],
                ['lost', 'active'],
                ['active', 'active'],
            ].map(([status, event]) => [faction, status, event, fill]),
        ),
    )(
        'faction %i, status "%s", event "%s": contested',
        (faction, status, event, fill) => {
            expect(look(faction, status, event)).toMatchObject({
                name: 'contested',
                hasEvent: true,
                fill,
            });
        },
    );

    test('Super Earth keeps its captured colours while it is attacked', () => {
        expect(look(3, 'active', 'active')).toEqual({
            name: 'contested',
            hasEvent: true,
            fill: YELLOW,
            stroke: 'var(--color-primary)',
        });
    });
});

test('EVENT_PEAK equals the red moment of the map-pulse-red animation', () => {
    const css = readFileSync('src/features/galaxy/Map.css', 'utf8');
    const peak = css.match(/@keyframes map-pulse-red[\s\S]*?50% \{([^}]*)\}/)[1];

    expect(peak).toContain(`stroke: ${EVENT_PEAK.stroke};`);
    expect(peak).toContain(`stroke-width: ${EVENT_PEAK.strokeWidth}px;`);
    // --color-danger is #ff0000, so 35% of it is the still picture's fill.
    expect(peak).toContain(
        'fill: color-mix(in srgb, var(--color-danger) 35%, transparent);',
    );
    expect(EVENT_PEAK.fill).toBe('rgba(255, 0, 0, 0.35)');
});
