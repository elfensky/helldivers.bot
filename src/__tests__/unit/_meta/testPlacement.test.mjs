import { describe, test, expect } from 'vitest';
import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Unit tests sit beside the module they test, so the tests for a module are
// always where you would guess. When that drifts, someone checks the obvious
// location, concludes "untested", and writes a duplicate. This asserts the
// invariant mechanically.
//
// Rule — filesystem only, no import parsing:
//
//   src/<dir>/<Base>[.<qualifier>].test.<ext>
//   needs a source file src/<dir>/<Base>.<ext> in the same directory.
//
// The <qualifier> segment names a concern or a named export of the host file
// (StatGrid.StatCard.test.jsx tests StatCard inside StatGrid.jsx); the rule
// ignores it. Escape hatches, all name-based so there is no allowlist to rot:
//
//   *.contract.{test,spec}.*      a contract spanning several modules, placed in
//   *.integration.{test,spec}.*   the directory of the code it covers
//   src/__tests__/unit/_meta/**    tests of the repo itself, not of a module
//   src/__tests__/unit/public/**   tests of public/<path>, mirrored here
//                                  because public/ is served as static files
//   src/__tests__/{smoke,visual}/  separate suites with their own configs
//
// No test may sit in public/: Next serves that folder as is, the image copies
// it whole, and Vitest never runs it there.

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const REPO = path.resolve(SRC, '..');
const TEST_FILE = /\.(test|spec)\.(js|jsx|mjs)$/;
// Any extension in public/: no test runs there, so a .cjs or .ts test would ship unseen.
const PUBLIC_TEST_FILE = /\.(test|spec)\./;

function testFiles(dir, pattern = TEST_FILE, out = []) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) testFiles(full, pattern, out);
        else if (pattern.test(entry.name)) out.push(full);
    }
    return out;
}

// The module name a filename claims: everything before the first dot, so
// `StatGrid.StatCard.test.jsx` claims `StatGrid` and `route.test.mjs` claims
// `route`.
const moduleName = (filename) => filename.split('.')[0];

function hasSibling(dir, base) {
    return (
        existsSync(dir) &&
        readdirSync(dir, { withFileTypes: true }).some(
            (e) => e.isFile() && !TEST_FILE.test(e.name) && moduleName(e.name) === base,
        )
    );
}

/** @returns {string | null} why the test is misplaced, or null when it is fine */
function misplacement(abs) {
    const repoRel = path.relative(REPO, abs).split(path.sep).join('/');
    if (repoRel.startsWith('public/')) {
        return `in public/, which is served and shipped as is; move it to src/__tests__/unit/${path.dirname(repoRel)}/`;
    }
    const rel = path.relative(SRC, abs).split(path.sep).join('/');
    const base = moduleName(path.basename(abs));

    if (rel.startsWith('__tests__/')) {
        const inTests = rel.slice('__tests__/'.length);
        if (/^(smoke|visual|unit\/_meta)\//.test(inTests)) return null;
        const pub = inTests.match(/^unit\/public\/(.+)$/);
        if (pub) {
            const dir = path.join(REPO, 'public', path.dirname(pub[1]));
            return hasSibling(dir, base) ? null : (
                    `needs public/${path.dirname(pub[1])}/${base}.*`
                );
        }
        return 'a unit test outside unit/_meta and unit/public; move it beside its module';
    }

    if (/\.(contract|integration)\.(test|spec)\./.test(path.basename(abs))) return null;
    return hasSibling(path.dirname(abs), base) ? null : (
            `needs src/${path.dirname(rel)}/${base}.* in the same directory`
        );
}

describe('unit tests sit beside the module they test', () => {
    test('every test file under src/ and public/ is co-located or in an allowed folder', () => {
        // Self-check first: a rule that accepts everything would pass the tree
        // check below without guarding anything.
        for (const [rel, expected] of [
            ['src/shared/utils/time.test.mjs', null],
            ['src/features/stats/StatGrid.StatCard.test.jsx', null],
            ['src/features/dashboard/anything.contract.test.mjs', null],
            ['src/features/dashboard/anything.integration.spec.mjs', null],
            [
                'src/features/x.integration.spec.fixtures/orphan.test.mjs',
                'needs src/features/x.integration.spec.fixtures/orphan.*',
            ],
            ['src/__tests__/unit/_meta/anything.test.mjs', null],
            ['src/__tests__/unit/public/workers/cron.test.mjs', null],
            [
                'src/shared/utils/noSuchModule.test.mjs',
                'needs src/shared/utils/noSuchModule.*',
            ],
            ['src/__tests__/unit/shared/utils/time.test.mjs', 'outside unit/_meta'],
            [
                'src/__tests__/unit/public/workers/nope.test.mjs',
                'needs public/workers/nope.*',
            ],
            [
                'public/workers/cron.test.js',
                'move it to src/__tests__/unit/public/workers/',
            ],
        ]) {
            const why = misplacement(path.join(REPO, rel));
            if (expected === null) expect(why, rel).toBeNull();
            else expect(why, rel).toContain(expected);
        }
        // The public/ scan must see tests Vitest would never run.
        expect(PUBLIC_TEST_FILE.test('cron.test.cjs')).toBe(true);

        const offenders = [
            ...testFiles(SRC),
            ...testFiles(path.join(REPO, 'public'), PUBLIC_TEST_FILE),
        ]
            .map((abs) => ({ abs, why: misplacement(abs) }))
            .filter((o) => o.why !== null)
            .map(
                (o) =>
                    `${path.relative(REPO, o.abs).split(path.sep).join('/')}\n    -> ${o.why}`,
            )
            .sort();

        // A bare array diff would not tell you how to fix this, and a
        // meta-test that looks unfixable is a meta-test someone deletes.
        expect(
            offenders,
            offenders.length === 0 ?
                ''
            :   [
                    '',
                    `${offenders.length} test file(s) are misplaced:`,
                    '',
                    ...offenders,
                    '',
                    'Pick one:',
                    '  1. Move the test next to its module: src/x/y.mjs -> src/x/y.test.mjs.',
                    '  2. Name it after its module. A test for a named export of another',
                    '     file uses <HostModule>.<export>.test.* (see',
                    '     src/features/stats/StatGrid.StatCard.test.jsx). Several test files',
                    '     may share one module via <Module>.<concern>.test.*.',
                    '  3. If it has no single module, use an escape hatch:',
                    '     *.contract.{test,spec}.* or *.integration.{test,spec}.* in the directory it covers;',
                    '     src/__tests__/unit/_meta/** for tests of the repo itself;',
                    '     src/__tests__/unit/public/<path> for a module in public/<path>.',
                    '',
                ].join('\n'),
        ).toEqual([]);
    });
});
