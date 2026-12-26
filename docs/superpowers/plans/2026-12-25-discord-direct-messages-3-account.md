# Discord direct messages 3/4: exit link and account data

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The link below each message leads to the settings, also for a player who is signed out, and the export and the privacy notice cover the new data.

**Architecture:** `/sign-in` gets a server part that reads `to` and the session. `to` is a key in a fixed list. The guard of `/profile` does not change.

**Tech Stack:** Next.js 16 App Router, better-auth, Vitest with Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-24-discord-direct-messages-design.md`, § The messages, § Security and privacy. **Needs:** plan 1.

## Global Constraints

- All constraints of plan 1.
- The value of `to` never becomes a part of an address.
- `auth` can be `null`, as in `requireProfileUser()`.

## Review Focus

- `?to=https://evil.example`, `?to=toString` or `?to=discord&to=x`: the normal sign-in page, and `/profile` after it. (Task 1)
- A signed-in visitor opens `/sign-in` without `to`: the page shows as today, no redirect. (Task 1)
- Sign-in is switched off (`auth` is `null`): the page shows, no error. (Task 1)
- A user without direct messages exports the data: the export works and says `null`. (Task 2)
- The start of the server without the bot token: one warning, not an error. (Task 2)

---

### Task 1: The exit link

**Files:**

- Create: `src/app/sign-in/SignInButtons.jsx` (the client part, moved as it is)
- Modify: `src/app/sign-in/page.jsx`
- Test: `src/app/sign-in/page.test.jsx`

**Interfaces:**

- Produces: `SignInButtons({ callbackURL })`; the address `/sign-in?to=discord`, which plan 1 already puts in each message; the address `/profile/discord?card=me`, which plan 4 reads.

- [ ] **Step 1: Write the failing tests.** The page is now async: `render(await SignInPage({ searchParams: Promise.resolve(query) }))`. Mock `@/auth` with `auth.api.getSession`, and `redirect` of `next/navigation` so that it throws its address.

```js
const TARGET = '/profile/discord?card=me';

test('a signed-in player goes to the open card', async () => {
    getSession.mockResolvedValue({ user: { id: 'u1' } });
    await expect(show({ to: 'discord' })).rejects.toThrow(TARGET);
});
test('a signed-out player goes there after the sign-in', async () => {
    getSession.mockResolvedValue(null);
    await show({ to: 'discord' });
    fireEvent.click(screen.getByRole('button', { name: /github/i }));
    expect(signIn).toHaveBeenCalledWith('github', { callbackURL: TARGET });
});
test.each([[undefined], ['https://evil.example'], ['toString'], [['discord', 'x']]])(
    'an unknown target %s changes nothing',
    async (to) => {
        getSession.mockResolvedValue({ user: { id: 'u1' } });
        await show({ to });
        fireEvent.click(screen.getByRole('button', { name: /discord/i }));
        expect(signIn).toHaveBeenCalledWith('discord', { callbackURL: '/profile' });
        expect(getSession).not.toHaveBeenCalled();
    },
);
```

Also `works without auth`: `auth` is `null` and `to` is `discord`; the three buttons show. The five old tests stay, with the new call.

- [ ] **Step 2:** Run `npx vitest run src/app/sign-in`. Expected: FAIL. Implement with a `Map` for the targets. Expected: PASS.

- [ ] **Step 3:** Run `npm run build` and look at the list of routes: `/sign-in` is now dynamic. Commit: `feat(auth): let the sign-in page continue to the Discord settings`.

---

### Task 2: Export, start warning and privacy notice

**Files:**

- Modify: `src/features/account/actions.mjs` (`exportUserData`), test: `src/features/account/actions.userData.test.mjs`
- Modify: `src/shared/utils/initializeEnv.mjs` (`checkAuth`), test: `src/shared/utils/initializeEnv.test.mjs`
- Modify: `src/app/legal/page.jsx`, and the comment for `AUTH_DISCORD_BOT_TOKEN` in `.example.env`

- [ ] **Step 1: Write the failing tests**

| Test | Assertion |
|---|---|
| `exports the direct messages` | `include.discordDm` is `{ select }` with `discord_id`, `channel_id`, the six toggles and `connected_at`, and nothing else |
| `warns once without the bot token` | auth is complete, token missing: resolves with `auth: true`, and exactly one `console.warn` contains `AUTH_DISCORD_BOT_TOKEN` |
| `does not warn with the bot token` | token set: no `console.warn` contains it |

- [ ] **Step 2:** Run `npx vitest run src/features/account src/shared/utils/initializeEnv.test.mjs`. Expected: FAIL. Implement. The warning: `AUTH_DISCORD_BOT_TOKEN is not set — Discord direct messages and role names disabled`. Account deletion needs no change: the row goes with the user. Expected: PASS.

- [ ] **Step 3: Write the privacy notice** in the voice of the page. First search DPOLens, as the spec asks. Add "Discord Direct Messages" after "Discord Announcements", with these facts:
  - Stored: Discord user ID, ID of the conversation, choices, the last war result sent, date of the connection. No Discord token. From the answer of Discord, only the ID is kept.
  - Purpose: to send the war news and tests that the player asked for. Lawful basis: Article 6(1)(b). Receiver: Discord Inc., United States, with the same sentence on the EU-U.S. Data Privacy Framework.
  - How to stop: **Stop messages to me** on the Discord page of the profile, or delete the account. Hellbot stays on the Discord account until the player removes it there: User Settings, Connected Apps, helldivers.bot.
  - Retention, in "Data Retention Protocols": deleted on stop, on account deletion, and when Discord refuses a message, at the latest at the first refusal after a day.
  - The sentence on third parties also names direct messages.
  - `discord_oauth_state`: "Confirms that you started the connection of a Discord channel or of direct messages". The sentence below the table says the same.

- [ ] **Step 4:** Run the four gate commands. The PR body has the line "Personal data". Commit: `feat(discord): cover direct messages in the export and the privacy notice`.
