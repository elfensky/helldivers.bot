import { describe, test, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 'use server' makes a function a Server Action, which is an HTTP endpoint. Only a module that
// checks its caller in each function carries the line. The data layer is called from server code
// only, so it does not carry it.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ALLOWED = [
    'features/account/actions.mjs',
    'features/admin/actions.mjs',
    'features/discord/actions.mjs',
    'features/archives/reseedSeason.mjs',
    // Read-only public numbers for the docs pages; client components call them.
    'app/docs/predict/defend/liveStats.mjs',
];

function sourceFiles(dir, out = []) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (entry.name !== 'generated') sourceFiles(full, out);
        } else if (
            /\.(js|jsx|mjs)$/.test(entry.name) &&
            !/\.(test|spec)\./.test(entry.name)
        )
            out.push(full);
    }
    return out;
}

describe("'use server' placement", () => {
    test('only the action modules that check their caller carry the directive', () => {
        const found = sourceFiles(SRC)
            .filter((file) =>
                /^\s*['"]use server['"];?\s*$/m.test(readFileSync(file, 'utf8')),
            )
            .map((file) => path.relative(SRC, file));
        expect(found.sort()).toEqual([...ALLOWED].sort());
    });
});
