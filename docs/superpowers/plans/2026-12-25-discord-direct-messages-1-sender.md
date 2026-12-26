# Discord direct messages 1/4: table and sender

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each poll sends the war changes to every player in the new table, without risk for the poll, web push or the channels.

**Architecture:** A new table `discord_dm` holds one row per player. `src/update/directNotifier.mjs` is the third sender. It runs outside the pass that `announcing` guards, one run at a time, 10 messages a second. The table stays empty until plan 4, so this plan changes nothing that a visitor sees.

**Tech Stack:** Prisma 7, Zod, built-in `fetch`, Vitest. No new package.

**Spec:** `docs/superpowers/specs/2026-12-24-discord-direct-messages-design.md`, mostly § Data, § Architecture and § Sending.

**The four plans, in order:** 1 table and sender · [2 switch on and off](2026-12-25-discord-direct-messages-2-connection.md) · [3 exit link and account data](2026-12-25-discord-direct-messages-3-account.md) · [4 the page](2026-12-25-discord-direct-messages-4-page.md). Each one is one PR into `develop`. The button comes last. `develop` can be released after plan 1, and then not before plan 4: from plan 2 on, the address `/api/discord/connect?for=me` switches the messages on, and the page has no Stop button until plan 4.

## Global Constraints

These hold for all four plans.

- Only `src/shared/utils/discordApi.mjs` calls Discord. Each call runs in `Sentry.suppressTracing` with the 5 s timeout, through `request()`.
- No log, error report or test output contains a Discord ID, a conversation ID or a token. A database error is reported with its code only.
- Do not wrap a call to Discord in `tryCatch`: it reports each error, and no answer from Discord is expected.
- `allowed_mentions` is always `{ parse: [] }` for a direct message.
- A refusal is status `403` with code `50278` or `50007`. The code in the body decides, not the status.
- The user comes from the session. A Discord ID comes only from an answer of Discord.
- Without `AUTH_DISCORD_BOT_TOKEN`, the sender does nothing and the page shows no section for direct messages.
- Tests sit beside their module. During the build, send messages only to the account of Andrei.
- Work PRs raise no version. Notes go under `## Unreleased` in `CHANGELOG.md`.

## Review Focus

- A player presses Stop while a run is active: that player gets nothing more. (Task 3)
- Discord is down for an hour: no report, no deleted row, and the war result arrives later. (Task 3)
- A list of 60 battles is longer than 2,000 characters: the exit link is still there. (Task 2)
- A `429` has a body that cannot be read: sending stops for 60 seconds, it does not continue at once. (Tasks 1 and 3)
- Two runs follow each other directly: together they still send at most 10 messages a second. (Task 3)

---

### Task 1: The table and the calls to Discord

**Files:**

- Modify: `prisma/schema.prisma` (region `DISCORD ANNOUNCEMENTS`, and one line in `User`)
- Create: `prisma/migrations/<timestamp>_add_discord_dm/migration.sql`
- Modify: `vitest.setup.mjs` (add `discord_dm: createModelMock()` below `discord_webhook`)
- Modify: `src/shared/utils/discordApi.mjs`
- Test: `src/shared/utils/discordApi.test.mjs`

**Interfaces:**

- Produces:

```js
/** @typedef {{ status: number, code?: number, retryAfter?: number }} DmAnswer - `status` 0: no answer. `code`: error code of Discord. `retryAfter`: seconds of a 429, missing if unreadable. */
export async function exchangeIdentity(code, redirectUri) // → Promise<string | null>: the Discord user ID
export async function openDm(discordId) // → Promise<DmAnswer & { channelId?: string }>
export async function sendDm(channelId, body) // → Promise<DmAnswer>
export const isRefusal = ({ status, code }) => // 403 with 50278 or 50007
```

- [ ] **Step 1: Add the model.** `User` gets `discordDm discord_dm?`.

```prisma
// One row per player who gets direct messages. The Discord ID never goes to a log or a report.
model discord_dm {
    user_id      String    @id
    discord_id   String    @unique
    channel_id   String
    war_won      Boolean   @default(true)
    war_lost     Boolean   @default(false)
    war_started  Boolean   @default(false)
    factions     Boolean   @default(false)
    battles      Boolean   @default(false)
    sectors      Boolean   @default(false)
    last_war     Int       // newest war result this player is done with
    connected_at DateTime  @default(now()) // new at each connection
    refused_at   DateTime? // first refusal in a run that the check ended
    user         User      @relation(fields: [user_id], references: [id], onDelete: Cascade)
}
```

- [ ] **Step 2:** Run `npx prisma migrate dev --create-only --name add_discord_dm`, then `npx prisma generate`. Expected: the SQL has one `CREATE TABLE`, one unique index, one foreign key, and nothing else.

- [ ] **Step 3: Write the failing tests** in the `describe` that exists, with its `fetchMock`, `json` and `untraced`.

| Test | Assertion |
|---|---|
| `reads who the user is` | `exchangeIdentity('abc', uri)` does `POST /oauth2/token` with Basic auth, then `GET /users/@me` with `Bearer access`, and gives `'111111111111111111'`. The answer of `/users/@me` also has `email`: the result is only the string |
| `gives null when Discord refuses the code or the user` | `400` at the first call: `null` and one `fetch`. `401` at the second call: `null`. An ID `'me'`: `null` |
| `opens a conversation` | `POST /users/@me/channels`, `Authorization: Bot bot-token`, body `{ recipient_id }`; result `{ status: 200, channelId: '323456789012345678' }` |
| `sends a direct message` | `POST /channels/<id>/messages` with the JSON body; result `{ status: 200 }` |
| `gives the code of a refusal` | body `{ code: 50278, message: 'x' }` with `403` → `{ status: 403, code: 50278 }`, without the message text |
| `gives the wait of a 429` | body `{ retry_after: 1.5 }` → `retryAfter` is `1.5` |
| `an unreadable body leaves the fields out` | `429` with body `<html>` → `{ status: 429 }`; `403` with `{ code: 'x' }` → `{ status: 403 }` |
| `no answer gives status 0` | `fetch` rejects → `{ status: 0 }` for `openDm` and `sendDm` |
| `calls nothing without a token or with a bad ID` | token `''`, or ID `'1/../2'` → `{ status: 0 }`, and `fetch` is not called |
| `never traces the URL` (extend the test that exists) | `untraced` is `true` for each call of the three functions |

- [ ] **Step 4:** Run `npx vitest run src/shared/utils/discordApi.test.mjs`. Expected: FAIL, the functions do not exist.

- [ ] **Step 5:** Implement. `exchangeCode` and `exchangeIdentity` share one private function for the token request. `openDm` and `sendDm` share one private `callBot(path, body)`. The header of the file names the second use of the bot token.

- [ ] **Step 6:** Run the test and `npm run typecheck`. Expected: PASS. Commit: `feat(discord): add the table and the calls for direct messages`.

---

### Task 2: One choice and one text for both Discord senders

**Files:**

- Modify: `src/update/discordNotifier.mjs`
- Test: `src/update/discordNotifier.test.mjs`

**Interfaces:**

- Produces:

```js
export const TOGGLE // exists, now exported
export const isResult = (change) => // exists, now exported
export function pickChanges(row, changes) // → { wanted: WarChange[], newest: number | null }
export const changeLine = (change) => // `**${title}** ${body}`
export function discordBody(lines, ping, limit = MAX_LENGTH) // `limit` is new
export function directBody(lines) // → { content, allowed_mentions: { parse: [] }, flags: 4 }
```

`row` has the six toggles and `last_war`, so a channel and a player both fit. `newest` is the highest season of the results above `last_war`, also when the toggle of the result is off. `wanted` went through `withoutRepeats`.

- [ ] **Step 1: Write the failing tests**

```js
describe('pickChanges', () => {
    const { last_war, ...toggles } = channel({ battles: true });
    test.each([
        ['a new result and a battle', 161, [WON, BATTLE], [WON, BATTLE], 162],
        ['a known result', 162, [WON, BATTLE], [BATTLE], null],
        ['a result with its toggle off', 161, [LOST], [], 162],
        ['no result', 161, [BATTLE, SECTOR], [BATTLE], null],
    ])('%s', (_name, last, changes, wanted, newest) => {
        expect(pickChanges({ ...toggles, last_war: last }, changes)).toEqual({ wanted, newest });
    });
});

describe('directBody', () => {
    const EXIT =
        '\n-# [Change or stop these messages](https://helldivers.bot/sign-in?to=discord)';
    beforeEach(() => vi.stubEnv('BETTER_AUTH_URL', 'https://helldivers.bot'));
    afterEach(() => vi.unstubAllEnvs());

    test('ends with the exit link, without a preview and without a ping', () => {
        expect(directBody([changeLine(WON)])).toEqual({
            content: `**War 162 is won** All enemy factions are defeated. Super Earth prevails.${EXIT}`,
            allowed_mentions: { parse: [] },
            flags: 4,
        });
    });
    test('keeps the link below a list that is too long', () => {
        const { content } = directBody(Array(60).fill(changeLine(BATTLE)));
        expect(content.length).toBeLessThanOrEqual(2000);
        expect(content).toMatch(/…and \d+ more\n-# \[Change/);
        expect(content.endsWith(EXIT)).toBe(true);
    });
});
```

- [ ] **Step 2:** Run `npx vitest run src/update/discordNotifier.test.mjs`. Expected: FAIL for the new tests only.

- [ ] **Step 3:** Implement. `sendTo` uses `pickChanges` in place of its own filter. Read `BETTER_AUTH_URL` when the function runs, not at import.

- [ ] **Step 4:** Run the test. Expected: PASS, and no old test changed. Commit: `refactor(discord): share the choice of changes and add the exit link`.

---

### Task 3: The sender

**Files:**

- Create: `src/update/directNotifier.mjs`
- Test: `src/update/directNotifier.test.mjs`
- Modify: `src/app/api/h1/update/route.js` (beside the line for `push-notify` in `announceChanges`)
- Test: `src/app/api/h1/update/route.test.mjs`

**Interfaces:**

- Consumes: `sendDm`, `isRefusal`, `DmAnswer` (task 1); `pickChanges`, `directBody`, `changeLine`, `isResult`, `TOGGLE` (task 2)
- Produces: `export function notifyDirect(changes, order = shuffled) // → Promise<void>, never rejects`. `order` takes and returns an array of user IDs, so a test needs no luck.

**State in the module:** the promise chain, the number of runs that wait or work, `pausedUntil`, and "an early end was reported".

**What a run does with the answers it holds:**

| End of the run | Refused rows | Unknown answers (such as `400`, `404`) |
|---|---|---|
| Complete | delete `where: { user_id, connected_at }` | `last_war` moves; one report for the run |
| The check ends it | `refused_at` = now if empty; delete if it is more than 24 hours old | nothing |
| `401`, or `429` with more than 5 s | nothing | nothing |

- After each batch, in each case: `last_war` = `newest` for the rows that are done with the result, and `refused_at` = null for each `2xx`.
- The check: of the last 30 messages, more than 5 **and** more than half without `2xx`.
- After a batch that sent something, also the last one, wait until 1 second after its start, or for the longest short `429`.
- One report for an early end. The next one only after a complete run that sent a message. No report if each failed message had status `0` or `5xx`.
- One `console.info` line for each run with messages: the numbers sent, refused and waiting.

- [ ] **Step 1: Write the failing tests.** The module has state, so `beforeEach` calls `vi.resetModules()` and then imports `db`, `sendDm`, `reportError` and `notifyDirect` again. Use fake timers, `now` = `2026-12-25T12:00:00Z`.

```js
const OK = { status: 200 };
const REFUSED = { status: 403, code: 50278 };
const SINCE = new Date('2026-12-01T00:00:00Z');
const player = (n, settings = {}) => ({
    user_id: `u${n}`, discord_id: `d${n}`, channel_id: `c${n}`,
    war_won: true, war_lost: false, war_started: false, factions: false, battles: false, sectors: false,
    last_war: 161, connected_at: SINCE, refused_at: null, ...settings,
});
/** The first read of a run selects the IDs, the other reads give rows. */
const players = (rows) =>
    db.discord_dm.findMany.mockImplementation(async ({ where, select }) =>
        select ? rows.map(({ user_id }) => ({ user_id }))
        : rows.filter((row) => where.user_id.in.includes(row.user_id)));
/** `answer(n)` is the answer for player n. */
const discord = (answer) =>
    sendDm.mockImplementation(async (channelId) => answer(Number(channelId.slice(1))));
const run = async (...lists) => {
    const runs = lists.map((changes) => notifyDirect(changes, (ids) => ids));
    await vi.runAllTimersAsync();
    await Promise.all(runs);
};
const many = (count, settings) => Array.from({ length: count }, (_, i) => player(i + 1, settings));
const deleted = () => db.discord_dm.deleteMany.mock.calls.map(([{ where }]) => where);
```

| Test | Set | Assertion |
|---|---|---|
| `reads only rows that can need the list` | `[WON, BATTLE]` | first `findMany` has `where: { OR: [{ battles: true }, { last_war: { lt: 162 } }] }` and `select: { user_id: true }` |
| `sends nothing without a token, a change or a row` | token `''`; `[]`; no rows | no `sendDm`; the first two also have no `findMany` |
| `sends a result once and moves the mark` | 2 rows, `OK` | 2 messages with `directBody`; `updateMany` for `u1`, `u2` with `last_war: 162` |
| `a row with War won off gets the mark and no message` | `war_won: false` | no `sendDm`; `last_war: 162` |
| `a player who stopped gets nothing` | the second read gives only `u1` of `u1`, `u2` | one message |
| `sends 10 messages a second` | 25 rows | 10 calls at 0 ms, 20 at 1,000 ms, 25 at 2,000 ms |
| `keeps that speed between two runs` | 1 row with battles, two lists `[BATTLE]` | the second message starts 1,000 ms after the first |
| `waits for a short 429` | first batch has one `{ status: 429, retryAfter: 3 }` | the second batch starts at 3,000 ms; the row keeps its mark |
| `a refusal deletes the row at the end` | row 1 `REFUSED`, 11 `OK` | `deleted()` is `[{ user_id: 'u1', connected_at: SINCE }]`, after the last `sendDm` |
| `keeps the row and the mark` | `each`: `0`, `500`, `403` with code `40001`, `403` without a code | nothing deleted, no mark, no `reportError` |
| `an outage is not reported` | 40 rows, all `500` | 10 calls, no report, nothing deleted |
| `one 404 does not stop the others` | row 1 `404`, 11 `OK` | 12 messages; at the end `u1` has the mark; one report without `u1`, `d1` or `c1` |
| `6 refusals in the first 10 end the run` | rows 1–6 of 40 `REFUSED` | 10 calls; nothing deleted; `refused_at` set for 6 rows; `u7`–`u10` have the mark; one report |
| `10 answers 400 end the run and move no mark` | 40 rows | 10 calls, no `updateMany` with `last_war` |
| `5 refusals and nothing else delete 5 rows` | 5 rows | 5 deletes |
| `one refusal in each of 10 batches deletes 10 rows` | 100 rows, `n % 10 === 1` | 100 calls, 10 deletes |
| `a second refusal deletes only after 24 hours` | the check ends the run; `refused_at` 25 h ago for `u1`, 23 h ago for `u2` | only `u1` deleted |
| `a 2xx empties refused_at` | `refused_at` set, `OK` | `updateMany` with `refused_at: null` |
| `a 401 ends the run and changes no refused row` | 40 rows, row 1 `REFUSED`, row 2 `401` | 10 calls; the 8 with `OK` have the mark; nothing deleted |
| `a long 429 pauses all runs` | `each`: `retryAfter` `6`, and missing (60 s) | a list during the pause reads nothing, also a list that waited when the pause started; the first list after it is sent |
| `reports an early end once` | two runs that end early, then a complete run with a message, then an early end | 1 report after the second, 2 after the last |
| `two lists give two runs` | `[WON, BATTLE]` twice, the second read has `last_war: 162` | the result goes once, the battle twice |
| `drops a list with only results while a run is active` | `[BATTLE]`, then `[WON]` | one run |
| `a run that throws does not stop the next` | `findMany` rejects once | the second list is sent; one report with `stage: 'discord-dm'` |

- [ ] **Step 2:** Run `npx vitest run src/update/directNotifier.test.mjs`. Expected: FAIL, the module does not exist.

- [ ] **Step 3:** Implement. One function for a run, one for the sending of a row, one for the end of a run. The numbers 10, 1,000 ms, 30, 5, 5 s, 60 s and 24 h are named constants.

- [ ] **Step 4:** Run the test. Expected: PASS.

- [ ] **Step 5: Write the failing route tests** (mock `notifyDirect` as `notifyPush` is mocked): `the direct sender gets the same list`, and `a slow direct sender holds neither the channels nor the next pass`, after the example of the test for a slow `notifyPush`. Add `after(() => notifyDirect(changes));`. Run `npx vitest run src/app/api/h1/update`. Expected: PASS.

- [ ] **Step 6:** Add the developer note under `## Unreleased`, "Technical notes". Run the four gate commands. Commit: `feat(discord): send war news as direct messages`.
