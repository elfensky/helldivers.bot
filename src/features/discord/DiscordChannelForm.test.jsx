// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

const show = (channel = {}, ownDiscordId = OWN) =>
    render(
        <DiscordChannelForm
            channel={{ ...CHANNEL, ...channel }}
            ownDiscordId={ownDiscordId}
        />,
    );
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const pingChoice = () => screen.getByLabelText('Ping');
const options = () => [...pingChoice().options].map((option) => option.text);
const sentForm = (action) => Object.fromEntries(vi.mocked(action).mock.calls[0][1]);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveDiscordChannel).mockResolvedValue({ data: { saved: true } });
    vi.mocked(testDiscordChannel).mockResolvedValue({ data: { sent: true } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
});

describe('DiscordChannelForm', () => {
    test('shows the stored toggles in order', () => {
        show();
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

    test('links to the channel in Discord', () => {
        show();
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
    ])('shows %s as the stored ping', (_name, ping, text) => {
        show(ping);
        expect(pingChoice()).toHaveDisplayValue(text);
    });

    test('offers nobody, the own account and the roles of the server', () => {
        show();
        expect(options()).toEqual(['Nobody', 'Me', '@Mods', '@Recruit']);
    });

    test('"Me" needs a Discord sign-in', () => {
        show({}, null);
        expect(options()).toEqual(['Nobody', '@Mods', '@Recruit']);
    });

    test('without the roles it tells what to do and keeps the saved role', () => {
        show({ roles: null, ping_type: 'role', ping_id: ROLE });
        expect(pingChoice()).toHaveValue(ROLE);
        expect(options()).toEqual(['Nobody', 'Me', 'Saved role (name unknown)']);
        expect(pingChoice()).toHaveAccessibleDescription(/Add to Discord/);
    });

    test('a role that Discord does not list stays selected', () => {
        show({ ping_type: 'role', ping_id: '444444444444444444' });
        expect(pingChoice()).toHaveDisplayValue('Saved role (name unknown)');
        expect(pingChoice()).not.toHaveAccessibleDescription(/Add to Discord/);
    });

    test('saves what the form shows', async () => {
        show();
        fireEvent.click(screen.getByRole('checkbox', { name: /^Sectors/ }));
        fireEvent.change(pingChoice(), { target: { value: ROLE } });
        click('Save');
        expect(await screen.findByRole('status')).toHaveTextContent('Saved');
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
        show();
        fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'Mods' } });
        fireEvent.change(pingChoice(), { target: { value: ROLE } });
        click('Save');

        expect(await screen.findByRole('alert')).toHaveTextContent('Bad ping');
        expect(pingChoice()).toHaveValue(ROLE);
        expect(pingChoice()).toBeInvalid();
        expect(screen.getByLabelText('Label')).toHaveValue('Mods');
    });

    test('sends a test', async () => {
        show();
        click('Send test');
        expect(await screen.findByRole('status')).toHaveTextContent('Test sent');
        expect(sentForm(testDiscordChannel).id).toBe(CHANNEL.id);
        expect(saveDiscordChannel).not.toHaveBeenCalled();
    });

    test('a removed channel leaves only the message', async () => {
        vi.mocked(removeDiscordChannel).mockResolvedValue({
            errors: { general: 'Also delete the webhook in Discord' },
            removed: true,
        });
        show();
        click('Remove');
        expect(await screen.findByRole('alert')).toHaveTextContent('Also delete');
        expect(screen.queryByRole('button')).toBeNull();
    });

    test('asks before it removes', () => {
        vi.mocked(window.confirm).mockReturnValue(false);
        show();
        click('Remove');
        expect(removeDiscordChannel).not.toHaveBeenCalled();
    });

    test('each control is tracked', () => {
        const { container } = show({ ping_type: 'role', ping_id: ROLE });
        for (const control of container.querySelectorAll(
            'a, button, select, input:not([type="hidden"])',
        ))
            expect(control.dataset.umamiEvent, control.outerHTML).toMatch(/^discord-/);
    });

    test('a lost connection shows a message and keeps the form', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(saveDiscordChannel).mockRejectedValue(new TypeError('Failed to fetch'));
        show();
        fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'Mods' } });
        click('Save');
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'did not get an answer',
        );
        expect(screen.getByLabelText('Label')).toHaveValue('Mods');
    });
});
