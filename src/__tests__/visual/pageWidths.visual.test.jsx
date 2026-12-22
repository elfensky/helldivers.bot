import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import HomeClient from '@/features/dashboard/HomeClient';
import ArchivesClient from '@/features/archives/ArchivesClient';
import DocsLayout from '@/app/docs/layout';
import LegalPage from '@/app/legal/page';
import Footer from '@/shared/components/Footer/Footer';
import { renderVisual } from './renderVisual.jsx';
import { liveStore, makeEvent } from './fixtures.mjs';

// Measures widths, takes no screenshot: a smaller window takes space from the
// page margin first, and from the content only when the margin is at its minimum.

// Some server-side modules in the import tree read process.env at import time.
vi.hoisted(() => {
    globalThis.process ??= { env: {} };
});
vi.mock('next/navigation', () => ({ usePathname: () => '/docs' }));
vi.mock('@/features/archives/FactionHealthChartLoader', () => ({ default: () => null }));
vi.mock('@/features/archives/PlayersOverTimeChartLoader', () => ({
    default: () => null,
}));
vi.mock('@/shared/components/JsonLd', () => ({ default: () => null }));
vi.mock('@/features/archives/SeasonSelector', () => ({ default: () => null }));
vi.mock('@/features/archives/RefreshSeasonButton', () => ({ default: () => null }));

const WIDTHS = [320, 375, 640, 768, 1023, 1024, 1280, 1440, 1920];
const HEIGHT = 800;
const FULL_CONTENT = 1344; // 84rem
const MIN_MARGIN = 24;
const MIN_LOG = 384; // the longest card title needs 382 px

// Phones on their side: iPhone SE, 14 and 14 Pro Max.
const SIDEWAYS = [
    [667, 375],
    [844, 390],
    [932, 430],
];
const HEADER = 80;
const BOTTOM_BAR = 48; // shown below 768 px
const MIN_LOG_HEIGHT = 200; // two event cards of 81 px, with a date heading

const base = liveStore();
const store = {
    ...base,
    data: {
        ...base.data,
        // One event a day, so the log is long enough to scroll under a pinned map.
        events: Array.from({ length: 12 }, (_, i) =>
            makeEvent({
                type: i % 2 ? 'defend' : 'attack',
                enemy: i % 3,
                start_time: makeEvent().start_time - i * 86400,
                end_time: makeEvent().end_time - i * 86400,
                status: i ? 'success' : 'active',
            }),
        ),
    },
};

const box = (selector) => document.querySelector(selector).getBoundingClientRect();

/** Left and right edge of an element, without its own padding. */
function inner(selector) {
    const el = document.querySelector(selector);
    const { left, right } = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return [left + parseFloat(cs.paddingLeft), right - parseFloat(cs.paddingRight)];
}

const PAGES = {
    home: {
        ui: <HomeClient />,
        content: () => inner('.home-grid'),
        log: () => box('.home-sidebar').width,
    },
    archives: {
        ui: (
            <div className="gutters">
                <ArchivesClient
                    data={store.data}
                    narrativeBeats={[]}
                    seasons={[42]}
                    currentSeason={42}
                />
            </div>
        ),
        content: () => {
            const { left, right } = box('.map-split');
            return [left, right];
        },
        log: () => box('.archives-event-col').width,
    },
    docs: {
        ui: (
            <DocsLayout>
                <p id="docs-text">Text</p>
            </DocsLayout>
        ),
        content: () => {
            const { left, right } = box('#docs-text');
            const twoColumns = matchMedia('(min-width: 1024px)').matches;
            return [twoColumns ? inner('.lg\\:block nav')[0] : left, right];
        },
    },
    legal: { ui: <LegalPage />, text: () => box('[data-testid="visual-root"] h1').width },
};

for (const [name, { ui, content, log, text }] of Object.entries(PAGES)) {
    test(`page widths — ${name}`, async () => {
        const faults = [];
        const { root } = renderVisual(
            <>
                {ui}
                <Footer />
            </>,
            { store },
        );
        await expect.element(root).toBeInTheDocument();
        for (const width of WIDTHS) {
            await page.viewport(width, HEIGHT);
            await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
            const doc = document.documentElement;
            const fault = (what) => faults.push(`${width}: ${what}`);

            if (doc.scrollWidth > doc.clientWidth)
                fault(`page is ${doc.scrollWidth - doc.clientWidth} px too wide`);
            if (text && text() > 768) fault(`text line is ${text()} px wide`);
            if (content) {
                const [left, right] = content();
                const size = Math.round(right - left);
                if (left > MIN_MARGIN + 1 && size < FULL_CONTENT - 1)
                    fault(`margin ${Math.round(left)} px while content has ${size} px`);
                const [footer] = inner('.footer-inner');
                if (Math.abs(footer - left) > 1)
                    fault(
                        `footer starts at ${Math.round(footer)}, page at ${Math.round(left)}`,
                    );
            }
            if (log && width >= 1024 && log() < MIN_LOG)
                fault(`event log has ${Math.round(log())} px`);
        }
        expect(faults).toEqual([]);
    });
}

for (const name of ['home', 'archives']) {
    test(`phone on its side — ${name}`, async () => {
        const faults = [];
        const { root } = renderVisual(PAGES[name].ui, { store });
        await expect.element(root).toBeInTheDocument();
        // The pin button is hidden here, so an unpinned map must stay in view too.
        for (const state of ['pinned', 'unpinned']) {
            const other = state === 'pinned' ? 'Pin map to top' : 'Unpin map';
            document.querySelector(`[aria-label="${other}"]`)?.click();
            for (const [width, height] of SIDEWAYS) {
                await page.viewport(width, height);
                const cards = document.querySelectorAll('[data-event-key]');
                cards[cards.length >> 1].scrollIntoView({ block: 'center' });
                await new Promise((done) =>
                    requestAnimationFrame(() => setTimeout(done)),
                );

                const card = cards[cards.length >> 1].getBoundingClientRect();
                const mapBox = box('.pinned-map');
                const bottom = height - (width < 768 ? BOTTOM_BAR : 0);
                const mapAbove = mapBox.left < card.right && mapBox.right > card.left;
                const free = Math.round(
                    bottom - Math.max(HEADER, mapAbove ? mapBox.bottom : 0),
                );
                if (free < MIN_LOG_HEIGHT)
                    faults.push(
                        `${width}x${height} ${state}: event log has ${free} px of height`,
                    );
                if (mapBox.top < HEADER - 1 || mapBox.bottom > bottom)
                    faults.push(
                        `${width}x${height} ${state}: map from ${Math.round(mapBox.top)} to ${Math.round(mapBox.bottom)} is not fully visible`,
                    );
            }
        }
        expect(faults).toEqual([]);
    });
}
