import { describe, it, expect } from 'vitest';
import {
    groupEventsByDay,
    formatDayLabel,
} from '@/features/timeline/groupEventsByDay.mjs';

const NOW = Date.UTC(2026, 11, 22, 12) / 1000;

const event = (id, startTime, status = 'success') => ({
    event_id: id,
    start_time: startTime,
    end_time: startTime + 3600,
    status,
    type: 'defend',
    enemy: 0,
    points: 100,
    points_max: 200,
});

describe('groupEventsByDay', () => {
    it('returns empty array for no events', () => {
        expect(groupEventsByDay([], NOW)).toEqual([]);
    });

    it('does not inject an empty TODAY group when today has no events', () => {
        const events = [event('a', 1774958400)]; // March 31 2026 — not today
        const groups = groupEventsByDay(events, NOW);
        // only the real event day — no synthetic empty TODAY placeholder
        expect(groups).toHaveLength(1);
        expect(groups.some((g) => g.events.length === 0)).toBe(false);
    });

    it('an event starting today is grouped under a TODAY label', () => {
        const events = [event('a', NOW)];
        const groups = groupEventsByDay(events, NOW);
        expect(groups).toHaveLength(1);
        expect(groups[0].date).toBe('2026-12-22');
        expect(groups[0].label).toBe('TODAY');
        expect(groups[0].events).toHaveLength(1);
    });

    it('groups events by calendar day (UTC)', () => {
        const events = [
            event('a', 1774958400),
            event('b', 1774958400 + 3600),
            event('c', 1774872000),
        ];
        const groups = groupEventsByDay(events, NOW);
        // 2 event days, no synthetic today group
        expect(groups).toHaveLength(2);
        // groups[0] = Mar 31 (2 events), groups[1] = Mar 30 (1 event)
        expect(groups[0].events).toHaveLength(2);
        expect(groups[1].events).toHaveLength(1);
    });

    it('sorts groups newest day first', () => {
        const events = [event('old', 1774872000), event('new', 1774958400)];
        const groups = groupEventsByDay(events, NOW);
        expect(groups[0].date).toBe('2026-03-31');
        expect(groups[1].date).toBe('2026-03-30');
    });

    it('sorts events within a group newest first', () => {
        const events = [event('early', 1774958400), event('late', 1774958400 + 7200)];
        const groups = groupEventsByDay(events, NOW);
        expect(groups[0].events[0].event_id).toBe('late');
        expect(groups[0].events[1].event_id).toBe('early');
    });
});

describe('formatDayLabel', () => {
    it('returns "TODAY" for today', () => {
        expect(formatDayLabel('2026-12-22', NOW)).toBe('TODAY');
    });

    it('returns "YESTERDAY" for yesterday', () => {
        expect(formatDayLabel('2026-12-21', NOW)).toBe('YESTERDAY');
    });

    it('returns formatted date for older days', () => {
        expect(formatDayLabel('2026-03-15', NOW)).toBe('MARCH 15');
    });

    it('changes at UTC midnight of the given clock', () => {
        const midnight = Date.UTC(2026, 11, 23) / 1000;
        expect(formatDayLabel('2026-12-22', midnight - 1)).toBe('TODAY');
        expect(formatDayLabel('2026-12-22', midnight)).toBe('YESTERDAY');
    });
});
