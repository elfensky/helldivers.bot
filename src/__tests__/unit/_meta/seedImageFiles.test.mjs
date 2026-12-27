import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Both images copy the source files of the seed one by one. A module that is missing there
 * fails only when the seed runs, which is after the build and only when its data changed.
 * @param {string} file - Path from the repo root.
 * @param {Set<string>} [seen] - Files found so far.
 * @returns {Set<string>} The file and each module it imports with a relative path.
 */
function importClosure(file, seen = new Set()) {
    if (seen.has(file)) return seen;
    seen.add(file);
    for (const [, target] of readFileSync(file, 'utf8').matchAll(
        /^(?:import|export)\s[^;]*?from\s+'(\.[^']+)'/gm,
    )) {
        const next = path.posix.join(path.posix.dirname(file), target);
        // `prisma generate` writes the client inside the image.
        if (!next.startsWith('src/generated/')) importClosure(next, seen);
    }
    return seen;
}

describe('the images hold each module that the seed imports', () => {
    const modules = [...importClosure('prisma/seed/seed.mjs')].filter((file) =>
        file.startsWith('src/'),
    );

    test('the seed imports the season validator', () => {
        expect(modules).toContain('src/validators/isValidSeason.mjs');
    });

    test.each(['Dockerfile.app', 'Dockerfile.migrate'])('%s', (dockerfile) => {
        const text = readFileSync(dockerfile, 'utf8');
        const missing = modules.filter(
            (file) => !text.includes(`COPY ${file} ./${file}`),
        );
        expect(missing).toEqual([]);
    });
});
