# Direct messages from Hellbot to a player: test results

**Date:** 2026-12-24
**Question:** Can Hellbot send a direct message to a player who shares no server with it?
**Script (throwaway):** `scripts/spike-discord-dm.mjs`, only on the branch `spike/discord-direct-messages`
**State:** tested. Andrei approved the design at the end on 2026-12-24. The spec is
[Discord direct messages: design](../specs/2026-12-24-discord-direct-messages-design.md). Where they differ, the spec wins.

## Verdict

**Yes, if the player installed Hellbot on their own Discord account (user install).** No shared server and no
earlier action of the player in Discord is necessary. The message also arrives when the player closed direct
messages from server members.

Without the install, Discord refuses the message, unless the two share a server where the player allows direct
messages.

## Results

All messages went to one account, the owner of the application. "Arrived" means that the message was visible in
the signed-in Discord of the owner. `POST /users/@me/channels` (Create DM) answered `200` in **each** case, so
it proves nothing. Only `POST /channels/:id/messages` shows the truth.

| # | Shared server | Installed on the account | State of the player | Create DM | Message | Arrived |
|---|---|---|---|---|---|---|
| 1 | none | no | | 200 | 403, code 50278 | no |
| 2 | none | **yes** | direct messages closed for all servers | 200 | **200** | **yes**, as a normal message, not as a request |
| 3 | none | yes | used a command first | 200 | 200 | yes |
| 4a | lav.ren | no | direct messages allowed in lav.ren | 200 | 200 | yes |
| 4b | lav.ren | no | direct messages closed in lav.ren | 200 | 403, code 50278 | no |
| 5a | none | removed again | with and without earlier commands | 200 | 403, code 50278 | no |
| 5b | none | yes | blocked Hellbot | 200 | 403, code 50007 | no |
| 5c | none | yes | unblocked Hellbot again | 200 | 200 | yes |

- `50278`: "Cannot send messages to this user due to having no mutual guilds". Case 4b shows that the text is not
  literal: a shared server counts only if the player allows direct messages there.
- `50007`: "Cannot send messages to this user".
- An earlier sign-in on helldivers.bot, or a connected channel, is not a user install (cases 1 and 4b: the owner
  had both).

### Rate-limit headers of normal calls

| Call | `limit` | `remaining` after one call | `reset-after` |
|---|---|---|---|
| Create DM | 100 | 99 | 0.010 s |
| Message in one direct-message channel | 5 | 4 | 1.000 s |
| Answer to a command | 5 | 4 | 0.200 s |
| List servers and leave a server (one shared limit) | 1 | 0 | 1.000 s |

No test caused a limit on direct messages. Discord also has limits without headers: 50 requests a second for each
bot, 10,000 answers `401`, `403` or `429` in 10 minutes, and an unpublished limit on opening many direct messages
(code 40003).

### Prototype

The full path ran once in Discord: install, `/warnews on`, one war message, `/warnews off`, and then no message
at the next event. The text came from `changeText()` in `src/update/warChanges.mjs`, the same as in the server
announcements.

### Checks of the design (2026-12-25)

User install is on in the live application, with the scope `applications.commands`. No command is registered.

| Check | Result |
|---|---|
| `identify applications.commands` with `integration_type=1` in one request | Discord returned `code` and the same `state`, and added a key `iss`. Token `200`, `GET /users/@me` `200`. The granted scopes also had `email`, from the earlier sign-in |
| Message after this install, no command registered, lav.ren shared, direct messages closed there | Create DM `200`, message `200`, arrived. The small link line shows as designed, without a preview picture |
| Deauthorize, then a message | `403`, code `50278` |
| Channel webhook of the same player after Deauthorize | Still in the settings of the channel. No message was sent through it after the removal |

- Discord calls the application "helldivers.bot" in its question and in the list of apps. The bot user has the name
  "BOT-21 'Hellbot'".
- The list of apps is now under User Settings, **Connected Apps**, with the title "Authorized Apps".
- The **Authorize** button works only after the player scrolls to the end of the question.

### Check on a phone (2026-12-26)

iPhone Air with Safari and the Discord app 359.1 installed, on the live site, signed in. The test used the question for
channels ("Add another channel"), because the page has no direct messages yet. Both kinds go through the same two
routes and the same address of Discord.

| Step | Result |
|---|---|
| Press "Add another channel" | The question opens in the same Safari tab. The Discord app does not open |
| Cancel | Discord first asks "Wait! Are you human?". Then the profile page, still signed in: "Cancelled. No channel was added." |
| Authorize | The profile page, still signed in: "Connected. Choose what Hellbot posts, and save." |

- Discord asks for the human check also after **Cancel**. The site cannot change that.
- Safari was not signed in at the start. The sign-in on the phone worked.

### Not tested

- A message to the bot, or a command, from a player without the install.
- Many recipients, and the real number for code 40003.
- Discord's spam filter: the test account has it off.
- Webhook events such as `APPLICATION_DEAUTHORIZED`: they need a public address.
- A phone with Android, another browser on a phone, and the question for direct messages itself on a phone.

## Facts for the design

- Discord's consent page for the install says "Create commands" and "Send you direct messages".
- The first message shows the buttons Mute, Deauthorize and **Report Spam**. Too many messages are thus a risk for
  the whole bot, sign-in and server announcements included.
- Deauthorize removes the complete link with helldivers.bot, the consent for the sign-in too. The site does not use
  the stored Discord tokens after a sign-in, so the only effect is that Discord asks for consent again.
- `owner` of a team application is a made-up user. The person is `team.owner_user_id`.
- When Hellbot leaves a server, its webhooks die, and "Add to Discord" is necessary again. The settings of the
  channel stay if no announcement goes out in between. Discord asked for a human check at the new connection.
- A small Hellbot server as the fallback is weaker than the user install: case 4b shows that it does not reach
  players who close direct messages from server members.

## Design (approved 2026-12-24)

**User install, switched on from the profile page. No commands, no Gateway connection, no Hellbot server.**

1. **Opt in:** a button "Send me war news" on the Discord page of the profile opens the user install with
   `identify` and a `state` cookie, as `/api/discord/connect` does now. The callback reads the Discord user ID, opens
   the direct-message channel and sends a welcome message. Only a `200` for that message switches the news on.
2. **Storage:** one table with one row per player: user, Discord user ID, channel ID, the six switches of
   `discord_webhook`, and `last_war`. No Discord token is stored. The row goes with the account.
3. **Sending:** a third sender beside `notifyPush` and `notifyDiscord`, with the same list and the same text. It
   sends slowly (proposed: 10 messages a second) after the answer of the poll, one run at a time. The stored
   channel ID saves the Create DM call at each event.
4. **Opt out:** a switch on the profile. Codes 50278 and 50007 delete the row at the first refusal. A `429` or
   code 40003 stops the run until the time that Discord gives. Other errors go to GlitchTip.
5. **Default:** only "war won", to keep the number of messages low. The player selects the rest.
6. **`/legal`:** add the Discord user ID, the channel ID and the choices, the purpose, the transfer to Discord
   (United States), how to stop, and the deletion at the first refusal.

The live Hellbot needed one change for this: user install on (`integration_types_config`, type 1, scope
`applications.commands`). It is on since 2026-12-25.

## State after the test

Read back on 2026-12-24: no commands, Hellbot in lav.ren with the role `Bot`, `#bot` connected
with the same label, ping and switches, and the direct-message setting of the test account as before. No
announcement was sent through the new webhook on that day. On 2026-12-25 at 00:42, before the Deauthorize test, a real
announcement arrived through it. User install was off on 2026-12-24 and is on since 2026-12-25.

## Sources

- [Discord: Users, Create DM](https://docs.discord.com/developers/resources/user) · [🔖 2026-12-24](<https://linkding.lav.ren/bookmarks?details=11921>)
- [Discord: Developing a user-installable app](https://docs.discord.com/developers/tutorials/developing-a-user-installable-app) · [🔖 2026-12-24](<https://linkding.lav.ren/bookmarks?details=11923>)
- [Discord: OAuth2](https://docs.discord.com/developers/topics/oauth2) · [🔖 2026-12-24](<https://linkding.lav.ren/bookmarks?details=11922>)
- [Discord: Rate limits](https://docs.discord.com/developers/topics/rate-limits) · [🔖 2026-12-24](<https://linkding.lav.ren/bookmarks?details=11926>)
- [Discord: Status codes](https://docs.discord.com/developers/topics/opcodes-and-status-codes) · [🔖 2026-12-24](<https://linkding.lav.ren/bookmarks?details=11927>)
