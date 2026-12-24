import { describe, test, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A tag of an action can move to other code. A full commit SHA cannot, so each workflow run uses
// the code that was reviewed. GitHub's own actions (actions/*, github/*) are out of scope here;
// Dependabot keeps both kinds up to date.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

function ymlFiles(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) ymlFiles(full, out);
        else if (/\.ya?ml$/.test(name)) out.push(full);
    }
    return out;
}

describe('third-party GitHub Actions', () => {
    test('are pinned to a full commit SHA', () => {
        const unpinned = [];
        for (const file of ymlFiles(path.join(REPO, '.github'))) {
            for (const line of readFileSync(file, 'utf8').split('\n')) {
                const uses = /^\s*-?\s*uses:\s*([^\s#]+)/.exec(line)?.[1];
                if (!uses || uses.startsWith('./')) continue;
                if (/^(actions|github)\//.test(uses)) continue;
                if (!/@[0-9a-f]{40}$/.test(uses))
                    unpinned.push(`${path.relative(REPO, file)}: ${uses}`);
            }
        }
        expect(unpinned).toEqual([]);
    });
});
