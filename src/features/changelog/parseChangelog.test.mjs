import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parseChangelog } from './parseChangelog.mjs';

describe('parseChangelog', () => {
    test('reads the plain notes and leaves the developer notes out', () => {
        const text = `# Changelog

Intro text.

## Unreleased

## 1.1.0 - 2026-01-02

A summary that wraps
over two lines.

- **New:** A page
  that wraps.
- **Fixed:** The \`/x\` address.

<details>
<summary>Technical notes</summary>

- **New:** not for visitors

</details>

## 1.0.0 - 2026-01-01

No change that a visitor sees.
`;
        expect(parseChangelog(text)).toEqual([
            { version: 'Unreleased', date: null, summary: '', notes: [] },
            {
                version: '1.1.0',
                date: '2026-01-02',
                summary: 'A summary that wraps over two lines.',
                notes: [
                    { kind: 'New', text: 'A page that wraps.' },
                    { kind: 'Fixed', text: 'The `/x` address.' },
                ],
            },
            { version: '1.0.0', date: '2026-01-01', summary: '', notes: [] },
        ]);
    });
});

// The /changelog page shows only what has this format, so a note in another
// format would disappear from the page without an error.
describe('CHANGELOG.md', () => {
    const text = readFileSync('CHANGELOG.md', 'utf8');
    const releases = parseChangelog(text);

    test('each version has a number and a date: "## 1.2.3 - 2026-12-31"', () => {
        const wrong = releases.filter(
            ({ version, date }) =>
                version !== 'Unreleased' &&
                !(
                    /^\d+\.\d+\.\d+$/.test(version) &&
                    /^\d{4}-\d\d-\d\d$/.test(date ?? '')
                ),
        );
        expect(wrong.map(({ version }) => version)).toEqual([]);
        expect(releases.length).toBeGreaterThan(280);
    });

    test('each bullet outside the technical notes starts with New, Better or Fixed', () => {
        const plain = text.replace(/^<details>$[\s\S]*?^<\/details>$/gm, '');
        const wrong = plain
            .split('\n')
            .filter((line) => /^\s*[-*] |^###/.test(line))
            .filter((line) => !/^- \*\*(New|Better|Fixed):\*\* \S/.test(line));
        expect(wrong).toEqual([]);
    });
});
