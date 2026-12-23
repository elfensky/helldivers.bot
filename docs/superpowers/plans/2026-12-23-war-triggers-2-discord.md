# War triggers 2/3: Discord sender and connection

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A user connects a Discord channel through Discord's own menu, and the channel gets the war changes.

**Architecture:** `src/shared/utils/discordApi.mjs` is the only file that calls Discord. `src/update/discordNotifier.mjs` is the second sender after web push. Two GET routes run the `webhook.incoming` OAuth flow with the existing Hellbot application.

**Tech Stack:** Built-in `fetch`, `Sentry.suppressTracing`, Zod, Prisma. No Discord library.

**Spec:** `docs/superpowers/specs/2026-12-23-discord-announcements-design.md`. **Needs:** plan 1.

## Global Constraints

- All constraints of plan 1.
- Each call to Discord runs inside `Sentry.suppressTracing`, with a 5 s timeout. The token never goes to a log, an error report or the browser.
- Webhook URLs are built from a validated ID and token. Discord's `url` field is never used.
- `allowed_mentions` always has `parse: []` plus at most the one configured ID.
- The ping goes only with `war_won` and `war_lost`, and with the test message.
- At most 50 requests at the same time. At most 10 connections per user.
- `404` and `401` delete the row. `429` and network errors are not reported to GlitchTip.

## Review Focus

- Discord is slow for all channels: the poll response is not delayed, and web push is still sent. (Task 2)
- A long change list passes Discord's limit of 2000 characters: the message is shortened, not refused. (Task 2)
- The user opens the callback URL again (reload, back button): no second webhook, a clear message. (Task 3)
- The database write fails after Discord made the webhook: the webhook is deleted in Discord. (Task 3)
- A label or name from Discord contains `@everyone` or Markdown: it pings nobody. (Task 2)

---

### Task 1: The Discord client

**Files:**

- Create: `src/shared/utils/discordApi.mjs`
- Test: `src/shared/utils/discordApi.test.mjs`

**Interfaces:**

- Produces:

```js
/** @typedef {{ id: string, token: string }} WebhookRef */
export function postWebhook(ref, body) // → Promise<number>: HTTP status, 0 for a network error or timeout
export function deleteWebhook(ref) // → Promise<number>: same
export function exchangeCode(code, redirectUri) // → Promise<{ id, token, guild_id, channel_id, name } | null>
```

- [ ] **Step 1: Write the failing tests** (stub `fetch`; mock `@sentry/nextjs` with `suppressTracing: vi.fn((cb) => cb())` and `captureException: vi.fn()`)

| Test                                            | Assertion                                                                                                                                                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `posts to the webhook and waits for the answer` | `POST https://discord.com/api/v10/webhooks/<id>/<token>?wait=true`, JSON body, `signal` is set, result 200                                                                                                      |
| `never traces the URL`                          | `fetch` is called only inside the `suppressTracing` callback, for all three functions                                                                                                                           |
| `a network error gives 0 and reports nothing`   | `fetch` rejects → 0, and `captureException` is not called                                                                                                                                                       |
| `deletes the webhook`                           | `DELETE` on the same URL without a query                                                                                                                                                                        |
| `refuses a bad ID or token`                     | ID `1/../2` → 0, and `fetch` is not called                                                                                                                                                                      |
| `exchanges the code`                            | form-encoded `POST https://discord.com/api/v10/oauth2/token` with `grant_type`, `code`, `redirect_uri`, and Basic auth from `AUTH_DISCORD_ID` and `AUTH_DISCORD_SECRET`; the result has exactly the five fields |
| `a bad answer gives null`                       | status 400, and a body without `webhook` → `null`                                                                                                                                                               |

- [ ] **Step 2:** Run `npx vitest run src/shared/utils/discordApi.test.mjs`. Expected: FAIL.

- [ ] **Step 3:** Implement. Do not use `tryCatch` around `fetch`: it reports each caught error to GlitchTip. Use `promise.then(onOk, onError)`. Zod: IDs are `/^\d{17,20}$/`, tokens `/^[\w-]{20,200}$/`, `name` is a string or null.

- [ ] **Step 4:** Run the test. Expected: PASS. Commit: `feat(discord): add the webhook client`.

---

### Task 2: The Discord sender

**Files:**

- Create: `src/update/discordNotifier.mjs`
- Test: `src/update/discordNotifier.test.mjs`
- Modify: `src/app/api/h1/update/route.js` (one more entry in the sender list) and `route.test.mjs`

**Interfaces:**

- Consumes: `WarChange`, `withoutRepeats`, `changeText` (plan 1); `postWebhook` (Task 1)
- Produces: `notifyDiscord(changes: WarChange[]): Promise<void>`
- Produces: `buildDiscordMessage(changes: WarChange[], ping: { type: 'role'|'user', id: string } | null): { content: string, allowed_mentions: object }`

Toggle for each kind: `war_won`, `war_lost` and `war_started` use the column with the same name; `faction_*` → `factions`; `event_*` → `battles`; `sector_*` → `sectors`.

- [ ] **Step 1: Write the failing tests**

| Test                                                 | Assertion                                                                                                                                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sends one message per channel with all its changes` | battles and sectors on, 3 changes → one `postWebhook`, 3 lines                                                                                        |
| `sends nothing when no toggle fits`                  | `postWebhook` not called                                                                                                                              |
| `sends a war result once`                            | `last_war` 161, `war_won` 162, status 200 → row updated to `last_war: 162`; with `last_war` 162 → not called                                          |
| `tries again after a failure`                        | status 0, 429 and 500 → `last_war` not updated                                                                                                        |
| `skips a result with the toggle off`                 | `war_lost` off → nothing sent, `last_war` updated                                                                                                     |
| `pings only for war results`                         | role ping and `war_won` → content starts with `<@&ID>`, `allowed_mentions: { parse: [], roles: [ID] }`; only battles → `{ parse: [] }` and no mention |
| `pings a user`                                       | `<@ID>` and `users: [ID]`                                                                                                                             |
| `removes a dead webhook`                             | 404 and 401 → `deleteMany({ where: { id } })`                                                                                                         |
| `reports an unexpected answer without the token`     | 400 → one `reportError`, and its arguments as JSON do not contain the token                                                                           |
| `one bad channel does not stop the others`           | first 500, second 200 → both called                                                                                                                   |
| `never more than 50 at the same time`                | 51 channels → call 51 waits for the first batch                                                                                                       |
| `shortens a long list`                               | 60 changes → `content` at most 2000 characters, last line `…and N more`                                                                               |

Route test: `notifyPush` rejects → `notifyDiscord` still gets the list, and the other way around with `stage: 'discord-notify'`.

- [ ] **Step 2:** Run both test files. Expected: FAIL.

- [ ] **Step 3:** Implement. A line is `**title** body`. A war result is always the first line.

- [ ] **Step 4:** Run `npx vitest run src/update src/app/api/h1/update`. Expected: PASS. Commit: `feat(discord): send war changes to connected channels`.

---

### Task 3: Connect a channel

**Files:**

- Create: `src/app/api/discord/connect/route.js` and `route.test.mjs`
- Create: `src/app/api/discord/callback/route.js` and `route.test.mjs`

**Interfaces:**

- Consumes: `requireSession`, `exchangeCode`, `deleteWebhook`, `loadWars`, `startMarker`
- Produces: `GET /api/discord/connect`, `GET /api/discord/callback`. Both answer with a redirect to `/profile?discord=<result>`; `<result>` is `connected`, `cancelled`, `limit` or `failed`.

- [ ] **Step 1: Write the failing tests for `connect`**
    - No session → redirect to `/sign-in`.
    - 10 connections → `/profile?discord=limit`.
    - Otherwise → `https://discord.com/oauth2/authorize` with `response_type=code`, `client_id`, `scope=webhook.incoming`, `redirect_uri=<BETTER_AUTH_URL>/api/discord/callback` and `state`. The same `state` is in the cookie `discord_oauth_state`: HttpOnly, SameSite=Lax, `Max-Age=600`, path `/api/discord`, Secure when `BETTER_AUTH_URL` is https.

- [ ] **Step 2: Write the failing tests for `callback`**

| Test                         | Assertion                                                                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `no session`                 | redirect to `/sign-in`, `exchangeCode` not called                                                                                      |
| `state missing or different` | `failed`, `exchangeCode` not called                                                                                                    |
| `the user cancelled`         | `?error=access_denied` → `cancelled`                                                                                                   |
| `Discord refuses the code`   | `exchangeCode` gives null → `failed`, nothing stored                                                                                   |
| `new channel`                | row created with the session's user, `label` = Discord's name or `Hellbot`, `last_war` = `startMarker(wars)` → `connected`             |
| `same channel again`         | old webhook deleted in Discord; the row gets the new `id`, `token`, `guild_id` and `user_id`; toggles, ping, label and `last_war` stay |
| `limit reached in between`   | new webhook deleted in Discord → `limit`                                                                                               |
| `the database fails`         | new webhook deleted in Discord → `failed`, and `reportError` is called without the token                                               |
| each result                  | the state cookie is cleared                                                                                                            |

- [ ] **Step 3:** Run `npx vitest run src/app/api/discord`. Expected: FAIL. Implement; compare `state` with `crypto.timingSafeEqual` on equal lengths. Export `methodNotAllowed` for the other methods, as the other routes do. Expected: PASS.

- [ ] **Step 4:** Run the four gate commands. Commit: `feat(discord): connect a channel through Discord's own menu`.
