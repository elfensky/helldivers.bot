# Discord direct messages 4/4: the page

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A player switches the war news on and off on `/profile/discord`, and a moderator still finds the servers there.

**Architecture:** The card of a channel becomes a shared `NewsCard`. `DiscordSection` stays the server component of the page and gets two sections. `DirectMessagesCard` is the client part of the first one.

**Tech Stack:** React 19, Tailwind v4 tokens from `src/app/layout.css`, Vitest with Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-24-discord-direct-messages-design.md`, § Behaviour. **Look:** `docs/superpowers/specs/files/2026-12-24-discord-direct-messages-design/mockup/index.html`, approved by Andrei. **Needs:** plans 1, 2 and 3.

## Global Constraints

- All constraints of plan 1. The texts in the spec are exact copy.
- At most one filled yellow button on the page, by the five rules of the spec.
- Border radius 0, targets at least 44 px high, help text `text-text/75`, orange only for a problem.
- A link to `/api/discord/connect` stays a plain `<a>`: Next.js would prefetch a `<Link>`.
- Each interactive element has `data-umami-event`. The names for direct messages are `discord-dm-connect`, `-toggle`, `-save`, `-test`, `-stop` and `-open`.

## Review Focus

- The player keeps `?discord=dm-on` in the address and stops the messages, then reloads: no text says that they are on. (Task 2)
- A player with 10 channels: no button to add one, and the direct messages can still go on. (Task 2)
- The connection is lost when the player presses Save: the card stays, with an error and the choices. (Task 1)
- All six toggles are off: the card says that Hellbot sends nothing. (Task 2)
- The player uses only the keyboard and stops the messages: the focus goes to "Stopped", not to the start of the page. (Task 2)

---

### Task 1: The shared card

**Files:**

- Create: `src/features/discord/NewsCard.jsx`
- Modify: `src/features/discord/DiscordChannelForm.jsx`, `src/features/discord/ConnectLink.jsx`
- Test: `src/features/discord/DiscordChannelForm.test.jsx`, `src/features/discord/DiscordSection.test.jsx`

**Interfaces:**

- Produces:

```jsx
/** `actions` is { save, test, remove }. Holds the state, so that the caller can show its own "removed" view. */
export function useNewsActions(actions) // → { state, dispatch, pending, unsaved, setUnsaved }

export default function NewsCard({
    news,     // the result of useNewsActions
    row,      // the six toggles
    title, summary,
    mark,     // 'Just connected' | 'Just switched on' | undefined
    isOpen,
    note,     // node below the summary, such as the note about roles
    event,    // 'discord' | 'discord-dm': start of the Umami names
    texts,    // { question, saved, sent, idle, stop, confirm }
    children, // extra fields between the toggles and the buttons
})

// ConnectLink: `to` is 'channel' (default) or 'me' → /api/discord/connect?for=me, event discord-dm-connect
export default function ConnectLink({ to = 'channel', variant, className, children })
```

`NewsCard` has no condition on `event` or on its user. The names of the channel events stay as they are today, `discord-channel-toggle` included, so pass each name that does not fit the pattern.

- [ ] **Step 1:** Change the tests that exist, and nothing else in them: the title of a card is `level: 3`, and **Add to Discord** is **Add to a server**. Add one test: `a lost connection keeps the choices` (`saveDiscordChannel` rejects → the alert text of `run()`, and the changed checkbox stays changed). Run `npx vitest run src/features/discord`. Expected: FAIL for the level and the name.

- [ ] **Step 2:** Move the code. The hook takes `run()` and `useActionState`. The marks get `whitespace-nowrap`. `DiscordChannelForm` keeps the ping, the name, `NoRolesNote` and its "removed" view. Expected: PASS.

- [ ] **Step 3:** Commit: `refactor(discord): take the news card out of the channel form`.

---

### Task 2: The two sections

**Files:**

- Create: `src/features/discord/DirectMessagesCard.jsx`
- Test: `src/features/discord/DirectMessagesCard.test.jsx`
- Modify: `src/features/discord/DiscordSection.jsx`, `src/app/profile/discord/page.jsx`
- Test: `src/features/discord/DiscordSection.test.jsx`

**Interfaces:**

- Consumes: `NewsCard`, `useNewsActions`, `ConnectLink` (task 1); `getDirectMessages`, `saveDirectMessages`, `testDirectMessages`, `stopDirectMessages` (plan 2)
- Produces:

```jsx
DirectMessagesCard({ row, hasChannels, isNew, isOpen, isExit }) // client; `row` from getDirectMessages, or null
DiscordSection({ result, connectedId, card }) // `card` is ?card=…, only 'me' counts
```

**Where each thing shows:**

| Case | Result |
|---|---|
| `isAvailable` is false | no section "Direct messages"; the page is the servers only |
| `dm-on`, row exists | text in the section, card open, mark "Just switched on" |
| `dm-on`, no row | no text |
| `dm-refused` | orange, `role="alert"`, in the section |
| `dm-cancelled`, `cancelled` | neutral, `role="status"`, each in its own section |
| `failed` | orange, above both sections |
| `card=me`, row exists | card open, no mark |
| `card=me`, no row | the neutral text "No messages are on for this account. …" |

**Yellow:** the wrapper of the page is `group/page`. The server gives **Add another channel** `solid` with one channel or more, and **Send me war news** `solid` without channels, except with `isExit`. Each solid link loses the yellow with `group-has-[details[open]]/page:`. A refused test sets `data-repair` on its view, and **Add another channel** also loses the yellow with `group-has-data-repair/page:`.

- [ ] **Step 1: Write the failing tests for `DirectMessagesCard`**

| Test | Assertion |
|---|---|
| `offers the messages to a new player` | no row, no channel: "Example", the note with "helldivers.bot", and a link **Send me war news** to `/api/discord/connect?for=me` |
| `is one row beside channels` | no row, `hasChannels`: the link, no "Example", no note |
| `shows the card of a player` | "Messages to you", `Sends: War won.`, the six toggles, "With everything on, expect about 6 messages a day.", a link to `https://discord.com/channels/@me/<channel_id>` |
| `says that nothing is sent` | all toggles off: `Sends nothing. Choose at least one kind of news.` |
| `asks before it stops` | `confirm` gives false: no action. It gives true: "Stopped.", the focus is on that message, and `data-removed` is set |
| `a refused test shows the repair` | `removed: true` with the error: "Direct messages are off.", `role="alert"`, `data-repair`, a solid link |

- [ ] **Step 2: Write the failing tests for `DiscordSection`.** One test for each line of the table above. The text for `failed` is "That did not work. Nothing was switched on or connected. Try again in a minute." Then the yellow, with a helper that gives the names of the links with all classes of `buttonClass('solid', 'touch')`:

```js
test.each([
    ['nothing on', { row: null, count: 0 }, {}, ['Send me war news']],
    ['only channels', { row: null, count: 2 }, {}, ['Add another channel']],
    ['both on', { row: ROW, count: 2 }, {}, ['Add another channel']],
    ['only messages', { row: ROW, count: 0 }, {}, []],
    ['exit link, nothing on', { row: null, count: 0 }, { card: 'me' }, []],
    ['10 channels', { row: null, count: 10 }, {}, []],
])('one yellow button at most: %s', async (_name, data, props, names) => {
    await show(data, props);
    expect(solid()).toEqual(names);
});
```

- [ ] **Step 3:** Run `npx vitest run src/features/discord src/app/profile`. Expected: FAIL. Implement. The sections have the IDs `messages` and `servers`, and `h2` titles. The guard stays the first line of the page. Expected: PASS.

- [ ] **Step 4: Andrei checks the look** on the dev server, at 390 px and on a computer, before the commit. Commit: `feat(discord): switch direct messages on from the profile`.

---

### Task 3: The account page, the docs and the real check

**Files:**

- Modify: `src/app/profile/page.jsx`
- Modify: `src/app/docs/{notifications,database,data-flow,architecture,authentication,infrastructure}/page.mdx`
- Modify: `.planning/architecture/helldivers-bot-notifications-pwa.md`, `CHANGELOG.md`

- [ ] **Step 1:** Change the first card of `/profile` to "War news in Discord": two `CardRow`s, "Direct messages" and "Your servers", and one solid link to `/profile/discord`. The hints are those of the mockup (states `account` and `account-on`). The link is **Set up war news**, or **Manage** when one of the two is on. Without `AUTH_DISCORD_BOT_TOKEN`, the first row is not there. `ConnectLink` leaves this page.

- [ ] **Step 2:** Update the docs. They say: the third sender and its queue, the table `discord_dm`, the kind in `state`, `/sign-in?to=`, the second use of the bot token. `/docs/data-flow` and `/docs/architecture` show that the run is outside the pass. Run `npx vitest run src/app/docs`. Expected: PASS.

- [ ] **Step 3:** `CHANGELOG.md`, under `## Unreleased`: `- **New:** Hellbot can message you in Discord when a war is won. Switch it on in your profile, no server needed.` The developer note goes in "Technical notes". Remove the note "Do not cut a version yet" there.

- [ ] **Step 4:** Run the four gate commands, `npm run test:smoke` and `npm run test:visual`. Expected: PASS.

- [ ] **Step 5: Real check on localhost** with the live application and only the account of Andrei: switch on, first message, test, change a toggle, stop, switch on again, block and test, unblock, remove in Discord and test. Open the exit link signed in and signed out. Use the page with the keyboard and with a screen reader. Put the results in the PR.

- [ ] **Step 6:** Commit: `feat(discord): show direct messages on the account page and in the docs`.
