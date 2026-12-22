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

const base = liveStore();
const store = {
    ...base,
    data: {
        ...base.data,
        events: [makeEvent(), makeEvent({ type: 'defend', enemy: 2 })],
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
            const { left, right } = box('.archives-scrollytelling');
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
