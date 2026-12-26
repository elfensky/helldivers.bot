# Discord direct messages 2/4: switch on and off

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The server can connect a player through Discord, and save, test and stop the messages.

**Architecture:** The two OAuth routes for channels also serve a player. The kind is a part of the `state` value. `storeDirectMessages()` sends the first message and stores the row only after a `2xx`. No page links to this yet.

**Tech Stack:** Next.js 16 route handlers and server actions, Prisma, Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-discord-direct-messages-design.md`, mostly § Switch on, § Switch off and § Security. **Needs:** plan 1.

**Start only after check 4 of the spec** (the flow on a phone with the Discord app). If that check fails, the flow changes and this plan is wrong.

## Global Constraints

- All constraints of plan 1.
- The callback compares the whole `state` with the cookie before it reads the kind.
- The one redirect URL stays `/api/discord/callback`.
- The first message is: `**War news is on** Hellbot messages you here with the news you chose.`
- The connection and the test count against the limit `push` (20 a minute for each user).

## Review Focus

- The player reloads the callback URL: no second message, and the page says `failed`. (Task 2)
- The player opens the channel menu in one tab and the direct messages in another: the older tab gives `failed` and never the wrong kind. (Task 2)
- The player connects a second Discord account: the row moves to it, and the choices stay. (Task 1)
- The database fails after the first message: `failed`, and the report has no Discord ID. (Task 1)
- A form contains a foreign `user_id` or `discord_id`: it has no effect. (Task 3)

---

### Task 1: Store a player

**Files:**

- Create: `src/features/discord/directMessages.mjs`
- Test: `src/features/discord/directMessages.test.mjs`

**Interfaces:**

- Consumes: `openDm`, `sendDm`, `isRefusal`, `directBody` (plan 1); `startMarker`, `readWars`
- Produces: `export async function storeDirectMessages(userId, discordId) // → Promise<'dm-on' | 'dm-refused' | 'failed'>`

- [ ] **Step 1: Write the failing tests** (mock `openDm`, `sendDm` and `readWars`; war 163 runs, so the marker is 162)

| Test | Assertion |
|---|---|
| `stores the player after the first message` | order: `openDm(DISCORD)`, `sendDm(CHANNEL, directBody([FIRST]))`, then `$transaction`; result `dm-on` |
| `one row for a user and one for a Discord account` | `deleteMany({ where: { discord_id: DISCORD, user_id: { not: 'u1' } } })` and `upsert({ where: { user_id: 'u1' }, create: { user_id: 'u1', discord_id: DISCORD, channel_id: CHANNEL, last_war: 162 }, update: { discord_id: DISCORD, channel_id: CHANNEL, connected_at: expect.any(Date), refused_at: null } })`, both in one `$transaction`. `update` has no toggle and no `last_war` |
| `a refusal deletes the row of that Discord account` | `50278` and `50007`: `deleteMany({ where: { discord_id: DISCORD } })`, no `upsert`, `dm-refused` |
| `stores nothing without a 2xx` | `openDm` → `{ status: 0 }`, `{ status: 400, code: 40003 }`, `{ status: 200 }` without `channelId`; `sendDm` → `0`, `429`, `500`, `403` with code `40001`: `failed`, no write |
| `a database error is reported without an ID` | `$transaction` rejects with `Object.assign(new Error(DISCORD), { code: 'P2002' })`: `failed`; `JSON.stringify` of the arguments and the message of the error in `reportError` contain `P2002` and not `DISCORD` |

- [ ] **Step 2:** Run `npx vitest run src/features/discord/directMessages.test.mjs`. Expected: FAIL. Implement. Read the wars before the first message, so that fewer errors can come after it. Follow the error handling of `storeConnection()`. Expected: PASS.

- [ ] **Step 3:** Commit: `feat(discord): store a player who wants direct messages`.

---

### Task 2: The two routes

**Files:**

- Modify: `src/features/discord/connection.mjs`
- Modify: `src/app/api/discord/connect/route.js`, `src/app/api/discord/callback/route.js`
- Test: `src/app/api/discord/connect/route.test.mjs`, `src/app/api/discord/callback/route.test.mjs`

**Interfaces:**

- Consumes: `exchangeIdentity` (plan 1), `storeDirectMessages` (task 1)
- Produces in `connection.mjs`:

```js
export const newState = (kind) => // 'me' | 'channel' → `${kind}.${randomUUID()}`
export const kindOf = (state) => // → 'me' | 'channel' | null
export const profileUrl = (result, channel) => // new results: 'dm-on' | 'dm-refused' | 'dm-cancelled'
```

| Result | Address |
|---|---|
| `dm-on`, `dm-refused`, `dm-cancelled` | `/profile/discord?discord=<result>#messages` |
| `connected`, `cancelled`, `limit` | as today, plus `#servers` |
| `failed` | as today, no `#` |

- [ ] **Step 1: Write the failing tests for `connect`**

| Test | Assertion |
|---|---|
| `asks Discord to add Hellbot to the player` | `?for=me`: the parameters without `state` are exactly `response_type: 'code'`, `client_id`, `scope: 'identify applications.commands'`, `integration_type: '1'`, `redirect_uri`. `state` matches `/^me\.[0-9a-f-]{36}$/` and is the value of the cookie |
| `10 channels do not stop a player` | `count` is 10, `?for=me`: goes to `discord.com`, and `count` is not called |
| `without the bot token a player cannot start` | token `''`, `?for=me`: `/profile/discord?discord=failed` |
| `another value of for is a channel` | `?for=x`: scope `webhook.incoming bot`, `state` starts with `channel.` |

- [ ] **Step 2: Write the failing tests for `callback`.** `STATE` becomes `channel.state-from-the-cookie`. Add `ME = 'me.state-from-the-cookie'`, and mock `exchangeIdentity`, `checkRateLimit` and `storeDirectMessages`.

| Test | Assertion |
|---|---|
| `connects a player` | `exchangeIdentity('abc', <callback URL>)`, `storeDirectMessages('u1', DISCORD)`, `…?discord=dm-on#messages`; `exchangeCode` is not called |
| `gives the result of the store` | `dm-refused` → `#messages`; `failed` → no `#` |
| `the player cancelled` | `error=access_denied` with `ME`: `dm-cancelled#messages` |
| `a state without a known kind fails` | cookie and URL both `state-1`, then both `x.state-1`: `failed`, nothing exchanged |
| `the kind comes only from the state of the cookie` | URL `ME`, cookie `STATE`: `failed`, nothing exchanged. A parameter `for=me` with `STATE` stays a channel |
| `too many tries` | limit `{ ok: false, retryAfter: 9 }`: `failed`, `exchangeIdentity` is not called, `checkRateLimit('push', 'u1')` |
| `Discord refuses the code, for example after a reload` | `exchangeIdentity` → `null`: `failed`, nothing stored |

- [ ] **Step 3:** Run `npx vitest run src/app/api/discord`. Expected: FAIL. Implement. In the callback, one function for each kind, after the shared checks. Expected: PASS; in the old tests only the `state` and the `#servers` change.

- [ ] **Step 4:** Commit: `feat(discord): connect a player through the two OAuth routes`.

---

### Task 3: Read, save, test and stop

**Files:**

- Modify: `src/features/discord/actions.mjs`
- Test: `src/features/discord/actions.test.mjs`

**Interfaces:**

- Consumes: `sendDm`, `isRefusal`, `directBody` (plan 1), `TOGGLES`
- Produces:

```js
export async function getDirectMessages() // → { data: { isAvailable: boolean, row: { channel_id, <six toggles> } | null } } | { errors: { auth } }
export async function saveDirectMessages(_, formData) // the six toggles → DiscordActionState
export async function testDirectMessages(_, formData) // → DiscordActionState
export async function stopDirectMessages(_, formData) // → DiscordActionState
```

- [ ] **Step 1: Write the failing tests**

| Test | Assertion |
|---|---|
| `needs a session` (add the four to the list that exists) | `{ errors: { auth: 'no session' } }`, no read, no write, no `sendDm` |
| `reads the own row without the Discord ID` | `findUnique({ where: { user_id: 'u1' }, select })`; `select` has `channel_id` and the six toggles, and not `discord_id` |
| `is not available without the bot token` | token `''`: `{ isAvailable: false, row: null }` |
| `saves the toggles of the own row` | a form with `war_won`, `battles`, `user_id=u2`, `discord_id=1`: `updateMany({ where: { user_id: 'u1' }, data })`, `data` has exactly the six toggles, two are `true`; `revalidatePath('/profile', 'layout')`; `{ data: { saved: true } }` |
| `says that the messages are off` | save with `count: 0`, and test without a row: `errors.general` is `Direct messages are off. Reload the page.` |
| `sends a test` | `directBody(['**Test message** Hellbot is on duty here.'])` to `channel_id`; `{ data: { sent: true } }`; `refused_at: null` for `u1` |
| `a test that is refused deletes the row` | `50278`, `50007`: `deleteMany({ where: { user_id: 'u1', connected_at } })`, `removed: true`, the text below, no `revalidatePath` |
| `a test without an answer keeps the row` | `{ status: 0 }`: `Discord did not accept the message (no answer). Try again later.`, nothing deleted |
| `limits the tests` | as the test for channels: `Too many tests. Try again in 9 seconds.` |
| `stops the messages` | `deleteMany({ where: { user_id: 'u1' } })`, `{ data: { removed: true }, removed: true }`, no `revalidatePath`, no call to Discord |

The text after a refused test, in `errors.general`: `Discord does not let Hellbot message you any more. This happens when you remove or block Hellbot. If you blocked it, unblock it first. Then switch the messages on again. Your choices start again.` The page puts "Direct messages are off." before it.

- [ ] **Step 2:** Run `npx vitest run src/features/discord/actions.test.mjs`. Expected: FAIL. Implement. Expected: PASS.

- [ ] **Step 3:** Run the four gate commands. Commit: `feat(discord): add the actions for direct messages`.
