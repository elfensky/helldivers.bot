# War triggers 3/3: settings page and account data

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The user manages the connected channels on `/profile`, and account export and deletion include them.

**Architecture:** A new feature folder `src/features/discord/` holds the server actions and the two components. It follows the API key section of `src/features/account/`: a server component lists the rows, and client forms use `useActionState`.

**Tech Stack:** React 19 server actions, `next/form`, Zod, Tailwind tokens from `src/app/layout.css`.

**Spec:** `docs/superpowers/specs/2026-12-23-discord-announcements-design.md`. **Needs:** plans 1 and 2.

## Global Constraints

- All constraints of plans 1 and 2.
- The token is never selected in a query whose result goes to a component or to the export.
- Each action reads the user from the session, never from the form, and filters by `user_id`.
- Each interactive element has `data-umami-event="discord-<action>"`. Border radius stays 0.
- Dates render in UTC.

## Review Focus

- The user pastes a role name (`@Mods`) in place of an ID: a clear error, and the old ping stays. (Task 1)
- The webhook was deleted in Discord before the user clicks **Remove** or **Send test**: the row goes away with a clear message. (Task 1)
- A user without a Discord sign-in (GitHub or Google): no "me" choice, all else works. (Task 2)
- Discord does not answer during account deletion: the account is still deleted. (Task 3)
- A user changes a hidden `id` field to the ID of another user's channel: nothing changes. (Task 1)

---

### Task 1: Server actions

**Files:**

- Create: `src/features/discord/parsePing.mjs` and `parsePing.test.mjs`
- Create: `src/features/discord/actions.mjs` and `actions.test.mjs`

**Interfaces:**

- Consumes: `requireSession`, `postWebhook`, `deleteWebhook`, `buildDiscordMessage`, `checkRateLimit('push', userId)`
- Produces:

```js
export function parsePing(choice, value, ownDiscordId) // → { ping_type: 'role'|'user'|null, ping_id: string|null } | { error: string }
// 'use server' actions; each returns { data?, errors?: { auth?, general?, label?, ping? } }
export async function getDiscordChannels() // → { data: { channels: object[] (no token), ownDiscordId: string|null } }
export async function saveDiscordChannel(_, formData) // id, label, pingChoice, pingValue, six toggles
export async function testDiscordChannel(_, formData) // id
export async function removeDiscordChannel(_, formData) // id
```

- [ ] **Step 1: Write the failing `parsePing` tests**

| Input                                                        | Result                                        |
| ------------------------------------------------------------ | --------------------------------------------- |
| `none`, any value                                            | both null                                     |
| `me`, own ID `111111111111111111`                            | `user`, own ID                                |
| `me`, no own ID                                              | error                                         |
| `role`, `222222222222222222`                                 | `role`                                        |
| `user`, `<@&222222222222222222>`                             | `role`: the mention form wins over the choice |
| `role`, `<@222222222222222222>` and `<@!222222222222222222>` | `user`                                        |
| `role`, `@Mods`, empty, `@everyone`                          | error                                         |

- [ ] **Step 2: Write the failing action tests**

| Test                                                     | Assertion                                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `no session`                                             | each action returns `errors.auth`, no database write                                                                |
| `lists without the token`                                | the `select` has no `token`                                                                                         |
| `saves only an own channel`                              | `updateMany({ where: { id, user_id } })`; count 0 → `errors.general`                                                |
| `label is 1 to 80 characters after trim`                 | empty and 81 → `errors.label`                                                                                       |
| `a bad ping changes nothing`                             | `errors.ping`, no write                                                                                             |
| `switching a war toggle on does not announce an old war` | `last_war` is not in the update, because the sender already moved it while the toggle was off                       |
| `test message uses the ping`                             | `postWebhook` body has the mention and the matching `allowed_mentions`                                              |
| `test on a dead webhook removes the row`                 | 404 → row deleted, `errors.general` says that the webhook no longer exists                                          |
| `test is rate limited`                                   | over the limit → `errors.general`, `postWebhook` not called                                                         |
| `remove deletes in Discord and here`                     | status 204, 404 and 0 → row deleted each time; for 0 the answer tells the user to remove the webhook in Discord too |

- [ ] **Step 3:** Run `npx vitest run src/features/discord`. Expected: FAIL. Implement. Expected: PASS. Commit: `feat(discord): add the channel settings actions`.

---

### Task 2: The section on the profile page

**Files:**

- Create: `src/features/discord/DiscordSection.jsx` (server component)
- Create: `src/features/discord/DiscordChannelForm.jsx` (client component) and `DiscordChannelForm.test.jsx`
- Modify: `src/app/profile/page.jsx`

**Interfaces:**

- Consumes: Task 1 actions; `searchParams.discord` from plan 2
- Produces: `<DiscordSection result={string|undefined} />`

- [ ] **Step 1: Write the failing component tests**
    - Six labelled checkboxes, in this order: War won, War lost, War started, Factions, Battles, Sectors. They show the stored values.
    - "Me" is a ping choice only with `ownDiscordId`.
    - The ID field shows only for the role or user choice, and has help text through `aria-describedby`.
    - The channel link is `https://discord.com/channels/<guild_id>/<channel_id>` with `rel="noopener noreferrer"`.
    - An action error shows in an element with `role="alert"`.
    - Save, Send test and Remove each have their `data-umami-event`.

- [ ] **Step 2:** Run `npx vitest run src/features/discord`. Expected: FAIL. Implement both components. "Add to Discord" is a plain `<a href="/api/discord/connect">`, not `<Link>`: Next.js would prefetch the route. The section shows one line for each `result` value; an unknown value shows nothing. Expected: PASS.

- [ ] **Step 3:** Put the section after `AccountSection` in `page.jsx`. In Next 16, `searchParams` is a promise.

- [ ] **Step 4: Andrei checks the look** on the dev server (`npm run dev`, `/profile`), wide and phone width, before the commit. Commit: `feat(discord): manage channels on the profile page`.

---

### Task 3: Account data, legal text and the real check

**Files:**

- Modify: `src/features/account/actions.mjs` (`exportUserData`, `deleteUserAccount`) and `actions.userData.test.mjs`
- Modify: `src/app/legal/page.jsx`
- Docs: `src/app/docs/notifications/page.mdx`, `CHANGELOG.md`, `.planning/REQUIREMENTS.md` (ICE-01)

**Interfaces:**

- Consumes: `deleteWebhook`

- [ ] **Step 1: Write the failing tests**
    - The export has `discordWebhooks` with label, server and channel ID, toggles, ping and date, and without `token`.
    - Deletion calls `deleteWebhook` for each own row **before** `db.user.delete`.
    - `deleteWebhook` gives 0 → the user is still deleted.

- [ ] **Step 2:** Run `npx vitest run src/features/account`. Expected: FAIL. Implement. Expected: PASS.

- [ ] **Step 3:** Add "Discord Announcements" to `/legal`, after "Push Alert Subscriptions", in the voice of that page. Facts: it stores the server ID, channel ID, webhook credentials, the label and the ID to ping. Purpose: to post war news in the selected channel. The messages go to Discord Inc., United States. Removal: **Remove** on the profile page, account deletion, or deletion of the webhook in Discord.

- [ ] **Step 4:** `CHANGELOG.md`, under `## Unreleased`: `- **New:** Connect a Discord channel on your profile page. Hellbot then posts there when a war is won, and more if you want.` plus the technical note. ICE-01 gets the text "replaced by the Discord announcements design (2026-12-23)".

- [ ] **Step 5: Real check on localhost** with a private Discord server. Needs the redirect URL `http://localhost:3000/api/discord/callback` in the Discord developer portal (Andrei). Check: connect; test message without a ping, with a user ping, with a "mentionable" role and with a role that is not; connect the same channel again; delete the webhook in Discord, then send a test; remove. Write the result for the not-mentionable role in the help text of the ID field.

- [ ] **Step 6:** Run the four gate commands and `npm run test:smoke`. Commit: `feat(discord): cover export, deletion and the privacy notice`.
