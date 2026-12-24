# Discord direct messages: design

Status: Andrei approved the design on 2026-12-24. This document adds the details, which wait for approval.

Test that proves the way of delivery: [Direct messages from Hellbot to a player](../findings/2026-12-24-discord-direct-messages.md).
Clickable mockup of every state, with invented data: `files/2026-12-24-discord-direct-messages-design/mockup/index.html`.
It uses the fonts and pictures of the profile mockup, so serve the folder `docs/superpowers/specs/files`.

## Intent

A player wants to know when a war is won, without a server of their own and without an open browser. Andrei: "I will
add some functionality so players can add the bot to their account, and have it message them individually."

Today `/profile/discord` serves only people who manage a Discord server. This feature gives the same news to each
player.

Success: a player presses one button, says yes in Discord, and has the first message of Hellbot before the page is
back.

## Goals

- A signed-in player switches the messages on and off from `/profile/discord`. The sign-in service does not matter.
- The player selects the kinds of news, with the same six toggles as a channel.
- A won war gives one message to each player who wants it, also after a Discord outage.
- One detector, one set of texts and one set of toggle rules for push, channels and direct messages.

## Non-goals

- No commands, no replies, no Gateway connection, no second Discord application, no Hellbot server.
- No filter by faction, no quiet hours, no digest.
- No change to web push or to the channel announcements, except the shared code that this document names.
- No page or count for admins. The log line of each run gives the numbers.

## Failure even if it works

- Players press **Report Spam**. Discord can then limit the bot, and the sign-in and the channels go down with it.
- One wrong setting in the Discord portal makes each message fail, and the site deletes all players.
- A slow run of direct messages delays the poll, web push or the channels.
- A moderator who comes for a server no longer finds that part of the page.

## Approaches

| | **A. User install from the profile (selected)** | B. A small Hellbot server | C. Commands in Discord |
|---|---|---|---|
| How | OAuth with `integration_type=1`, then the bot sends | The player joins a server that Hellbot shares | `/warnews on`, answered over HTTP |
| Trade-off | One permanent change to the live application | Does not reach a player who closes direct messages from server members (tested, case 4b) | A new public endpoint with signature checks, and a second place for settings |

Andrei selected A. It reached the test account without a shared server and with closed direct messages.

## Decided by Andrei (2026-12-24)

- One application, Hellbot, for all functions.
- User install, switched on from the profile page. No commands, no Gateway connection, no Hellbot server.
- Only a `200` for a first message switches the news on.
- No Discord token is stored. The row goes with the account.
- A third sender with the same list and the same text, about 10 messages a second.
- A refusal (`50278`, `50007`) deletes the row at once.
- Default: only "War won".

## Behaviour

### The page `/profile/discord`

The title is "War news in Discord". The page has two sections, in this order: **Direct messages** and **Your
servers**. Direct messages come first, because each visitor can use them. A channel needs `Manage Server`.

| State | Direct messages | Your servers |
|---|---|---|
| Nothing on | Example message, one sentence, yellow button **Send me war news** | One sentence, outline button **Add to a server** |
| On | A closed card "Messages to you" with the summary, as a channel card | As today, with the yellow button |
| Only channels | Yellow button **Send me war news** | Channel cards, outline button **Add another channel** |

- **One filled yellow button.** It is **Send me war news** while the messages are off, else the channel button. An
  open card takes the yellow away from both, and **Save** gets it when there is a change. The page does this today.
- The open card has the six toggles, **Save**, **Send a test** and **Stop messages to me**. It has no ping, because a
  direct message already notifies, and no name field.
- Below the toggles: "With everything on, expect about 6 messages a day." War 162 had about 126 battle messages and
  107 sector changes in 40 days, thus 5.8 a day.
- A link opens the conversation in Discord (`https://discord.com/channels/@me/<channel_id>`). It shows a player with
  two Discord accounts which one gets the messages.
- **Add to Discord** becomes **Add to a server**, because both buttons now add Hellbot to Discord.

### Switch on

1. **Send me war news** opens `GET /api/discord/connect?for=me`. It sends the player to Discord with
   `integration_type=1` and the scopes `identify` and `applications.commands`.
2. The callback reads the Discord user ID, opens the conversation and sends: "**War news is on** Hellbot messages you
   here when a war is won."
3. After a `200`, the row is stored. The page shows "Direct messages are on" and opens the card.

| Result in `?discord=` | The page says |
|---|---|
| `dm-on` | Direct messages are on. Hellbot just sent you the first one. Choose more news if you want, and save. |
| `dm-refused` | Not switched on. Discord did not let Hellbot send you a message. If you blocked Hellbot, unblock it and try again. |
| `dm-cancelled` | Cancelled. Hellbot sends you nothing. |
| `dm-failed` | Not switched on. Discord did not answer. Try again. |

If the player switches on a second time, the row keeps its toggles and `last_war`.

### The messages

Each message is the text of `changeText()`, one line per change, as in a channel. The last line is small text with a
link: "Change or stop these messages", to `/profile/discord`. An easy exit in each message is the best protection
against **Report Spam**. The link gets no preview picture (`flags: 4`).

### Switch off

- **Stop messages to me** asks for confirmation, deletes the row and says: "Stopped. Hellbot sends you nothing more.
  It stays on your Discord account until you remove it there: User Settings, Authorized Apps." The site cannot remove
  the app from the account.
- If the player removes or blocks Hellbot in Discord, the next message gets a refusal and the row is deleted. The page
  then shows the messages as off.
- If a test finds this, the card changes to: "Direct messages are off. Discord does not let Hellbot message you any
  more." with the button to switch it on again.

### The page `/profile`

The first card becomes "War news in Discord" with two rows, "Direct messages" and "Your servers", and one button to
`/profile/discord`: **Set up war news**, or **Manage** when one of the two is on. Until now a player without a channel
went directly to Discord from here. That button cannot serve two choices.

## Data

One new table, one migration that only adds.

`discord_dm`: `user_id` (primary key, cascade on user delete), `discord_id` (unique), `channel_id`, the six toggles with
the names and defaults of `discord_webhook`, `last_war`, `created_at`.

- One row per user of the site, and one per Discord account. If a second user of the site connects the same Discord
  account, the old row goes. Both users proved that the account is theirs. One transaction does both steps.
- `discord_id` comes only from the answer of Discord, never from a form or from `Account`. Nobody can thus make
  Hellbot message another person.
- It is a separate table and not a kind of `discord_webhook`. That table has a required token, server and label, and
  each query and the export assume a webhook.
- `last_war` starts at `startMarker()`, as for a channel. An old war is never announced.

## Architecture

| Part | Change |
|---|---|
| `src/shared/utils/discordApi.mjs` | Three functions: `exchangeIdentity(code, redirectUri)`, `openDm(discordId)`, `sendDm(channelId, body)`. It stays the only file that calls Discord. The header names the second use of the bot token |
| `src/app/api/discord/connect` and `callback` | The same two routes. The kind is a part of the `state` value: `me.<uuid>` or `channel.<uuid>`. The callback compares it with the HttpOnly cookie before it reads it |
| `src/features/discord/directMessages.mjs` | `storeDirectMessages()`: open, send, store |
| `src/features/discord/actions.mjs` | Read, save, test and stop for the row of the session user |
| `src/features/discord/NewsCard.jsx` | The card with toggles and buttons, taken out of `DiscordChannelForm.jsx`. The channel form adds its ping and name fields to it, the direct messages add nothing |
| `src/update/discordNotifier.mjs` | The choice "what does this row want" becomes one exported function. Both Discord senders use it |
| `src/update/directNotifier.mjs` | The third sender |
| `src/app/api/h1/update/route.js` | One line: `after(() => runSender('direct-notify', notifyDirect(changes)))` |
| `src/features/account/actions.mjs` | The data export contains the row |

One callback route means no new redirect URL in the Discord portal.

### Sending

`notifyDirect(changes)` runs outside the pass that `announcing` guards, as web push does. A run can take minutes, and
the pass must be free for the next poll.

- **One run at a time, none lost.** A new list waits for the run before it (one promise chain in the module). Skipping
  it would lose its battles, because all changes except a war result come only once. Each run reads the rows again, so
  a war result that the run before sent is not sent twice.
- **Speed:** batches of 10 at the same time, one batch per second at most. 1,000 players take about 100 seconds.
- **Reading:** only rows that want something from the list, or that have an older `last_war` than a result in it. A
  war result stays in the list for the whole next war, so each poll comes here.

| Answer | What happens |
|---|---|
| `2xx` | Sent. `last_war` moves if the list has a war result |
| `403` with code `50278` or `50007` | Refused. The row is deleted at the end of the run |
| No answer, `5xx` | The row waits. A war result is tried again on the next poll. If a full batch fails like this, the run ends |
| `429` | The run ends, and no run starts before the time in `Retry-After` |
| Anything else | The run ends, and GlitchTip gets one report. Discord blocks an address after 10,000 refused calls in 10 minutes |

- The body of a `403` decides, not the status. The answer is validated with Zod.
- **Protection against a mass delete:** if a run has more than 5 refusals and they are more than half of its messages,
  no row is deleted and GlitchTip gets one report. That pattern is a wrong setting on our side, not a choice of the
  players.
- Each run with messages writes one log line with the numbers sent, refused and waiting.
- Without `AUTH_DISCORD_BOT_TOKEN`, the sender does nothing and the button leads to `dm-failed`.
- When the lease moves to another replica during a run, both can send the same war result once. That is accepted, as it
  is for channels: a double message is better than a lost victory.

## Security and privacy

- Both routes need a session. `state` is random, in the same cookie as today, and is compared on return.
- The access token of the flow is used for one call (`GET /users/@me`) and dropped.
- Each action reads the row by the user of the session. The form sends no ID.
- **Send a test** uses the existing limit `push` (20 a minute for each user). The connection uses it too, because each
  one sends a message.
- `allowed_mentions` stays empty.
- Data stored: Discord user ID, conversation ID, choices, `last_war`, date. Purpose: to send the news that the player
  asked for (Article 6(1)(b)). Receiver: Discord Inc., United States.
- `/legal`: a paragraph for direct messages, the third-party sentence, the retention text (deleted on stop, on account
  deletion, and at the first refusal), and the purpose of the cookie `discord_oauth_state`.
- The builder searches DPOLens first and puts the "Personal data" line in the PR.

## Left to the builder

The exact words within the voice of the page, the split of the small functions, and the names of the Umami events
(pattern `discord-dm-*`).

## Checks before the build

Two points are not tested. The first can change the flow, so it comes before the code.

1. `identify` and `applications.commands` with `integration_type=1` in one request. If Discord refuses it, the player
   ID needs a second step.
2. A user install without any registered command. During the test, one command was registered.

## Checks before release

- Unit tests: a refusal deletes the row and a `5xx` does not; a mass refusal deletes nothing; two lists in a row give
  two runs in order and one message for a war result; `429` ends the run; a second connection leaves one row and keeps
  the toggles; a wrong `state` stores nothing; the kind in the query is never trusted without the cookie.
- On localhost with the live application and the account of Andrei: on, first message, test, change, stop, block, remove.
- What **Deauthorize** does to the channel webhooks of the same player. If they stop, the page must say so.
- The page at 390 px and on a computer, with the keyboard, and the visual baselines.
- Public docs: notifications, database, data-flow, architecture and authentication.

## Manual steps for Andrei

- Discord developer portal, page Installation: switch **User Install** on with the scope `applications.commands`. Leave
  the install link on "None", so that nobody adds Hellbot without the site. This is the one permanent change to the
  live application.
- No new secret and no new redirect URL.
