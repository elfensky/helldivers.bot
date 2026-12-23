import { groupBy } from '@/shared/utils/groupBy.mjs';

/**
 * Group events by calendar day (UTC).
 *
 * @param {Array<{ start_time: number }>} events - Events with Unix timestamps (seconds)
 * @param {number} now - Unix seconds; decides which day is TODAY
 * @param {object} [opts] - Optional grouping options
 * @param {'desc' | 'asc'} [opts.sortOrder='desc'] - `'desc'` = newest first (days and events-within-day). `'asc'` = oldest first.
 * @returns {Array<{ date: string, label: string, events: Array }>}
 */
export function groupEventsByDay(events, now, { sortOrder = 'desc' } = {}) {
    if (!events || events.length === 0) return [];

    const groups = groupBy(events, (event) =>
        new Date(event.start_time * 1000).toISOString().slice(0, 10),
    );

    /** @type {(a: [string, unknown], b: [string, unknown]) => number} */
    const cmpDate =
        sortOrder === 'asc' ?
            ([a], [b]) => a.localeCompare(b)
        :   ([a], [b]) => b.localeCompare(a);
    const cmpEvent =
        sortOrder === 'asc' ?
            (a, b) => a.start_time - b.start_time
        :   (a, b) => b.start_time - a.start_time;

    const sorted = Array.from(groups.entries())
        .sort(cmpDate)
        .map(([date, dayEvents]) => ({
            date,
            label: formatDayLabel(date, now),
            events: dayEvents.sort(cmpEvent),
        }));

    return sorted;
}

/**
 * @param {string} dateStr - UTC day, `YYYY-MM-DD`
 * @param {number} now - Unix seconds
 * @returns {string} `TODAY`, `YESTERDAY` or e.g. `MARCH 15`
 */
export function formatDayLabel(dateStr, now) {
    const today = new Date(now * 1000).toISOString().slice(0, 10);
    const yesterday = new Date((now - 86400) * 1000).toISOString().slice(0, 10);

    if (dateStr === today) return 'TODAY';
    if (dateStr === yesterday) return 'YESTERDAY';

    const [, , day] = dateStr.split('-');
    const monthName = new Date(dateStr + 'T00:00:00Z').toLocaleString('en-US', {
        month: 'long',
        timeZone: 'UTC',
    });
    return `${monthName.toUpperCase()} ${parseInt(day, 10)}`;
}
