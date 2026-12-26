'use client';
import { useState } from 'react';
import DiscordChannelForm from '@/features/discord/DiscordChannelForm';

/** @typedef {import('@/features/discord/DiscordChannelForm').Channel} Channel */

/**
 * The cards of the channels. A refresh takes an ended channel out of `channels`, and its card
 * must stay to say how it ended, so this list keeps each ID until the player leaves the page.
 *
 * @param {object} props - Component props.
 * @param {Channel[]} props.channels - Rows of `getDiscordChannels`.
 * @param {string | undefined} props.connectedId - The channel that was just connected.
 * @param {string | null} props.ownDiscordId - Discord ID of the user.
 */
export default function ChannelList({ channels, connectedId, ownDiscordId }) {
    const [ids, setIds] = useState(() => channels.map(({ id }) => id));
    const added = channels.filter(({ id }) => !ids.includes(id));
    if (added.length) setIds([...ids, ...added.map(({ id }) => id)]);

    return ids.map((id) => (
        <DiscordChannelForm
            key={id}
            channel={channels.find((channel) => channel.id === id)}
            ownDiscordId={ownDiscordId}
            isConnected={id === connectedId}
        />
    ));
}
