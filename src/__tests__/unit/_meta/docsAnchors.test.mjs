import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { headingId } from '../../../../mdx-components.jsx';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** The ids of the headings of each docs page, by URL. */
const pages = new Map(
    globSync('src/app/docs/**/page.mdx', { cwd: REPO }).map((file) => {
        const source = readFileSync(path.join(REPO, file), 'utf8');
        const ids = [
            ...source.replace(/```[\s\S]*?```/g, '').matchAll(/^#{2,3} (.+)$/gm),
        ].map(([, title]) => headingId(title.replace(/[`*]/g, '')));
        return [path.dirname(file).replace('src/app', ''), { source, ids }];
    }),
);

describe('links to a section of a docs page', () => {
    it('makes an id from text with code in it', () => {
        expect(headingId(['The ', createElement('code', null, '*_FILE'), ' rule'])).toBe(
            'the-_file-rule',
        );
    });

    it('each link has its heading', () => {
        const links = [...pages].flatMap(([url, { source }]) =>
            [...source.matchAll(/\]\((\/docs[\w/-]*)?#([^)]+)\)/g)].map(
                ([, target = url, id]) => ({ url, target, id }),
            ),
        );
        expect(links.length).toBeGreaterThan(0);
        expect(
            links.filter(({ target, id }) => !pages.get(target)?.ids.includes(id)),
        ).toEqual([]);
    });
});
