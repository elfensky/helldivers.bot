import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// The loader decides before the Umami tracker loads (analytics standard r2.1, row 7 and § 4.1).
const code = readFileSync(
    path.resolve(process.cwd(), 'public/js/analytics-loader.js'),
    'utf8',
);

/**
 * Runs the loader in a bare context and returns the scripts it added to <head>.
 *
 * @param {{ gpc?: boolean, dnt?: string, windowDnt?: string, websiteId?: string }} [browser] - The signals and loader tag to simulate.
 */
function run({ gpc, dnt, windowDnt, websiteId = 'site-1' } = {}) {
    /** @type {{ src?: string, attributes: Record<string, string> }[]} */
    const added = [];
    vm.runInNewContext(code, {
        document: {
            currentScript: { dataset: { websiteId } },
            createElement: () => ({
                attributes: {},
                setAttribute(k, v) {
                    this.attributes[k] = v;
                },
            }),
            head: { appendChild: (el) => added.push(el) },
        },
        navigator: { globalPrivacyControl: gpc, doNotTrack: dnt },
        window: { doNotTrack: windowDnt },
    });
    return added;
}

describe('analytics-loader', () => {
    test.each([
        ['Global Privacy Control', { gpc: true }],
        ['Do Not Track in navigator', { dnt: '1' }],
        ['Do Not Track in window (old Edge and Safari)', { windowDnt: '1' }],
        ['no website id', { websiteId: '' }],
    ])('loads nothing with %s', (_, browser) => {
        expect(run(browser)).toEqual([]);
    });

    test('loads the tracker once, with the attributes the site used before the loader', () => {
        const added = run({ gpc: false, dnt: '0' });
        expect(added).toHaveLength(1);
        expect(added[0].src).toBe('/stats.js');
        expect(added[0].attributes).toEqual({
            'data-website-id': 'site-1',
            'data-performance': 'true',
        });
    });
});
