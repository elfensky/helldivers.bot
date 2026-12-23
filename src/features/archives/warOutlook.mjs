import { EVENT_TYPE, EVENT_STATUS } from '@/shared/enums/events.mjs';
import { pickVariant } from '@/features/archives/narrativePhrasing.mjs';

// The Ministry on a war that is not decided yet. The worse it goes, the harder it denies.
export const OUTLOOK = {
    winning: [
        'Glorious Super Earth victory guaranteed.',
        'The victory parade is already booked.',
        'The enemy is advised to surrender early.',
    ],
    even: [
        'Victory is on schedule. The schedule is classified.',
        'Everything goes to plan. The plan is new.',
        'Victory is certain. The date is not.',
    ],
    losing: [
        'Victory delayed for dramatic effect.',
        'This is not a retreat. The front has moved.',
        'Losses reclassified as early victories.',
    ],
    siege: [
        'Super Earth is fine. Report for duty at once.',
        'The explosions you hear are fireworks.',
        'Ignore the smoke. Victory is imminent.',
    ],
};

/**
 * How an undecided war goes. In the 161 wars of the seed data, at 80% of the war's length:
 * every won war had an average conquest of 65% or more, and no war was won from a siege.
 *
 * @param {{ conquest: Array<number|null>, events: object[] }} record - From `seasonRecord`.
 * @returns {keyof typeof OUTLOOK}
 */
export function warMood({ conquest, events }) {
    const siege = events.some(
        (e) =>
            e.type === EVENT_TYPE.DEFEND &&
            e.region === 0 &&
            e.status === EVENT_STATUS.ACTIVE,
    );
    if (siege) return 'siege';
    // A faction that has not joined the war yet says nothing about it.
    const shares = conquest.filter((share) => share !== null);
    const average = shares.reduce((sum, share) => sum + share, 0) / shares.length;
    if (average >= 65) return 'winning';
    return average < 50 ? 'losing' : 'even';
}

/**
 * The line under an undecided outcome. It changes with each battle, never by chance, so the
 * server and the browser write the same text.
 *
 * @param {{ conquest: Array<number|null>, events: object[] }} record - From `seasonRecord`.
 * @param {number} season - The war number.
 * @returns {string}
 */
export function warOutlook(record, season) {
    return pickVariant(OUTLOOK[warMood(record)], season, record.events.length);
}
