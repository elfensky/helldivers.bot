'use client';
import {
    saveDirectMessages,
    stopDirectMessages,
    testDirectMessages,
} from '@/features/discord/actions.mjs';
import ConnectLink from '@/features/discord/ConnectLink';
import NewsCard, { generalErrorOf, useNewsActions } from '@/features/discord/NewsCard';
import { TOGGLES } from '@/features/discord/toggles.mjs';
import { CardBody, CardRow } from '@/shared/components/Card';

const ACTIONS = {
    save: saveDirectMessages,
    test: testDirectMessages,
    remove: stopDirectMessages,
};
const PANEL = 'border border-ghost bg-surface-1';
const ENDED = 'flex flex-col items-start gap-3 border bg-surface-1 px-4 py-3';
const HELP = 'mb-0! text-small text-text/75';
const NOTE =
    "Discord asks you to add Hellbot to your account, under the name helldivers.bot. It also lists 'Create commands', but Hellbot has none. Hellbot does not read your replies. If you remove or block Hellbot in Discord, the messages stop.";

/** @typedef {Record<string, any>} DirectRow */

/**
 * @param {DirectRow} row - Row of `getDirectMessages`.
 * @returns {string} What the closed card says.
 */
function summaryOf(row) {
    const news = TOGGLES.filter(({ name }) => row[name]).map(({ label }) => label);
    return news.length ?
            `Sends: ${news.join(', ')}.`
        :   'Sends nothing. Choose at least one kind of news.';
}

/**
 * Outside the component, so that React calls it only when the message appears.
 *
 * @param {HTMLElement | null} node - The message.
 */
const focusOnMount = (node) => node?.focus();

/**
 * The direct messages of the player: the way to start, the card, or how they ended.
 *
 * @param {object} props - Component props.
 * @param {DirectRow | null} props.row - Row of `getDirectMessages`, or null when they are off.
 * @param {boolean} props.hasChannels - The player has a channel, so the way to start is one row.
 * @param {boolean} props.isNew - The player just switched the messages on.
 * @param {boolean} props.isOpen - The card starts open.
 * @param {boolean} props.isExit - The link in a message found nothing to stop.
 */
export default function DirectMessagesCard({ row, hasChannels, isNew, isOpen, isExit }) {
    const news = useNewsActions(ACTIONS);
    const { state } = news;

    // A refresh brings `row` = null, and these two views must stay, so they come before `row`.
    if (state?.removed) {
        const general = generalErrorOf(state);
        return general ?
                <div data-removed data-repair className={`${ENDED} border-warning`}>
                    <p role="alert" tabIndex={-1} ref={focusOnMount} className="mb-0!">
                        <b className="text-warning">Direct messages are off.</b> {general}
                    </p>
                    <Start variant="solid" />
                </div>
            :   <div data-removed className={`${ENDED} border-success`}>
                    <p role="status" tabIndex={-1} ref={focusOnMount} className="mb-0!">
                        <b className="text-success">Stopped.</b> Hellbot sends you nothing
                        more, and your choices are deleted. Hellbot stays on your Discord
                        account until you remove it there: User Settings, Connected Apps,
                        helldivers.bot.
                    </p>
                    <Start variant="outline" />
                </div>;
    }

    if (row)
        return (
            <NewsCard
                news={news}
                row={row}
                title="Messages to you"
                summary={summaryOf(row)}
                mark={isNew ? 'Just switched on' : undefined}
                isOpen={isOpen}
                event="discord-dm"
                names={{ stop: 'discord-dm-stop' }}
                texts={{
                    question: 'What should Hellbot send you?',
                    saved: 'Saved. Hellbot now uses these settings.',
                    sent: 'Test sent. Look in your Discord messages.',
                    idle: 'The test goes only to you.',
                    stop: 'Stop messages to me',
                    confirm: 'Stop the messages? Your choices are deleted.',
                }}
            >
                <div>
                    <p className={HELP}>
                        With everything on, expect about 6 messages a day.
                    </p>
                    <a
                        href={`https://discord.com/channels/@me/${row.channel_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-umami-event="discord-dm-open"
                        className="flex min-h-11 w-fit items-center text-small text-primary underline"
                    >
                        Open the conversation in Discord
                    </a>
                    <p className={HELP}>
                        If you remove or block Hellbot in Discord, the messages stop and
                        your choices are deleted.
                    </p>
                </div>
            </NewsCard>
        );

    if (hasChannels)
        return (
            <div className={PANEL}>
                <CardRow
                    label="A message to you when a war is won"
                    hint="Discord asks you to add Hellbot to your account"
                >
                    <Start variant="outline" />
                </CardRow>
            </div>
        );

    return (
        <div className={PANEL}>
            <CardBody>
                <p className="mb-0!">
                    Hellbot messages you when a war is won. You can switch on more news.
                    You do not need a server.
                </p>
                <div className="w-full border border-ghost bg-surface-2 p-3">
                    <span className="block text-small text-text/75">Example</span>
                    <b>Hellbot</b>{' '}
                    <span className="bg-surface-3 px-1 text-small text-text">APP</span>
                    <br />
                    <b>War 161 is won</b> All enemy factions are defeated. Super Earth
                    prevails.
                </div>
                <Start variant={isExit ? 'outline' : 'solid'} />
                <p className={HELP}>{NOTE}</p>
            </CardBody>
        </div>
    );
}

/** @param {{ variant: string }} props - Look, a variant of `Button`. */
function Start({ variant }) {
    return (
        <ConnectLink to="me" variant={variant}>
            Send me war news
        </ConnectLink>
    );
}
