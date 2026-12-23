import db from '@/db/db';
import { postWebhook } from '@/shared/utils/discordApi.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { changeText, withoutRepeats } from '@/update/warChanges.mjs';

/**
 * @typedef {import('@/update/warChanges.mjs').WarChange} WarChange
 * @typedef {{ type: string, id: string }} Ping - `type` is 'role' or 'user'.
 * @typedef {{ content: string, allowed_mentions: { parse: string[], roles?: string[], users?: string[] } }} DiscordBody
 * @typedef {Awaited<ReturnType<typeof db.discord_webhook.findMany>>[number]} Channel
 */

const MAX_CONCURRENT = 50;
const MAX_LENGTH = 2000;

/** The toggle column that decides about each kind of change. */
const TOGGLE = /** @type {const} */ ({
    war_won: 'war_won',
    war_lost: 'war_lost',
    war_started: 'war_started',
    faction_joined: 'factions',
    faction_defeated: 'factions',
    event_started: 'battles',
    event_won: 'battles',
    event_lost: 'battles',
    sector_captured: 'sectors',
    sector_lost: 'sectors',
});

/**
 * @param {WarChange} change - Any change.
 * @returns {change is import('@/update/warChanges.mjs').WarResult}
 */
const isResult = (change) => change.kind === 'war_won' || change.kind === 'war_lost';

/**
 * The body of a message. `allowed_mentions` names at most the one ping, so no text can
 * ever ping somebody else.
 *
 * @param {string[]} lines - Lines of the message; what does not fit is counted at the end.
 * @param {Ping | null} ping - Who gets a ping.
 * @returns {DiscordBody}
 */
export function discordBody(lines, ping) {
    let content = ping ? `<@${ping.type === 'role' ? '&' : ''}${ping.id}> ` : '';
    for (const [i, line] of lines.entries()) {
        const next = `${content}${i > 0 ? '\n' : ''}${line}`;
        const more = `\n…and ${lines.length - i} more`;
        // Each line but the last must leave space for the "more" line.
        const space = i === lines.length - 1 ? 0 : more.length;
        if (next.length + space > MAX_LENGTH) {
            content += more;
            break;
        }
        content = next;
    }
    return {
        content,
        allowed_mentions: {
            parse: [],
            ...(ping && { [ping.type === 'role' ? 'roles' : 'users']: [ping.id] }),
        },
    };
}

/**
 * @param {WarChange[]} changes - The changes that the channel wants; war results come first.
 * @param {Ping | null} ping - The configured ping. It goes only with a war result.
 * @returns {DiscordBody}
 */
export function buildDiscordMessage(changes, ping) {
    const lines = changes.map((change) => {
        const { title, body } = changeText(change);
        return `**${title}** ${body}`;
    });
    return discordBody(lines, changes.some(isResult) ? ping : null);
}

/**
 * Send the changes to one channel.
 *
 * `last_war` moves only after Discord has the result, or when no retry can help. Until then
 * each poll tries again. All other changes are sent once.
 *
 * @param {Channel} channel - The connected channel.
 * @param {WarChange[]} changes - The list of the detector.
 */
async function sendTo(channel, changes) {
    const fresh = changes.filter((c) => !isResult(c) || c.season > channel.last_war);
    const wanted = withoutRepeats(fresh.filter((c) => channel[TOGGLE[c.kind]]));
    let retry = false;

    if (wanted.length > 0) {
        const { ping_type: type, ping_id: id } = channel;
        const status = await postWebhook(
            channel,
            buildDiscordMessage(wanted, type && id ? { type, id } : null),
        );
        if (status === 401 || status === 404) {
            // The webhook was removed in Discord.
            await tryCatch(db.discord_webhook.deleteMany({ where: { id: channel.id } }));
            return;
        }
        // A 403 can be a temporary block. The same body gets the same 400, so that is not tried again.
        if (status === 0 || status === 403 || status === 429 || status >= 500)
            retry = wanted.some(isResult);
        else if (status >= 300)
            reportError(new Error(`Discord refused a message: ${status}`), {
                stage: 'discord-notify',
            });
    }

    const results = fresh.filter(isResult).map((c) => c.season);
    if (results.length === 0 || retry) return;
    await tryCatch(
        db.discord_webhook.updateMany({
            // Not the webhook ID: a new connection of the channel during the send changes it.
            where: { channel_id: channel.channel_id },
            data: { last_war: Math.max(...results) },
        }),
    );
}

/**
 * Send the war changes to each connected Discord channel, as one message per channel.
 *
 * @param {WarChange[]} changes - The list of the detector.
 */
export async function notifyDiscord(changes) {
    if (changes.length === 0) return;
    const channels = await db.discord_webhook.findMany();
    for (let i = 0; i < channels.length; i += MAX_CONCURRENT)
        await Promise.all(
            channels.slice(i, i + MAX_CONCURRENT).map((c) => sendTo(c, changes)),
        );
}
