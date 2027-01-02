// @vitest-environment jsdom
import { globSync, readFileSync } from 'node:fs';
import { render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useMDXComponents } from '../../../../mdx-components.jsx';

vi.mock('@/shared/hooks/useTrack.mjs', () => ({ useTrack: () => () => {} }));

const FENCES = globSync('src/app/docs/**/page.mdx').flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/^```mermaid\n([\s\S]*?)^```/gm)].map(
        ([, source]) => ({ file, source, title: source.match(/accTitle: (.+)/)?.[1] }),
    ),
);

// MDX gives a ```mermaid block to `pre` as a `code` child with this class.
describe('the mermaid blocks of the docs', () => {
    const { pre } = useMDXComponents({});

    it('has blocks to check', () => expect(FENCES.length).toBeGreaterThan(0));

    it.each(FENCES)('$file draws "$title"', async ({ source, title }) => {
        const { container } = render(
            pre({ children: <code className="language-mermaid">{source}</code> }),
        );
        await waitFor(() => expect(container.querySelector('svg')).not.toBeNull(), {
            timeout: 10000,
        });

        expect(container.querySelector('[role="img"]')).toHaveAttribute(
            'aria-label',
            title,
        );
        // The text of the labels, without the style sheet of the drawing.
        container.querySelectorAll('style').forEach((el) => el.remove());
        expect(container.querySelector('svg').textContent).not.toContain('<');
    });
});
