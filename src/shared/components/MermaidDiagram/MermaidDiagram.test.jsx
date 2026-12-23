// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import MermaidDiagram from './MermaidDiagram';
import * as notification from '@/app/docs/notifications/notificationFlowDefinition.mjs';
import { notificationFlowConfig as config } from '@/app/docs/notifications/notificationFlowConfig.mjs';

vi.mock('@/shared/hooks/useTrack.mjs', () => ({ useTrack: () => () => {} }));

// The real mermaid draws here: its SVG structure is what the component depends on.
describe('MermaidDiagram', () => {
    /** @type {HTMLElement} */
    let container;
    const node = (id) => container.querySelector(`.node[data-id="${id}"]`);

    beforeEach(async () => {
        ({ container } = render(
            <MermaidDiagram
                id="test"
                definition={notification.DEFINITION_LR}
                config={config}
            />,
        ));
        await waitFor(() => expect(node('worker')).not.toBeNull(), { timeout: 10000 });
    });

    it('draws labels without visible HTML tags', () => {
        expect(container.querySelector('svg').textContent).not.toContain('<');
    });

    it('makes a node with details a button with its label as the name', () => {
        expect(node('worker')).toHaveAttribute('role', 'button');
        expect(node('worker')).toHaveAttribute(
            'aria-label',
            'Worker Thread polls every ~20s',
        );
    });

    it('names every button, also one with a label of one line', () => {
        for (const el of container.querySelectorAll('.node[role="button"]'))
            expect(el.getAttribute('aria-label'), el.dataset.id).not.toBe('');
    });

    it('opens the details of a clicked node', () => {
        fireEvent.click(node('worker').querySelector('text'));
        expect(container.querySelector('.diagram-detail-panel')).toHaveTextContent(
            config.details.worker.title,
        );
    });

    it('dims the nodes, edges and edge labels outside the selected flow', () => {
        const view = config.views.find((v) => v.key !== 'all');
        fireEvent.click(
            container.querySelector(`[data-umami-event="diagram-test-${view.key}"]`),
        );
        const active = new Set(config.flows[view.key]);

        for (const el of container.querySelectorAll('.node'))
            expect(el.classList.contains('diagram-dimmed'), el.dataset.id).toBe(
                !active.has(el.dataset.id),
            );

        const dimmed = (selector) =>
            Object.fromEntries(
                [...container.querySelectorAll(selector)].map((el) => [
                    el.dataset.id,
                    el.classList.contains('diagram-dimmed'),
                ]),
            );
        const edges = dimmed('.flowchart-link');
        expect(new Set(Object.values(edges))).toEqual(new Set([true, false]));
        const labels = dimmed('.edgeLabel');
        expect(Object.keys(labels).length).toBeGreaterThan(0);
        for (const [id, isDimmed] of Object.entries(labels))
            expect(isDimmed, id).toBe(edges[id]);
    });
});
