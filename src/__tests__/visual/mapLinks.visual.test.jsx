import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import HomeClient from '@/features/dashboard/HomeClient';
import BottomNav from '@/shared/components/BottomNav/BottomNav';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';
import { renderVisual } from './renderVisual.jsx';
import { liveStore, makeEvent, makeStatRow } from './fixtures.mjs';

// Uses the map links with a real keyboard and mouse in a real layout. Takes no screenshot.

// Some server-side modules in the import tree read process.env at import time.
vi.hoisted(() => {
    globalThis.process ??= { env: {} };
});
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const HEADER = 80;
const SIZES = [
    [320, 568],
    [390, 844],
    [844, 390], // on its side
    [1280, 800],
];

/** A live page: the Illuminate attack Super Earth, and the log is long enough to scroll. */
function store(events = [makeEvent({ type: 'defend', enemy: 2, region: 0 })]) {
    const past = Array.from({ length: 12 }, (_, i) =>
        makeEvent({
            type: i % 2 ? 'defend' : 'attack',
            enemy: i % 3,
            start_time: makeEvent().start_time - (i + 1) * 86400,
            end_time: makeEvent().end_time - (i + 1) * 86400,
            status: 'success',
        }),
    );
    const base = liveStore();
    const data = {
        ...base.data,
        status: [0, 1, 2].map((enemy) => makeStatRow(enemy)),
        events: [...events, ...past],
    };
    return { ...base, data, mapState: computeLiveMapState(data) };
}

const box = (el) => el.getBoundingClientRect();
const settle = async () => {
    let last;
    for (let same = 0; same < 5; same += last === window.scrollY ? 1 : -same) {
        last = window.scrollY;
        await new Promise((done) => setTimeout(done, 20));
    }
};

async function renderPage() {
    const { root } = renderVisual(
        <>
            <HomeClient />
            <BottomNav />
        </>,
        { store: store() },
    );
    await expect.element(root).toBeInTheDocument();
}

/** What covers the card after the page moved, or null. */
function cover(card) {
    const { top, bottom, left, right } = box(card);
    if (top < HEADER - 1) return `header (card top ${top})`;
    if (bottom > window.innerHeight) return `end of the window (card bottom ${bottom})`;
    for (const selector of ['.pinned-map', '.bottom-nav']) {
        const el = box(document.querySelector(selector));
        const apart =
            el.height === 0 ||
            el.bottom <= top + 1 ||
            el.top >= bottom - 1 ||
            el.right <= left ||
            el.left >= right;
        if (!apart)
            return `${selector} (card ${top}-${bottom}, it ${el.top}-${el.bottom})`;
    }
    return null;
}

test('Tab reaches four links with a visible focus, and Enter goes to the card', async () => {
    await page.viewport(1280, 800);
    await renderPage();

    const order = [];
    for (let i = 0; i < 80 && order.length < 4; i++) {
        await userEvent.keyboard('{Tab}');
        const link = document.activeElement.closest('#map a');
        if (!link) continue;
        order.push(link.id);
        // The icon of Super Earth covers its shape, so the link itself has the outline.
        const isSuperEarth = link.id === 'superearth';
        for (const el of isSuperEarth ? [link] : link.querySelectorAll('.sector')) {
            const style = getComputedStyle(el);
            expect(isSuperEarth ? style.outline : style.stroke).toContain(
                'rgb(255, 255, 255)',
            );
        }
        expect(document.querySelectorAll('.card-linked').length).toBeGreaterThan(0);
    }
    expect(order).toEqual(['bugs', 'cyborgs', 'illuminate', 'superearth']);

    await userEvent.keyboard('{Enter}');
    await settle();
    expect(document.activeElement.id).toBe('frontier-2');
    expect(cover(document.activeElement)).toBeNull();
    expect(window.location.hash).toBe('');
});

for (const state of ['unpinned', 'pinned']) {
    test(`the card is not covered — map ${state}`, async () => {
        const faults = [];
        await page.viewport(390, 844);
        await renderPage();
        if (state === 'pinned')
            document.querySelector('[aria-label="Pin map to top"]').click();
        await new Promise((done) => setTimeout(done, 500)); // the pin animation class

        for (const [width, height] of SIZES) {
            await page.viewport(width, height);
            for (const start of [0, document.documentElement.scrollHeight]) {
                // The first and the last card.
                for (const id of ['bugs', 'superearth']) {
                    const link = document.getElementById(id);
                    window.scrollTo(0, start);
                    link.focus({ preventScroll: true });
                    await userEvent.keyboard('{Enter}');
                    await settle();
                    const card = document.activeElement;
                    const where = `${width}x${height} from ${start}, ${link.id}`;
                    if (`#${card.id}` !== link.getAttribute('href'))
                        faults.push(
                            `${where}: focus is on ${card.outerHTML.slice(0, 60)}`,
                        );
                    else if (cover(card)) faults.push(`${where}: ${cover(card)}`);
                }
            }
        }
        expect(faults).toEqual([]);
    }, 120_000);
}

test('a mouse click on a territory goes to the card', async () => {
    await page.viewport(390, 844);
    await renderPage();
    await userEvent.click(document.querySelector('#cyborgs .sector'));
    await settle();
    expect(document.activeElement.id).toBe('frontier-1');
    expect(cover(document.activeElement)).toBeNull();
});
