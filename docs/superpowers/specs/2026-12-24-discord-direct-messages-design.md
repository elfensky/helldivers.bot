# Discord direct messages: design

Status: approved by Andrei, the design on 2026-12-24 and the details on 2026-12-25.
Plans: [1 of 4](../plans/2026-12-25-discord-direct-messages-1-sender.md) and the three after it.

Test that proves the way of delivery: [Direct messages from Hellbot to a player](../findings/2026-12-24-discord-direct-messages.md).
Clickable mockup of every state, with invented data: `files/2026-12-24-discord-direct-messages-design/mockup/index.html`.
It uses the fonts and pictures of the profile mockup, so serve the folder `docs/superpowers/specs/files`.
Review: [council](files/2026-12-24-discord-direct-messages-design/2026-12-24-council.md).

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
| Nothing on | Card with one sentence, a message marked "Example", the button and the note below | Card with one sentence and **Add to a server** |
| On | A closed card "Messages to you" with the summary, as a channel card | As today |
| Only channels | One low row: text and button. The channels stay on the first screen of a phone | As today |

The note says what Discord asks and what ends the messages: "Discord asks you to add Hellbot to your account, under the
name helldivers.bot. It also lists 'Create commands', but Hellbot has none. Hellbot does not read your replies. If you
remove or block Hellbot in Discord, the messages stop." The site cannot tell a player later that a refusal deleted the row, so the page says it
before. The low row has no space for the note, so the open card repeats the last sentence.

**At most one filled yellow button:**

1. An open card takes the yellow away. In it, **Save** is yellow when there is a change.
2. Else, if a test found that the messages stopped, **Send me war news**. It is the repair.
3. Else, with one channel or more, **Add another channel**, as today.
4. Else, with the messages off, **Send me war news**. After a stop, or when the exit link finds nothing to stop, no
   button is yellow.
5. **Add to a server** is always an outline button, because most players cannot use it.

The open card "Messages to you":

- The six toggles, **Save**, **Send a test** and **Stop messages to me**. No ping, because a direct message already
  notifies, and no name field.
- "With everything on, expect about 6 messages a day." War 162 had about 126 battle messages and 107 sector changes in
  40 days, thus 5.8 a day.
- A link opens the conversation (`https://discord.com/channels/@me/<channel_id>`), on its own line, 44 px high. It
  shows a player with two Discord accounts which one gets the messages.
- "If you remove or block Hellbot in Discord, the messages stop and your choices are deleted."

For both sections:

- The result of a connection shows inside its own section. The callback goes to `#messages` or `#servers`, so a
  moderator sees the new channel without a scroll. `failed` can have an unknown kind, so it shows above both sections.
- The marks "Just connected" and "Just switched on" do not break over two lines.
- The titles of the cards become `h3`, below the section titles.
- **Add to Discord** becomes **Add to a server** in each place (`DiscordSection`, its steps, the removed card and
  `/profile`), because both buttons now add Hellbot to Discord.

### Switch on

1. **Send me war news** opens `GET /api/discord/connect?for=me`. It sends the player to Discord with
   `integration_type=1` and the scopes `identify` and `applications.commands`. The limit of 10 channels does not apply.
2. The callback reads the Discord user ID, opens the conversation and sends: "**War news is on** Hellbot messages you
   here with the news you chose."
3. After a `200`, the row is stored. The page opens the card with the mark "Just switched on".

| Result in `?discord=` | The page says |
|---|---|
| `dm-on`, only while the row exists | Direct messages are on. Hellbot just sent you the first one. Choose more news if you want, and save. |
| `dm-refused` | Not switched on. Discord did not let Hellbot send you a message. If you blocked Hellbot, unblock it first. Then try again. |
| `dm-cancelled` | Cancelled. Nothing changed. (Neutral, not orange. The text for channels gets the same look.) |
| `failed`, for both kinds | That did not work. Nothing was switched on or connected. Try again in a minute. |

`failed` covers a wrong or old `state`, or one without a known kind, no answer from Discord, code `40003` (too many
opened conversations), our own rate limit and a database error. If the row cannot be stored after the first message,
Discord says "on" and the page says that it did not work. This is rare, and GlitchTip gets a report.

If the player switches on again while the row exists, the toggles and `last_war` stay. If Discord then refuses the
message, the row of that Discord account is deleted, as at each refusal. After a stop or a refusal, the defaults return.

### The messages

Each message is the text of `changeText()`, one line per change, as in a channel. Below it is small text with a link:
"Change or stop these messages". The first message and the test have the link too. An easy exit in each message is the
best protection against **Report Spam**.

- Many players are signed out in the browser of the Discord app, and today the sign-in always returns to `/profile`.
  The link therefore goes to `/sign-in?to=discord`. A signed-in player goes from there directly to the open card
  (`/profile/discord?card=me`), and the others go there after the sign-in. `to` is a key in a fixed list, never an
  address. The guard of `/profile` does not change: its layout runs it too, and does not know the sub page.
- If the link finds no row, the player wanted to stop something. The page says: "No messages are on for this account. If
  Hellbot still messages you, you switched them on with another sign-in. Sign in that way, or remove Hellbot in Discord:
  User Settings, Connected Apps, helldivers.bot."
- `discordBody()` cuts a text above 2,000 characters. The link is added after the cut, in space that is kept free.
- The link gets no preview picture (`flags: 4`).

### Switch off

- **Stop messages to me** asks: "Stop the messages? Your choices are deleted." Then the row is deleted and the card
  becomes: "Stopped. Hellbot sends you nothing more, and your choices are deleted. Hellbot stays on your Discord account
  until you remove it there: User Settings, Connected Apps, helldivers.bot." The focus moves to this message. The site
  cannot remove the app from the account. That removal does not end the channels of the player (check 3).
- **Stop** and a test that finds a refusal refresh the page, so that Browser Back does not show the old card. The card
  keeps "Stopped" and the repair text over the refresh. It sets `data-removed`, which hides the result message above it,
  as for a channel.
- If the player removes or blocks Hellbot in Discord, the next message gets a refusal and the row is deleted.
- If a test finds this: "Direct messages are off. Discord does not let Hellbot message you any more. This happens when
  you remove or block Hellbot. If you blocked it, unblock it first. Then switch the messages on again. Your choices
  start again."

### The page `/profile`

The first card becomes "War news in Discord" with two rows, "Direct messages" and "Your servers", and one button to
`/profile/discord`: **Set up war news**, or **Manage** when one of the two is on. Until now a player without a channel
went directly to Discord from here. That button cannot serve two choices.

## Data

One new table, one migration that only adds.

`discord_dm`: `user_id` (primary key, cascade on user delete), `discord_id` (unique), `channel_id`, the six toggles with
the names and defaults of `discord_webhook`, `last_war`, `connected_at` (new at each connection), `refused_at` (empty,
see [the check](#sending)).

- One row per user of the site, and one per Discord account. If a second user of the site connects the same Discord
  account, the old row goes. Both users proved that the account is theirs. One transaction does both steps. Two
  connections at the same moment can fail on the unique key, and the player tries again.
- `discord_id` comes only from the answer of Discord, never from a form or from `Account`. Nobody can thus make
  Hellbot message another person.
- It is a separate table and not a kind of `discord_webhook`. That table has a required token, server and label, and
  each query and the export assume a webhook.
- `last_war` starts at `startMarker()`, as for a channel. An old war is never announced.

## Architecture

| Part | Change |
|---|---|
| `src/shared/utils/discordApi.mjs` | Three functions: `exchangeIdentity(code, redirectUri)`, `openDm(discordId)`, `sendDm(channelId, body)`. It stays the only file that calls Discord. The header names the second use of the bot token |
| `src/app/api/discord/connect` and `callback` | The same two routes. The kind is a part of the `state` value: `me.<uuid>` or `channel.<uuid>`. The callback compares the whole value with the HttpOnly cookie, then reads the kind |
| `src/features/discord/directMessages.mjs` | `storeDirectMessages()`: open, send, store. A database error is reported with its code only, as `storeConnection()` does, because a Prisma message can contain the ID |
| `src/features/discord/actions.mjs` | Read, save, test and stop for the row of the session user |
| `src/features/discord/NewsCard.jsx` | The toggles, the status line and the three buttons, taken out of `DiscordChannelForm.jsx`. Texts, actions, event names and extra fields come in as props. It holds no condition about its user. The "removed" and "stopped" views stay with the two callers |
| `src/update/discordNotifier.mjs` | The choice "what does this row want" becomes one exported function. It returns the wanted changes and the newest war result in the list. Both Discord senders use it |
| `src/update/directNotifier.mjs` | The third sender |
| `src/app/api/h1/update/route.js` | One line: `after(() => notifyDirect(changes))` |
| `src/app/sign-in/page.jsx` | Reads `to` and the session on the server. Only with a known `to`, it sends a signed-in player on. `auth` can be `null`, as in `requireProfileUser()`. The buttons move to a client component beside it |
| `src/features/account/actions.mjs` | The data export contains the row |
| `src/shared/utils/initializeEnv.mjs` | One warning at start if the bot token is missing |

One callback route means no new redirect URL in the Discord portal.

### Sending

`notifyDirect(changes)` runs outside the pass that `announcing` guards, as web push does. A run can take minutes, and
the pass must be free for the next poll.

**The queue.** One run at a time: a new list waits for the run before it, in one promise chain in the module. This is
work in progress, as `announcing` is, and not poller state. The durable state is `last_war` in the database.

- Skipping a list would lose its battles, because all changes except a war result come only once. While the process
  lives, no list with other changes is skipped, except during a pause (below).
- A list with only war results is dropped while a run is active. The next poll brings it again.
- Each run catches and reports its own error, so an error never stops the runs after it.

**A run:**

1. Read the IDs of the rows that can need this list, and shuffle them. A row can need it if it has a toggle for a change
   that is not a war result, or an older `last_war` than the newest result. War results are in the list on each poll, so
   their toggle does not count here. Without this rule, each poll would read all players.
2. Take the next 10 IDs and read their rows directly before the send, so a player who just stopped gets nothing more.
   The shared function decides what each row wants. Send the messages at the same time.
3. Write the marks: `last_war` moves for each row that is done with the war result. That is also a row with "War won"
   off, so that an old result does not come when the player switches it on later. A crash can thus repeat at most one
   batch.
4. Do the check below. Then wait until one second has passed since the send before, or the longest wait of a `429` in
   this batch. Continue with step 2. 1,000 messages take about 100 seconds.

| Answer | What happens to the row |
|---|---|
| `2xx` | Sent. Done |
| `403` with code `50278` or `50007` | Refused. The row is deleted when the run is complete |
| No answer, `5xx`, another `403`, or `429` with a wait of 5 seconds or less | It stays. The next poll tries a war result again. A `403` can be a temporary block, as for a channel |
| Anything else, such as `400` or `404` | Not tried again: done when the run is complete. GlitchTip gets one report for each run, without an ID |

The body of a `403` decides, not the status. Zod validates it.

**One check protects the players and the address.** After each batch, look at the last 30 messages of the run, or at all
when it has sent fewer. A row that wants nothing is not a message. If more than 5 of them, and more than half, got no
`2xx`, then something is wrong on our side or at Discord. The run ends, and it deletes or marks no refused or unknown
row. A wrong setting thus deletes nobody on the first day, also when some players still get their message through a
shared server (case 4a of the test). The check has two limits: if half or more still get it, or if the run has 5
refusals or fewer, those rows are deleted. Such a player switches on again.

- If each call is refused, the run ends after 10 calls. That is 300 in 10 minutes. A run that continues has at most
  about half of its calls refused, thus 3,000. Discord blocks an address after 10,000. Sign-in and the channels use the
  same address.
- The shuffle keeps a group of refusing players from blocking the others: the next poll starts with other rows.
- A group in which most players really left must not stay forever, for example 7 of the first 12 players. When the check
  ends a run, each refused row gets the time in `refused_at`, if it is empty. A row that refuses again more than 24 hours
  later is deleted, also when the check ends that run. A `2xx` makes it empty. A wrong setting thus gives one report, and
  24 hours to repair it, before it deletes somebody.

**A run also ends early:**

- At a `401`: the token is wrong.
- At a `429` with a wait of more than 5 seconds. Without a readable wait, 60 seconds count. No run starts before that
  time. Each run checks this at its start and drops its list, so old battles do not come later in a burst. War results
  come again with each poll.

In both cases too, no refused or unknown row changes. A run that ends early sends one report, and the next one only
after a run that is complete. If the cause is only no answer or a `5xx`, there is no report, because that is expected.

The delete compares `connected_at` with the value that was read, so a player who switched on again in the meantime keeps
the row. Each run with messages writes one log line with the numbers sent, refused and waiting. Without
`AUTH_DISCORD_BOT_TOKEN`, the page does not show the section and the sender does nothing.

**Accepted:** the pause and the queue are per process, so a restart loses battles that wait. A run that ends early loses
its battles for the rows that it did not reach. If the lease moves while the old process still sends, a player can get
one war result twice. This is the choice that the channels made: a double message is better than a lost victory.

## Security and privacy

- Both routes need a session. `state` is random, in the same cookie as today, and is compared on return.
- The access token of the flow is used for one call (`GET /users/@me`) and dropped.
- Each action reads the row by the user of the session. The form sends no ID.
- **Send a test** uses the existing limit `push` (20 a minute for each user). The connection uses it too, because each
  one sends a message.
- `allowed_mentions` stays empty.
- The bot token can now send a message to each player who switched this on. Before, it could only read role names. It
  stays in 1Password and in the environment of the server.
- Of the answer to `GET /users/@me`, only `id` is kept. Discord can add scopes that the player gave earlier, such as
  `email` (seen in check 1). No log or report contains a Discord ID.
- Data stored: Discord user ID, conversation ID, choices, `last_war`, date. Purpose: to send the news that the player
  asked for (Article 6(1)(b)). Receiver: Discord Inc., United States.
- `/legal`: a paragraph for direct messages, the third-party sentence, the retention text (deleted on stop, on account
  deletion, and when Discord refuses a message, at the latest at the first refusal after a day), and the purpose of the
  cookie `discord_oauth_state`. It also says that Hellbot stays on the Discord account until the player removes it
  there.
- The builder searches DPOLens first and puts the "Personal data" line in the PR.

## Left to the builder

The exact words within the voice of the page, the split of the small functions, and the names of the Umami events
(pattern `discord-dm-*`).

## Checks before the build

Run on 2026-12-25 with the live application and the account of Andrei. The numbers are in
[the test results](../findings/2026-12-24-discord-direct-messages.md#checks-of-the-design-2026-12-25).

| # | Question | Result |
|---|---|---|
| 1 | `identify` and `applications.commands` with `integration_type=1` in one request | Works. Discord shows one question and returns one code. The code gives the player ID |
| 2 | A user install without any registered command | Works. The first message arrived, with direct messages closed in the shared server |
| 3 | What **Deauthorize** does to the channel webhooks of the same player | The webhook stays. The next direct message gets `403` with `50278`. The "Stopped" text needs no warning |
| 4 | The flow on a phone (iOS and Android) with the Discord app installed. The app can take over the question and return to another browser, without the cookie and the session | **iOS works** (2026-12-26, with the question for channels). The question stays in Safari, and Cancel and Authorize both return to the page with the session. Discord asks for a human check, also after Cancel. **Android is not tested** |

## Checks before release

- Unit tests of the sender, answers: a refusal deletes the row; a `5xx` and another `403` keep the row and its mark; one
  row with a `404` does not stop the rows after it, and is not tried again.
- Unit tests of the check (the order of the rows is a parameter, so a test needs no luck): 6 refusals in the first 10
  messages end the run and delete nothing; 10 answers `400` end the run and move no mark; 5 refusals and nothing else
  delete 5 rows; one refusal in each of 10 batches deletes 10 rows; a row that refuses again after 25 hours is deleted,
  and one after 23 hours is not; a `2xx` empties `refused_at`.
- Unit tests of the run: one that ends early keeps the marks of its `2xx`; a row with "War won" off gets its mark; a list
  with only a known result reads no rows; two lists in a row give two runs and one message for a war result; a run that
  throws does not stop the next; a list that waited when a pause started is dropped; a row that is connected again
  during the run stays.
- Unit tests of the connection: a second one leaves one row and keeps the toggles; a wrong `state` stores nothing; the
  kind comes only from a `state` that matches the cookie; `to` accepts only its key.
- The exit link in a browser that is signed out, and in one that is signed in.
- On localhost with the live application and the account of Andrei: on, first message, test, change, stop, block, remove.
- The page at 390 px and on a computer, with the keyboard and a screen reader, and the visual baselines.
- Public docs: notifications, database, data-flow, architecture and authentication.

## Manual steps for Andrei

- Done on 2026-12-25, with his approval: **User Install** is on in the live application, with the scope
  `applications.commands`. This is the one permanent change to it. The install link of the application already goes to
  `https://helldivers.bot/profile` and not to Discord, so nobody adds Hellbot without the site.
- Done on 2026-12-26: check 4 on an iPhone. Android is not tested.
- No new secret and no new redirect URL.
