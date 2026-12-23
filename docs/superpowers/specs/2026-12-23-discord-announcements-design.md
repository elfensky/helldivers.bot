# Discord announcements: design

Status: approved by Andrei, 2026-12-23. Changed the same day at Andrei's request: Discord and web push use the
same triggers.

## Intent

The senior moderators of the Helldivers Discord announce each war that is won in Helldivers 1. They need to
know when that happens (Discord chat, 2026-12-20). helldivers.bot already polls the war every 20 seconds, so
it can tell them. Any other server can use the same function.

Success: a moderator connects a channel without help, and each won war gives exactly one message there,
with a ping if they asked for one.

## Goals

- A signed-in user connects a Discord channel from the profile page.
- Each connected channel has its own toggles and one optional ping.
- A won war is announced once for each channel, also after a failover or a Discord outage.
- One detector finds the changes. Discord and web push both send from its list.

## Non-goals

- No slash commands, no replies, no Gateway connection. The bot token only reads role names.
- No separate bot process or service.
- No filter by faction, no message templates, no translations.
- No live message that is edited in place (the 2024-12-20 idea note).
- No toggles for web push, and no change to the in-page toasts. They run in the browser and already use
  `detectChanges`.

## Failure even if it works

- A message says that a war is won or lost when it is not.
- An "everything" channel pings the moderators for each sector.
- A slow or broken Discord delays the HD1 poll.

## Approaches

|           | A. One fixed webhook                                | **B. "Add to Discord" button (selected)**                                 | C. Real bot                                   |
| --------- | --------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------- |
| How       | A moderator sends a webhook URL, stored as a secret | OAuth scope `webhook.incoming`: Discord shows the server and channel menu | Bot token, own server and channel menu        |
| Trade-off | One server only                                     | Posts only, no commands                                                   | Most code, one token that reaches each server |

Andrei asked for the simplest and most stable way in which users select the server and channel, on the
existing Hellbot (2026-12-23). B is the only one of the three that lets users select a channel without a
menu and permission checks of our own. If commands are wanted later, only the delivery changes.

## Decided by Andrei (2026-12-23)

- Reuse Hellbot. The site's sign-in already uses that Discord application (`AUTH_DISCORD_ID`
  `1318288646608130101`), so there is no new secret.
- Settings belong to each connected channel.
- The ping is optional: nobody, yourself or one role. It goes only with "war won" and "war lost". (Changed after
  0.102.0. Another user could be selected before.)
- Roles are selected by name, not by ID (after 0.102.0). Discord gives role names only to a bot that is a member
  of the server, so **Add to Discord** also adds Hellbot, without permissions. Rejected: a pasted ID, which is hard
  to find, and the user's own Discord token, which gives no role names. Messages still go through the webhook, so a
  failure of the bot does not stop them.
- The "enemies" toggle means: a faction joins the war or is defeated.
- Unified triggers: what triggers one channel type also triggers the other. The one exception is sectors. Web
  push does not send them, because it has no toggles and each subscriber would get about 107 more messages a war.

## Behaviour

### Connect

1. The profile page has a "Discord announcements" section with an **Add to Discord** link.
2. Discord asks for the server and the channel. The user needs `Manage Server` there.
   Hellbot joins the server without permissions.
3. The user returns to `/profile`. The channel is in the list with "War won" on and all else off.
4. A channel has one connection at most. If the channel is connected again, also by another user, the new
   webhook replaces the old one, which is deleted in Discord. The settings and `last_war` stay (a ping of a person is cleared when the owner changes), and the new
   user becomes the owner. Both users proved that they manage the server, so this takes no right away.
5. If the user cancels, or if Discord returns an error, `/profile` shows a short message and stores nothing.

### Manage

Each connection shows its label, a link to the channel, the toggles, the ping, **Send test** and
**Remove**. Discord returns only IDs for the server and channel, so the label is free text. It starts as
the webhook's name. **Send test** posts a test message with the configured ping. **Remove** deletes the
webhook in Discord and the row here.

The ping is one list: nobody, **me** (only if the account has a Discord sign-in, because the site then knows the
ID), and the roles of the server by name. `@everyone` and the roles of other bots are not in the list. The site
reads the roles each time the page opens and stores none. If Discord does not give them, the saved role stays
selected without its name, and the help text says to connect the channel again.

### Toggles

| Toggle      | Default | Message when                                                            |
| ----------- | ------- | ----------------------------------------------------------------------- |
| War won     | on      | All three factions are defeated                                         |
| War lost    | off     | Super Earth falls                                                       |
| War started | off     | The season number increases                                             |
| Factions    | off     | A faction goes `hidden` → `active`, or `active` → `defeated`            |
| Battles     | off     | An attack or defend event starts, is won or is lost                     |
| Sectors     | off     | The number of held sectors of a faction changes, outside a defend event |

War 162 (40 days) had about 126 battle messages and about 107 sector changes, thus about 6 messages a day
with all toggles on.

All changes of one poll go into **one** message per channel. Two lines never tell the same thing: "faction
defeated" replaces "homeworld captured", if both toggles are on.

`campaignFront` counts a sector under attack as not held. Without a rule, a channel would read "sector lost"
when a defence starts, and "captured" when it succeeds. Therefore the attacked sector keeps
its owner while the defend event runs, and the sectors behind it count as held. When the event ends, a won defence gives no sector
line. After a lost defence, "Battles" reports the loss, and "Sectors" reports it only if "Battles" is off.

Rules for battles (review of 2026-12-23):

- A battle that is over when it is first seen, for example after an outage, gives no message.
- The baseline holds the battles of the two newest wars. A battle that ends with its war can therefore get its
  result after the next war starts.
- HD1 closes an attack that still runs at the end of a war as a success (wars 1, 2, 107 and 159). It counts as
  active until its bar is full, so it gives no false capture.

## Win detection

`getWarOutcome` returns `defeat` as a fallback when an ended war has no clear signal. The announcer must
not use that fallback. It calls `getWarOutcome(data, { isCurrent: true })` for each war, because that form
returns `running` when no positive signal exists. In the seed data this gives a clear result for 160 of 161
wars. The other war (a defeat) would get no message, which is correct: silence is better than a false one.

A win is visible for a short time only. War 162 was won at 13:14:01 UTC and war 163 started 46 s later. In 9
of the 113 won wars the next war started less than 20 s after the win, thus between two polls. Therefore:

- Each successful poll evaluates the current season **and** the season before it, from the database. A failed
  poll (HTTP 500) skips the check, and the next successful poll does it.
- The closing pass on the old season runs once today. It must run again on each poll while the old season
  has no clear signal, or a battle without a result, and the new war is younger than 15 minutes. After that, it stops.

## Data

One new table, two new columns, one migration.

`discord_webhook`: `id` (Discord's webhook ID), `token`, `user_id` (cascade on user delete), `guild_id`,
`channel_id` (unique), `label`, `ping_type` (`role`, `user` or null), `ping_id`, six booleans for the toggles,
`last_war` (last war that was handled for this channel), `created_at`.

`worker_heartbeat.prev_fronts` (JSON): the season plus status and held sectors for each faction. It is the
baseline for factions and sectors, in the lease row like `prev_events`. A different season or an empty value
gives no faction or sector messages; it only sets the baseline. A higher season than the stored one is the
"war started" signal. `last_season_observed` is not usable for that: it is saved before the season update,
so a failure there would lose the message.

`worker_heartbeat.last_war_pushed` (integer): the newest war result that web push handled. If it is empty (the
first run after the deploy), it is set and nothing is sent.

At connection, `last_war` is the newest war that already has a clear result. Old wars are never announced.

## Detection and sending

`/api/h1/update` runs these steps in its existing `after()` block. Only the lease holder gets there.

1. **Load:** the two newest seasons with their events and latest faction status.
2. **Detect:** one pure function returns one list of changes: battles (through `detectChanges`), war won, lost
   and started, factions, sectors. It knows nothing about Discord or push.
3. **Save** the new baselines in the lease row. This is before the sending, so a slow sender cannot cause a
   second message in the next poll.
4. **Send:** web push and Discord get the same list. Each applies its own filter. An error in one does not stop
   the other. Missing VAPID keys stop web push only.

Both senders use the same titles. Today those are in `buildPayload`; they move to a shared function.

**Web push** sends battles, factions, war won, war lost and war started, once, without a retry.

**Discord**

- One `POST` per channel with `wait=true` and a 5 s timeout, at most 50 at the same time. Built-in `fetch`,
  no Discord library.
- **War won and war lost:** `last_war` moves only after Discord accepts the message, or when the toggle is
  off. A failure is tried again on the next poll. A crash between the two steps can give a second message.
  That is accepted: a double message is better than a lost victory.
- **All other messages:** sent once, no retry.
- A `400` is not tried again, because the same message gets the same answer. It goes to GlitchTip.
- `404` or `401` from Discord: the webhook is gone, so the row is deleted. `403`, `429` and network errors are
  expected conditions and are not reported as warnings. Other errors go to GlitchTip, without the token.

## Security and privacy

- `GET /api/discord/connect` and `GET /api/discord/callback` need a session. The `state` value is random,
  in an HttpOnly, SameSite=Lax cookie for 10 minutes, and is compared on return.
- Zod validates Discord's answer. The post URL is built from the validated ID and token; the `url` field is
  never used, so no other host can be called.
- `allowed_mentions` always names the one configured ID and nothing else. `@everyone` can never fire.
- Each settings action checks that the connection belongs to the session's user.
- The token lets a holder post in one channel. It is stored as plain text, like the OAuth tokens in
  `Account`. It never goes to the browser, a log or an error report.
- The token is part of the webhook URL, and the server traces each outgoing request to GlitchTip. Each call to
  Discord therefore runs inside `Sentry.suppressTracing`. A local test on 2026-12-23 showed the token in 2 of 2
  reports without it, and in 0 of 3 with it.
- The OAuth access and refresh tokens of this flow are not stored.
- The bot token (`AUTH_DISCORD_BOT_TOKEN`) is a secret of the server. The bot has no permissions, so the token reads
  the roles of the servers that Hellbot joined. The role read has a limit of 60 calls a minute for each user, because
  Discord blocks an IP address after too many refused calls.
- A user can have at most 10 connections.
- Account deletion first deletes the user's webhooks in Discord, as far as Discord answers, then the user.
- `/legal` gets a paragraph: what is stored, why, that messages go to Discord, and how to remove it.

## Left to the builder

File layout, message wording (in the site's voice), icons, and the look of the section. It uses the
existing profile components and design tokens; Andrei reviews it on the dev server before the PR.

## Checks before release

- Unit tests of the triggers, once, on the detector: war 162 (won, 46 s window), one lost war and the war
  without a signal. The senders get filter and delivery tests only: one message per war across a retry and a new lease holder; no ping outside war results; no old war after
  the deploy; a
  `404` deletes the row; `state` mismatch stores nothing; a defence that starts and is won gives no sector
  line; a second connection of the same channel leaves one row.
- On localhost with a private Discord server (staging has no sign-in, on purpose): connect, test message with a
  role ping and with a user ping, remove, and deletion of the webhook in Discord. The docs do not say if a role must be "mentionable" for a webhook
  ping. Result of 2026-12-23: it does not have to be. A webhook pinged a role with "Allow anyone to @mention this
  role" on and one with it off. The help text near the field says so.
- Public docs in `src/app/docs/`: notifications, database, data-flow and architecture.

## Manual steps for Andrei

- Discord developer portal, page Bot: make the bot token and store it in 1Password.
- Discord developer portal: add the redirect URLs `https://helldivers.bot/api/discord/callback`
  and `http://localhost:3000/api/discord/callback`. If localhost uses a different Discord application, add
  the second one there.
- Ask the moderators who has `Manage Server` on the server. Without that right nobody there can connect.

## Issue

This is the concrete scope that ICE-01 asks for. #139 ("Discord bot rewrite") closes with a link to the new
issue.
