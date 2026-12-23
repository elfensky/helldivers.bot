// @vitest-environment jsdom
import { describe, test, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import GalaxyMap from '@/features/galaxy/Map';
import {
    bugPaths,
    cyborgPaths,
    illuminatePaths,
    factionIcons,
    superEarthCircle,
    viewBox,
} from '@/features/galaxy/mapPaths.mjs';
import { pulseDelay, SUPER_EARTH_SLOT } from '@/shared/utils/game/pulseDelays.mjs';

vi.mock('@/features/galaxy/Map.css', () => ({}));

// Build a complete faction state matrix: factions [0,1,2,3] × sectors 0..11.
// Each entry has { status, event } so the sector className is derivable.
function buildMapState(overrides = {}) {
    const empty = (_sector) => ({ status: 'captured', event: '' });
    const matrix = [0, 1, 2, 3].map(() => {
        const sectors = {};
        for (let i = 0; i <= 11; i += 1) sectors[i] = empty(i);
        return sectors;
    });
    // Apply overrides like { '0:1': { status: 'in_progress', event: 'active' } }
    for (const [key, value] of Object.entries(overrides)) {
        const [factionIdx, sector] = key.split(':').map(Number);
        matrix[factionIdx][sector] = value;
    }
    return matrix;
}

describe('Map — root SVG geometry', () => {
    test('renders #map wrapper containing a single SVG with the correct viewBox and aspect-ratio', () => {
        const { container } = render(<GalaxyMap map={buildMapState()} />);
        const wrapper = container.querySelector('#map');
        expect(wrapper).toBeInTheDocument();

        const svg = wrapper.querySelector('svg');
        expect(svg).toBeInTheDocument();
        expect(svg.getAttribute('viewBox')).toBe(viewBox);
        // xMaxYMid meet is load-bearing for the layout described in
        // Map.jsx's leading JSDoc — a change here breaks pin/scroll layouts.
        expect(svg.getAttribute('preserveAspectRatio')).toBe('xMaxYMid meet');
    });

    test('defines the glow-red filter that Map.css uses', () => {
        const { container } = render(<GalaxyMap map={buildMapState()} />);
        expect(container.querySelector('filter#glow-red')).toBeInTheDocument();
    });
});

describe('Map — faction groups', () => {
    test.each([
        ['bugs', 0, bugPaths],
        ['cyborgs', 1, cyborgPaths],
        ['illuminate', 2, illuminatePaths],
    ])('renders <g id="%s"> with one <path> per faction-%s sector', (id, _idx, paths) => {
        const { container } = render(<GalaxyMap map={buildMapState()} />);
        const g = container.querySelector(`g#${id}`);
        expect(g).toBeInTheDocument();
        const pathEls = g.querySelectorAll('path');
        expect(pathEls.length).toBe(paths.length);
    });

    test.each([
        ['bugs', 0, bugPaths],
        ['cyborgs', 1, cyborgPaths],
        ['illuminate', 2, illuminatePaths],
    ])(
        // Wiring check only: `d` is echoed back from the same mapPaths export
        // the component reads, so this catches the component dropping or
        // mis-mapping an attribute, NOT bad geometry. Geometry sanity lives in
        // mapPaths.test.mjs.
        'faction-%s paths are wired to the matching mapPaths id, sector, and d',
        (id, _idx, paths) => {
            const { container } = render(<GalaxyMap map={buildMapState()} />);
            for (const p of paths) {
                const el = container.querySelector(`path#${CSS.escape(p.id)}`);
                expect(el).toBeInTheDocument();
                expect(el.getAttribute('data-name')).toBe(String(p.sector));
                expect(el.getAttribute('data-faction')).toBe(id);
                expect(el.getAttribute('d')).toBe(p.d);
            }
        },
    );

    test('each faction <g> renders the faction icon <image> with mapPaths-supplied geometry', () => {
        const { container } = render(<GalaxyMap map={buildMapState()} />);
        // Three faction icons (index 0,1,2) live inside their <g>; the 4th
        // (super-earth) lives in #superearth.
        ['bugs', 'cyborgs', 'illuminate'].forEach((id, idx) => {
            const g = container.querySelector(`g#${id}`);
            const img = g.querySelector('image');
            expect(img.getAttribute('href')).toBe(factionIcons[idx].href);
            expect(img.getAttribute('x')).toBe(String(factionIcons[idx].x));
            expect(img.getAttribute('y')).toBe(String(factionIcons[idx].y));
        });
    });
});

describe('Map — sector className wiring (state → CSS)', () => {
    test('a sector gets its look name as class, plus "active" while it has an event', () => {
        const map = buildMapState({
            '0:1': { status: 'in_progress', event: 'active' },
            '0:2': { status: 'in_progress', event: 'idle' },
        });
        const { container } = render(<GalaxyMap map={map} />);
        // Sector 1 path id is "0-1".
        const path = container.querySelector('path[id="0-1"]');
        expect(path.getAttribute('class')).toBe('sector contested active');
        const idle = container.querySelector('path[id="0-2"]');
        expect(idle.getAttribute('class')).toBe('sector contested');
    });

    test('sector 11 (homeworld) pulses during an assault and not after it', () => {
        const map = buildMapState({
            '0:11': { status: 'active', event: 'active' },
            '1:11': { status: 'lost', event: 'idle' },
        });
        const { container } = render(<GalaxyMap map={map} />);
        const assaulted = container.querySelector('path[id="0-11"]');
        expect(assaulted.getAttribute('class')).toBe('sector contested active');
        const failed = container.querySelector('path[id="1-11"]');
        expect(failed.getAttribute('class')).toBe('sector lost');
    });

    test('Super Earth keeps its captured colours and pulses while it is attacked', () => {
        const map = buildMapState({
            '3:0': { status: 'active', event: 'active' },
        });
        const { container } = render(<GalaxyMap map={map} />);
        const circle = container.querySelector(
            `circle#${CSS.escape(superEarthCircle.id)}`,
        );
        expect(circle).toBeInTheDocument();
        expect(circle.getAttribute('class')).toBe('sector contested active');
        // Without a fill an SVG shape is black.
        expect(circle.getAttribute('fill')).toBe('rgba(255, 224, 0, 0.33)');
        expect(circle.getAttribute('stroke')).toBe('var(--color-primary)');
        expect(circle.getAttribute('cx')).toBe(String(superEarthCircle.cx));
        expect(circle.getAttribute('cy')).toBe(String(superEarthCircle.cy));
        expect(circle.getAttribute('r')).toBe(String(superEarthCircle.r));
    });

    test('Super Earth <image> uses factionIcons[3]', () => {
        const { container } = render(<GalaxyMap map={buildMapState()} />);
        const superEarthG = container.querySelector('g#superearth');
        const img = superEarthG.querySelector('image');
        expect(img.getAttribute('href')).toBe(factionIcons[3].href);
    });
});

describe('Map — pulse offsets', () => {
    const offsetOf = (container, id) =>
        container.querySelector(`g#${id}`).style.getPropertyValue('--pulse-delay');

    test('each territory has the offset of its own slot, Super Earth included', () => {
        const { container } = render(<GalaxyMap map={buildMapState()} />);
        expect(offsetOf(container, 'bugs')).toBe(`${pulseDelay(0)}s`);
        expect(offsetOf(container, 'cyborgs')).toBe(`${pulseDelay(1)}s`);
        expect(offsetOf(container, 'illuminate')).toBe(`${pulseDelay(2)}s`);
        expect(offsetOf(container, 'superearth')).toBe(
            `${pulseDelay(SUPER_EARTH_SLOT)}s`,
        );
    });

    test('no sector overrides the offset of its territory', () => {
        const { container } = render(<GalaxyMap map={buildMapState()} />);
        const sectors = container.querySelectorAll('.sector');
        expect(sectors).toHaveLength(34);
        for (const sector of sectors) {
            expect(sector.style.getPropertyValue('--pulse-delay')).toBe('');
        }
    });

    test('an event changes no offset', () => {
        const ids = ['bugs', 'cyborgs', 'illuminate', 'superearth'];
        const read = (overrides) => {
            const { container, unmount } = render(
                <GalaxyMap map={buildMapState(overrides)} />,
            );
            const offsets = ids.map((id) => offsetOf(container, id));
            unmount();
            return offsets;
        };
        const active = { status: 'captured', event: 'active' };
        expect(read({ '1:3': active, '3:0': active })).toEqual(read());
    });
});

describe('Map — links and text', () => {
    const links = [
        { cardId: 'frontier-0', label: 'Bugs: 4 of 10 sectors captured' },
        null,
        { cardId: 'attack-2', label: 'The Illuminate: defeated' },
        null,
    ];

    test('without links the map is one picture with a text, and nothing to focus', () => {
        const { container, getByRole } = render(<GalaxyMap map={buildMapState()} />);
        expect(container.querySelector('a')).toBeNull();
        expect(getByRole('img').getAttribute('aria-label')).toBe(
            'Galaxy map. Bugs: defeated. Cyborgs: defeated. The Illuminate: defeated',
        );
    });

    test('a territory with a card is a tracked link, the others are not', () => {
        const { container, getByRole } = render(
            <GalaxyMap map={buildMapState()} links={links} />,
        );
        expect(getByRole('group', { name: 'Galaxy map, current fronts' })).toBeTruthy();
        expect([...container.querySelectorAll('a')].map((a) => a.id)).toEqual([
            'bugs',
            'illuminate',
        ]);
        const bugs = container.querySelector('a#bugs');
        expect(bugs.getAttribute('href')).toBe('#frontier-0');
        expect(bugs.getAttribute('aria-label')).toBe(links[0].label);
        expect(bugs.getAttribute('data-umami-event')).toBe('map-territory-open');
        expect(bugs.getAttribute('data-umami-event-territory')).toBe('bugs');
        expect(container.querySelector('g#cyborgs')).toBeInTheDocument();
    });

    test('focus lights the card like hover does, and blur clears it', () => {
        const { container } = render(
            <>
                <GalaxyMap map={buildMapState()} links={links} />
                <li data-faction-index="0" />
            </>,
        );
        const card = container.querySelector('li');
        fireEvent.focus(container.querySelector('a#bugs'));
        expect(card.classList.contains('card-linked')).toBe(true);
        fireEvent.blur(container.querySelector('a#bugs'));
        expect(card.classList.contains('card-linked')).toBe(false);
    });

    test('a click goes to the card; with a modifier key or without a card the browser decides', () => {
        const { container } = render(
            <>
                <GalaxyMap map={buildMapState()} links={links} />
                <li id="frontier-0" data-faction-index="0" tabIndex={-1} />
            </>,
        );
        const card = container.querySelector('li');
        card.scrollIntoView = vi.fn();
        const bugs = container.querySelector('a#bugs');

        // fireEvent returns false when the handler prevented the default action.
        expect(fireEvent.click(bugs, { metaKey: true })).toBe(true);
        expect(card.scrollIntoView).not.toHaveBeenCalled();
        expect(fireEvent.click(container.querySelector('a#illuminate'))).toBe(true);

        expect(fireEvent.click(bugs)).toBe(false);
        expect(card.scrollIntoView).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(card);
        expect(card.classList.contains('card-linked')).toBe(true);
    });
});
