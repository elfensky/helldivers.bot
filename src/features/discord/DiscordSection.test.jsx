// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import DiscordSection from '@/features/discord/DiscordSection';
import { getDiscordChannels } from '@/features/discord/actions.mjs';

vi.mock('@/features/discord/actions.mjs', () => ({
    getDiscordChannels: vi.fn(),
    removeDiscordChannel: vi.fn(),
    saveDiscordChannel: vi.fn(),
    testDiscordChannel: vi.fn(),
}));
vi.mock('@/update/warState.mjs', () => ({ readWars: vi.fn() }));

const channel = (id) => ({ id, label: `Channel ${id}`, roles: Promise.resolve([]) });
const list = (count) => Array.from({ length: count }, (_, i) => channel(String(i + 1)));

async function show(channels, props = {}) {
    vi.mocked(getDiscordChannels).mockResolvedValue({
        data: { channels, ownDiscordId: null },
    });
    const section = await DiscordSection({
        result: undefined,
        connectedId: undefined,
        ...props,
    });
    return act(async () => render(section));
}
const names = () =>
    screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent.trim());
const openCards = (container) => container.querySelectorAll('details[open]').length;

describe('DiscordSection', () => {
    beforeEach(() => vi.clearAllMocks());

    test('a new user gets one way to start', async () => {
        await show([]);
        expect(screen.getByRole('link', { name: 'Add to a server' })).toHaveAttribute(
            'href',
            '/api/discord/connect',
        );
        expect(screen.getByText(/Manage\s+Server/)).toBeInTheDocument();
    });

    test('the channel that was just connected is first and open', async () => {
        const { container } = await show(list(3), {
            result: 'connected',
            connectedId: '3',
        });
        expect(names()).toEqual(['Channel 3 Just connected', 'Channel 1', 'Channel 2']);
        expect(openCards(container)).toBe(1);
        expect(screen.getByText('Connected.').closest('[role="status"]')).not.toBeNull();
    });

    test('an ID that is not an own channel changes nothing', async () => {
        const { container } = await show(list(2), {
            result: 'connected',
            connectedId: '99',
        });
        expect(names()).toEqual(['Channel 1', 'Channel 2']);
        expect(openCards(container)).toBe(0);
        expect(screen.queryByText('Connected.')).toBeNull();
    });

    test.each([
        ['cancelled', 1],
        ['limit', 10],
        ['failed', 1],
    ])('says that it %s', async (result, count) => {
        await show(list(count), { result });
        expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    test('the message about the limit goes away when a channel goes away', async () => {
        await show(list(9), { result: 'limit' });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    test('an unknown result shows no message', async () => {
        await show(list(1), { result: 'toString' });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    test('with 10 channels the button to add one is gone', async () => {
        await show(list(10));
        expect(screen.queryByRole('link', { name: /Add/ })).toBeNull();
        expect(screen.getByText(/This is the maximum/)).toBeInTheDocument();
    });

    test.each([0, 2])('warns to keep Hellbot, with %i channels', async (count) => {
        await show(list(count));
        expect(screen.getByText(/Keep Hellbot in your server/)).toBeInTheDocument();
    });
});
