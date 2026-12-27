// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import DiscordChannelForm from '@/features/discord/DiscordChannelForm';
import {
    removeDiscordChannel,
    saveDiscordChannel,
    testDiscordChannel,
} from '@/features/discord/actions.mjs';

vi.mock('@/features/discord/actions.mjs', () => ({
    removeDiscordChannel: vi.fn(),
    saveDiscordChannel: vi.fn(),
    testDiscordChannel: vi.fn(),
}));

const OWN = '111111111111111111';
const ROLE = '222222222222222222';
const CHANNEL = {
    id: '123456789012345678',
    guild_id: '223456789012345678',
    channel_id: '323456789012345678',
    label: 'War room',
    ping_type: null,
    ping_id: null,
    war_won: true,
    war_lost: false,
    war_started: false,
    factions: false,
    battles: true,
    sectors: false,
    roles: [
        { id: ROLE, name: 'Mods' },
        { id: '333333333333333333', name: 'Recruit' },
    ],
};

/** Shows the open card; `roles` arrives like the answer of Discord. */
const show = ({ roles = CHANNEL.roles, ...channel } = {}, ownDiscordId = OWN) => {
    const row = { ...CHANNEL, ...channel, roles: Promise.resolve(roles) };
    return act(async () =>
        render(
            <DiscordChannelForm channel={row} ownDiscordId={ownDiscordId} isConnected />,
        ),
    );
};
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const pingChoice = () => screen.getByLabelText('Who gets a ping?');
const options = () => [...pingChoice().options].map((option) => option.text);
const sentForm = (action) => Object.fromEntries(vi.mocked(action).mock.calls[0][1]);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveDiscordChannel).mockResolvedValue({ data: { saved: true } });
    vi.mocked(testDiscordChannel).mockResolvedValue({ data: { sent: true } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
});

describe('DiscordChannelForm', () => {
    test('shows the stored toggles in order', async () => {
        await show();
        const boxes = screen.getAllByRole('checkbox');
        expect(boxes.map((box) => [box.name, box.checked])).toEqual([
            ['war_won', true],
            ['war_lost', false],
            ['war_started', false],
            ['factions', false],
            ['battles', true],
            ['sectors', false],
        ]);
        expect(screen.getByRole('checkbox', { name: /^War won/ })).toBe(boxes[0]);
    });

    test('links to the channel in Discord', async () => {
        await show();
        const link = screen.getByRole('link', { name: /open/i });
        expect(link).toHaveAttribute(
            'href',
            `https://discord.com/channels/${CHANNEL.guild_id}/${CHANNEL.channel_id}`,
        );
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    test.each([
        ['nobody', {}, 'Nobody'],
        ['the own account', { ping_type: 'user', ping_id: OWN }, 'Me'],
        ['a role', { ping_type: 'role', ping_id: ROLE }, '@Mods'],
    ])('shows %s as the stored ping', async (_name, ping, text) => {
        await show(ping);
        expect(pingChoice()).toHaveDisplayValue(text);
    });

    test('offers nobody, the own account and the roles of the server', async () => {
        await show();
        expect(options()).toEqual(['Nobody', 'Me', '@Mods', '@Recruit']);
    });

    test('"Me" needs a Discord sign-in', async () => {
        await show({}, null);
        expect(options()).toEqual(['Nobody', '@Mods', '@Recruit']);
    });

    test('without the roles it tells what to do and keeps the saved role', async () => {
        await show({ roles: null, ping_type: 'role', ping_id: ROLE });
        expect(pingChoice()).toHaveValue(ROLE);
        expect(options()).toEqual(['Nobody', 'Me', 'Saved role (name unknown)']);
        expect(pingChoice()).toHaveAccessibleDescription(/connect this channel again/);
    });

    test('a role that Discord does not list stays selected', async () => {
        await show({ ping_type: 'role', ping_id: '444444444444444444' });
        expect(pingChoice()).toHaveDisplayValue('Saved role (name unknown)');
        expect(pingChoice()).not.toHaveAccessibleDescription(
            /connect this channel again/,
        );
    });

    test('saves what the form shows', async () => {
        await show();
        fireEvent.click(screen.getByRole('checkbox', { name: /^Sectors/ }));
        fireEvent.change(pingChoice(), { target: { value: ROLE } });
        click('Save');
        await screen.findByText(/^Saved\./);
        expect(sentForm(saveDiscordChannel)).toMatchObject({
            id: CHANNEL.id,
            label: 'War room',
            pingChoice: ROLE,
            war_won: 'on',
            battles: 'on',
            sectors: 'on',
        });
        expect(sentForm(saveDiscordChannel)).not.toHaveProperty('war_lost');
    });

    test('an error keeps what the user typed', async () => {
        vi.mocked(saveDiscordChannel).mockResolvedValue({ errors: { ping: 'Bad ping' } });
        await show();
        fireEvent.change(screen.getByLabelText('Name on this page'), {
            target: { value: 'Mods' },
        });
        fireEvent.change(pingChoice(), { target: { value: ROLE } });
        click('Save');

        expect(await screen.findByRole('alert')).toHaveTextContent('Bad ping');
        expect(pingChoice()).toHaveValue(ROLE);
        expect(pingChoice()).toBeInvalid();
        expect(pingChoice()).toHaveAccessibleDescription(/Bad ping/);
        expect(screen.getByLabelText('Name on this page')).toHaveValue('Mods');
    });

    test('a change must be saved before a test', async () => {
        const { container } = await show();
        const testButton = screen.getByRole('button', { name: 'Send a test' });
        fireEvent.click(screen.getByRole('checkbox', { name: /^Sectors/ }));
        expect(screen.getByRole('status')).toHaveTextContent('Not saved yet');
        expect(testButton).toBeDisabled();
        expect(container.querySelector('form[data-unsaved]')).not.toBeNull();

        click('Save');
        await screen.findByText(/^Saved\./);
        expect(testButton).toBeEnabled();
        expect(container.querySelector('form[data-unsaved]')).toBeNull();
    });

    test('a save locks the fields and keeps the warning until the answer', async () => {
        /** @type {(value: object) => void} */
        let answer = () => {};
        vi.mocked(saveDiscordChannel).mockReturnValue(
            new Promise((resolve) => (answer = resolve)),
        );
        const { container } = await show();
        const box = screen.getByRole('checkbox', { name: /^Sectors/ });
        fireEvent.click(box);
        await act(async () => click('Save'));
        expect(box).toBeDisabled();
        expect(screen.getByLabelText('Name on this page')).toBeDisabled();
        expect(container.querySelector('form[data-unsaved]')).not.toBeNull();

        await act(async () => answer({ data: { saved: true } }));
        expect(box).toBeEnabled();
        expect(container.querySelector('form[data-unsaved]')).toBeNull();
    });

    // A disabled button loses the focus, and a screen reader then goes to the top of the page.
    test.each([
        ['Save', saveDiscordChannel],
        ['Send a test', testDiscordChannel],
    ])('"%s" keeps the focus and works once per answer', async (name, action) => {
        /** @type {(value: object) => void} */
        let answer = () => {};
        vi.mocked(action).mockImplementation(
            () => new Promise((resolve) => (answer = resolve)),
        );
        await show();
        const button = screen.getByRole('button', { name });
        await act(async () => fireEvent.click(button));
        expect(button).toHaveFocus();
        for (const each of screen.getAllByRole('button')) {
            expect(each).toBeEnabled();
            expect(each).toHaveAttribute('aria-disabled', 'true');
            await act(async () => fireEvent.click(each));
        }
        expect(window.confirm).not.toHaveBeenCalled();

        await act(async () => answer({ errors: { general: 'Try again later.' } }));
        expect(action).toHaveBeenCalledTimes(1);
        expect(removeDiscordChannel).not.toHaveBeenCalled();
        expect(button).toHaveFocus();
        expect(button).toHaveAttribute('aria-disabled', 'false');

        await act(async () => fireEvent.click(button));
        expect(action).toHaveBeenCalledTimes(2);
        // An open request would hold the actions of the next test.
        await act(async () => answer({}));
    });

    // The fields are locked during a request, so the focus cannot stay in one.
    test('Enter in a field moves the focus to "Save"', async () => {
        await show();
        screen.getByLabelText('Name on this page').focus();
        // What a browser does at Enter: it clicks the first submit button.
        click('Save');
        await screen.findByText(/^Saved\./);
        expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    });

    test('a failed save leaves the change unsaved', async () => {
        vi.mocked(saveDiscordChannel).mockResolvedValue({
            errors: { label: 'Bad name' },
        });
        const { container } = await show();
        fireEvent.click(screen.getByRole('checkbox', { name: /^Sectors/ }));
        click('Save');
        await screen.findByRole('alert');
        expect(container.querySelector('form[data-unsaved]')).not.toBeNull();
    });

    // An empty list would select "Nobody", and Save would then remove the ping.
    test('keeps the saved ping while Discord is slow', async () => {
        const row = {
            ...CHANNEL,
            ping_type: 'role',
            ping_id: ROLE,
            roles: new Promise(() => {}),
        };
        await act(async () =>
            render(<DiscordChannelForm channel={row} ownDiscordId={OWN} isConnected />),
        );
        expect(pingChoice()).toBeDisabled();
        click('Save');
        await screen.findByText(/^Saved\./);
        expect(sentForm(saveDiscordChannel).pingChoice).toBe(ROLE);
    });

    test.each([
        [
            'news and ping',
            { ping_type: 'role', ping_id: ROLE },
            'Posts: War won, Battles. Pings a role.',
        ],
        ['no news', { war_won: false, battles: false }, /^Posts nothing\./],
    ])('the closed card says the %s', async (_name, channel, text) => {
        await show(channel);
        expect(screen.getByText(text)).toBeInTheDocument();
    });

    test('sends a test', async () => {
        await show();
        click('Send a test');
        await screen.findByText(/^Test sent\./);
        expect(sentForm(testDiscordChannel).id).toBe(CHANNEL.id);
        expect(saveDiscordChannel).not.toHaveBeenCalled();
    });

    test('a removed channel leaves only the message', async () => {
        vi.mocked(removeDiscordChannel).mockResolvedValue({
            errors: { general: 'Also delete the webhook in Discord' },
            removed: true,
        });
        await show();
        click('Stop news in this channel');
        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent('Also delete');
        // The button that had the focus is gone.
        expect(alert).toHaveFocus();
        expect(screen.queryByRole('button')).toBeNull();
    });

    test('a stopped channel says so, with the focus on the message', async () => {
        vi.mocked(removeDiscordChannel).mockResolvedValue({
            data: { removed: true },
            removed: true,
        });
        await show();
        click('Stop news in this channel');
        const message = (await screen.findByText('Stopped.')).closest('[role="status"]');
        expect(message).toHaveFocus();
        expect(message).toHaveTextContent('Hellbot posts nothing more in War room');
        expect(screen.queryByRole('button')).toBeNull();
    });

    test('the message leaves the focus where the user is now', async () => {
        /** @type {(value: object) => void} */
        let answer = () => {};
        vi.mocked(removeDiscordChannel).mockReturnValue(
            new Promise((resolve) => (answer = resolve)),
        );
        await show();
        await act(async () => click('Stop news in this channel'));
        const other = document.body.appendChild(document.createElement('input'));
        other.focus();
        await act(async () => answer({ data: { removed: true }, removed: true }));
        expect(screen.getByText('Stopped.')).toBeInTheDocument();
        expect(other).toHaveFocus();
        other.remove();
    });

    test('asks before it removes', async () => {
        vi.mocked(window.confirm).mockReturnValue(false);
        await show();
        click('Stop news in this channel');
        expect(removeDiscordChannel).not.toHaveBeenCalled();
    });

    test('each control is tracked', async () => {
        const { container } = await show({ ping_type: 'role', ping_id: ROLE });
        for (const control of container.querySelectorAll(
            'a, button, select, summary, input:not([type="hidden"])',
        ))
            expect(control.dataset.umamiEvent, control.outerHTML).toMatch(/^discord-/);
    });

    test('a lost connection shows a message and keeps the form', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(saveDiscordChannel).mockRejectedValue(new TypeError('Failed to fetch'));
        await show();
        fireEvent.change(screen.getByLabelText('Name on this page'), {
            target: { value: 'Mods' },
        });
        click('Save');
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'did not get an answer',
        );
        expect(screen.getByLabelText('Name on this page')).toHaveValue('Mods');
    });

    test('a lost connection keeps the choices', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(saveDiscordChannel).mockRejectedValue(new TypeError('Failed to fetch'));
        await show();
        fireEvent.click(screen.getByRole('checkbox', { name: /^Sectors/ }));
        click('Save');
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'did not get an answer',
        );
        expect(screen.getByRole('checkbox', { name: /^Sectors/ })).toBeChecked();
    });
});
