import db from '@/db/db';
import { isRefusal, isSent, openDm, sendDm } from '@/shared/utils/discordApi.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { directBody } from '@/update/discordNotifier.mjs';
import { startMarker } from '@/update/warChanges.mjs';
import { readWars } from '@/update/warState.mjs';

const FIRST_MESSAGE =
    '**War news is on** Hellbot messages you here with the news you chose.';

/**
 * @param {string} userId - The player.
 * @param {string} discordId - Discord account of the player.
 * @returns {Promise<'dm-on' | 'dm-refused' | 'failed'>}
 */
async function store(userId, discordId) {
    // The wars come first, so that fewer errors can come after the first message.
    const last_war = startMarker(await readWars());

    const opened = await openDm(discordId);
    const channel_id = isSent(opened) ? opened.channelId : undefined;
    const answer =
        channel_id ? await sendDm(channel_id, directBody([FIRST_MESSAGE])) : opened;
    if (isRefusal(answer)) {
        await db.discord_dm.deleteMany({ where: { discord_id: discordId } });
        return 'dm-refused';
    }
    if (!channel_id || !isSent(answer)) return 'failed';

    // One row for a user and one for a Discord account. The toggles and `last_war` of an
    // existing row stay.
    await db.$transaction([
        db.discord_dm.deleteMany({
            where: { discord_id: discordId, user_id: { not: userId } },
        }),
        db.discord_dm.upsert({
            where: { user_id: userId },
            create: { user_id: userId, discord_id: discordId, channel_id, last_war },
            update: {
                discord_id: discordId,
                channel_id,
                connected_at: new Date(),
                refused_at: null,
            },
        }),
    ]);
    return 'dm-on';
}

/**
 * Send the first message, and store the player if Discord has it. Nothing is stored without
 * a 2xx. A refusal deletes the row of that Discord account.
 *
 * @param {string} userId - The player.
 * @param {string} discordId - Discord account of the player.
 * @returns {Promise<'dm-on' | 'dm-refused' | 'failed'>}
 */
export async function storeDirectMessages(userId, discordId) {
    // Not `tryCatch`: a Prisma message can contain the arguments, and one is the Discord ID.
    return store(userId, discordId).then(
        (value) => value,
        (error) => {
            console.error('Direct messages not stored:', error?.code);
            reportError(new Error('Direct messages not stored'), {
                stage: 'discord-dm-connect',
                code: error?.code,
            });
            return /** @type {const} */ ('failed');
        },
    );
}
