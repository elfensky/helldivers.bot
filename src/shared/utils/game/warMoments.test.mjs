import { arrivals, warMoments } from '@/shared/utils/game/warMoments.mjs';

const HOUR = 3600;
const DAY = 24 * HOUR;
const END = 40 * DAY;

const battle = (type, status, start_time, end_time, more) => ({
    type,
    status,
    enemy: 0,
    region: type === 'attack' ? 11 : 5,
    start_time,
    end_time,
    ...more,
});
const defend = battle.bind(null, 'defend');
const attack = battle.bind(null, 'attack');
const moments = (events, end = END) =>
    warMoments({ events }, end).map((m) => [m.kind, m.time]);

describe('arrivals', () => {
    const data = {
        introduction_order: { order: [0, 1, 255] },
        status: [
            { enemy: 0, first_seen: 0 },
            { enemy: 1, first_seen: 5 * DAY },
            { enemy: 2, first_seen: 6 * DAY },
        ],
    };

    test('uses the first snapshot, and skips a faction that never came', () => {
        expect(arrivals(data)).toEqual([
            { kind: 'arrival', time: 0, enemy: 0, isWarStart: true },
            { kind: 'arrival', time: 5 * DAY, enemy: 1, isWarStart: false },
        ]);
    });

    test('uses the first battle of that faction when it came sooner', () => {
        const events = [
            defend('fail', 4 * DAY, 5 * DAY, { enemy: 1 }),
            defend('fail', 1 * DAY, 2 * DAY, { enemy: 0 }),
        ];
        expect(arrivals({ ...data, events }).map((a) => a.time)).toEqual([0, 4 * DAY]);
    });

    test('is empty without arrival data', () => {
        for (const none of [null, {}, { status: [] }]) expect(arrivals(none)).toEqual([]);
    });
});

describe('warMoments', () => {
    test('a result has the time the battle was decided', () => {
        expect(moments([defend('success', DAY, 2 * DAY)])).toEqual([['result', 2 * DAY]]);
    });

    test('a battle that still runs has no result', () => {
        expect(moments([defend('active', DAY, 2 * DAY)])).toEqual([]);
        expect(moments([attack('active', DAY, 3 * DAY)])).toEqual([['assault', DAY]]);
    });

    test('sorts by the time decided, not by the start', () => {
        const long = attack('fail', DAY, 4 * DAY);
        const short = defend('success', 2 * DAY, 3 * DAY);
        const results = warMoments({ events: [long, short] }, END).filter((m) => m.event);
        expect(results.map((m) => m.event)).toEqual([short, long]);
    });

    test('a cascade has the time its last region fell and hides its own battles', () => {
        const fall = (region, i) =>
            defend('fail', DAY + i * HOUR, DAY + (i + 1) * HOUR, { region });
        const events = [4, 3, 2, 1].map(fall);
        expect(moments(events)).toEqual([['cascade', DAY + 4 * HOUR]]);
    });

    test('only the first attack is the assault', () => {
        const events = [attack('fail', 5 * DAY, 7 * DAY), attack('fail', DAY, 3 * DAY)];
        expect(moments(events)).toEqual([
            ['assault', DAY],
            ['result', 3 * DAY],
            ['result', 7 * DAY],
        ]);
    });

    test('only the capture that was decided first is the first capture', () => {
        const events = [
            attack('fail', DAY, 2 * DAY),
            attack('success', 3 * DAY, 6 * DAY),
            attack('success', 4 * DAY, 5 * DAY, { enemy: 1 }),
        ];
        const first = warMoments({ events }, END).filter((m) => m.isFirstCapture);
        expect(first.map((m) => m.event)).toEqual([events[2]]);
    });

    test('no moment is later than the end of the war, and the assault stays first', () => {
        expect(moments([attack('fail', 3 * DAY, 5 * DAY)], 2 * DAY)).toEqual([
            ['assault', 2 * DAY],
            ['result', 2 * DAY],
        ]);
    });

    test('is empty without data', () => {
        expect(warMoments(null, END)).toEqual([]);
    });
});
