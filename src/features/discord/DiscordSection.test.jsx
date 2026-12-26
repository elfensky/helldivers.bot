// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import DiscordSection from '@/features/discord/DiscordSection';
import {
    getDirectMessages,
    getDiscordChannels,
    removeDiscordChannel,
    stopDirectMessages,
    testDirectMessages,
    testDiscordChannel,
} from '@/features/discord/actions.mjs';
import { buttonClass } from '@/shared/components/Button/Button';

vi.mock('@/features/discord/actions.mjs', () => ({
    getDirectMessages: vi.fn(),
    getDiscordChannels: vi.fn(),
    removeDiscordChannel: vi.fn(),
    saveDirectMessages: vi.fn(),
    saveDiscordChannel: vi.fn(),
    stopDirectMessages: vi.fn(),
    testDirectMessages: vi.fn(),
    testDiscordChannel: vi.fn(),
}));
vi.mock('@/update/warState.mjs', () => ({ readWars: vi.fn() }));

const ROW = {
    channel_id: '323456789012345678',
    war_won: true,
    war_lost: false,
    war_started: false,
    factions: false,
    battles: false,
    sectors: false,
};
const channel = (id) => ({ id, label: `Channel ${id}`, roles: Promise.resolve([]) });
const list = (count) => Array.from({ length: count }, (_, i) => channel(String(i + 1)));

/**
 * What the server renders. `row` is the row of the direct messages, `count` the number of
 * channels, and `channels` replaces the list.
 */
function section(
    { row = null, count = 0, channels = list(count), isAvailable = true } = {},
    props = {},
) {
    vi.mocked(getDirectMessages).mockResolvedValue({ data: { isAvailable, row } });
    vi.mocked(getDiscordChannels).mockResolvedValue({
        data: { channels, ownDiscordId: null },
    });
    return DiscordSection({
        result: undefined,
        connectedId: undefined,
        card: undefined,
        ...props,
    });
}
async function show(data, props) {
    const element = await section(data, props);
    return act(async () => render(element));
}
const names = () =>
    screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent.trim());
const messages = () => within(screen.getByRole('region', { name: 'Direct messages' }));
const servers = () => within(screen.getByRole('region', { name: 'Your servers' }));
const openCards = (container) => container.querySelectorAll('details[open]').length;

/** Names of the links with all classes of a filled yellow button. */
const solid = () =>
    screen
        .queryAllByRole('link')
        .filter((link) =>
            buttonClass('solid', 'touch')
                .split(' ')
                .every((name) => link.classList.contains(name)),
        )
        .map((link) => link.textContent);

/**
 * jsdom has no Tailwind, so this reads the `group-has-…/<group>:` classes itself.
 *
 * @returns {string[]} The utilities that apply now.
 */
const active = (element) =>
    [...element.classList].flatMap((name) => {
        const [, has, group, utility] =
            name.match(/^group-has-(.+)\/(\w+):([^:]+)$/) ?? [];
        if (!has) return [];
        const selector = has.startsWith('data-') ? `[${has}]` : has.slice(1, -1);
        const scope = element.closest(`.group\\/${group}`);
        if (!scope) throw new Error(`${name} has no group`);
        return scope.querySelector(selector) ? [utility] : [];
    });
const isHidden = (element) => {
    for (let node = element; node; node = node.parentElement)
        if (active(node).includes('hidden')) return true;
    return false;
};
/** What is yellow on the screen now, links and buttons. */
const yellow = () =>
    [...document.querySelectorAll('a.bg-primary, button.bg-primary')]
        .filter((node) => !isHidden(node) && !active(node).includes('bg-transparent'))
        .filter((node) => !node.closest('details:not([open])'))
        .map((node) => node.textContent);
const click = (name, section = screen) =>
    act(async () => fireEvent.click(section.getByRole('button', { name })));

describe('DiscordSection', () => {
    beforeEach(() => vi.clearAllMocks());

    test('a new user gets one way to start', async () => {
        await show();
        expect(screen.getByRole('link', { name: 'Add to a server' })).toHaveAttribute(
            'href',
            '/api/discord/connect',
        );
        expect(screen.getByText(/Manage\s+Server/)).toBeInTheDocument();
    });

    test('the channel that was just connected is first and open', async () => {
        const { container } = await show(
            { count: 3 },
            {
                result: 'connected',
                connectedId: '3',
            },
        );
        expect(names()).toEqual(['Channel 3 Just connected', 'Channel 1', 'Channel 2']);
        expect(openCards(container)).toBe(1);
        expect(screen.getByText('Connected.').closest('[role="status"]')).not.toBeNull();
    });

    test('an ID that is not an own channel changes nothing', async () => {
        const { container } = await show(
            { count: 2 },
            {
                result: 'connected',
                connectedId: '99',
            },
        );
        expect(names()).toEqual(['Channel 1', 'Channel 2']);
        expect(openCards(container)).toBe(0);
        expect(screen.queryByText('Connected.')).toBeNull();
    });

    test('says that the limit is reached, in the section of the servers', async () => {
        await show({ count: 10 }, { result: 'limit' });
        expect(servers().getByRole('alert')).toHaveTextContent('You have 10 channels');
    });

    test('the message about the limit goes away when a channel goes away', async () => {
        await show({ count: 9 }, { result: 'limit' });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    test('an unknown result shows no message', async () => {
        await show({ count: 1 }, { result: 'toString' });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    test('with 10 channels the button to add one is gone', async () => {
        await show({ count: 10 });
        expect(screen.queryByRole('link', { name: /Add/ })).toBeNull();
        expect(screen.getByText(/This is the maximum/)).toBeInTheDocument();
    });

    test('warns to keep Hellbot', async () => {
        await show({ count: 2 });
        expect(screen.getByText(/Keep Hellbot in your server/)).toBeInTheDocument();
    });

    test('has two sections with titles, the direct messages first', async () => {
        const { container } = await show({ count: 1 });
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            'War news in Discord',
        );
        expect(
            screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
        ).toEqual(['Direct messages', 'Your servers']);
        expect(
            [...container.querySelectorAll('section[id]')].map(({ id }) => id),
        ).toEqual(['messages', 'servers']);
    });

    test('without the bot token there are only the servers', async () => {
        await show(
            { isAvailable: false, count: 1 },
            { card: 'me', result: 'dm-refused' },
        );
        expect(screen.queryByText('Direct messages')).toBeNull();
        expect(screen.queryByText(/Get a message yourself/)).toBeNull();
        expect(screen.queryByRole('link', { name: 'Send me war news' })).toBeNull();
        expect(screen.queryByRole('alert')).toBeNull();
        expect(servers().getByText('Channel 1')).toBeInTheDocument();
    });

    test('dm-on opens the card with a mark', async () => {
        const { container } = await show({ row: ROW }, { result: 'dm-on' });
        expect(messages().getByText('Direct messages are on.').parentElement).toHaveRole(
            'status',
        );
        expect(
            messages().getByText(/Hellbot just sent you the first one/),
        ).toBeInTheDocument();
        expect(names()).toEqual(['Messages to you Just switched on']);
        expect(openCards(container)).toBe(1);
    });

    // The address keeps the result, also after the player stops the messages.
    test('dm-on without a row says nothing', async () => {
        await show({}, { result: 'dm-on' });
        expect(screen.queryByText('Direct messages are on.')).toBeNull();
        expect(screen.queryByRole('status')).toBeNull();
        expect(solid()).toEqual(['Send me war news']);
    });

    test('dm-refused is an alert in its section', async () => {
        await show({}, { result: 'dm-refused' });
        const alert = messages().getByRole('alert');
        expect(alert).toHaveTextContent(
            'Not switched on. Discord did not let Hellbot send you a message. If you blocked Hellbot, unblock it first. Then try again.',
        );
        expect(alert).toHaveClass('border-warning');
    });

    test.each([
        ['dm-cancelled', messages, 'Cancelled. Nothing changed.'],
        ['cancelled', servers, 'Cancelled. No channel was added.'],
    ])('%s is neutral, in its own section', async (result, section, text) => {
        await show({ count: 1 }, { result });
        const message = section().getByText('Cancelled.').parentElement;
        expect(message).toHaveRole('status');
        expect(message).toHaveTextContent(text);
        expect(message).toHaveClass('border-ghost');
        expect(screen.getAllByText('Cancelled.')).toHaveLength(1);
    });

    test('failed is an alert above both sections', async () => {
        await show({ count: 1 }, { result: 'failed' });
        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(
            'That did not work. Nothing was switched on or connected. Try again in a minute.',
        );
        expect(alert).toHaveClass('border-warning');
        expect(alert.closest('section')).toBeNull();
        expect(
            alert.compareDocumentPosition(
                screen.getByRole('region', { name: 'Direct messages' }),
            ),
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    test('the exit link opens the card, without a mark', async () => {
        const { container } = await show({ row: ROW, count: 1 }, { card: 'me' });
        expect(names()).toEqual(['Messages to you', 'Channel 1']);
        expect(openCards(container)).toBe(1);
        expect(screen.queryByText(/No messages are on/)).toBeNull();
    });

    test('the exit link without a row says where to look', async () => {
        await show({}, { card: 'me' });
        const message = messages().getByText(
            'No messages are on for this account.',
        ).parentElement;
        expect(message).toHaveRole('status');
        expect(message).toHaveTextContent(
            'If Hellbot still messages you, you switched them on with another sign-in. Sign in that way, or remove Hellbot in Discord: User Settings, Connected Apps, helldivers.bot.',
        );
    });

    test.each([
        ['arrays', { result: ['dm-on', 'failed'], connectedId: ['1'], card: ['me'] }],
        ['unknown keys', { result: 'constructor', connectedId: 'x', card: 'all' }],
    ])('%s in the address change nothing', async (_name, props) => {
        const { container } = await show({ row: ROW, count: 1 }, props);
        expect(openCards(container)).toBe(0);
        expect(names()).toEqual(['Messages to you', 'Channel 1']);
        expect(
            container.querySelector('section > p[role], div > p[role="alert"]'),
        ).toBeNull();
    });

    test('with 10 channels the direct messages can still go on', async () => {
        await show({ count: 10 });
        expect(screen.queryByRole('link', { name: /Add/ })).toBeNull();
        expect(
            messages().getByRole('link', { name: 'Send me war news' }),
        ).toHaveAttribute('href', '/api/discord/connect?for=me');
    });

    test.each([
        ['nothing on', { row: null, count: 0 }, {}, ['Send me war news']],
        ['only channels', { row: null, count: 2 }, {}, ['Add another channel']],
        ['both on', { row: ROW, count: 2 }, {}, ['Add another channel']],
        ['only messages', { row: ROW, count: 0 }, {}, []],
        ['exit link, nothing on', { row: null, count: 0 }, { card: 'me' }, []],
        [
            'exit link, only channels',
            { row: null, count: 2 },
            { card: 'me' },
            ['Add another channel'],
        ],
        ['10 channels', { row: null, count: 10 }, {}, []],
    ])('one yellow button at most: %s', async (_name, data, props, names) => {
        await show(data, props);
        expect(solid()).toEqual(names);
    });

    describe('after a click, without a reload', () => {
        const refusal = {
            errors: { general: 'Discord does not let Hellbot message you any more.' },
            removed: true,
        };

        test('an open card takes the yellow, also from the other section', async () => {
            const { container } = await show({ row: ROW, count: 2 }, { card: 'me' });
            expect(yellow()).toEqual([]);
            fireEvent.click(messages().getByRole('checkbox', { name: /^Battles/ }));
            expect(yellow()).toEqual(['Save']);
            container.querySelector('details[open]').open = false;
            expect(yellow()).toEqual(['Add another channel']);
        });

        test('an open channel takes the yellow from the repair', async () => {
            vi.mocked(testDirectMessages).mockResolvedValue(refusal);
            const { container } = await show({ row: ROW, count: 2 }, { card: 'me' });
            await click('Send a test', messages());
            expect(yellow()).toEqual(['Send me war news']);
            container.querySelector('details').open = true;
            expect(yellow()).toEqual([]);
        });

        test.each([
            [0, []],
            [2, ['Add another channel']],
        ])('a stop with %i channels', async (count, names) => {
            vi.spyOn(window, 'confirm').mockReturnValue(true);
            vi.mocked(stopDirectMessages).mockResolvedValue({
                data: { removed: true },
                removed: true,
            });
            await show({ row: ROW, count }, { result: 'dm-on' });
            await click('Stop messages to me');
            expect(yellow()).toEqual(names);
            expect(isHidden(screen.getByText('Direct messages are on.'))).toBe(true);
            expect(isHidden(screen.getByText('Stopped.'))).toBe(false);
        });

        test('a refused test hides only the result of its own section', async () => {
            vi.mocked(testDirectMessages).mockResolvedValue(refusal);
            await show({ row: ROW, count: 10 }, { result: 'limit', card: 'me' });
            await click('Send a test', messages());
            expect(isHidden(screen.getByText('Not connected.'))).toBe(false);
            expect(isHidden(screen.getByText('10 of 10 channels'))).toBe(false);
        });

        test('a removed channel hides nothing of the messages', async () => {
            vi.spyOn(window, 'confirm').mockReturnValue(true);
            vi.mocked(removeDiscordChannel).mockResolvedValue({
                errors: { general: 'Also delete the webhook in Discord' },
                removed: true,
            });
            await show({ row: ROW, count: 1 }, { result: 'dm-refused' });
            await click('Stop news in this channel');
            expect(isHidden(screen.getByText('Not switched on.'))).toBe(false);
            expect(isHidden(screen.getByText('Messages to you'))).toBe(false);
        });

        // Each end of a channel refreshes the page, and the new list has no such channel.
        describe('the end of a channel stays visible over the refresh', () => {
            beforeEach(() => vi.spyOn(window, 'confirm').mockReturnValue(true));

            /** Uses a button of the last channel, then renders what the server sends. */
            async function end(name, count) {
                const { rerender } = await show({ count });
                const card = screen.getByText(`Channel ${count}`).closest('details');
                await click(name, within(card));
                const channels = list(count - 1);
                const element = await section({ channels });
                await act(async () => rerender(element));
                return rerender;
            }

            test.each([
                [
                    'a stop',
                    'Stop news in this channel',
                    removeDiscordChannel,
                    { data: { removed: true }, removed: true },
                    /^Stopped\. Hellbot posts nothing more in Channel 2,/,
                ],
                [
                    'a stop without an answer of Discord',
                    'Stop news in this channel',
                    removeDiscordChannel,
                    { errors: { general: 'Disconnected here.' }, removed: true },
                    'Channel 2: Disconnected here.',
                ],
                [
                    'a test that finds no webhook',
                    'Send a test',
                    testDiscordChannel,
                    { errors: { general: 'No longer exists.' }, removed: true },
                    'Channel 2: No longer exists.',
                ],
            ])('%s', async (_name, button, action, answer, text) => {
                vi.mocked(action).mockResolvedValue(answer);
                await end(button, 2);
                expect(document.activeElement).toHaveTextContent(text);
                expect(names()).toEqual(['Channel 1']);
                expect(isHidden(screen.getByText('1 of 10 channels'))).toBe(false);
                expect(yellow()).toEqual(['Add another channel']);
            });

            test('also for the last channel', async () => {
                vi.mocked(removeDiscordChannel).mockResolvedValue({
                    data: { removed: true },
                    removed: true,
                });
                await end('Stop news in this channel', 1);
                expect(document.activeElement).toHaveTextContent(/^Stopped\./);
                expect(
                    servers().getAllByRole('link', { name: 'Add to a server' }),
                ).toHaveLength(1);
            });

            test('a channel that ended elsewhere leaves nothing', async () => {
                const { rerender } = await show({ count: 2 });
                const element = await section({ channels: list(1) });
                await act(async () => rerender(element));
                expect(names()).toEqual(['Channel 1']);
                expect(screen.queryByText('Stopped.')).toBeNull();
            });

            test('also for a channel that came with a refresh', async () => {
                vi.mocked(removeDiscordChannel).mockResolvedValue({
                    data: { removed: true },
                    removed: true,
                });
                const { rerender } = await show({ count: 1 });
                const more = await section({ channels: list(2) });
                await act(async () => rerender(more));
                const card = screen.getByText('Channel 2').closest('details');
                await click('Stop news in this channel', within(card));
                const less = await section({ channels: list(1) });
                await act(async () => rerender(less));
                expect(document.activeElement).toHaveTextContent(/^Stopped\./);
            });
        });

        test('a change makes the failed connection old', async () => {
            vi.mocked(testDirectMessages).mockResolvedValue(refusal);
            await show({ row: ROW }, { result: 'failed', card: 'me' });
            await click('Send a test', messages());
            expect(isHidden(screen.getByText('That did not work.'))).toBe(true);
            expect(isHidden(screen.getByText('Direct messages are off.'))).toBe(false);
        });
    });
});
