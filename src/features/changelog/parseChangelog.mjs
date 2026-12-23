/** The three kinds of plain note in CHANGELOG.md, in the order that the page shows them. */
export const KINDS = ['New', 'Better', 'Fixed'];

/**
 * @typedef {object} Release
 * @property {string} version - `0.99.3`, or `Unreleased`
 * @property {string | null} date - `2026-12-10`, or null for `Unreleased`
 * @property {string} summary - one sentence about the version, or an empty string
 * @property {{ kind: string, text: string }[]} notes - the plain notes
 */

/**
 * Reads the plain notes of each version from CHANGELOG.md, newest first. The
 * developer notes, from the `<details>` line to the next version, are left out.
 *
 * @param {string} markdown - the text of CHANGELOG.md
 * @returns {Release[]} every version, also the ones without plain notes
 */
export function parseChangelog(markdown) {
    return markdown
        .split(/^## /m)
        .slice(1)
        .map((section) => {
            const [heading, ...body] = section.split('\n');
            const [version, date = null] = heading.trim().split(' - ');
            const plain = body.join('\n').split(/^<details>$/m)[0];
            // A paragraph or a bullet can wrap over more than one line.
            const blocks = plain
                .split(/\n\s*\n|\n(?=- )/)
                .map((block) => block.replace(/\s+/g, ' ').trim())
                .filter(Boolean);
            const notes = blocks.flatMap((block) => {
                const match = block.match(/^- \*\*(New|Better|Fixed):\*\* (.+)$/);
                return match ? [{ kind: match[1], text: match[2] }] : [];
            });
            const summary =
                notes.length ?
                    (blocks.find((block) => !block.startsWith('- ')) ?? '')
                :   '';
            return { version, date, summary, notes };
        });
}
