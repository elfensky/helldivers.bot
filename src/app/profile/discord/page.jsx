import { requireProfileUser } from '@/features/account/requireProfileUser.mjs';
import DiscordSection from '@/features/discord/DiscordSection';

export const metadata = { title: 'Discord | Helldivers Bot' };

/**
 * @param {{ searchParams: Promise<{ discord?: string | string[], channel?: string | string[] }> }} props - The result of a new connection, from `profileUrl`.
 */
export default async function DiscordPage({ searchParams }) {
    await requireProfileUser();
    const { discord, channel } = await searchParams;
    return <DiscordSection result={discord} connectedId={channel} />;
}
