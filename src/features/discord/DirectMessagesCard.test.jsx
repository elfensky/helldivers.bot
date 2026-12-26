// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DirectMessagesCard from '@/features/discord/DirectMessagesCard';
import {
    saveDirectMessages,
    stopDirectMessages,
    testDirectMessages,
} from '@/features/discord/actions.mjs';
import { buttonClass } from '@/shared/components/Button/Button';

vi.mock('@/features/discord/actions.mjs', () => ({
    saveDirectMessages: vi.fn(),
    stopDirectMessages: vi.fn(),
    testDirectMessages: vi.fn(),
}));

const ROW = {
    channel_id: '323456789012345678',
    war_won: true,
    war_lost: false,
    war_started: false,
    factions: false,
    battles: false,
    sectors: false,
};
const SOLID = buttonClass('solid', 'touch').split(' ');

const view = (props) => (
    <DirectMessagesCard
        row={null}
        hasChannels={false}
        isNew={false}
        isOpen={false}
        isExit={false}
        {...props}
    />
);
const show = (props) => render(view(props));
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const start = () => screen.getByRole('link', { name: 'Send me war news' });

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveDirectMessages).mockResolvedValue({ data: { saved: true } });
    vi.mocked(testDirectMessages).mockResolvedValue({ data: { sent: true } });
    vi.mocked(stopDirectMessages).mockResolvedValue({
        data: { removed: true },
        removed: true,
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
});

describe('DirectMessagesCard', () => {
    test('offers the messages to a new player', () => {
        show();
        expect(screen.getByText('Example')).toBeInTheDocument();
        expect(screen.getByText(/under the name helldivers\.bot/)).toBeInTheDocument();
        expect(start()).toHaveAttribute('href', '/api/discord/connect?for=me');
        expect(start()).toHaveClass(...SOLID);
    });

    test('is one row beside channels', () => {
        show({ hasChannels: true });
        expect(start()).toHaveAttribute('href', '/api/discord/connect?for=me');
        expect(start()).not.toHaveClass('bg-primary');
        expect(screen.queryByText('Example')).toBeNull();
        expect(screen.queryByText(/helldivers\.bot/)).toBeNull();
    });

    test('the exit link that finds nothing has no yellow button', () => {
        show({ isExit: true });
        expect(start()).not.toHaveClass('bg-primary');
    });

    test('shows the card of a player', () => {
        const { container } = show({ row: ROW, isOpen: true });
        expect(
            screen.getByRole('heading', { level: 3, name: 'Messages to you' }),
        ).toBeInTheDocument();
        expect(screen.getByText('Sends: War won.')).toBeInTheDocument();
        expect(
            screen.getAllByRole('checkbox').map(({ name, checked }) => [name, checked]),
        ).toEqual([
            ['war_won', true],
            ['war_lost', false],
            ['war_started', false],
            ['factions', false],
            ['battles', false],
            ['sectors', false],
        ]);
        expect(
            screen.getByText('With everything on, expect about 6 messages a day.'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'If you remove or block Hellbot in Discord, the messages stop and your choices are deleted.',
            ),
        ).toBeInTheDocument();
        const link = screen.getByRole('link', { name: /^Open the conversation/ });
        expect(link).toHaveAttribute(
            'href',
            `https://discord.com/channels/@me/${ROW.channel_id}`,
        );
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        expect(container.querySelector('[data-removed]')).toBeNull();
    });

    test.each([
        ['closed, without a mark', {}, false, false],
        ['open after the exit link', { isOpen: true }, true, false],
        ['open with a mark after the start', { isOpen: true, isNew: true }, true, true],
    ])('the card is %s', (_name, props, open, marked) => {
        const { container } = show({ row: ROW, ...props });
        expect(container.querySelector('details').open).toBe(open);
        expect(Boolean(screen.queryByText('Just switched on'))).toBe(marked);
    });

    test('says that nothing is sent', () => {
        show({ row: { ...ROW, war_won: false } });
        expect(
            screen.getByText('Sends nothing. Choose at least one kind of news.'),
        ).toBeInTheDocument();
    });

    test('saves the choices', async () => {
        show({ row: ROW, isOpen: true });
        fireEvent.click(screen.getByRole('checkbox', { name: /^Battles/ }));
        expect(screen.getByRole('button', { name: 'Save' })).toHaveClass(...SOLID);
        click('Save');
        await screen.findByText('Saved. Hellbot now uses these settings.');
        const form = vi.mocked(saveDirectMessages).mock.calls[0][1];
        expect(Object.fromEntries(form)).toMatchObject({ war_won: 'on', battles: 'on' });
    });

    test('sends a test', async () => {
        show({ row: ROW, isOpen: true });
        click('Send a test');
        await screen.findByText('Test sent. Look in your Discord messages.');
        expect(testDirectMessages).toHaveBeenCalledTimes(1);
    });

    test('asks before it stops', async () => {
        vi.mocked(window.confirm).mockReturnValueOnce(false);
        const { container, rerender } = show({ row: ROW, isOpen: true });
        click('Stop messages to me');
        expect(window.confirm).toHaveBeenCalledWith(
            'Stop the messages? Your choices are deleted.',
        );
        expect(stopDirectMessages).not.toHaveBeenCalled();

        click('Stop messages to me');
        const message = (await screen.findByText('Stopped.')).closest('[role="status"]');
        expect(message).toHaveFocus();
        expect(container.querySelector('[data-removed]')).not.toBeNull();
        expect(container.querySelector('[data-repair]')).toBeNull();
        expect(container.querySelector('details')).toBeNull();
        expect(start()).not.toHaveClass('bg-primary');

        // A save in a channel refreshes the page: the message stays and does not take the focus.
        start().focus();
        rerender(view({ row: null }));
        expect(screen.getByText('Stopped.')).toBeInTheDocument();
        expect(start()).toHaveFocus();
    });

    test('a refused test shows the repair', async () => {
        vi.mocked(testDirectMessages).mockResolvedValue({
            errors: { general: 'Discord does not let Hellbot message you any more.' },
            removed: true,
        });
        const { container } = show({ row: ROW, isOpen: true });
        click('Send a test');
        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent(
            'Direct messages are off. Discord does not let Hellbot message you any more.',
        );
        // The button that had the focus is gone.
        expect(alert).toHaveFocus();
        expect(container.querySelector('[data-repair][data-removed]')).not.toBeNull();
        expect(container.querySelector('details')).toBeNull();
        expect(start()).toHaveClass(...SOLID);
    });

    test('another error keeps the card', async () => {
        vi.mocked(testDirectMessages).mockResolvedValue({
            errors: { general: 'Too many tests. Try again in 9 seconds.' },
        });
        const { container } = show({ row: ROW, isOpen: true });
        click('Send a test');
        expect(await screen.findByRole('alert')).toHaveTextContent('Too many tests');
        expect(container.querySelector('details[open]')).not.toBeNull();
        expect(container.querySelector('[data-removed]')).toBeNull();
    });

    test('each control is tracked', () => {
        const { container } = show({ row: ROW, isOpen: true });
        const events = [...container.querySelectorAll('a, button, summary, input')].map(
            (control) => control.dataset.umamiEvent,
        );
        expect(events).toEqual([
            'discord-dm-toggle',
            'discord-dm-toggle-war_won',
            'discord-dm-toggle-war_lost',
            'discord-dm-toggle-war_started',
            'discord-dm-toggle-factions',
            'discord-dm-toggle-battles',
            'discord-dm-toggle-sectors',
            'discord-dm-open',
            'discord-dm-save',
            'discord-dm-test',
            'discord-dm-stop',
        ]);
    });
});
