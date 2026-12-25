import db from '@/db/db';
import { isRefusal, sendDm } from '@/shared/utils/discordApi.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import {
    TOGGLE,
    changeLine,
    directBody,
    isResult,
    pickChanges,
} from '@/update/discordNotifier.mjs';

/**
 * Sends the war changes to each player who switched the direct messages on.
 *
 * Discord blocks a bot that sends too fast or that players refuse too often, and the sign-in
 * and the channels use the same bot. So there is one run at a time, with a fixed speed, and a
 * run ends when too many messages fail.
 *
 * No log and no report contains an ID. A database error is reported with its code only, and not
 * through `tryCatch`: a Prisma message can contain the arguments.
 *
 * @typedef {import('@/update/warChanges.mjs').WarChange} WarChange
 * @typedef {import('@/shared/utils/discordApi.mjs').DmAnswer} DmAnswer
 * @typedef {Awaited<ReturnType<typeof db.discord_dm.findMany>>[number]} Player
 * @typedef {{ player: Player, newest: number | null, hasResult: boolean, answer: DmAnswer | null }} Delivery - `newest`: the new war result for this player. `hasResult`: it is in the message. `answer`: null if the player wants nothing.
 * @typedef {Delivery & { answer: DmAnswer }} Message
 */

const BATCH_SIZE = 10;
const BATCH_MS = 1000;
/** The check looks at this many messages, and accepts this many without a 2xx. */
const CHECK_SIZE = 30;
const MAX_FAILED = 5;
/** A 429 with a longer wait ends the run. */
const MAX_WAIT_MS = 5000;
/** The wait of a 429 that does not say how long. */
const DEFAULT_WAIT_MS = 60_000;
const REFUSED_MS = 24 * 3_600_000;

// Work in progress, not poller state: the durable state is `last_war` in the database.
/** @type {Promise<void>} */
let queue = Promise.resolve();
let activeRuns = 0;
let pausedUntil = 0;
let earlyEndReported = false;

/** @param {DmAnswer} answer - Any answer. */
const isSent = ({ status }) => status >= 200 && status < 300;

/**
 * No answer or a server error is expected, and a 403 can be a temporary block.
 *
 * @param {DmAnswer} answer - Not a 2xx and not a refusal.
 */
const canRetry = ({ status }) =>
    status === 0 || status === 403 || status === 429 || status >= 500;

/** @param {Message[]} messages - Any messages. */
const statusesOf = (messages) => [...new Set(messages.map((m) => m.answer.status))];

/**
 * Random order, so a group of players who refuse does not block the same others each time.
 *
 * @param {string[]} userIds - User IDs.
 * @returns {string[]}
 */
const shuffled = (userIds) =>
    userIds
        .map((id) => ({ id, key: Math.random() }))
        .sort((a, b) => a.key - b.key)
        .map(({ id }) => id);

/**
 * Send the changes to one player.
 *
 * @param {Player} player - Row that was read directly before.
 * @param {WarChange[]} changes - The list of the detector.
 * @returns {Promise<Delivery>}
 */
async function sendTo(player, changes) {
    const { wanted, newest } = pickChanges(player, changes);
    const answer =
        wanted.length > 0 ?
            await sendDm(player.channel_id, directBody(wanted.map(changeLine)))
        :   null;
    return { player, newest, hasResult: wanted.some(isResult), answer };
}

/**
 * Move `last_war` for the players who are done with the war result.
 *
 * @param {Delivery[]} done - Players who have it, do not want it, or can never get it.
 */
async function moveMarks(done) {
    const withResult = done.filter(({ newest }) => newest !== null);
    if (withResult.length === 0) return;
    await db.discord_dm.updateMany({
        where: { user_id: { in: withResult.map(({ player }) => player.user_id) } },
        // The same number for all: the newest result of the list.
        data: { last_war: /** @type {number} */ (withResult[0].newest) },
    });
}

/**
 * Write what is certain after a batch, so a crash repeats at most one batch.
 *
 * @param {Delivery[]} deliveries - The batch.
 */
async function storeBatch(deliveries) {
    await moveMarks(
        deliveries.filter(
            ({ hasResult, answer }) => !hasResult || (answer && isSent(answer)),
        ),
    );
    const recovered = deliveries.filter(
        ({ player, answer }) => player.refused_at && answer && isSent(answer),
    );
    if (recovered.length === 0) return;
    await db.discord_dm.updateMany({
        where: { user_id: { in: recovered.map(({ player }) => player.user_id) } },
        data: { refused_at: null },
    });
}

/**
 * One list for all players, 10 messages a second.
 *
 * @param {WarChange[]} changes - The list of the detector.
 * @param {(userIds: string[]) => string[]} order - Order of the players.
 */
async function run(changes, order) {
    if (Date.now() < pausedUntil) return;

    // Results are in the list on each poll, so the mark decides about them and not the toggle.
    // Otherwise each poll would read all players.
    const results = changes.filter(isResult).map(({ season }) => season);
    const toggles = new Set(
        changes.filter((c) => !isResult(c)).map(({ kind }) => TOGGLE[kind]),
    );
    const found = await db.discord_dm.findMany({
        where: {
            OR: [
                ...[...toggles].map((toggle) => ({ [toggle]: true })),
                ...(results.length > 0 ?
                    [{ last_war: { lt: Math.max(...results) } }]
                :   []),
            ],
        },
        select: { user_id: true },
    });
    const userIds = order(found.map(({ user_id }) => user_id));

    /** @type {Message[]} */
    const messages = [];
    /** @type {'complete' | 'stopped' | 'too many failed'} */
    let end = 'complete';
    for (let i = 0; i < userIds.length && end === 'complete'; i += BATCH_SIZE) {
        // Read again, so a player who just stopped gets nothing more.
        const players = await db.discord_dm.findMany({
            where: { user_id: { in: userIds.slice(i, i + BATCH_SIZE) } },
        });
        const start = Date.now();
        const deliveries = await Promise.all(players.map((p) => sendTo(p, changes)));
        const batch = deliveries.filter(
            /** @returns {delivery is Message} */ (delivery) => delivery.answer !== null,
        );
        if (batch.length === 0) {
            await storeBatch(deliveries);
            continue;
        }

        const now = Date.now();
        const wait = Math.max(
            0,
            ...batch
                .filter(({ answer }) => answer.status === 429)
                .map(({ answer: { retryAfter } }) =>
                    retryAfter === undefined ? DEFAULT_WAIT_MS : retryAfter * 1000,
                ),
        );
        const isLong = wait > MAX_WAIT_MS;
        if (isLong) pausedUntil = now + wait;
        const next = Math.max(start + BATCH_MS, isLong ? 0 : now + wait);
        // Also after the last batch and after a database error: the next run starts at once.
        await storeBatch(deliveries).finally(
            () => new Promise((resolve) => setTimeout(resolve, next - Date.now())),
        );

        messages.push(...batch);
        const recent = messages.slice(-CHECK_SIZE);
        const failed = recent.filter(({ answer }) => !isSent(answer)).length;
        if (isLong || batch.some(({ answer }) => answer.status === 401)) end = 'stopped';
        else if (failed > MAX_FAILED && failed > recent.length / 2)
            end = 'too many failed';
    }
    if (messages.length > 0) await finish(messages, end);
}

/**
 * Report the run, then decide about the rows that Discord did not accept. After an early end the
 * cause can be on our side, so no row is deleted for a first refusal.
 *
 * @param {Message[]} messages - All messages of the run.
 * @param {'complete' | 'stopped' | 'too many failed'} end - How the run ended.
 */
async function finish(messages, end) {
    const complete = end === 'complete';
    const sent = messages.filter(({ answer }) => isSent(answer));
    const refused = messages.filter(({ answer }) => isRefusal(answer));
    // The same message gets the same answer, so these are not tried again.
    const unknown =
        complete ?
            messages.filter(
                ({ answer }) =>
                    !isSent(answer) && !isRefusal(answer) && !canRetry(answer),
            )
        :   [];
    const waiting = messages.length - sent.length - refused.length - unknown.length;
    console.info(
        `Discord direct messages: ${sent.length} sent, ${refused.length} refused, ${waiting} waiting`,
    );

    if (unknown.length > 0)
        reportError(new Error('Discord did not accept direct messages'), {
            stage: 'discord-dm',
            statuses: statusesOf(unknown),
        });
    if (complete && sent.length > 0) earlyEndReported = false;
    if (!complete && !earlyEndReported) {
        const failed = statusesOf(
            messages.slice(-CHECK_SIZE).filter(({ answer }) => !isSent(answer)),
        );
        // An outage of Discord is expected.
        if (failed.some((status) => status !== 0 && status < 500)) {
            earlyEndReported = true;
            reportError(new Error('Discord direct messages ended early'), {
                stage: 'discord-dm',
                statuses: failed,
            });
        }
    }

    await moveMarks(unknown);
    if (end === 'stopped') return;
    const now = Date.now();
    for (const { player } of refused) {
        const { user_id, connected_at, refused_at } = player;
        // A player who switched on again during the run has a new `connected_at` and stays.
        const where = { user_id, connected_at };
        if (complete || (refused_at && now - refused_at.getTime() > REFUSED_MS))
            await db.discord_dm.deleteMany({ where });
        else if (!refused_at)
            await db.discord_dm.updateMany({
                where,
                data: { refused_at: new Date(now) },
            });
    }
}

/**
 * Send the war changes to each player who wants them, as one direct message per player.
 *
 * A list waits for the run before it, because all changes except a result come only once. A list
 * with only results is dropped during a run: the next poll brings it again.
 *
 * @param {WarChange[]} changes - The list of the detector.
 * @param {(userIds: string[]) => string[]} [order] - Order of the players.
 * @returns {Promise<void>} Resolves after the run. Never rejects.
 */
export function notifyDirect(changes, order = shuffled) {
    if (!process.env.AUTH_DISCORD_BOT_TOKEN || changes.length === 0)
        return Promise.resolve();
    if (activeRuns > 0 && changes.every(isResult)) return Promise.resolve();

    activeRuns++;
    queue = queue
        .then(() => run(changes, order))
        .then(undefined, (error) => {
            console.error('Discord direct messages failed:', error?.code);
            reportError(new Error('Discord direct messages failed'), {
                stage: 'discord-dm',
                code: error?.code,
            });
        })
        .finally(() => {
            activeRuns--;
        });
    return queue;
}
