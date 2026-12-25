import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/shared/utils/discordApi.mjs', async (importOriginal) => ({
    ...(await importOriginal()),
    sendDm: vi.fn(),
}));

const NOW = new Date('2026-12-25T12:00:00Z');
const HOUR = 3_600_000;
const OK = { status: 200 };
const REFUSED = { status: 403, code: 50278 };
const SINCE = new Date('2026-12-01T00:00:00Z');
const WON = { kind: 'war_won', season: 162, enemy: 2 };
const BATTLE = {
    kind: 'event_started',
    event: { event_id: 1, type: 'defend', status: 'active', enemy: 0, region: 5 },
};

// The module has state, so each test gets a new copy of it and of its mocks.
let db, sendDm, reportError, notifyDirect, changeLine, directBody;

const player = (n, settings = {}) => ({
    user_id: `u${n}`,
    discord_id: `d${n}`,
    channel_id: `c${n}`,
    war_won: true,
    war_lost: false,
    war_started: false,
    factions: false,
    battles: false,
    sectors: false,
    last_war: 161,
    connected_at: SINCE,
    refused_at: null,
    ...settings,
});
const many = (count, settings) =>
    Array.from({ length: count }, (_, i) => player(i + 1, settings));
/** The first read of a run selects the IDs, the other reads give rows. */
const players = (rows) =>
    db.discord_dm.findMany.mockImplementation(async ({ where, select }) =>
        select ?
            rows.map(({ user_id }) => ({ user_id }))
        :   rows.filter((row) => where.user_id.in.includes(row.user_id)),
    );
/** `answer(n)` is the answer for player n. */
const discord = (answer) =>
    sendDm.mockImplementation(async (channelId) => answer(Number(channelId.slice(1))));
const sameOrder = (ids) => ids;
const run = async (...lists) => {
    const runs = lists.map((changes) => notifyDirect(changes, sameOrder));
    await vi.runAllTimersAsync();
    await Promise.all(runs);
};
/** Record the time of each message, in milliseconds after `NOW`. */
const sendTimes = (answer = () => OK) => {
    const times = [];
    discord((n) => {
        times.push(Date.now() - NOW.getTime());
        return answer(n);
    });
    return times;
};

const ids = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `u${from + i}`);
const deleted = () => db.discord_dm.deleteMany.mock.calls.map(([{ where }]) => where);
const updates = (column) =>
    db.discord_dm.updateMany.mock.calls
        .map(([args]) => args)
        .filter(({ data }) => column in data);
/** The players whose `last_war` moved to the new result. */
const marked = () =>
    updates('last_war').flatMap(({ where, data }) => {
        expect(data).toEqual({ last_war: 162 });
        return where.user_id.in;
    });
/** All that the sender told the log and GlitchTip. */
const told = () =>
    JSON.stringify([
        vi.mocked(console.info).mock.calls,
        vi.mocked(console.error).mock.calls,
        reportError.mock.calls.map(([error, context]) => [error.message, context]),
    ]);

beforeEach(async () => {
    vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', 'bot-token');
    vi.stubEnv('BETTER_AUTH_URL', 'https://example.test');
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.resetModules();
    ({ default: db } = await import('@/db/db'));
    ({ sendDm } = await import('@/shared/utils/discordApi.mjs'));
    ({ reportError } = await import('@/shared/utils/observability.mjs'));
    ({ changeLine, directBody } = await import('@/update/discordNotifier.mjs'));
    ({ notifyDirect } = await import('@/update/directNotifier.mjs'));
    vi.useFakeTimers({ now: NOW });
    discord(() => OK);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('who gets a message', () => {
    test('reads only rows that can need the list', async () => {
        await run([WON, BATTLE]);
        expect(db.discord_dm.findMany).toHaveBeenCalledExactlyOnceWith({
            where: { OR: [{ battles: true }, { last_war: { lt: 162 } }] },
            select: { user_id: true },
        });
    });

    test('sends nothing without a token, a change or a row', async () => {
        players([]);
        await run([]);
        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', '');
        await run([WON]);
        expect(db.discord_dm.findMany).not.toHaveBeenCalled();

        vi.stubEnv('AUTH_DISCORD_BOT_TOKEN', 'bot-token');
        await run([WON]);
        expect(db.discord_dm.findMany).toHaveBeenCalledTimes(1);
        expect(sendDm).not.toHaveBeenCalled();
        expect(console.info).not.toHaveBeenCalled();
    });

    test('sends a result once and moves the mark', async () => {
        players(many(2));
        await run([WON]);
        const body = directBody([changeLine(WON)]);
        expect(sendDm.mock.calls).toEqual([
            ['c1', body],
            ['c2', body],
        ]);
        expect(marked()).toEqual(['u1', 'u2']);
    });

    test('a row with War won off gets the mark and no message', async () => {
        players([player(1, { war_won: false })]);
        await run([WON]);
        expect(sendDm).not.toHaveBeenCalled();
        expect(marked()).toEqual(['u1']);
    });

    test('a player who stopped gets nothing', async () => {
        db.discord_dm.findMany
            .mockResolvedValueOnce([{ user_id: 'u1' }, { user_id: 'u2' }])
            .mockResolvedValueOnce([player(1)]);
        await run([WON]);
        expect(sendDm).toHaveBeenCalledExactlyOnceWith('c1', expect.anything());
    });

    test('shuffles the players by default', async () => {
        players(many(3));
        let next = 3;
        vi.spyOn(Math, 'random').mockImplementation(() => next-- / 10);
        const sending = notifyDirect([WON]);
        await vi.runAllTimersAsync();
        await sending;
        const [, [{ where }]] = db.discord_dm.findMany.mock.calls;
        expect(where.user_id.in).toEqual(['u3', 'u2', 'u1']);
    });
});

describe('the speed', () => {
    test('sends 10 messages a second', async () => {
        players(many(25));
        const sending = notifyDirect([WON], sameOrder);
        await vi.advanceTimersByTimeAsync(0);
        expect(sendDm).toHaveBeenCalledTimes(10);
        await vi.advanceTimersByTimeAsync(999);
        expect(sendDm).toHaveBeenCalledTimes(10);
        await vi.advanceTimersByTimeAsync(1);
        expect(sendDm).toHaveBeenCalledTimes(20);
        await vi.advanceTimersByTimeAsync(1000);
        expect(sendDm).toHaveBeenCalledTimes(25);
        await vi.runAllTimersAsync();
        await sending;
    });

    test('keeps that speed between two runs', async () => {
        players([player(1, { battles: true })]);
        const times = sendTimes();
        await run([BATTLE], [BATTLE]);
        expect(times).toEqual([0, 1000]);
    });

    test('keeps that speed after a run that could not store its marks', async () => {
        players([player(1, { battles: true })]);
        const times = sendTimes();
        db.discord_dm.updateMany.mockRejectedValueOnce(new Error('is down'));
        await run([WON, BATTLE], [BATTLE]);
        expect(times).toEqual([0, 1000]);
    });

    test('waits for a short 429', async () => {
        players(many(11));
        const times = sendTimes((n) => (n === 1 ? { status: 429, retryAfter: 3 } : OK));
        await run([WON]);
        expect(times).toEqual([...Array(10).fill(0), 3000]);
        expect(marked()).toEqual(ids(2, 11));
    });
});

describe('the answers', () => {
    test('a refusal deletes the row at the end', async () => {
        players(many(12));
        discord((n) => (n === 1 ? REFUSED : OK));
        await run([WON]);
        expect(deleted()).toEqual([{ user_id: 'u1', connected_at: SINCE }]);
        expect(db.discord_dm.deleteMany.mock.invocationCallOrder[0]).toBeGreaterThan(
            sendDm.mock.invocationCallOrder[11],
        );
        expect(marked()).toEqual(ids(2, 12));
        expect(vi.mocked(console.info).mock.calls).toEqual([
            ['Discord direct messages: 11 sent, 1 refused, 0 waiting'],
        ]);
        expect(reportError).not.toHaveBeenCalled();
    });

    test.each([
        ['no answer', { status: 0 }],
        ['500', { status: 500 }],
        ['403 with another code', { status: 403, code: 40001 }],
        ['403 without a code', { status: 403 }],
    ])('keeps the row and the mark: %s', async (_name, answer) => {
        players([player(1)]);
        discord(() => answer);
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(1);
        expect(deleted()).toEqual([]);
        expect(db.discord_dm.updateMany).not.toHaveBeenCalled();
        expect(reportError).not.toHaveBeenCalled();
    });

    test('one 404 does not stop the others', async () => {
        players(many(12));
        discord((n) => (n === 1 ? { status: 404, code: 10003 } : OK));
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(12);
        expect(marked()).toEqual([...ids(2, 12), 'u1']);
        expect(deleted()).toEqual([]);
        expect(reportError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
            stage: 'discord-dm',
            statuses: [404],
        });
        expect(told()).not.toMatch(/[ucd]1\b/);
    });

    test('a failed message without the result does not hold the mark', async () => {
        players([player(1, { war_won: false, battles: true })]);
        discord(() => ({ status: 500 }));
        await run([WON, BATTLE]);
        expect(sendDm).toHaveBeenCalledTimes(1);
        expect(marked()).toEqual(['u1']);
    });

    test('a 2xx empties refused_at', async () => {
        players([player(1, { battles: true, refused_at: SINCE }), player(2)]);
        await run([BATTLE]);
        expect(updates('refused_at')).toEqual([
            { where: { user_id: { in: ['u1'] } }, data: { refused_at: null } },
        ]);
    });
});

describe('a run that ends early', () => {
    test('an outage is not reported', async () => {
        players(many(40));
        discord(() => ({ status: 500 }));
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(10);
        expect(reportError).not.toHaveBeenCalled();
        expect(deleted()).toEqual([]);
    });

    test('6 refusals in the first 10 end the run', async () => {
        players(many(40));
        discord((n) => (n <= 6 ? REFUSED : OK));
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(10);
        expect(deleted()).toEqual([]);
        expect(updates('refused_at').map(({ where }) => where)).toEqual(
            ids(1, 6).map((user_id) => ({ user_id, connected_at: SINCE })),
        );
        for (const { data } of updates('refused_at'))
            expect(data.refused_at).toBeInstanceOf(Date);
        expect(marked()).toEqual(ids(7, 10));
        expect(reportError).toHaveBeenCalledTimes(1);
        expect(told()).not.toMatch(/[ucd]\d+\b/);
    });

    test('10 answers 400 end the run and move no mark', async () => {
        players(many(40));
        discord(() => ({ status: 400 }));
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(10);
        expect(updates('last_war')).toEqual([]);
        expect(reportError).toHaveBeenCalledTimes(1);
    });

    test('5 refusals and nothing else delete 5 rows', async () => {
        players(many(5));
        discord(() => REFUSED);
        await run([WON]);
        expect(deleted().map(({ user_id }) => user_id)).toEqual(ids(1, 5));
    });

    test('one refusal in each of 10 batches deletes 10 rows', async () => {
        players(many(100));
        discord((n) => (n % 10 === 1 ? REFUSED : OK));
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(100);
        expect(deleted()).toHaveLength(10);
    });

    test('only the last 30 messages count', async () => {
        players(many(100));
        discord((n) => (n <= 50 ? OK : { status: 500 }));
        await run([WON]);
        // 20 of the last 30 failed, but only 20 of all 70.
        expect(sendDm).toHaveBeenCalledTimes(70);
    });

    test('a second refusal deletes only after 24 hours', async () => {
        const ago = (hours) => ({ refused_at: new Date(NOW.getTime() - hours * HOUR) });
        players([player(1, ago(25)), player(2, ago(23)), ...many(6).slice(2)]);
        discord(() => REFUSED);
        await run([WON]);
        expect(deleted()).toEqual([{ user_id: 'u1', connected_at: SINCE }]);
        expect(updates('refused_at').map(({ where }) => where.user_id)).toEqual(
            ids(3, 6),
        );
    });

    test('a 401 ends the run and changes no refused row', async () => {
        players(many(40));
        discord((n) =>
            n === 1 ? REFUSED
            : n === 2 ? { status: 401 }
            : OK,
        );
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(10);
        expect(marked()).toEqual(ids(3, 10));
        expect(deleted()).toEqual([]);
        expect(updates('refused_at')).toEqual([]);
        expect(reportError).toHaveBeenCalledTimes(1);
    });

    test.each([
        ['401', { status: 401 }],
        ['a long 429', { status: 429, retryAfter: 6 }],
    ])('%s wins over the check in the same batch', async (_name, answer) => {
        // Refused long ago, so the check alone would delete these rows.
        players(many(40, { refused_at: SINCE }));
        discord((n) => (n === 1 ? answer : REFUSED));
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(10);
        expect(deleted()).toEqual([]);
        expect(updates('refused_at')).toEqual([]);
    });

    test.each([
        ['6 s', { status: 429, retryAfter: 6 }, 6000],
        ['no readable wait', { status: 429 }, 60_000],
    ])('a long 429 pauses all runs: %s', async (_name, answer, pause) => {
        players([player(1, { battles: true })]);
        discord(() => answer);
        const reads = () => db.discord_dm.findMany.mock.calls.length;
        // The second list waits when the pause starts.
        await run([BATTLE], [BATTLE]);
        expect(reads()).toBe(2);
        expect(sendDm).toHaveBeenCalledTimes(1);

        discord(() => OK);
        vi.setSystemTime(NOW.getTime() + pause - 1);
        await run([WON, BATTLE]);
        expect(reads()).toBe(2);

        vi.setSystemTime(NOW.getTime() + pause);
        await run([BATTLE]);
        expect(sendDm).toHaveBeenCalledTimes(2);
        expect(reportError).toHaveBeenCalledTimes(1);
    });

    test('reports an early end once', async () => {
        players(many(6, { battles: true }));
        discord(() => REFUSED);
        await run([BATTLE]);
        await run([BATTLE]);
        expect(reportError).toHaveBeenCalledTimes(1);

        // Complete, but no message arrived: the cause can still be there.
        players([player(1, { battles: true })]);
        await run([BATTLE]);
        players(many(6, { battles: true }));
        await run([BATTLE]);
        expect(reportError).toHaveBeenCalledTimes(1);

        discord(() => OK);
        await run([BATTLE]);
        discord(() => REFUSED);
        await run([BATTLE]);
        expect(reportError).toHaveBeenCalledTimes(2);
    });
});

describe('the queue', () => {
    test('two lists give two runs', async () => {
        let lastWar = 161;
        db.discord_dm.findMany.mockImplementation(async ({ select }) =>
            select ?
                [{ user_id: 'u1' }]
            :   [player(1, { battles: true, last_war: lastWar })],
        );
        db.discord_dm.updateMany.mockImplementation(async ({ data }) => {
            lastWar = data.last_war;
        });
        await run([WON, BATTLE], [WON, BATTLE]);
        expect(sendDm.mock.calls.map(([, body]) => body)).toEqual([
            directBody([changeLine(WON), changeLine(BATTLE)]),
            directBody([changeLine(BATTLE)]),
        ]);
    });

    test('drops a list with only results while a run is active', async () => {
        players([player(1, { battles: true })]);
        await run([BATTLE], [WON]);
        expect(sendDm).toHaveBeenCalledExactlyOnceWith(
            'c1',
            directBody([changeLine(BATTLE)]),
        );
        await run([WON]);
        expect(sendDm).toHaveBeenCalledTimes(2);
    });

    test('a run that throws does not stop the next', async () => {
        players([player(1, { battles: true })]);
        db.discord_dm.findMany.mockRejectedValueOnce(
            Object.assign(new Error('Invalid query for u1'), { code: 'P2024' }),
        );
        await run([BATTLE], [BATTLE]);
        expect(sendDm).toHaveBeenCalledTimes(1);
        expect(reportError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
            stage: 'discord-dm',
            code: 'P2024',
        });
        expect(told()).not.toContain('u1');
    });
});
