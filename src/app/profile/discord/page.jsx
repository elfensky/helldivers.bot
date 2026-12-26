import { requireProfileUser } from '@/features/account/requireProfileUser.mjs';
import DiscordSection from '@/features/discord/DiscordSection';

export const metadata = { title: 'Discord | Helldivers Bot' };

/**
 * @param {{ searchParams: Promise<{ discord?: string | string[], channel?: string | string[], card?: string | string[] }> }} props - `discord` and `channel` are the result of a new connection, from `profileUrl`. `card` comes from the link in a direct message.
 */
export default async function DiscordPage({ searchParams }) {
    await requireProfileUser();
    const { discord, channel, card } = await searchParams;
    return <DiscordSection result={discord} connectedId={channel} card={card} />;
}
