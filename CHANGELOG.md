# Changelog

Each version starts with plain notes for visitors: **New**, **Better** or **Fixed**. The
[/changelog](https://helldivers.bot/changelog) page shows them. The notes for developers are folded
under "Technical notes". A date is the day of the release tag, or the day the version was made when it
has no tag.

## 0.109.0 - 2027-01-02

- **New:** The API has an [OpenAPI file](https://helldivers.bot/api/openapi.json). Load it in Swagger, Postman or a code
  generator to get all endpoints at once.
- **Better:** The documentation names the new API endpoints on each page, not only on the API page.
- **Better:** The documentation is shorter and easier to read. Each page starts with the answer, and the detailed
  numbers of the predictions are in a section that you can open.
- **Fixed:** Links to a section of a documentation page now go to that section.
- **Fixed:** All diagrams in the documentation are drawn. Seven of them showed only their source code, and the text in
  the wide ones was too small to read.
- **Fixed:** The documentation fits on a phone, and its tables and descriptions have a color that is easier to read.

<details>
<summary>Technical notes</summary>

### Added

- `GET /api/openapi.json`, public, from the same `generateOpenApiSpec()` as `/docs/api`. The description now has
  `servers`, and the key on each endpoint except `/api/h1/campaign`.

### Changed

- All pages under `/docs` and the README have a new, shorter text. The exact counts behind the predictions stay in the
  `<details>` parts of the attack and defend pages.
- `mdx-components.jsx` gives each `h2` and `h3` an `id` from its text (`headingId()`). `docsAnchors.test.mjs` checks that
  each `#` link in the docs has its heading.
- `mdx-components.jsx` draws a ```` ```mermaid ```` block with `MermaidDiagram`. Its `accTitle` line is the name for a
  screen reader. `docsDiagrams.test.jsx` draws each block. All diagrams go from top to bottom, so `mobileDefinition` and
  `buildMermaidDefinition()` are gone. A diagram never gets smaller than 80% of its size: it scrolls.
- `SchemaTable` shows nested fields as rows with an indent, not as a table in a cell.
- `/docs/api` has the name "API", because the rebroadcast is only one part of it. The overview diagram, the database,
  architecture, authentication and utilities pages and the README name `/api/h1/wars`, `/api/h1/map` and `/api/h1/history`.

</details>

## 0.108.0 - 2027-01-02

- **New:** The API gives the map at any past moment since 2015, for example `/api/h1/map?at=2026-08-15T12:00:00Z`.
- **New:** The API gives the numbers of each war over time, per day, hour or 15 minutes, for example
  `/api/h1/history?war=160&interval=1h`. Before, one complete war needed 34 requests. Now it needs one.

<details>
<summary>Technical notes</summary>

### Added

- `GET /api/h1/map`, the second step of the API redesign. It reads the two snapshots around the moment, and
  `computeMapStateAtEvent` replays the battles between them. `percent` is null for a past attack on a homeworld, because
  only its last points are stored.
- `GET /api/h1/history`, the third step. One query takes the last complete bucket of each war in each interval, and
  nothing after a victory. The cursor holds the time and the war. The ETag of a past range ignores the writes of later
  wars.

### Fixed

- `computeMapStateAtEvent`: an attack without a result no longer defeats a faction, a faction that the first snapshot
  hides is absent at that moment, and an attacked sector keeps its gain of points during the battle.

</details>

## 0.107.0 - 2027-01-02

- **New:** On a phone, you can sign in from the header. Tap the person icon.
- **New:** The API has a war archive. `/api/h1/wars` lists all wars, and `/api/h1/wars/162` gives one war: the result,
  each battle, and a timeline of each sector that was captured or lost. The [API page](https://helldivers.bot/docs/api)
  shows how to use it with a free key.
- **Better:** The bar at the bottom of a phone has a clear icon for each page.
- **Better:** The API page says which endpoints go away, and what the rebroadcast leaves out of the official data.
- **Better:** The installed app is now called "Hellbot", and its icon has a solid background. An app that you installed
  before can keep the old name and icon until you install it again.
- **Better:** The steps for an iPhone now show the address bar and the buttons as they look in Safari.
- **Fixed:** The initials in a profile picture are in the middle of the circle.
- **Fixed:** On an iPhone or iPad, the installed app opens with the logo on a dark screen. Before, the screen was black and
  then white.
- **Fixed:** On Android, the small icon of a notification in the status bar shows the logo. Before, it was a white blob.
- **Fixed:** You no longer get the same alert twice when the site is open in a hidden tab.

<details>
<summary>Technical notes</summary>

### Added

- `GET /api/h1/wars` and `GET /api/h1/wars/{war}`, the first step of the API redesign
  (`docs/superpowers/specs/2027-01-01-api-redesign-design.md`). `publicGet()` in `publicApi.mjs` holds what all new
  endpoints share: the key, a limit for each key and not for each IP address, strict parameters, an ETag that costs one
  small query, and the `{ data }` and `{ error }` shapes.
- `warTimeline.mjs` replays the snapshots through `detectWarChanges`, and gives each sector loss the time of the battle
  that caused it. No migration and no request to the official API.

### Changed

- `/docs/api`: the tables show the fields of list items.
- `SignIn`: an icon below 640px, text from there on. `Navigation` no longer hides the user section on a phone.
- `BottomNav`: line icons above the labels. The status dot is the centre of the Live icon.
- `site.webmanifest`: `name` and `short_name` are "Hellbot", and it has a `description`. `appleWebApp.title` is the same.
  The website itself keeps the name "Helldivers Bot".
- `InstallCard`: the address bar and the share sheet rows are inline SVG and HTML, drawn from iOS 27.
- iOS start screens: the page now has `apple-mobile-web-app-capable`, without which iOS ignored the images. They are on
  `#1c1b1b` like the header (before: `#282828`), and the iPad Pro (M4 and M5) and iPhone Duo sizes are new.
  `scripts/app-icons.mjs` makes them and the icons; `src/app/splashScreens.mjs` has the sizes.
- The two manifest icons and `apple-icon.png` have the logo on `#1c1b1b`, inside the safe zone of maskable icons. Their
  address in the manifest ends in `?v=2`, because browsers and Cloudflare keep the old files for a day.

### Fixed

- `Avatar`: the initials are SVG text. As HTML text, they were 1 to 1.5px too high at 24px.
- `badge-96x96.png` replaces `favicon-96x96.png` as the badge of a push. Android uses only the alpha channel, so the black
  outlines of the logo are transparent in it.
- `LiveToasts`: no `new Notification()` in a browser with push. Chrome on Android throws there, and elsewhere the alert
  came twice.

</details>

## 0.106.1 - 2027-01-01

- **Fixed:** The steps to add the site to your Home Screen now match the current Safari on an iPhone. Share is in the
  menu left of the address.

<details>
<summary>Technical notes</summary>

### Changed

- `InstallCard`: the steps for iOS 27 (page menu, Share, "View More"), and a hint for other layouts and iOS 26. The FAQ
  has the same steps.
- Every dependency is at its latest version that needs no migration: `@mdx-js/*` 3.2.0, `@sentry/nextjs` 11.30.0,
  `eslint-config-prettier` 10.3.0, `eslint-plugin-jsdoc` 65.12.2, `minimatch` 11.0.33 and the indirect packages.
- The `glob` override is now 15. Its security fix exists only there, and `npm audit` reports 0 problems.
- Dependabot no longer offers Prisma 8. It needs a migration, and `better-auth` accepts 7 at most.

### Fixed

- The weekly Pagespeed job runs `lowlighter/metrics` v3.34 again. A group update had moved it to an unreleased v4
  without an `action.yml`. Dependabot now ignores that major version.

</details>

## 0.106.0 - 2027-01-01

- **New:** From your second visit on, the live page offers to install the site as an app, in Chrome, in Edge and on an
  iPhone or iPad. Choose "Remind me later" or "Don't remind me again" if you do not want it now.
- **Better:** On an iPhone or iPad, "Get notifications" shows how to add the site to your Home Screen. Notifications only
  work from there. Before, the page only said "Notifications unavailable".

<details>
<summary>Technical notes</summary>

### Added

- `InstallCard` on the live page, with the install event of Chrome and Edge (`captureInstallPrompt()` in
  `instrumentation-client.js`) or the steps for an iPhone or iPad. Umami events: `install-*` and
  `notification-install-help`; the list is in `/docs/notifications`.
- `isReturnVisit` in `useLiveData.mjs`: the live data cache is at least 30 minutes old at the page load. The answer of
  the visitor is in `localStorage` (`install-prompt`); nothing is stored before an answer. `/legal` lists both.

### Changed

- `better-auth` 1.7.31 to 1.7.32, `eslint-plugin-jsdoc` 65.9.3 to 65.10.0 and `github/codeql-action` 4.39.6 to 4.39.7,
  now pinned to its commit. `prisma` stays on 7: version 8 has no `@prisma/client` and no `@prisma/adapter-pg`, and
  `better-auth` accepts 7 at most.

</details>

## 0.105.1 - 2026-12-27

- **Better:** A screen reader now says what a menu entry or a number means, not what its symbol looks like.
- **Better:** When you stop the news in a Discord channel, the page now says so. Before, the channel only disappeared.
- **Better:** A screen reader stays on the button after you save, test or stop Discord news. Before, it went back to the
  top of the page.
- **Better:** A screen reader no longer repeats the state of the connection every few seconds. It says once when the
  connection is lost.
- **Better:** A sign-in with a second provider joins your account only when that provider has confirmed your email
  address.
- **Fixed:** A Discord channel that was removed no longer shows again when you go back.

<details>
<summary>Technical notes</summary>

### Added

- The seed data holds season 162. Each database gets it at the next start of the app.

### Changed

- `ChannelList` holds the channel cards of `/profile/discord`. It keeps the card of a channel that a refresh takes away,
  so that the card can say how the channel ended.
- The count of the channels and the button to add one stay visible after a removal, because they are now correct.
- The functions in `src/db/queries/` no longer carry `'use server'`: server code calls them, and no client does.
  `_meta/useServerPlacement.test.mjs` lists the modules that carry the directive.
- The validators of the game API accept a season from 1 to 100000 (`MAX_SEASON`), a faction from 0 to 2 and a region
  from 0 to 11. The archive list and the war change detector have the same bounds.
- `getAvatarUrls()` returns a stored picture only when its address is an absolute `https` address.
- `accountLinking` has no `trustedProviders`: a sign-in links a provider to an existing user only when the provider
  reports the address as verified. A signed-in user can still link a second provider.
- `getCampaignOrSeed()` answers `not_found` for a season above the newest stored season, without a call to the game
  API.
- `DELETE /api/notifications/subscribe` needs the `auth` key of the subscription in the body. `POST` keeps the
  stored keys of an endpoint that exists.
- The provider tokens of a sign-in are stored encrypted (`account.encryptOAuthTokens`). The migration
  `20261224160000_clear_stored_oauth_tokens` clears the token columns of earlier sign-ins; the app does not use them.
- Each third-party GitHub Action is pinned to a full commit SHA. `_meta/actionPins.test.mjs` checks it.

### Fixed

- The symbols in the menus and on the cards (`◈ ▣ ◇ ▲ ▼ ▪ · → █`) are hidden from screen readers (`aria-hidden`). Where a
  symbol has a meaning, a hidden text says it: "Ahead by", "Behind by", "Up", "Down", "Rising", "Falling".
- The bottom bar, the header and the docs menu have a name, and the link of the current page has `aria-current="page"`.
  The button of the docs menu says if the menu is open (`aria-expanded`).
- `StatusDot` has a `role="status"` that speaks only when the connection is lost. An outage goes through `polling` at
  each poll, so the text changes only at the answer of a poll.
- `NewsCard` uses `aria-disabled` on its buttons during a request and blocks a second use in the handler. A disabled
  button loses the focus.
- `removeDiscordChannel()` without an answer of Discord and `testDiscordChannel()` with a deleted webhook call
  `revalidatePath()`. Before, the browser showed the old card after Back.
- `/sign-in` no longer gets `s-maxage=30, stale-while-revalidate=60`, because it depends on the session.
- Both images hold `src/validators/isValidNumber.mjs`, which the seed imports. `_meta/seedImageFiles.test.mjs` compares
  the imports of the seed with the files that the images copy.
- The report of the test on phones and with screen readers is in
  `docs/superpowers/findings/2026-12-26-mobile-and-screen-readers.md`.

### Security

- The rate limits by client address read `CF-Connecting-IP` first (`getClientIp`). Before, they read the first
  `X-Forwarded-For` entry, which the client can write, because Cloudflare appends to that header. Without
  Cloudflare, `X-Forwarded-For` and then `X-Real-IP` still apply.

</details>

## 0.105.0 - 2026-12-26

- **New:** Hellbot can message you in Discord when a war is won. Switch it on in your profile, no server needed.
- **Better:** The privacy notice names who runs the site, how to write to them, and what a sign-in stores. It lists all
  your rights under the GDPR.

<details>
<summary>Technical notes</summary>

### Added

- `notifyDirect()` (`src/update/directNotifier.mjs`) sends the war changes as Discord direct messages to the players in
  the new table `discord_dm`.
- The sender runs outside the pass of the poll: one run at a time, 10 messages a second. A run ends early when most of
  the last 30 messages fail, at a `401` and at a long `429`. A complete run deletes the players who refused. A run with
  too many failures deletes only those whose first refusal is more than 24 hours old.
- Without `AUTH_DISCORD_BOT_TOKEN` the sender does nothing.
- `/api/discord/connect?for=me` and its callback connect a player for direct messages. `storeDirectMessages()`
  opens the conversation, sends a first message and stores the row in `discord_dm`.
- `getDirectMessages()`, `saveDirectMessages()`, `testDirectMessages()` and `stopDirectMessages()` read, save, test
  and stop the messages of the signed-in user. A test that Discord refuses deletes the row.
- `/sign-in?to=discord` is the link in each direct message. A signed-in player goes directly to
  `/profile/discord?card=me`, and the others go there after the sign-in. `to` is a key in a fixed list, never an address.
- The data export (`exportUserData()`) contains the row of `discord_dm`. It is `null` for a user without direct messages.
- The start of the server gives one warning if sign-in is configured and `AUTH_DISCORD_BOT_TOKEN` is missing. Sign-in
  and the channels work without the token.
- The privacy notice on `/legal` covers direct messages: the data, the purpose, the receiver, how to stop, the
  retention and the cookie `discord_oauth_state`. Its list of rights is now complete (GDPR Article 13(2)).

### Changed

- `/profile/discord` has two sections, "Direct messages" and "Your servers". The button **Add to Discord** is now
  **Add to a server**, because both sections add Hellbot to Discord.
- The first card of `/profile` shows if direct messages are on and how many channels are connected, with one link to
  `/profile/discord`. Without `AUTH_DISCORD_BOT_TOKEN`, neither page offers direct messages.
- `/legal` names SRL DRUNIK as the controller with `privacy@drunik.be`, Google sign-in, the stored email address and
  sign-in tokens, and Hetzner and Cloudflare as receivers. It links the central notice on drunik.be (part of #619).
- The public docs describe the third sender, the table `discord_dm` and `/sign-in?to=`.

</details>

## 0.104.0 - 2026-12-24

- **New:** Your profile has its own pages for your account, Discord and API keys, with a row of links between them.
- **New:** On a phone, your profile picture in the top bar opens your profile.
- **New:** Copy a new API key with one press.
- **Better:** After you connect a Discord channel, the page shows that channel first with its settings open.
- **Better:** A new Discord channel starts with the name of your server, if Discord gives it.
- **Better:** The profile page asks you first when you open a link or reload with Discord settings that you did not save.
- **Better:** The Discord settings open at once. Only the list of roles can come a moment later.
- **Fixed:** With 10 Discord channels, you can connect one of them again. Before, the page refused it.
- **Fixed:** A banned account can no longer use its profile or its API keys. Before, a ban had no effect on them.
- **Fixed:** If you cannot disconnect a way to sign in, the page now tells you why. Before, nothing happened.

<details>
<summary>Technical notes</summary>

### Changed

- `/profile` is split into `/profile` (account), `/profile/discord`, `/profile/api-keys` and `/profile/admin`. Each
  page calls `requireProfileUser()` or `requireProfileAdmin()`, because a layout does not run again between
  sibling pages. A user who is not an admin is redirected before any admin data is read.
- The Discord callback returns to `/profile/discord?discord=<result>&channel=<webhook id>`.
- Staging has its own VAPID key pair, so Web Push can be tested on real devices without a message to production
  subscribers. The private key is the Swarm secret `helldiversbot_vapid_private_key` on the staging cluster.
- `/api/discord/connect?again=1` skips the early check of the 10-channel limit. The callback still checks the limit
  when it stores the channel.
- When a second user connects a known channel, the channel gets a new name. Before, the new owner saw the name that
  the old owner typed.
- `ProfileNav` asks about unsaved changes with a click listener on `window`, because the Umami script stops tracked
  links before React sees the click. The Back button between pages of the site does not ask.
- The automatic reload after a deploy waits while a form has unsaved changes.
- `getDiscordChannels()` returns the roles of each channel as a promise, so a slow answer of Discord holds only the
  ping field.
- Push subscriptions accept only the push services of Google, Mozilla, Apple and Microsoft
  (`isValidPushEndpoint`), when a browser subscribes and when a notification is sent. A browser with another
  push service cannot subscribe.
- `Button` has the variants `solid`, `outline` and `quiet`, and `buttonClass()` gives a link the same look. The new
  `Card` holds the title row and the rows of a settings block.

### Fixed

- `banned` is declared in `user.additionalFields` of `src/auth.js`. better-auth drops undeclared columns from the
  session, so the ban check never saw a ban. `requireSession()` now refuses a banned user too, so server actions and
  API routes do the same.
- `validateApiKey()` answers `disabled` (403) for a key of a banned user. After an unban the key works again.

### Removed

- The permanent redirect from `/profile/admin` to `/profile`. A browser that stored the old redirect can need an
  empty cache to open the new page.

</details>

## 0.103.1 - 2026-12-23

- **Better:** The profile page now says that the Discord announcements stop if you remove Hellbot from your server.
- **Better:** The diagrams in the docs have bold titles and clearer line labels.

<details>
<summary>Technical notes</summary>

### Changed

- All packages are at their latest version, except `prisma` 8 (`@prisma/client` has no version 8, and `better-auth`
  accepts 7 at most) and `typescript` 7 (#555). `next` 16.4.6 to 16.5.3, `better-auth` 1.7.28 to 1.7.31,
  `@sentry/nextjs` 11.19.0 to 11.29.0, `axios` 1.21.1 to 1.23.0. This closes the open Dependabot alerts for
  `vite`, `mysql2`, `dompurify` and `semver` (an override for `@serwist/next`).
- `mermaid` 13 draws labels as SVG text: the definitions use `<b>` in place of `<small>`, and `MermaidDiagram`
  finds nodes, edges and edge labels by `data-id`. `dompurify` is no longer installed.
- `web-push` 4 has named exports only. `pushNotifier.contract.test.mjs` uses the real module, because the other
  tests mock it.
- `playwright` 1.66.1, together with the image of the visual tests. The Vitest configs set the JSX runtime,
  because Vite 8.4 follows `jsx: preserve` in `jsconfig.json`.

</details>

## 0.103.0 - 2026-12-23

- **Better:** Select the role that Hellbot pings from a list with the role names of your server. For a channel
  that you connected before, select **Add to Discord** again if the page asks for it.

<details>
<summary>Technical notes</summary>

### Changed

- `/api/discord/connect` asks for the scopes `webhook.incoming bot` with `permissions=0`, so Hellbot joins the
  server. The user needs `Manage Server`. Messages still go through the webhook.
- The profile page reads the role names with the new optional variable `AUTH_DISCORD_BOT_TOKEN` (`getGuildRoles`,
  limit `discord_roles`). Production reads it from the Swarm secret `helldiversbot_auth_discord_bot_token`, which
  must exist before the deploy.
- The ping is nobody, the user or a role. The choice of another user and the ID field are removed.

</details>

## 0.102.1 - 2026-12-23

- **Fixed:** Your profile picture shows again. With the Gravatar switch on, you see your Gravatar. Else you
  see the picture of your sign-in provider, or your initials on a colour of your own.
- **Better:** The site takes the current picture of Discord, GitHub or Google each time you sign in. The last
  login wins.

<details>
<summary>Technical notes</summary>

### Fixed

- An avatar stayed broken when the stored Discord address was dead (404), because it also won over the
  Gravatar switch. `getAvatarUrls` now lists the Gravatar (switch on), then the provider picture. The new
  `Avatar` component shows the first one that loads, else the initials, in the header, on the profile page
  and in the admin user list. Gravatar addresses carry `d=404`, and `public/images/avatar-default.svg` is gone.
- `storeProviderPicture` (better-auth's `user.validateUserInfo` hook) writes `User.image` at each returning
  sign-in, so a dead Discord address is repaired. It never changes the name or the email.
- Production reads the Discord client secret from the Swarm secret `helldiversbot_auth_discord_secret_v2`. The
  old value stopped working when the secret was reset, so sign-in with Discord failed with `invalid_code`.

</details>

## 0.102.0 - 2026-12-23

- **New:** Connect a Discord channel on your profile page. Hellbot then posts there when a war is won,
  and more if you want.
- **New:** Push notifications also tell you when a war starts, is won or is lost, and when a faction
  joins or falls.

<details>
<summary>Technical notes</summary>

### Added

- `detectWarChanges` (`src/update/warChanges.mjs`) is the one server-side detector of battle, war, faction
  and sector changes. Its baselines are `prev_events` and `prev_fronts` in the lease row.
- `loadWars` (`src/update/warState.mjs`) reads the two newest wars. It repeats the closing pass while the
  new war is less than 15 minutes old and the last war has no clear result, or a battle without a result.
- `notifyDiscord` (`src/update/discordNotifier.mjs`) posts the same changes to each connected channel
  through a Discord webhook. The channel is connected with the OAuth scope `webhook.incoming`
  (`/api/discord/connect`, `/api/discord/callback`); there is no bot token. It needs
  `<BETTER_AUTH_URL>/api/discord/callback` as a redirect URL of the Discord application.
- The data export contains the connected channels without the webhook token. Account deletion deletes the
  webhooks in Discord first. `/legal` describes the data and the `discord_oauth_state` cookie.
- Migration `20261223120000_discord_announcements`: table `discord_webhook`, columns `prev_fronts` and
  `last_war_pushed` on `worker_heartbeat`.

### Changed

- `notifyPush` replaces `checkAndNotify`. The update route saves the baselines before it sends, and a
  replica that lost the lease during the poll sends nothing. One pass runs at a time, but the push sends are
  not part of it, so slow push endpoints do not delay Discord. Calls to HD1 and to push services have a
  total time limit.
- Web push no longer sends "started" for a battle that is over when it is first seen, or "captured" for an
  unfinished attack that HD1 closes as a success at the end of a war.

</details>

## 0.101.0 - 2026-12-23

- **New:** The new changelog page shows what is new, better and fixed on the site, in plain words.
- **Better:** In the archives, the outcome of the current war says "TBD". The Ministry of Truth adds a
  comment, which depends on how the war goes.

<details>
<summary>Technical notes</summary>

### Added

- `/changelog` renders the plain notes of `CHANGELOG.md` (`src/features/changelog/parseChangelog.mjs`),
  with a filter for each kind of change. The footer and the sitemap link it. The page reads the file at
  run time, so the image now contains it (`.dockerignore`, `outputFileTracingIncludes`).

### Changed

- `CHANGELOG.md` has a date and plain notes (New, Better, Fixed) for each version. The notes for
  developers are unchanged, folded below them. `parseChangelog.test.mjs` fails on another format.
- The OUTCOME card of a war that is not decided shows `TBD` with a line from `warOutlook`
  (`src/features/archives/warOutlook.mjs`), not `RUNNING`. The line depends on a siege of Super Earth
  and on the average conquest, and it changes with each battle.

</details>

## 0.100.0 - 2026-12-23

The map tells the truth about past events, works without a mouse, and fits small screens better.

- **New:** Each enemy territory on the live map is a link to the card of that enemy. It works with
  touch, the keyboard and screen readers.
- **New:** On a phone held sideways, the event log is beside the map. Before, the pinned map covered
  almost all of the log.
- **Better:** A smaller window loses empty margin first, so names in the event log are no longer
  cut.
- **Better:** The site respects the "reduce motion" setting of your device. An attacked sector then
  has a steady red outline and does not pulse.
- **Better:** During an event, the sector, its card and its notification pulse together, and each
  enemy pulses at its own moment.
- **Better:** An enemy that has not joined the war yet has a dashed outline on the map. Before, it
  looked the same as lost ground.
- **Fixed:** The map of a past event shows the sectors that were held at that moment. Before, it
  often showed wrong sectors.
- **Fixed:** The event card shows a running attack when the score is exactly on the border of a
  sector.
- **Fixed:** The picture for shared links marks attacked sectors in red, and Super Earth no longer
  turns black during an attack.
- **Fixed:** The archives and the stats page agree about each war. The running war is no longer
  counted as a defeat, and old wars show their real length.
- **Fixed:** The war story puts each battle on the day it was decided, and tells each fall of a
  homeworld once.
- **Fixed:** "Last 24h" on the live page is always the last 24 hours, also when the page stays open
  for a long time.
- **Fixed:** A link to a series of lost sectors in the archives opens the correct event on the map.
- **Fixed:** API: `/api/v1/h1/map` returns `lost` for Super Earth when the war ended with its fall.
  It returned `captured`.

<details>
<summary>Technical notes</summary>

### Changed

- A smaller window takes space from the page margin first, and from the content only when the
  margin is at its minimum (16px on a phone, 24px from 600px). One Tailwind utility, `gutters`
  (`src/app/layout.css`), replaces seven margin classes on all pages, the header and the footer.
  At 1024px the event log beside the map goes from 260px to 384px, and region names are no longer
  cut. The map is up to 13% smaller in a high window. The text on `/legal` is at most 768px wide,
  and the footer lines up with the page above 1536px. `/docs/frontend-layout` says so.
- `/archives` has one answer to whether a season has player statistics: `seasonTelemetry`
  (`src/shared/utils/game/seasonTelemetry.mjs`) returns the numbers, or `null` when none were
  recorded. The cards, the player chart and the War Narrative read it. This removes one database query
  for each page view (`getSeasonTelemetryTotals`). `StatGrid` has one card list for all tabs. The pages
  and the public answer of `/api/h1/campaign` do not change, and a contract test holds the bytes of that
  answer. `/docs/utilities` says so.
- **Phone on its side:** the homepage and `/archives` show the event log beside the map. Before, the pinned map covered almost the whole log.
- The galaxy map code has no unused parts: the `Galaxy` wrapper, two SVG filters and the
  `sectorCentroids` table are gone. The aspect ratio of the map is one value, `--map-ratio` in
  `src/features/galaxy/PinnedMap.css`, for all three layouts. Nothing changes on the page.
  `/docs/frontend-layout` says so.
- One function, `factionCards` (`src/features/dashboard/factionCards.mjs`), decides which card each
  enemy shows on the live page. Nothing changes on the page.

### Added

- A width check in the visual suite (`src/__tests__/visual/pageWidths.visual.test.jsx`). It
  measures the homepage, `/archives`, `/docs` and `/legal` at nine window widths and fails when
  the margin takes space from the content. `/docs/testing` says so.
- **Map links:** each enemy territory on the homepage map is a link to the card of that enemy, and Super Earth is a link while it is under attack. They work with keyboard, touch and screen readers, and each link says how the front stands, for example "Cyborgs: 4 of 10 sectors captured". The map on `/archives` has a text for screen readers. `/docs/frontend-layout` says so.

### Fixed

- The footer names the deploy environment (`NEXT_PUBLIC_DEPLOY_ENV`), as GlitchTip does. Before, it
  showed `NODE_ENV`, so staging said "production".
- The page map and the social image take the look of each sector from one module,
  `src/features/galaxy/sectorLook.mjs`. The social image now shows a sector with an active
  defence or assault in red; it marked no sector before. Super Earth stays yellow between the
  red pulses while it is attacked; it was black. `/docs/utilities` says so.
- The site honours the "reduce motion" setting of the visitor's system everywhere. One rule in `src/app/layout.css` stops every CSS animation and transition. Before, the map pulse, the flashing event text and the live dot kept on moving. An active map sector shows a steady red outline instead of the pulse. The archive's link from a cascade to its events jumps instead of scrolling. (#726)
- `/archives` and `/stats` give one answer for each war. A new module, `seasonRecord`
  (`src/shared/utils/game/seasonRecord.mjs`), supplies the outcome, the length, the conquest shares
  and the player peak, and the cards, the chart, the map and the War Narrative read it.
  `/docs/utilities` and `/docs/database` say so.
    - The current war reads RUNNING. It read DEFEAT until it was won. `/stats` leaves it out of
      TOTAL_WARS and the win rate, and the Ministry tone no longer counts it as a loss.
    - Wars that ended before the bot polled show their measured length. They showed 0.
    - An attack counts as won only when its bar was full. HD1 also closes an attack that still runs at
      the end of the war as a success. The score of seasons 1, 2, 107 and 159 changes by one battle.
    - CONQUEST uses the scale of the chart: ten full sectors are 90.9%, a fallen homeworld is 100%.
    - The archive player card is PEAK_ONLINE, the most players online at once. It showed the last sample.
    - A poll stored after the end of a won war no longer reopens it on the chart (season 162).
- The live page uses one clock for its first render. The server and the browser each read their own clock, so the pace, the countdown, the expected times and the TODAY / YESTERDAY labels of the event log could differ, and React reported hydration error 418. The root layout now sends its time with the page (`initialNow`), and `useLiveDataContext()` returns it as `now`. `evaluateProgress()` and `groupEventsByDay()` take the time as an argument. This removes one cause of error 418, not all: some production reports came when no event was active.
- The map of a past event shows the sectors that were held at that moment. The replay now moves the campaign score from the last snapshot to the event start and draws the map from it, instead of changing single sectors. On stored wars, events with a wrong sector go from 53 to 1 of 366 with 15-minute history, and from 114 to 8 of 291 with daily history. The live map does not change. `/docs/utilities` says so.
- The dashboard card shows a running defend event when the campaign score is exactly on a sector border. The map, the cards and the forecasts now use one rule for the front sector (`campaignFront`): an attacked sector on its border is the front, not the sector after it. In that case the map no longer shows the next sector as contested. `/docs/utilities` says so.
- The map of a past event draws a faction that has not joined the war as a dashed outline. It looked the same as lost ground (#469).
- `GET /api/v1/h1/map` returns `lost` for Super Earth when the war ended with its fall. It returned `captured`.
- "Last 24h" on the live page always ends now. The 24-hour baselines came only with the page, so a page that stayed open for 12 hours counted about 36 hours of kills. They now travel with each live update (`getLiveCampaign()`), and the server reads them from the database at most once a minute.
- An old saved copy no longer replaces newer data on the live page. The browser copy (`localStorage`, now `hd1-live-cache-v2`) is used only when it is newer than the page from the server.
- A cascade link on `/archives` shows its own event on the map. Before, the map showed the event at the scroll line, and on a phone the linked card was behind the pinned map. The map follows the scroll position again when the user scrolls with the wheel, touch, keyboard or scrollbar. (#735)
- The war story on the archives page dates each battle on the day it was decided, not on the day it started. It tells the fall of the first homeworld and the fall of Super Earth once.
- A faction that fought before its first recorded snapshot now enters the war with that battle in the event log.
- **Archives map:** the map stays in view after you unpin it and then turn the phone on its side. Before, it scrolled away and there was no button to pin it again.
- During an event, the sector on the map, its card and its "Capturing" notification now pulse together, also for a Super Earth defense. Each enemy has its own pulse moment, so two events no longer pulse at the same time.

</details>

## 0.99.3 - 2026-12-10

- **Better:** The site loads no visitor statistics script when your browser sends Global Privacy
  Control or Do Not Track.

<details>
<summary>Technical notes</summary>

### Fixed

- The Umami tracker does not load when the browser sends Global Privacy Control or Do Not Track
  (analytics standard r2.1, row 7). The page now loads `public/js/analytics-loader.js`, which
  stops on `navigator.globalPrivacyControl === true` or a Do Not Track value of `'1'` and
  otherwise adds `/stats.js` with the same attributes as before. The HTML no longer preloads
  `/stats.js`, so a browser with either signal fetches no Umami script and sends no hit. The
  opt-out switch on `/legal` works as before. `/docs/infrastructure` says so.

</details>

## 0.99.2 - 2026-12-09

This version keeps less data about you.

- **Better:** The site asks Gravatar for your profile picture only when you turn it on. Before, it
  did this for each account without a picture.
- **Better:** Error reports no longer include personal data, such as your IP address.
- **Better:** The site deletes old sign-in sessions 90 days after they end.

<details>
<summary>Technical notes</summary>

### Fixed

- Error reports carry no personal data the fault search does not need (#704). Sentry 11
  collects user info (IP address), cookies, headers and HTTP bodies unless `dataCollection`
  turns them off. The server and client `Sentry.init` calls now share one block
  (`src/shared/utils/sentryDataCollection.mjs`): the v10 default from the Sentry migration
  guide, plus no stack-frame variables. The server no longer sends incoming request bodies.
  `/legal` and `/docs/infrastructure` say so.
- Sessions are deleted 90 days after they end (#705). better-auth deletes a `Session` row
  (IP address, browser) only on sign-out or when an expired session is used again, so most
  ended rows stayed until account deletion. The lease holder's hourly cleanup in
  `/api/h1/update` now also runs `purgeEndedSessions()` (`src/update/sessionRetention.mjs`),
  which deletes rows whose `expiresAt` is more than 90 days in the past. `/legal` and
  `/docs/database` say so.
- Gravatar is opt-in (#706). An account without a sign-in provider picture shows a self-hosted
  default picture (`public/images/avatar-default.svg`) and sends nothing to gravatar.com. A switch
  on the profile page, off by default, turns the Gravatar picture on and says that the email hash
  goes to Automattic in the US, outside the Data Privacy Framework. The choice is stored on the user
  (`User.gravatarOptIn`, migration `20261209120000_user_gravatar_opt_in`) through better-auth's
  `updateUser`, so switching it off stops the requests at once, in the header too. One rule,
  `getAvatarUrl` (`src/shared/utils/avatar.mjs`), serves the profile page and the header. `/legal`,
  `/docs/utilities` and `/docs/database` say so.

</details>

## 0.99.1 - 2026-12-04

Notifications work again.

- **Better:** Session recording is off for every visitor.
- **Fixed:** Push notifications and the offline mode work again. They did not work since April 2026.
- **Fixed:** The notifications button no longer stays on "..." when something fails. It shows the
  error and a Retry button.
- **Fixed:** Your profile page is never stored for offline use, so no copy stays on the device after
  you sign out.

<details>
<summary>Technical notes</summary>

### Changed

- Unit tests sit beside the module they cover (`src/x/y.test.mjs`) instead of in a mirrored tree under
  `src/__tests__/unit/` (Phase 3, HOUSE-01). `_meta/testPlacement.test.mjs` replaces `mirrorTree.test.mjs`
  and fails when a test is misplaced; `src/__tests__/unit/` keeps only `_meta/` and the `public/workers`
  tests.
- Unit tests now cover the Sentry sourcemap options, the docs mermaid fences, the rendered diagram definitions and the retired docs claims (Phase 2 validation).
- `scripts/check-mermaid-fences.mjs` checks every `src/app/docs/**/page.mdx` by default.
- Dependabot group (#695), 20 minor and patch updates: `next`, `@next/mdx` and
  `@next/eslint-plugin-next` 16.4.5 to 16.4.6; `@sentry/nextjs` 11.10.0 to 11.19.0;
  `better-auth` 1.7.16 to 1.7.28; `playwright` 1.64.1 to 1.65.1. Smaller updates ride
  along. The visual regression tests (CI job and `scripts/visual-tests.sh`) run in
  `mcr.microsoft.com/playwright:v1.65.1-noble`, to match the `playwright` devDependency.
  That image ships Node 26. No baseline is rewritten.
- `.dockerignore` keeps `@references/` (design originals) out of the build context. The folder
  stays tracked.

### Fixed

- Session replay is off for every visitor (#617). No page loads the Umami recorder (replay and
  heatmaps), because it needs consent and the site has no consent UI yet. The `/recorder.js` route
  and the `/api/record` and `/api/websites/:id/recorder` rewrites are gone, so a tab that loaded the
  recorder before the deploy cannot upload either. Cookieless Umami page counting stays. `/legal`
  says replay is off.
- docs: correct stale README/CONTRIBUTING/AGENTS lines.
- The `/docs` pages now match the code on the points the phase verification found. A new service
  worker activates at once. The `h1_*` panels on `/docs/architecture` use the schema types. The
  overview and notification diagrams show that only the poller lease holder calls the official API.
  The Dashboard path, the manifest path (`public/site.webmanifest`) and the OAuth lists (Discord,
  GitHub and Google) are correct. `/docs/infrastructure` says which Sentry upload failures stop a
  build. The statement-by-statement re-checks of `/docs/architecture`, `/docs`,
  `/docs/notifications`, `/docs/testing`, `/docs/data-flow`, `/docs/database` and
  `/docs/infrastructure` fixed further drift: the `updateSeason` and `confirmSeason` details, the
  standby answer, the lease claim, the Caching Strategy table, the workflow gates, the Dockerfile
  cache mounts and the environment variable table.
- Push notifications and the offline shell work again. No page had registered the service worker
  since the Serwist migration (abe570f9, 2026-04-07), so `navigator.serviceWorker.ready` never
  resolved and push subscribe hung. `ServiceWorkerRegister` in the root layout registers `/sw.js` in
  production builds. The precache now matches chunk URLs that end in `?dpl=<deploymentId>`
  (`ignoreURLParametersMatching` in `src/sw.js`). It no longer holds `/`, which renders the session
  and would have been served cache-first. `/docs/architecture` and `/docs/notifications` describe
  the result (#670).
- The service worker never caches `/profile` (account data, API keys, the admin user table), so no
  copy outlives sign-out or loads offline (#670). On activation it deletes the copies that older
  workers stored: the pre-Serwist `hd1-shell-v3` cache (April 2026, every page with no expiry) and
  every `/profile` entry in the runtime caches. Sign-out deletes every runtime cache, because other
  pages also render session-dependent markup (the admin widget, the archive admin controls). Known
  limit: a session that expires or that the server revokes deletes no cache, so cached pages may
  still hold admin-only markup until they expire. They hold no admin data, and the server checks
  every admin action.
- Enable and Disable notifications no longer stay on `...` when the permission request, the push
  subscribe, the unsubscribe or the subscription request fails, and no longer show success when the
  subscription request answers with an HTTP error (503 without VAPID keys, 429 from the rate limit).
  The button shows the retryable error state, and Retry repeats the failed click. A failed Enable
  request unsubscribes the browser, so a reload shows "Enable notifications". Disable sends the
  `DELETE` first, so a failed request leaves the browser subscribed. A `DELETE` for an endpoint that
  has no row answers 200. They wait up to 30 seconds for the service worker, so a click during the
  first install does not fail on a slow link. A wait that ends while the worker still installs and a
  429 from the rate limit are not reported to GlitchTip. Other failures are reported at `error`
  (#670).

### Security

- The transitive `cross-spawn` moves from 7.0.6 to 7.1.2 (GHSA-ghv9-86vm-4v8m) and `glob` from
  14.0.3 to 14.0.7 (GHSA-qxr8-q827-836c) (#699). The `glob` override rises to `^14.0.7` and the
  `minimatch` override to `^11.0.5`, glob's own floor.

</details>

## 0.99.0 - 2026-11-15

- **Fixed:** An open page no longer reloads in the middle of an update, which could leave a page
  that did not work.
- **Fixed:** The live page also updates in a browser that blocks local storage.
- **Fixed:** The stats page no longer shows 1144% friendly fire for war 159. The official data had
  an error, and the correct value is 0.55%.

<details>
<summary>Technical notes</summary>

### Added

- Season 161 is in the seed data (`prisma/seed/seasons/season-161.json`), from the weekly seed
  refresh (#642). The next app start seeds it, because the seed hash changes.
- `scripts/check-mermaid-fences.mjs`, an offline mermaid parse check for the docs text fences
  (`node scripts/check-mermaid-fences.mjs [file.mdx ...]`). It fails on a fence mermaid cannot parse
  and on zero fences.

### Changed

- The app image is about 37 MB smaller (compressed). The `migrate-tools` stage of `Dockerfile.app`
  deletes PGlite (`prisma dev`), `@prisma/query-plan-executor` and the CockroachDB, MySQL, SQLite
  and SQL Server query compilers, which `migrate deploy` and the seed never load. A
  `prisma --version` step fails the build if the CLI start needs a deleted module (#673).
- Images no longer ship browser sourcemaps. The Sentry build step uploads them to GlitchTip, then
  deletes them (`sourcemaps.deleteSourcemapsAfterUpload`). Builds without `SENTRY_AUTH_TOKEN` emit
  none (#502). `/docs/infrastructure` documents the config.
- `AGENTS.md` states the poller lease facts: every replica runs the cron thread, one lease holder
  polls, a standby answers 200, and `WORKER_ENABLED=false` is optional. Its merge line keeps lane
  worktrees (`gh pr merge <n> --rebase`, then `git push origin --delete <branch>`). The comments in
  the update route, `initializeWorker` and `cron.js` match, and the codebase maps are corrected.
- The `/docs/architecture` diagram shows the `worker_heartbeat` poller lease, the real poll cadence
  (`UPDATE_INTERVAL`) and the seed path (`prisma/seed/seed.mjs`). `/docs` and `/docs/notifications`
  describe the GET update route and the push baseline in the lease row.
- `/docs/data-flow` describes the lease-era worker pipeline: migrate-on-start before the worker, the
  Bearer poll, the poller lease, `updateSeason` on every poll and on demand, and the closing pass
  that reads its season from the lease row.
- `/docs/database` matches `prisma/schema.prisma`: no `Review` or `App`, the `worker_heartbeat` lease
  columns, the `api_rate_limit` table, and `TIMESTAMP(3)` in place of `TIMESTAMPTZ`. The
  `prisma.config.mjs` sample is current, and the ER diagram parses under mermaid 12.
- `/docs/testing` states the test layout as one rule (unit tests mirror the source tree, enforced by
  `mirrorTree.test.mjs`) and matches the scripts, coverage excludes, smoke environment variables and
  the CI job.
- `/docs/infrastructure` describes the two lease-coordinated Swarm stacks, the pin-based release
  path (a tag, Build: Release, `Pin Production`, Arcane Git Sync), the current images, all 11
  workflows, the startup with migrate-on-start and the full environment table, including the
  `*_FILE` convention. It no longer lists `POSTGRES_SSL` or the OpenAPI spec step.

### Fixed

- An open tab no longer reloads into a rolling update. `useLiveData` reloads on a version mismatch
  only after the mismatch has lasted 60 s (`VERSION_RELOAD_DELAY_MS`) with no poll answered by the
  old build. Before, the first poll that reached a new replica reloaded the tab while the old
  replica still answered, so some chunk requests got 404 and the page did not hydrate (#672).
- A failed sourcemap upload to GlitchTip now fails the build. Before, the Sentry build step only
  logged the error, deleted the maps and exited 0, so `Pin Production` could pin a release with no
  browser maps. `next.config.mjs` sets an `errorHandler` that rethrows the error (#661).
- The live dashboard updates in a browser without `localStorage` (null, or a getter that throws).
  `clearReloadGuard()` threw on every poll there, so no poll result reached the page.
  `guardedReload()` and `clearReloadGuard()` now read storage through `getLocalStorage()`
  (`src/shared/utils/storage.mjs`). Without storage, `guardedReload()` does not reload: the circuit
  breaker cannot count across page loads, and a stale tab is safer than a reload loop. `readOptOut()`
  no longer reports a missing `localStorage` to GlitchTip, an expected condition (HELLDIVERSBOT-6D,
  #671).
- S159 is no longer at 1144% on the `/stats` Friendly Fire chart. In one 15-minute bucket
  (2026-07-20 08:00 UTC) the official API's S159 Illuminate counters jumped by 1,862,270,850
  accidentals, 98,775,169 kills, 86,132,550 shots and 662,147 hits, over a normal 17 missions and 73
  deaths. The migration `20261115120000_fix_s159_illuminate_statistics` subtracts that step from
  the rows that carry it. S159 now reads 0.55% friendly fire and 47.25% accuracy, in line with its
  neighbours. The S159 archive's death tooltip, its "By the numbers" line and the all-time Shots
  per Planet figure are corrected with it.
- The poller reports a `statistics.implausible` warning to the log and to GlitchTip when the official
  API sends a faction with more accidentals than deaths. It still stores the row.

</details>

## 0.98.1 - 2026-11-15

- **Better:** Headings use a new font, Space Grotesk, and the glitch letters in the archives have a
  new look.

<details>
<summary>Technical notes</summary>

### Changed

- Staging reports server and browser errors to GlitchTip with `environment: staging`. The plain
  `SENTRY_DSN` in `deploy/staging/compose.yaml` is the same project as production.
- Versioning is "accumulate, then cut" (#618): PRs into `develop` raise no version and add their
  notes here; the cut is its own PR into `develop`, then the release PR. `Check: Version Bump` runs
  only on PRs into `main`. Staging images carry `<version>-dev.<sha7>` through a new `APP_VERSION`
  build arg, so the stale-tab reload, `deploymentId` and the GlitchTip release change on every
  staging build. The release-notes step matches `## X.Y.Z` and `## [X.Y.Z] - date` headings exactly.
- The Cyberstan glitch letters are now sextant blocks (U+1FB00–1FB3B) from Noto Sans Symbols 2
  (SIL OFL 1.1, self-hosted by `next/font`, loaded on first use). They replace the Collective
  Consciousness font, whose author and licence could not be found (#620). The archives glitch and
  the Ministry flicker share one glyph picker.
- Insignia, a commercial Adobe/Linotype font served without a licence, is removed. Space Grotesk
  (Google Fonts, self-hosted by `next/font`) is now the display and heading font (#620).
- `docs/website-standard.md` records the website-standard scope: the EAA is out of scope, the
  operator is a private, non-commercial person, the reason every page hydrates, and the credits for
  the fonts, artwork and brand marks (#620).
- AGENTS.md rewritten from the developer-handbook template (271 → 117 lines): shared standards now
  live in the handbook, the file keeps only repo-specific rules, invariants and the cockpit pointer.
  `.planning/architecture/` notes added; CONTRIBUTING.md links repointed at the surviving anchors.
- The hosted roadmap at projects.static.lav.ren/helldivers-bot/ is now built from `.planning/`, with the
  architecture notes as pages; AGENTS.md says how to republish it.
- Dependabot also updates the actions pinned in the composite actions under `.github/actions/`, and
  opens a major GitHub Actions update as its own PR instead of inside the minor/patch group.
- `.example.env` lists every key the app, the seed, the scripts and the smoke tests read, with the
  source of each value and the `<KEY>_FILE` convention. Its `WORKER_ENABLED` note describes the lease.

</details>

## 0.98.0 - 2026-11-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- The `seed_state` table stores the hash of the seed inputs from the last
  successful seed. The migration `20261026000000_seed_state` applies itself on
  the next start.
- `pg` is a direct dependency. It was already installed through
  `@prisma/adapter-pg`.

### Changed

- Every new app task applies pending Prisma migrations, and the seed when the
  seed data changed, before it serves (#599). Replicas take turns through a
  Postgres advisory lock. A failure logs `[migrate] failed`, reports to
  GlitchTip and retries after 30 s, 60 s, 2 min, then every 5 min, while the
  old tasks keep serving. Staging and production need no manual migrate step.
- The app image carries the migrate tooling in `/app/migrate` (`MIGRATE_ROOT`).
  Its health check start period is 900 s.
- `build-staging.yml` pins every green build, including builds that carry a
  migration. Its manual-pin dispatch input is gone.
- The compose files have no migrate service. The CI smoke stack boots the app
  against an empty database.
- `npm run dev` applies pending migrations on start.

### Security

- The migrate tooling in the app image and the migrate image installs from the
  project lockfile: every version, transitive ones included, is pinned and
  integrity-checked, where it used to float inside Prisma's ranges at build
  time. `/app/migrate` is root-owned, so the app user cannot change it, and
  `CHECKPOINT_DISABLE=1` stops the Prisma CLI's update check on every start.

</details>

## 0.97.4 - 2026-11-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- The staging build runs only for CI on a push to this repository's
  `develop`. `workflow_run`'s `branches: [develop]` matches the branch name
  only, so a fork PR from a branch called `develop` that passed CI was built
  with the workflow's write tokens and pinned to `deploy/staging`.
  `detect-migration` and `build-app` now also check the event (`push`) and
  the head repository (code-scanning alert 18). This replaces #570, which only
  limited manual runs.

</details>

## 0.97.3 - 2026-11-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- `.planning/ROADMAP.md` is the one roadmap file. `docs/roadmap.md` is
  deleted (HOUSE-05). #469 is scheduled as ARCH-11 in Phase 11. The other live
  items (prediction unblock gates, feature-reach table, prep ladder, Phase 11
  notes) moved to ROADMAP.md § Carried over, with a permalink to the last full
  version of the old file.
- AGENTS.md has the Life cockpit block, with the one-roadmap rule.
- `.gitignore` ignores every GSD runtime path under `.planning/`
  (`estimation-calibration.json`, `intel/`, `research/.cache/`, `ui-reviews/`)
  and `.uat-shots/`. `.planning/debug/` stays tracked: GSD debug sessions are
  records.

</details>

## 0.97.2 - 2026-11-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- **The three open Dependabot alerts are resolved.** `follow-redirects` is
  1.16.2 through `axios` 1.21.0. New overrides `minimatch` `^11.0.4`
  (GHSA-g3hv-75wg-m249) and `glob` `^14.0.3` (GHSA-3g3m-2fjr-6pw4) replace
  the 10.x and 13.x lines that ESLint, Serwist and the Sentry bundler plugin
  ask for; no fix exists on those lines. Lint output and the service-worker
  precache list are identical before and after. `npm audit` reports 0
  vulnerabilities.

### Changed

- **All npm dependencies are at their latest version inside their range**,
  superseding Dependabot #604: `next`, `@next/mdx` and
  `@next/eslint-plugin-next` 16.4.2 to 16.4.5; `@sentry/nextjs` 11.8.0 to
  11.10.0; `better-auth` 1.7.10 to 1.7.16; `axios` 1.20.0 to 1.21.0;
  `mermaid` 12.2.0 to 12.3.0; `vitest` and the `@vitest/*` packages 5.0.5 to
  5.1.0; `eslint` 10.8.0 to 10.14.0; `tailwindcss` and `@tailwindcss/postcss`
  4.3.3 to 4.3.4; `timeago.js` 4.0.2 to 4.3.0; patch updates for `dotenv`,
  `humanize-duration`, `globals`, `@types/node`,
  `@eslint-react/eslint-plugin` and `eslint-plugin-jsdoc`.
- GitHub Actions (Dependabot #602): `docker/login-action` 4.7.0,
  `github/codeql-action` 4.39.1.
- Two majors stay where they are. `prisma` stays on 7.10.1: npm tags
  8.0.0-rc.30 as `latest`, but it is a release candidate and `@prisma/client`
  is still 7.10.1. `typescript` stays on 6.0.3: 7.0.2 fails
  `npm run typecheck` with 274 errors (#555).

</details>

## 0.97.1 - 2026-11-02

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- Umami located every relayed visitor at this server (Germany). The
  `/api/umami` relay now sends the visitor's IP from Cloudflare's
  `cf-connecting-ip` as `payload.ip`, so Umami uses it for the session and the
  location. Relayed sessions get new ids once, at the switch.

</details>

## 0.97.0 - 2026-10-25

- **New:** Your profile shows when each API key was last used.

<details>
<summary>Technical notes</summary>

### Added

- The admin System Overview lists every running replica. It reads the new
  `app_instance` table, which `/api/healthcheck` refreshes. The replica that
  holds the poller lease shows a POLLER badge. A replica is LATE after 90
  seconds and GONE after 5 minutes. A version-skew alert shows when replicas
  run different versions for more than 10 minutes. The panel groups its values
  into Health, Game data and Community tables. "Uptime" is now "Polling since".
- API keys record `lastUsedAt`. The profile key table and the admin key table
  show it as "Last used".
- Deploy the migration `20261025220000_app_instance_api_key_last_used` with
  `npx prisma migrate deploy`.

</details>

## 0.96.4 - 2026-10-25

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- The release app image builds arm64 natively. `build-release.yml` builds one
  `build-app` leg per arch on a runner of that arch, and `merge-app` joins them
  into `:vX.Y.Z`, `:production` and `:latest`; `pin-production` and the GitHub
  Release wait for it. Under QEMU, Node 26 `prisma generate` fails
  (`Unable to parse JSON … [Context: getDmmf]`), so the v0.96.3 build published
  no app image and pinned nothing. Staging got the same fix in `98d7255a`.

</details>

## 0.96.3 - 2026-10-25

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- Dependabot alert #214 is closed (GHSA-mrhx-c7xc-m3w5: zod below 4.6.6 can
  exhaust memory while it validates oversized collections). A root
  `"zod": "$zod"` entry in `overrides` resolves the four `@serwist/*`
  packages, which pin zod 4.6.5 exactly, to the app's zod 4.6.7.
- `eslint-plugin-react-compiler` is removed: it pulled zod 3.25.76 and
  blocked GitHub's security update. `eslint-plugin-react-hooks` 7 carries the
  React Compiler lint rules; `babel-plugin-react-compiler` and
  `reactCompiler: true` are unchanged.

</details>

## 0.96.2 - 2026-10-25

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- `robots.txt` fails closed. `src/app/robots.js` replaces the static
  `src/app/robots.txt`, which let every crawler in on every build, staging
  included. Only a build with `NEXT_PUBLIC_DEPLOY_ENV=production` (the release
  image) allows crawlers and lists the sitemap. Any other build, local dev
  included, serves `User-Agent: *` / `Disallow: /` with no sitemap line.
  `.example.env` and `/docs/infrastructure` describe the switch.

</details>

## 0.96.1 - 2026-10-25

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- `deploy/production/compose.yaml` carries the production public values
  (VAPID public key and subject, Umami host and site id, the OAuth client
  ids, the server-side Sentry DSN) in place of the `<FILL>` placeholders.
- `pin-production` refuses to pin a compose that still holds a `<FILL>`
  value. `deploy/README.md` § Production names the guard, and says that the
  production Git Sync row is created only after a pin of the filled compose
  exists.

</details>

## 0.96.0 - 2026-10-25

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- `deploy/production/compose.yaml`: the production stack `helldiversbot` for
  the Hetzner swarm (Arcane environment production01). `app` and
  `cloudflared` run on `node.labels.role == apps` with resource limits, and
  every credential is an external swarm secret read through the `*_FILE`
  convention. The public values are `<FILL>` until they are filled from the
  password manager, before the first deploy.
- `pin-production` in `build-release.yml`: a release tag pins
  `deploy/production` (the branch Arcane Git Sync deploys) after both images
  are built. `workflow_dispatch` with a `tag` input pins an existing release
  without a rebuild; rollback is a dispatch of the previous tag.
- `deploy/README.md` § Production: the stack, its secrets, the tunnel, the
  pin, rollback and the migration rule.

</details>

## 0.95.9 - 2026-10-24

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- Node 26, the next LTS line (Active LTS from 2026-10-28), replaces Node 24
  everywhere the project pins it: the app images (`node:26` build base,
  `node:26-slim` runner), the migrate image (`node:26-alpine`),
  `.node-version` (CI) and `mise.toml`. Node 26.12.1 carries the Node2Shell
  fix (CVE-2026-111497). The runner keeps its shape: glibc, uid 65532, the
  bare-`node` healthcheck and the `/nodejs/bin/node` symlink.
- `@types/node` 24.19.2 to 26.6.5.
- The visual regression job stays on the Playwright image's own Node (24 in
  v1.64.1) until a Playwright image ships Node 26.

</details>

## 0.95.8 - 2026-10-23

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- The runtime image moves from `gcr.io/distroless/nodejs24-debian12` to
  `node:24-slim`. Distroless was still on Node 24.14.0 two days after the
  Node2Shell fix (CVE-2026-111497, fixed in 24.22.1); the slim image had it
  within hours. Same glibc runtime, same uid 65532. `/nodejs/bin/node` stays
  as a symlink so the production compose healthcheck keeps working.

</details>

## 0.95.7 - 2026-10-21

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- Dependabot PRs #556 to #564 land together: `vitest`, `@vitest/browser`,
  `@vitest/browser-playwright` and `@vitest/coverage-v8` 4.1.11 to 5.0.5;
  `@sentry/nextjs` 10.68.0 to 11.8.0; `mermaid` 11.16.1 to 12.2.0; `dotenv`
  17.4.2 to 18.0.8; `eslint-plugin-jsdoc` 63.3.2 to 65.3.11; `@types/node`
  24.13.3 to 24.19.2.
- Sentry keeps the data scope it had before Sentry 11. User info, cookies,
  headers and query parameters are sent. The server sends request bodies of
  incoming requests only, and no local variable values or database query
  data. The browser sends no HTTP bodies.
- Dependabot opens one PR for `vitest` and `@vitest/*`, because the four
  packages pin each other exactly and a lone bump fails `npm ci`.

### Fixed

- `npm run build` works with `@sentry/nextjs` 11. `withSentryConfig` comes
  from `@sentry/nextjs/config`.
- Visual regression diff PNGs stay in `.vitest-attachments/`, where CI
  uploads them on failure.
- The dashboard and stat-grid visual baselines are captured at the real
  viewport size (1280 px desktop, 390 px mobile). Vitest 5 no longer scales
  the test frame down, so the old baselines no longer matched.

</details>

## 0.95.6 - 2026-10-20

- **Fixed:** You can disconnect a sign-in provider from your profile again.

<details>
<summary>Technical notes</summary>

### Changed

- Dependabot group (#554), 22 minor and patch updates: `next`, `@next/mdx` and
  `@next/eslint-plugin-next` 16.3.8 to 16.4.2; `react` and `react-dom` 19.2.8
  to 19.3.1; `prisma`, `@prisma/client` and `@prisma/adapter-pg` 7.9.1 to
  7.10.1; `better-auth` 1.6.25 to 1.7.10; `zod` 4.4.3 to 4.6.7; `playwright`
  1.62.1 to 1.64.1; `@eslint-react/eslint-plugin` 5.18.0 to 5.28.1. Ten
  smaller patch updates ride along.
- The visual regression tests (CI job and `scripts/visual-tests.sh`) run in
  `mcr.microsoft.com/playwright:v1.64.1-noble`, to match the `playwright`
  devDependency. No baseline is rewritten.
- Dependabot no longer opens major updates for `@types/node`, which stays on
  ^24 to match the Node 24 runtime, or for `typescript`, which stays on 6.x
  until the TypeScript 7 JSDoc errors are fixed (#555).

### Fixed

- `npx prisma generate` works again. The `effect` override under `prisma` is
  `^3.20.0`: the open range resolved to `effect` 4.x, which `@prisma/config`
  cannot load.
- Unlinking a social account on `/profile` passes the Better Auth account row
  id, as `better-auth` 1.7 requires. The old provider and account id pair no
  longer type-checks.

</details>

## 0.95.5 - 2026-10-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- GitHub Actions: `actions/upload-artifact` 7.0.2, `github/codeql-action`
  4.39.0, `docker/setup-buildx-action` 4.4.1 and `actions/setup-node` 7.1.0
  (Dependabot #543).

</details>

## 0.95.4 - 2026-10-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- `follow-redirects` 1.16.0 to 1.16.1 (lockfile refresh inside the `^1.16.0`
  range `axios` asks for). This resolves the two Dependabot alerts the 0.95.3
  rescan opened: credential headers are stripped again on cross-origin
  redirects.

</details>

## 0.95.3 - 2026-10-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- **All 54 open Dependabot alerts are resolved**, including the critical
  remote-code-execution advisories in `next`. No lockfile entry falls inside
  the vulnerable range of any open alert.
- Direct dependencies: `next`, `@next/mdx` and `@next/eslint-plugin-next`
  16.3.0 to 16.3.8 (still on the 16.3 line); `axios` 1.18.1 to 1.20.0;
  `mermaid` 11.16.0 to 11.16.1; `vitest` and the `@vitest/*` packages 4.1.10
  to 4.1.11; `serwist`, `@serwist/next` and `@serwist/cli` 9.5.12 to 9.5.13,
  which ends the exact `browserslist` pin.
- Overrides: `sharp` raised to `^0.35.5` and `brace-expansion` to `^5.0.12`.
  `mysql2` `^3.22.0` is added because Prisma 7.9.1 pins 3.15.3 exactly; Prisma
  stays on 7.9.1. `katex` `^0.18.2` is added because Mermaid still asks for
  0.16; no diagram uses KaTeX math, so rendered diagrams are unchanged.
- Lockfile refresh inside existing ranges: `dompurify` 3.4.17,
  `source-map-js` 1.2.2, `fast-uri` 3.1.9, `nanoid` 3.3.20, `undici` 8.12.3.
- `npm audit` reports 10 high-severity advisories (4 with `--omit=dev`), none on
  the open Dependabot alert list: `follow-redirects` 1.16.0, `deepmerge-ts`
  under `prisma` 7.9.1, and the `braces`, `micromatch`, `fast-glob`,
  `chokidar` chain under `@next/eslint-plugin-next` and `chokidar-cli`.

</details>

## 0.95.2 - 2026-10-14

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- Analytics point at `umami.lav.ren`: the `/api/record` and
  `/api/websites/:id/recorder` rewrites and the docs. The Umami instance moved
  from the Hetzner box to the homelab, and `umami.drunik.be` is being retired.
  Production's `UMAMI_SITE_URL` must be set to `umami.lav.ren` at deploy time.

</details>

## 0.95.1 - 2026-10-13

- **Fixed:** Your sign-in cookie is no longer sent to the statistics server.
- **Fixed:** The switch against visitor statistics on the legal page tells you when it cannot save
  your choice.

<details>
<summary>Technical notes</summary>

### Fixed

- `/stats.js` and `/recorder.js` are now route handlers that fetch the Umami
  scripts without forwarding request headers. The old rewrites passed the
  visitor's cookies, the auth session cookie included, to the Umami host.
- The session recorder no longer loads in a browser that has opted out of
  analytics. Before, it still downloaded and requested its config from the
  Umami host.
- The `/legal` opt-out switch reports a failed save (storage full or blocked)
  instead of showing the old state.
- `/legal` lists the `umami.disabled` opt-out flag as browser storage, says
  heatmaps are collected apart from recordings, and says the opt-out lasts per
  browser until its site data is cleared.

</details>

## 0.95.0 - 2026-10-13

- **New:** The legal page has a switch that turns off visitor statistics in your browser.

<details>
<summary>Technical notes</summary>

### Added

- Umami now reports Core Web Vitals (LCP, FCP, CLS, INP, TTFB). Session
  replay and heatmaps load through same-origin rewrites (`/recorder.js`,
  `/api/record`, `/api/websites/:id/recorder`), as `/stats.js` does, and stay
  inert until they are turned on for the site in Umami. `/legal` gains a
  switch that sets the tracker's own `localStorage['umami.disabled']` flag.
  The privacy text now describes the pseudonymous hash, Web Vitals, session
  recording and the retention rule (kept until deleted).

### Changed

- Staging's image pin moved off `develop`: `bump-staging-tag` now force-pushes
  the tested commit plus the pin to the CI-owned branch `deploy/staging`,
  which Arcane Git Sync watches, so `develop` takes no CI push and can be
  PR-only. `detect-migration` reads the deployed pin from that branch. After a
  hand-run migration, pin with
  `gh workflow run build-staging.yml --ref develop -f migrated=true`; roll back
  by re-running an earlier run's Bump Staging Tag job.

- The migrate image is multi-arch again: amd64 and arm64, each built on a
  runner of its own arch (`ubuntu-24.04-arm` for arm64) and joined into one
  tag with `docker buildx imagetools create`. It went amd64-only after
  v0.90.4, because `prisma generate` SIGILLs under QEMU arm64; built natively
  it works. The staging migration now runs from any LAN host, a Pi included.
  A new `Check: Migrate Image (arm64)` builds it natively and runs Prisma's
  schema engine on every PR that touches the image.

### Fixed

- The staging build now sees every migration since the last deploy.
  `detect-migration` diffed `HEAD^..HEAD`, which assumed `--no-ff` merges;
  under rebase merges that is only the PR's last commit — by rule 2 always the
  version bump — so a migration never gated the staging tag bump, and staging
  would have deployed onto an unmigrated database. It now diffs from the
  `sha-<commit>` pinned in `deploy/staging/compose.yaml`, fails closed when
  that pin is missing or not in history, and ignores Markdown under `prisma/`
  (the seed readme had blocked a bump). Seed data changes still count: they
  only land when the migrate container runs.

</details>

## 0.94.0 - 2026-08-31

- **Fixed:** The notifications button shows an error with a Retry button. Before, it could load
  without end.
- **Fixed:** The picture for shared links is always available, also when the drawing of the map
  fails.
- **Fixed:** Numbers and labels use the intended font, Space Mono.

<details>
<summary>Technical notes</summary>

### Added

- `NotificationToggle` now reaches a distinct `error` state (with a Retry
  control) instead of hanging forever in "loading" when
  `navigator.serviceWorker.ready` never resolves, `getSubscription()`
  rejects, or the deploy is missing its VAPID public key (#485).

### Fixed

- `getWarOutcome` and the `/opengraph-image` route's own faction-stats logic
  no longer throw on a null faction slot in campaign/status data — both now
  fail the victory check or drop the null slot instead of crashing (#459,
  #503).
- `/opengraph-image`'s crash fallback is now a committed static PNG served as
  raw bytes (no Satori/sharp on the fallback path), with outcome-dependent
  `Cache-Control` (`no-store` on fallback, cacheable on success). A
  `next.config.mjs` catch-all header rule that was silently overriding the
  route's own headers — including replacing the fallback's `no-store` with a
  cacheable directive — is also fixed (#503).
- `/opengraph-image` now emits render-outcome telemetry (rendered vs.
  fallback, with a failure-stage tag) and reports a real `getCampaign()`
  query failure to GlitchTip instead of degrading silently (#503).
- Space Mono is now genuinely loaded via `next/font/google`; `--font-mono`
  resolves through the generated CSS variable instead of an unresolved
  bare font-family string (#476).
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` is now passed as a Docker build-arg in both
  the release and staging image builds, so push notifications work in the
  shipped bundle instead of the key silently going missing.

</details>

## 0.93.1 - 2026-08-28

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- Lease timestamps are written as `now() AT TIME ZONE 'UTC'`, matching what
  Prisma writes into the naive `timestamp(3)` columns — a bare `now()` was the
  session's local time, so `started_at` sat two hours off `last_beat`.
- `holder_id` prefers the Swarm-provided node name (`SENTRY_SERVER_NAME`) over
  the container hostname, which in a container is just the container ID.

</details>

## 0.93.0 - 2026-08-27

- **Better:** The live data continues when one server stops. Another server takes the work within a
  minute, and no notification is lost or sent twice.

<details>
<summary>Technical notes</summary>

### Added

- Poller lease in Postgres (#517): every replica runs the cron thread, but on
  each poll it must claim the `worker_heartbeat` row (`holder_id`,
  `lease_until`, 60 s TTL) — one conditional `INSERT … ON CONFLICT DO UPDATE`
  that Postgres serialises, so exactly one instance polls and a dead holder is
  replaced within the TTL with no election and no manual step. The poller's
  state (`prev_events`, `last_season_observed`) lives in the same row, so a
  new holder inherits the previous snapshot instead of starting blind: a
  transition across a handover is neither missed nor sent twice. Standby
  replicas answer `200 { role: 'standby' }` and touch nothing. The admin
  dashboard shows which host holds the lease.

### Changed

- `checkAndNotify(prevEvents)` takes its baseline as an argument and returns
  the current snapshot; the module-level `prevEvents` is gone. The route's
  module-level `lastSeasonObserved` is gone likewise. Heartbeat writes are
  holder-guarded `updateMany`s, never an unconditional upsert.

</details>

## 0.92.0 - 2026-08-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- `WORKER_ENABLED=false` runs an instance as web-only: no cron poller thread, and
  `/api/h1/update` answers 403 there. Lets the web tier scale horizontally while
  exactly one instance polls — the update path keeps `prevEvents` /
  `lastSeasonObserved` in memory, so N pollers meant N× duplicate push
  notifications (#516). Accepts `false` / `0` / `no` / `off`, any case.

### Changed

- A dead cron worker thread now exits the process (exit 1) instead of leaving a
  "healthy" instance that never polls; the container healthcheck is only a DB
  ping, so this is what lets the orchestrator restart it.

</details>

## 0.91.1 - 2026-08-13

- **Better:** The source code has a new licence, AGPL-3.0. Everybody who runs a changed copy as a
  service must share its source.

<details>
<summary>Technical notes</summary>

### Changed

- **Relicensed MIT → AGPL-3.0-only.** This repo is a network-served proxy API,
  which is the one case where the choice changes anything. GPL's copyleft
  triggers on _distribution_, so someone running a fork as a hosted API
  distributes nothing and owes nothing; MIT is the same but more permissive.
  AGPL §13 closes it — run a modified version and let people interact with it
  over a network, and you must offer them the source. Everything through
  `v0.91.0` remains available under MIT; MIT grants the right to sublicense, so
  existing contributions carry forward. `package.json` also gained the `license`
  field, which was previously unset.

</details>

## 0.91.0 - 2026-08-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **GHCR cleanup never pruned the migrate image.** The `cleanup` job in the
  staging build passed `image-names: 'helldiversbot'`, but every staging build
  republishes `helldiversbot-migrate` too — so that package's untagged blobs
  accumulated indefinitely with nothing ever collecting them. Both names are now
  listed (space-separated, per the action's own documented syntax).
- **Concurrent staging deploys.** `Build: Staging` had no concurrency group, so
  two merges to `develop` in quick succession produced two concurrent
  `docker stack deploy` runs against the same swarm. It now queues
  (`cancel-in-progress: false` — cancelling a deploy mid-flight leaves the stack
  half-converged). `Build: Release` and `Scheduled: Seed Refresh` gained the same
  guard; the latter force-pushes `chore/seed-refresh`, which two overlapping runs
  would race on.
- **No job timeouts.** 14 of 15 jobs had no `timeout-minutes`, so anything that
  hung burned the 6-hour default before GitHub killed it. All jobs now bound.
- **Over-broad workflow permissions.** The release and staging builds granted
  `contents: write` to every job. Staging never writes contents at all; in the
  release flow only `Create GitHub Release` does. Both now default to
  `contents: read` with per-job grants. `Check: Version Bump` had no
  `permissions:` block at all and inherited the repository default.
- **`Check: Version Bump` filtered on a file that does not exist.**
  `pyproject.toml` was in its `paths` list — there is no Python in this repo, so
  that entry never matched. It now watches `prisma/**` and `public/**` as well.
- **Broken README badges.** Three of four pointed at `elfensky/helldivers1api`, a
  repository name that no longer resolves, and the "Build" badge additionally
  filtered on `?branch=main` for a workflow that only ever runs on `develop`.
  Repointed, plus a CI badge that was missing entirely. The wakapi time badge was
  reading a stale pre-rename project slug frozen at 96 hours; the live one reads 299.

### Changed

- **Workflows follow one naming convention.** Filenames are now
  `<verb>-<subject>.yml` and each workflow's `name:` is the matching
  `Verb: Subject` — `check-` for PR/push gates, `build-` for anything that ships
  an artifact, `scheduled-` for cron. Previously filenames mixed dot-separation
  (`release.docker.yml`) with kebab-case (`dependency-review.yml`), names mixed
  three casing styles, and three files were named after something other than what
  they did (`metrics.yml` was "Pagespeed"). Every job and step now has an explicit
  `name:` — 8 of 15 jobs were rendering as raw job ids in the Actions UI.
- **Shared CI logic extracted into composite actions.** `.github/actions/verify`
  (install → prisma generate → lint → typecheck → unit tests → build) replaces a
  verbatim 35-line copy that the release build kept of the CI job, and
  `.github/actions/docker-publish` (QEMU → Buildx → GHCR login → build-push)
  replaces four near-identical copies across the two build workflows. Composite
  actions rather than `workflow_call` reusable workflows deliberately: a reusable
  workflow renames the check to `<caller> / Test & Build`, and `main`'s required
  status check matches the bare string, so every PR to `main` would block forever.
  A composite action runs inside the calling job and leaves the job name alone.
  `docker-publish` also skips QEMU setup for the two amd64-only migrate builds.

</details>

## 0.90.16 - 2026-08-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **`FORCE_SEED=false` forced a re-seed.** The check was
  `if (process.env.FORCE_SEED)`, and every non-empty string is truthy — so the
  obvious way to write "off" in a compose file or a stack env block re-upserted
  all 159 seasons on every deploy, silently and indistinguishably from the seed
  just being slow. Only `true`, `1` or `yes` now enable it, case- and
  whitespace-insensitive. Verified against a database holding all 160 seasons:
  `false` reports "Nothing to do", `true` reports "seeding 159".

### Added

- **`FORCE_SEED` is documented and reachable.** It was never in `.example.env`,
  so the only way to discover it was reading `seed.mjs`. The staging deploy job
  also ran the migrate container with `POSTGRES_URL` alone, meaning a re-seed
  required editing the workflow; it now passes `vars.FORCE_SEED` through, and
  an unset variable is empty, which the new parser reads as off. Production has
  no deploy job, so a re-seed there is whatever manual `docker run` rolls the
  migrate container.

### Changed

- **Stale seed descriptions corrected** in `Dockerfile.migrate`,
  `prisma/seed/readme.md` and the infrastructure docs — all three still
  described the `db.h1_season.count()` comparison replaced in v0.90.15.

</details>

## 0.90.15 - 2026-08-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **The seed script skips per season instead of comparing counts.** The guard
  was `db.h1_season.count() === jsonFiles.length` — skip everything when the
  numbers match, seed everything when they don't — which is wrong in both
  directions.

    It **re-seeded everything on any mismatch**. The weekly seed-refresh workflow
    added in v0.90.7 exists to add newly-finished seasons, so its normal output
    (one more file) meant rewriting the 159 seasons already present. Confirmed
    against the local database, which holds 160 seasons — 159 seeded plus season
    160 from the live worker — against 159 files: the old check re-seeded all 159
    on every single run.

    It also **skipped when the numbers coincided**. A database with 158 seed
    seasons plus two on-demand backfills counts 160 against 160 files, reports
    "already seeded", and leaves two seed files unapplied.

    Each filename's season is now compared against the seasons actually present
    in `h1_season`, and only the missing ones run. A file whose name doesn't
    encode a season is always seeded, since `seedSeason()` reads the number from
    the file contents and skipping on a guess would silently drop data.
    `FORCE_SEED=true` still re-seeds everything.

### Changed

- **`seed()` runs only when the script is invoked directly.** It executed at
  import time, so importing the module to test its pure helpers would have
  connected to the database and seeded it.

</details>

## 0.90.14 - 2026-08-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **The production build now verifies the tagged commit before shipping it.**
  `ci.yml` runs on branches, not tags, so `release.docker.yml` fired the moment
  a tag landed with nothing re-checking what was being shipped. `main`'s branch
  protection requires the `Test & Build` check to merge, so a release normally
  contains code that passed — _normally_ being the gap, since a tag can be
  pushed at any commit: an older one, a hotfix merged with an admin override, a
  hand-moved tag. A `verify` job now runs lint, typecheck, unit tests and build
  against the tagged tree, and `build-app` and `build-migrate` both `needs:` it.

    It duplicates `ci.yml`'s steps rather than sharing them via a `workflow_call`
    reusable workflow. Extraction would rename the check from `Test & Build` to
    `<caller> / Test & Build`, and `main`'s required status check matches that
    exact string — every PR to `main` would block forever waiting for a check
    that no longer reports. ~25 duplicated lines on a workflow that runs a few
    times a year is the cheaper mistake.

### Changed

- **Infrastructure docs:** the production trigger was documented as `*.*.*`
  where the workflow actually matches `v*.*.*`.

</details>

## 0.90.13 - 2026-08-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **The staging build no longer races CI — it waits for it.**
  `staging.docker.yml` triggered on `push: branches: [develop]`, the same event
  that starts `ci.yml`, with nothing connecting them. Both ran in parallel, so
  the app and migrate images built, published to GHCR and deployed while lint,
  typecheck and tests were still running; a red CI was a note attached to an
  already-shipped build. `develop` takes direct merges without a PR, so the
  `Test & Build` required check that guards `main` never applied here — this
  was the only unguarded path. `release.docker.yml` is deliberately left alone:
  tags are cut from `main`, whose branch protection already requires that check.

    Now `workflow_run: { workflows: [CI], types: [completed], branches: [develop] }`
    with both entry jobs gated on `conclusion == 'success'` (or a deliberate
    `workflow_dispatch`), and `needs:` propagating the skip downstream.

    Three details that make it correct rather than merely wired up: every
    `checkout` pins `github.event.workflow_run.head_sha`, because a `workflow_run`
    checkout otherwise defaults to the branch tip and a second merge landing
    mid-run would build an image from code CI never saw; `dorny/paths-filter` is
    replaced with `git diff --name-only HEAD^ HEAD` at `fetch-depth: 2`, since the
    action derives its range from a push payload that a `workflow_run` event does
    not carry (verified against three real commits); and `cleanup` no longer runs
    on `!cancelled()` alone, which was **true** when its dependencies were
    skipped.

### Changed

- **Infrastructure docs corrected.** The staging section claimed the pipeline
  triggered on a push to `main` and named a `changes` job that has been
  `detect-migration` for some time.

</details>

## 0.90.12 - 2026-08-07

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **The compat lint rules apply repo-wide, with no per-directory exemptions.**
  Both `eslint-plugin-compat` and the `Map`/`Object.groupBy` ban were scoped to
  browser directories on the assumption that server code would report false
  positives. It doesn't — a repo-wide probe over `src`, `scripts` and `prisma`
  finds **0 compat violations in source**. The scoping bought nothing and cost
  a boundary: a directory list to maintain, guess at when adding a folder, and
  eventually get wrong. It also made the same API legal in one folder and
  illegal in another, which turns the permissive folder into the copy-paste
  source for the strict one — the same reasoning that migrated the server-only
  `Map.groupBy` call site in #495 instead of exempting it.

    Going repo-wide surfaced three violations, all in tests, none in shipped
    code: `NotificationToggle.test.jsx` assigns and deletes `globalThis.
PushManager` to simulate a browser that has it, and `groupBy.test.mjs` uses
    the built-in as the oracle its helper is diffed against. All three carry
    inline `eslint-disable` comments with the reason at the point of use, rather
    than a config-level exemption for `__tests__` — the exception stays visible
    in the file that needs it, and the config keeps one answer for the repo.

</details>

## 0.90.11 - 2026-08-07

- **Fixed:** The event log works again in older browsers, such as Firefox 115 on Windows 7 and 8.

<details>
<summary>Technical notes</summary>

### Fixed

- **The timeline no longer breaks on Firefox 115 ESR and other pre-2023
  browsers** ([#495](https://github.com/elfensky/helldivers.bot/issues/495)).
  `Map.groupBy` shipped in Chrome 117 / Firefox 119 — past the support floor
  declared in v0.90.10 — so `groupEventsByDay` and `groupCascadesBySeason`
  threw on the last Firefox for Windows 7/8 and took the section with them.
  Measured against caniuse usage data the built-in costs **6.39% of accounted
  global users**; the four-line `groupBy()` helper in `src/shared/utils/` costs
  nothing and keeps the built-in's contract (insertion-ordered `Map`,
  SameValueZero keys, encounter-order values), pinned by a test that diffs it
  against `Map.groupBy` directly.

    All three call sites moved over, including the server-only one in
    `getCascadeLeaderboard` — safe on Node 24, but leaving it would have left a
    copy-paste source aimed at the API that broke a browser here.

### Changed

- **`Map.groupBy` and `Object.groupBy` are now a lint error in
  browser-shipped code.** `eslint-plugin-compat` does not flag either — that
  blind spot was found by probe in v0.90.10 — so a `no-restricted-syntax` rule
  covers them and names the replacement in its message.

</details>

## 0.90.10 - 2026-08-07

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **A declared browser support floor, and a lint pass against it.** Nothing in
  the repo stated which browsers this site targets, which is why `Map.groupBy`
  could ship into client code and kill the timeline on Firefox 115 ESR
  ([#495](https://github.com/elfensky/helldivers.bot/issues/495)) with no tool
  objecting. `package.json` now carries a `browserslist` key — Firefox >= 115
  and Chrome >= 109 (the last versions for Windows 7/8), plus Safari >= 15.6
  and `defaults` — and `eslint-plugin-compat` checks browser-shipped code
  (`src/features`, `src/shared`, `src/sw.js`) against it. Server code is
  excluded; it runs on Node 24. Currently **0 compat errors**.

    The plugin has a documented blind spot, verified by probe rather than
    assumed: it flags `Array.toSorted()` and `URLPattern` but **not**
    `Map.groupBy`. A green run is not proof. A separate sweep for the built-ins
    it misses found exactly two client-side offenders, both already tracked as
    #495 — `groupEventsByDay.mjs` and `groupCascadesBySeason.mjs`. Every other
    hit cleared: `.toSorted()` and the third `Map.groupBy` are server-only, and
    `.at(-1)`/`structuredClone` predate the floor comfortably.

</details>

## 0.90.9 - 2026-08-07

- **Fixed:** A shared link shows a simple picture when the map picture fails. Before, it showed no
  picture.

<details>
<summary>Technical notes</summary>

### Fixed

- **The OG image 500'd in production instead of falling back.** `sharp` has
  been rejecting the buffer `@vercel/og` hands it since v0.90.4
  ([#503](https://github.com/elfensky/helldivers.bot/issues/503)), and because
  `new ImageResponse()` returns _before_ satori and the rasteriser run — they
  only run while the body streams — the throw landed on Next's request-error
  boundary. Every crawler that asked for a social card got a 500.
  `renderOrFallback` awaits `arrayBuffer()` so the failure is catchable,
  reports it to Sentry tagged `route=opengraph-image`, and returns the plain
  fallback card the no-data path already used. The root cause stays open on
  #503 — this is a guard, not a fix.

### Changed

- **Sentry events now carry a release.** Nothing set one, so the only version
  signal was the `?dpl=` query Next glues onto client chunk URLs — client-only,
  and inside a filename string rather than a filterable tag. "Did the release
  fix this?" was unanswerable, which is precisely the question post-release
  triage asks. Both configs now send `NEXT_PUBLIC_APP_VERSION`.

- **`server_name` names the machine, not the container.** The SDK defaults it
  to `os.hostname()`, which inside Docker is the container ID — a fresh random
  value every redeploy, splitting one server's history across dozens of
  meaningless names. `SENTRY_SERVER_NAME` overrides it, and the Swarm stack
  fills it with `{{.Node.Hostname}}`. Unset (local dev) keeps the old default.

</details>

## 0.90.8 - 2026-08-07

- **Better:** An event card shows when the bar will be full, or "Behind" when it will not be full in
  time.
- **Better:** The arrow for the pace always shows how many points an event is ahead or behind.
- **Better:** The card of an enemy has a flashing red "!" during an event, and no longer repeats the
  details of the event card.
- **Fixed:** The time left on an event card fits on one line.

<details>
<summary>Technical notes</summary>

### Changed

- **Faction cards no longer duplicate the event card.** A faction card is about
  the campaign, not the event running inside it, so the countdown, pace delta
  and outcome verdict now belong to the sector card alone. All the faction card
  carries is a flashing red `!` next to the title saying an event is running in
  that territory. The campaign-view bar label is `FACTION_PROGRESS` again — the
  branch order had it fall through to `CAPITAL_DEFENSE` whenever the campaign
  view happened to be defending.

- **The event outcome line shows the fill ETA, not a verdict word.** On track,
  the card prints the ETA the bar fills (`~2h`) — primary yellow, success green
  when the pace is ahead of the linear schedule. Behind, the bar never fills, so
  there is no ETA and the word `Behind` carries it in danger red; the countdown
  beside it already holds the loss time, so nothing prints the same duration
  twice. This replaces the old `Holds`/`Falls`/`Taken`/`Fails` wording, which
  spent a word on a number the card could show. Prediction docs updated to
  match — the underlying `eventForecast` predicate and its measured 91.6%
  accuracy are unchanged.

- **The pace indicator's glyph and colour follow the delta, not the status
  band.** An `on_track` event that is ahead by 40k points rendered a grey `▪`
  and the words "On track", hiding the number; now it renders a green `▲` with
  the delta. `▪` means dead-on (zero points either way). Nothing about
  `evaluateProgress`'s three-state contract changed — only how the card reads
  it, so the ▲/▼ indicator still cannot disagree with the outcome verdict.

### Fixed

- **The event countdown wrapped the card's meta row onto a second line.** It
  called `formatDuration` ("56 minutes, 20 seconds") where the narrow card needs
  `formatCompactDuration` ("56m20s"). Both are exported from the same module,
  so this was an import picking the wrong one.

- **`docs/roadmap.md` reconciled against the v0.90.5 release.** The file still
  opened with "unblock the release — `develop` is 196 commits and 23 versions
  ahead of `main` @ `v0.67.1`", a blocker cleared on 2026-08-06. S0 is marked
  done, the four sessions it blocked are unblocked, and S0a (post-release
  GlitchTip re-count) is now the entry point.

</details>

## 0.90.7 - 2026-08-06

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Seed data refreshes itself weekly.** A scheduled workflow
  (`.github/workflows/seed-refresh.yml`, Mondays 03:00 UTC plus manual
  dispatch) runs `prisma/seed/fetch-seasons.mjs` and opens a PR against
  `develop` whenever a season has completed since the last run. It reuses one
  `chore/seed-refresh` branch, so consecutive runs update the open PR instead
  of stacking new ones, and it leaves the version bump and CHANGELOG entry to
  whoever merges — `--no-ff`, per the usual git workflow.

</details>

## 0.90.6 - 2026-08-06

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Seed data now covers seasons 157–159.** Fetched with
  `prisma/seed/fetch-seasons.mjs`; the current season is 160, so those three
  wars are finished and their `get_snapshots` responses are final. Fresh
  deploys get three more seasons of `/archives` history without waiting for
  on-demand backfill.

</details>

## 0.90.5 - 2026-08-06

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **The migrate image is built for amd64 only again — v0.90.4's release build
  failed without it.** `prisma generate` dies under QEMU aarch64 emulation with
  `qemu: uncaught target signal 4 (Illegal instruction)` (exit 132); Prisma's
  engine binary uses instructions QEMU does not implement. The amd64 leg of the
  same build succeeds and generates the client fine.

    arm64 was added to `build-migrate` in 8b5b2058, two hours after v0.67.1 was
    tagged, as prep for the Pi swarm — so **v0.90.4 was the first release that
    ever attempted it**, and it broke: the app image published for both arches,
    the migrate image published for none, and `github-release` was skipped. Every
    previously published migrate image (v0.67.1, v0.65.3, v0.65.2) is amd64-only,
    so this restores the configuration that has shipped every release to date
    rather than inventing a new one.

    The app image still builds amd64 + arm64 — only Prisma is affected. Restoring
    arm64 for migrate needs the QEMU problem solved first (newer binfmt via
    `tonistiigi/binfmt:latest`, or a native arm64 runner) and verified on a real
    tag.

</details>

## 0.90.4 - 2026-08-06

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Roadmap § S0a squared against v0.90.3.** It still described sourcemaps as
  unwired and #496 as untouched. Records the three real upload faults (two
  fixed, [#497](https://github.com/elfensky/helldivers.bot/issues/497) open),
  that frames stay minified until #497 lands, and that `DefeatedCard` was a
  confirmed #418 cause while `NextWaveCard` is cleared.

</details>

## 0.90.3 - 2026-08-05

- **Fixed:** Dates and times are in UTC for each visitor. Before, some visitors could see a
  different day, and the page was drawn twice.

<details>
<summary>Technical notes</summary>

### Fixed

- **Sourcemaps never reached GlitchTip — two bugs, both silent
  ([#496](https://github.com/elfensky/helldivers.bot/issues/496)).** Every
  production stack frame has been minified since error tracking was wired up.
  The credentials were fine and the upload did run; it failed twice per build
  and nobody could see it.
    - `SENTRY_PROJECT` was the project's **display name** (`helldivers.bot`),
      not its **slug** (`helldiversbot`). `sentry-cli` resolves
      `/api/0/projects/<org>/<project>/`, so release creation 404'd with
      `Project not found` on every build. Fixed in `.env.development`; the
      `SENTRY_PROJECT` repository secret needs the same correction.
    - `silent: true` in `withSentryConfig` suppressed `console.error`, not just
      info logs (`bundler-plugin-core` `logger.js:5217`), so both failures were
      swallowed by every CI build. Removed — upload errors are now visible in
      build logs, and the plugin still does not fail the build.

    A **third** fault remains and is not in this repo: the GlitchTip server
    rejects every upload with
    `[Errno 13] Permission denied: '/code/uploads/file_blobs'`. Its media volume
    is not writable by the container user. Until that is fixed on the host, no
    sourcemap can be stored regardless of what this repo sends.

- **Two hydration mismatches from unpinned timezones
  ([#496](https://github.com/elfensky/helldivers.bot/issues/496)).** Both
  formatted a timestamp with a pinned _locale_ but no pinned _timezone_.
  Production renders in UTC, so any visitor outside UTC re-formatted the same
  instant into a different string and React discarded the tree (#418).
    - `DefeatedCard` (rendered on the **dashboard**) printed a date with no
      `timeZone`. Reproduced: a UTC server sends `Jul 23, 2025`, a
      Europe/Warsaw visitor renders `Jul 24, 2025`. Europe/Warsaw is the
      timezone of every reporter in #496.
    - `EventLogCard`'s absolute time line (rendered on **/archives**) printed
      an hour with no `timeZone`. Reproduced in a real browser: server
      `Jul 23, 2026, 09:03` vs client `Jul 22, 2026, 21:03`.

    Both now pin `timeZone: 'UTC'`, matching `CascadeLogCard`, `StatGrid` and
    `groupEventsByDay`. Covered by new hydration tests that render in one
    timezone and hydrate in another.

    This does **not** yet close #496. Its ~266 events are all against v0.67.1,
    where `DefeatedCard` carried the same defect — but attributing them requires
    post-release data, and `NextWaveCard`, the suspect named in the issue, was
    cleared: it did not exist at v0.67.1, and its `suppressHydrationWarning` does
    hold across two adjacent text children (now asserted, with a control).

</details>

## 0.90.2 - 2026-08-05

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Roadmap reconciled against the code (2026-08-05).** The file still described
  `develop` as nine versions ahead of `main`; it is twenty-three. Rewrote the
  release section with the real gap, recorded the prediction arc (#472–#490)
  that shipped without ever appearing on a track, retired the Dependabot
  section (verified 0 open alerts and a clean `npm audit`), and separated the
  prediction follow-ups that are blocked on more seasons from work that is
  actually startable.
- **Added S0a, a post-release error-triage session.** Every error currently in
  GlitchTip is against `v0.67.1` code, so the triage has to follow the release
  rather than precede it — with the exception of #495, which is unchanged on
  `develop` and broken regardless.

### Fixed

- Nothing in the app. Two production bugs were filed rather than fixed here:
  [#495](https://github.com/elfensky/helldivers.bot/issues/495) (`Map.groupBy`
  breaks the timeline on Firefox 115 ESR) and
  [#496](https://github.com/elfensky/helldivers.bot/issues/496) (React #418
  hydration mismatch on `/`, ~266 production events).

</details>

## 0.90.1 - 2026-08-05

- **Better:** In the faction view, a card shows the name of the enemy and not the name of one
  region.

<details>
<summary>Technical notes</summary>

### Changed

- **Faction-view event cards show the faction name, not "Capturing <region>".**
  The campaign bar spans the whole campaign, so an action word belonging to a
  single sector was misleading there. Active events are unchanged — they keep
  their action word and place name, because they really are about a place. The
  progress bar's `aria-label` follows the same title.

</details>

## 0.90.0 - 2026-08-05

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Full dependency update pass**, superseding dependabot PRs #491, #492 and #451.
  Notables: `next` 16.2.9 → 16.2.12, `react`/`react-dom` 19.2.7 → 19.2.8,
  `@prisma/*` + `prisma` 7.8.0 → 7.9.1, `better-auth` 1.6.20 → 1.6.25,
  `@sentry/nextjs` 10.60.0 → 10.68.0, `recharts` 3.9.0 → 3.10.1,
  `mermaid` 11.15.0 → 11.16.0, `tailwindcss` 4.3.0 → 4.3.3,
  `jsdom` 29 → 30, `vitest` 4.1.6 → 4.1.10. GitHub Actions bumped in step
  (checkout 7.0.1, setup-node 7.0.0, codeql-action 4.37.4, docker/\* current).

### Fixed

- **Both open high-severity advisories cleared** — `brace-expansion` 5.0.8 → 5.0.9
  (DoS via unbounded intermediate arrays) and `fast-uri` 3.1.4 → 3.1.5 (host
  confusion via backslash authority introducer). `npm audit` now reports 0.
- **Visual regression runner reinstalls on lockfile change.** Its `node_modules`
  Docker volume is shared across checkouts, so a dependency bump was previously
  screenshotted against the _previous_ dependency tree and passed — worse than
  not testing. It now stamps the lockfile and re-runs `npm ci` when it differs.

### Held back

- **`typescript` stays on 6.x.** TypeScript 7 removes `ts.ObjectFlags.Intrinsic`,
  which `ts-api-utils` reads, so the whole typescript-eslint chain (via
  `eslint-plugin-react-x`) crashes on load — and TS 7's inference changes produce
  268 new errors in `npm run typecheck`. Revisit once typescript-eslint ships TS 7
  support.
- **`@types/node` stays on 24.x.** `mise.toml` and `.node-version` pin the runtime
  to Node 24; types from 26 would describe APIs that do not exist at runtime.

</details>

## 0.89.1 - 2026-08-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **ESLint no longer lints worktrees.** `.worktrees/**` is now ignored — each
  worktree holds a full copy of `src/`, so a lint run in the main checkout was
  also linting every branch checked out there (496 warnings vs the 316 the
  checkout actually owns), making output depend on which worktrees existed.

</details>

## 0.89.0 - 2026-08-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Visual regression tests.** `npm run test:visual` screenshots `DashboardClient`
  (desktop + mobile), `EventCard` (attack + defend), and `StatGrid` in Vitest's
  browser mode and compares them against committed baselines. Components mount
  with literal fixture data through `LiveDataContext` — no server, no database,
  no third-party service. Baselines are generated inside the Playwright Docker
  image so they reproduce across machines; `npm run test:visual:update` rewrites
  them. Not part of `test:unit`.
- **CI gate for visual regressions.** A `Visual Regression` job runs the same
  suite in the same Playwright image on every PR and push to `main`/`develop`,
  uploading actual/diff PNGs as an artifact when a baseline fails.

</details>

## 0.88.3 - 2026-08-04

- **Better:** The prediction page has a table that shows which predictions are final and which can
  still become better.

<details>
<summary>Technical notes</summary>

### Changed

- **/docs/predict hub gains a data-status table** — which forecasts are final (at their ceiling) vs which upgrade as high-detail wars accumulate, in plain language.

</details>

## 0.88.2 - 2026-08-03

- **Better:** The prediction pages use plain language.

<details>
<summary>Technical notes</summary>

### Changed

- **/docs/predict pages rewritten in plain language.** All three prediction
  pages now explain the same facts without statistical jargon (pass mark,
  fairness check, typical miss, middle half); the precise protocol and
  scorecards remain in the investigation handoff, the findings doc, and the
  analysis scripts. The handoff gains a register-split note with the
  translation glossary.

</details>

## 0.88.1 - 2026-08-03

- **New:** The prediction page explains how these results are calculated, with a live example.
- **Better:** The result of an event appears only after a quarter of its time, because an earlier
  result is often wrong.
- **Fixed:** An event card shows how the event will end: the points come in time, or the time runs
  out. Before, a lost event could show an end after its own deadline.

<details>
<summary>Technical notes</summary>

### Added

- **/docs/predict documents the in-event outcome verdict and the sector
  ETA.** The hub gains a "While an event runs" section with a
  verdict-accuracy-by-elapsed chart (from script 14b's new decile table) and
  a live worked example (`LiveOutcomeNow`, hourly ISR) running the shipped
  `eventForecast` / `sectorForecast` / `counterattackForecast` on the
  current campaign; the attack page documents the assault-run verdict
  (script 17's conditioning table) and the previously undocumented sector
  ETA.
- **Contract test pinning pace/verdict agreement.** At `VERDICT_MARGIN = 0`
  the ▲/▼ pace indicator's `behind` and the verdict's `!onTrack` are the
  same inequality; `paceVerdict.contract.test.mjs` sweeps ~4,700 moments to
  keep them from drifting apart.

### Changed

- **`attackForecast.mjs` deduplicated.** `attackForecast` and
  `sectorForecast` shared a verbatim ~40-line rate/dow/staleness block; it
  is now one module-private `paceEtaHours` helper (behavior-identical, both
  test files untouched).
- **Stale `evaluateProgress` docs corrected** (utilities doc claimed a
  string return; faq/JSDoc claimed a symmetric ±10% buffer — it is
  upper-only).

### Fixed

- **Event cards showed the capture ETA instead of the outcome.** An event
  ends one of two ways, at two different times: a loss runs the timer out
  (3,179 of 3,260 failed defends at exactly 150 min; 545 of 545 failed
  assaults at exactly 48h), a win ends early the moment points fill. The card
  showed only the fill ETA, unlabelled — so a defend that was going to fall
  advertised an ETA hours past its own deadline. The slot now names the
  outcome: `Holds ~12m` / `Taken ~9h` when the bar will fill in time,
  `Falls` / `Fails` when it won't. The losing verdict carries no duration
  because the countdown beside it already is the loss time.
- **The verdict's anti-flicker margin was calibrated against a deadline that
  never existed.** `14-event-verdict-margin.mjs` replayed won events against
  their _rewritten_ early `end_time`, biasing the rule toward "behind" on
  exactly the events that succeeded. Replaying against the nominal timer
  instead, the verdict is 91.6% accurate (130 events / 2,193 moments) rather
  than 79.5%, and `VERDICT_MARGIN` drops 0.2 → **0** — the slack was
  compensating for the bias, not for flicker (flip p90 0.1 at margin 0,
  against 1.0 at every non-zero margin). `17-assault-outcome.mjs` carried the
  same bias and was re-run; its published reading strengthens rather than
  moves. Recorded as trap 11 in the predictions handoff.

### Added

- **Event verdicts stay hidden for the first 25% of an event**
  (`MIN_ELAPSED_FRACTION`), where the since-start average rate is still noise
  — verdict accuracy runs ~73% in the opening quarter against 92.4% past
  halfway and 99.7% in the final quarter.

</details>

## 0.88.0 - 2026-08-02

- **New:** The prediction page compares the two types of prediction: exact clocks and estimates.

<details>
<summary>Technical notes</summary>

### Added

- **Living predictions handoff** (#490):
  `docs/superpowers/predictions-handoff.md` — the single entry point for a
  fresh session: current verdicts, the mechanical-vs-statistical divide,
  all ten confirmed mechanics with numbers and proving scripts, the full
  01–18 script inventory with verdicts, the pre-registered gate, a
  ten-item traps catalog, scripts conventions, the shipped-artifact map,
  and the data-gated open issues. Referenced from AGENTS.md § Reference
  Docs ("read first before any prediction/analysis work").
- **Mechanical vs statistical, by the numbers, on the site:**
  `/docs/predict` gains a "Two kinds of prediction" comparison table
  (clock ~0 error, 544/544 and 467/474; band ±8h typical, five attempts,
  CI vs the 0.6 bar); `/docs/predict/defend` gains "The two forecasts, by
  the numbers" and "What the clock borrows from the attack side" —
  documenting that the counteroffensive forecast reuses the attack stack
  (deterministic trigger + pace ETA + 48h constant + the eventForecast
  verdict) and that the SC9 ETA→timeout chain was tested and rejected.

</details>

## 0.87.0 - 2026-08-02

- **Better:** During an attack on a homeworld, the card for the next wave shows a clock for the
  counterattack in place of an estimate.

<details>
<summary>Technical notes</summary>

### Changed

- **Wave prediction split into two standalone forecasts (#489):**
  `waveForecast` now owns ONLY the free waves — it hides (`assault-active`)
  while a homeworld assault runs, since the invasion timer is gated then
  (rule 8) and the waveModel ATTACK rows were dressing a gate up as a
  distribution. The counteroffensive is its own module,
  `counterattackForecast.mjs`: deterministic clock (earliest active assault
  start + 48h) qualified by the assault's live pace verdict (reusing the
  shipped `eventForecast` rule) — "assault behind pace · counterattack ⟨t⟩"
  vs "assault on pace to succeed · counterattack ⟨t⟩ only if pace
  collapses"; pace projection wording only, never a probability (#487).
  The card renders whichever regime owns the moment: the calibrated band
  outside assaults, a COUNTERATTACK_CLOCK view (no band) during them.
  Docs updated to describe the split.

</details>

## 0.86.0 - 2026-08-01

- **New:** The prediction page has a list of the ten confirmed rules of the war, with sources.
- **Better:** The card for the next wave shows the most probable time first, then the range, for
  example "~20h (14-32h)".

<details>
<summary>Technical notes</summary>

### Changed

- **Predicted Wave card reads like the assault ETA (#488):** median-first
  text `~20h (14-32h)` (same minutes/hours/days and unit-once formatting as
  the attack line) instead of the range-only `14–32h`; the bar graph gains a
  primary-color median tick at p50 with the p25–p75 band dimmed to a subtle
  layer; hover title leads with the median's absolute time.
- `/docs/predict` gains **The rule book** (all ten confirmed mechanics in
  one list) and a **Sources** section crediting the community Steam guide
  whose claims we verified; the defend page links the guide where rules 7–8
  are introduced and its card description matches the new median-first
  rendering.

</details>

## 0.85.1 - 2026-08-01

- **Fixed:** A number no longer keeps a loose comma, such as ",600", when it becomes smaller.

<details>
<summary>Technical notes</summary>

### Fixed

- **Stranded thousands separator in animated stats.** `AnimatedStat` now
  remounts the slot counter when the formatted _shape_ changes (`###` →
  `#,###` → `#.#M`). react-slot-counter keys its separator spans off the
  previous value's length, so a live update from `1,600` to `600` could leave
  the comma behind and render `,600` — visible on the homeworld-assault event
  card's pace indicator. Digit-only ticks keep the same key and still animate.

</details>

## 0.85.0 - 2026-08-01

- **New:** The docs have a section about predictions, with pages about attacks and defends.

<details>
<summary>Technical notes</summary>

### Added

- **Predictions docs section.** The docs sidebar gains a dedicated
  "Predictions" section (Summary / Attacks / Defends), pulled out of
  Reference. `/docs/predict` is rewritten as a plain-language summary of
  _how_ each forecast is computed — attacks as arithmetic on the
  deterministic full-points trigger (pace window, staleness anchoring,
  lopsided window, completion verdict), defends as three mapped mechanics
  (chain, counterattack clock, assault gate) plus the one honest dice roll
  behind the calibrated band — with the detailed methods staying on the
  attack/defend subpages. Data-gated follow-ups linked (#487, #481, #477,
  #484); #487 filed as the pre-registered attempt-6 plan
  (verdict-conditioned P(fail), blocked on ~30+ progress-tracked assaults).

### Changed

- **Repo conformance sweep.** Added a version-bump gate workflow (advisory, PR-triggered).
  `AGENTS.md` is now the real agent file with `CLAUDE.md` symlinked to it (the symlink previously
  pointed the other way). (`.node-version` was **kept** — it is CI-load-bearing: `ci.yml` and
  `main-pr-docker-smoke.yml` pin Node via `node-version-file`, so mise.toml is not the single pin;
  consolidating that is a separate decision.) `graphify-out/` is generated locally and git-ignored.
  Dependabot security updates and
  secret-scanning push protection enabled repo-side; default branch set to `develop`. Removed
  `.gitguardian.yaml` — secret scanning is now GitHub-native (push protection + secret scanning +
  CodeQL), no third-party scanner. No version bump — notes accumulate under Unreleased.

</details>

## 0.84.0 - 2026-07-31

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Attempt 5: outcome-conditioned composite (#486)** — a null, recorded in
  full. New measurements (`17-assault-outcome.mjs`): P(fail | assault still
  running) climbs 0.59→0.97 toward the 48h timeout; the shipped
  on-track/behind verdict is near-decisive on assault outcomes (on-track
  past 35% elapsed never failed, 0/260 moments) but rests on only 7 attacks
  with progress history; a WON assault releases the paused defend clock
  immediately (next free wave at p50 0.0h after success, vs a fresh ~34h
  draw after counterattack trains); counterattack trains are harder to stop
  (first-defend win 22.6% vs 46.7%, duration p50 7.3h vs 2.5h). The
  pre-registered composite (`18-outcome-composite.mjs`) posts the project's
  first sub-0.6 skill point estimate (0.588 [0.559–0.621]) but fails
  calibration + sharpness and is flat vs STATE-KM on paired uncensored
  ATTACK moments (ratio 1.045, CI 0.81–1.11): DO NOT ADOPT. No model or
  card changes; revisit when ~30+ S157+ assaults with progress history
  exist. `/docs/predict/defend` and the findings doc updated.

</details>

## 0.83.6 - 2026-07-31

- **Better:** The event log says "Capturing", the same word as the cards and the notifications.

<details>
<summary>Technical notes</summary>

### Changed

- **Event log wording unified**: active attacks read "Capturing {region}"
  (was "Attacking"), matching cards and toasts; completed entries keep
  their past-tense Captured/Lost/Defended forms.

</details>

## 0.83.5 - 2026-07-31

- **Better:** The enemy cards are always below each other on small and medium screens.
- **Better:** Only the action word of a card flashes. The coloured line beside it is steady.

<details>
<summary>Technical notes</summary>

### Changed

- **Faction cards always stack** — the cramped 3-across layout between
  480-1024px is gone; single column at every width below the desktop
  sidebar.
- **Calm accent rails** — card and toast accent bars stay solid faction
  color; the flashing state signal lives only in the title's action word.
- **Toast wording matches the cards** — `Capturing {region}` (toasts and
  push notifications, was "Attacking"), with the action word pulsing like
  the card titles.

</details>

## 0.83.4 - 2026-07-31

- **Better:** The time left is at the right edge of the event card.

<details>
<summary>Technical notes</summary>

### Changed

- **Event countdown right-aligned**: the "time left" readout on event cards
  sits at the meta row's right edge, mirroring the pace indicator above it.

</details>

## 0.83.3 - 2026-07-31

- **Fixed:** The expected time is no longer cut on a tablet.

<details>
<summary>Technical notes</summary>

### Fixed

- **ETA never truncates in narrow card rows**: at tablet widths the static
  subtitle (`SECTOR_PROGRESS`) now ellipsizes instead of clipping the ETA
  beside it.

</details>

## 0.83.2 - 2026-07-31

- **Better:** An event card shows its expected end in the same place and style as the other cards.

<details>
<summary>Technical notes</summary>

### Changed

- **Event ETA aligned with every other ETA**: active event cards show
  `ETA ~3d` in the left label group (yellow, next to the subtitle) and the
  `▲/▼ + points` pace indicator returns to the right edge — replacing the
  right-aligned "on track/behind · done ~Xh" verdict text. Stalled events
  show the pace arrow only.

</details>

## 0.83.1 - 2026-07-31

- **Fixed:** During an attack on a homeworld, the card always shows the progress of that attack.

<details>
<summary>Technical notes</summary>

### Fixed

- **Active attack card stays event-focused in faction view**: during a
  homeworld assault the card shows the single event bar
  (`Capturing {homeworld}`) with the event verdict, regardless of the view
  toggle — no more 11-segment faction overview mixed with an event-level
  verdict. Matches the Super Earth defense card's interrupt behavior.

</details>

## 0.83.0 - 2026-07-31

- **New:** Cards show a rough expected time in days when a front is far from its goal.

<details>
<summary>Technical notes</summary>

### Added

- **Multi-day ETAs**: far-off fronts now show rough day figures instead of
  nothing — `ETA ~5d (4-8d)` on the campaign line (the measured relative
  ratios scale the range naturally), `ETA ~3d` median-only on the sector
  line. The 48h display window is replaced by a 30-day sanity cap
  (`FAR_CAP_HOURS`); the tooltip flags "Rough at multi-day range" beyond
  the validated 48h. Stalled fronts (zero 24h pace) still show nothing.

</details>

## 0.82.3 - 2026-07-31

- **Fixed:** In the last sector, both views show the same expected time.

<details>
<summary>Technical notes</summary>

### Fixed

- **Last-sector ETA unified**: in the final sector the next boundary is the
  campaign end, so sector view now shows the calibrated attack window
  (`ETA ~2h (1-3h)`) instead of an uncalibrated median (`~1h`) for the same
  target one toggle away.

</details>

## 0.82.2 - 2026-07-31

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Faction view labeling**: the 11-segment view's frontier card subtitle now
  reads `FACTION_PROGRESS` (was `SECTOR_PROGRESS` in both views) and the view
  toggle says "faction view". Internal view value stays `campaign` for
  preference/analytics continuity.

</details>

## 0.82.1 - 2026-07-31

- **Better:** Time ranges are shorter, for example "(4-16h)".

<details>
<summary>Technical notes</summary>

### Changed

- **ETA ranges write a shared unit once**: `(4-16h)` / `(30-54m)` instead of
  `(4h-16h)`; mixed-unit ranges keep per-bound suffixes (`(30m-2h)`).

</details>

## 0.82.0 - 2026-07-31

- **New:** In the sector view, a card shows when the next sector will probably be captured.
- **New:** Event cards show if the event is on track or behind, with the expected end.
- **Better:** Times below one hour are in minutes.

<details>
<summary>Technical notes</summary>

### Added

- **View-dependent frontier ETA** (#483): in sector view the card's ETA targets
  the next sector boundary (`ETA ~40m`, median-only — the measured range
  follows via #484 once enough high-res seasons exist for script 13's gate);
  campaign view keeps the calibrated assault ETA (`ETA ~11h (9h-16h)`).
- **Event pace verdicts**: active defend/attack/Super Earth cards replace the
  points-delta pace arrow with a time verdict — `▲ on track · done ~3h` /
  `▼ behind · done ~5h` / `▼ behind · stalled` — from `eventForecast`
  (average pace since event start vs deadline, anti-flicker margin 0.2
  measured by `scripts/analysis/14-event-verdict-margin.mjs` on 125 events).
- **Analysis**: script 13 (sector-crossing backtest — gate honestly
  unevaluable at 4 high-res seasons, committed as the future grading tool),
  script 14 (verdict margin), `loadDataset({eventProgress})` option.

### Changed

- **ETA line formatting**: sub-hour values render as minutes (`~40m`,
  fixing the `~0h` edge); range bounds carry their own unit (`(4h-16h)`).
  `EventCard`'s `assaultForecast` prop renamed to `etaForecast`.

</details>

## 0.81.0 - 2026-07-31

- **New:** During an attack on a homeworld, the card for the next wave shows when the counterattack
  comes if the attack fails.

<details>
<summary>Technical notes</summary>

### Added

- **Counterattack clock on the next-wave card (#482):** while a homeworld
  assault is active, the dashboard's Predicted Wave card shows a second meta
  line — "if the assault fails · counterattack ⟨time⟩ (in ~Xh)" — computed
  as the earliest active assault's start + 48h (`counterattackAt` in
  `waveForecast.mjs`). A deterministic mechanic from #480 (median backtest
  error 0.0h vs the KM band's 9.2h during assaults), not a model: the KM
  likelihood band stays primary, the clock line is conditional on the
  assault failing (~59% base rate), and it reads "imminent" once the
  timeout has passed. Mechanic explainer rides the hover title;
  `/docs/predict/defend` § What ships updated to match.

</details>

## 0.80.0 - 2026-07-31

- **New:** The page about attacks explains why the expected time is a range, with a chart that you
  can move.

<details>
<summary>Technical notes</summary>

### Added

- **"Why the window is lopsided" on `/docs/predict/attack`**: explains the
  `arrival = work ÷ pace` skew (division table + surge-capped/stall-unbounded
  supply argument) and why the dashboard shows `~median (range)` rather than a
  symmetric `±`. Includes `EtaSkewExplainer` — an interactive Recharts
  hyperbola with a draggable pace multiplier and half/double presets
  (lazy-loaded, `docs-eta-skew-explore` umami event).

### Changed

- **`/docs/predict/attack` reworded to facts-and-doubt voice**: findings and
  their uncertainty stated directly (trigger-is-a-point sensor evidence,
  staleness anchoring, adjustments that carry no signal, per-faction player
  telemetry as promising-but-unproven), dropping the past-correction
  narrative framing.

</details>

## 0.79.0 - 2026-07-31

- **New:** The page about defends explains the counterattack: it starts 48 hours after a homeworld
  attack that fails.

<details>
<summary>Technical notes</summary>

### Added

- **Counterattack timing investigation (#480):** the defend train that follows
  a failed homeworld assault is mechanically scheduled — fail-resolved
  assaults are exact 48.0h timeouts (544/544) and the counterattack train
  starts within 10 minutes of the timeout when the defend slot is free
  (467/474, p05–p95 = 0.0h; queued cases fire late and are measured
  separately). The defend hazard is fully gated during assaults (all 178
  train starts during an assault are counterattacks; 0 free waves in
  24,651h of assault-active lull time), and counterattacks land on region 9
  (97.8%). New scripts: `14-counterattack-delta.mjs` (slot-aware delta +
  concurrency census + Steam-guide checks), `15-counterattack-target.mjs`
  (third target correction — 487 counterattack starts excluded, gate re-run:
  STATE-KM 0.625 [0.599–0.664], calibration + sharpness FAIL, verdict
  INCONCLUSIVE unchanged; scheduler refit on free lulls net of gated time:
  gamma(k≈8.8, θ≈3.6h), CV 0.336), `16-counterattack-pipeline.mjs`
  (pre-registered composite: during an assault, "next wave = assault start
    - 48h" beats the shipped KM table 0.0h vs 9.2h median error; from the SC9
      window it does not). `lib/dataset.mjs` now labels `isCounterattack` on
      defend train starts (labelling only, chain rule untouched).

### Changed

- `/docs/predict/defend` rewritten in part: rules 7–8 (immediate
  counterattack, assault-gated clock), the decontaminated scheduler
  reconstruction, and a new "counterattack clock" section with the
  corrected-target gate table. Findings doc gains § Counterattack timing.

</details>

## 0.78.3 - 2026-07-31

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Assault line shortened**: `ETA ~9h (4-16h)` instead of
  `Assault in ~9h (4-16h)`; "Assault ETA" context moved into the title
  tooltip.

</details>

## 0.78.2 - 2026-07-31

- **Better:** The expected attack shows the most probable time first, then the range.

<details>
<summary>Technical notes</summary>

### Changed

- **Assault ETA line is median-first**: `Assault in ~9h (4-16h)` instead of
  `Assault in 4-16h` — the median moves from the title attribute into the
  visible line, with the 25th–75th percentile range in parens. Deliberately
  not a symmetric `±` form: the window is asymmetric near campaign completion
  (p75 up to 2× the median), and `±` would understate the late side.

</details>

## 0.78.1 - 2026-07-31

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Faction-players attack-ETA experiment (attempt 4)** (#479):
  `scripts/analysis/12-faction-players-eta.mjs` compares the shipped dow model
  against per-faction player-telemetry rate variants (crude ratio control,
  points-per-player^α-hour, hour-of-week player pattern) walk-forward on
  S157–160, paired on identical moments. Verdict: the documented-harmful crude
  ratio reproduces as worse (+2.4h pooled); the best variant (pph α=0.7) is
  directionally better (−1.0h pooled, wins both Cyborg seasons) but at
  effN 2–3 per faction the shipped model is kept. Reruns unchanged as each new
  war adds a telemetry season. Supporting lib changes:
  `loadDataset({statistics})` + `playersAt`/`statisticSeries`/`statSeasons`
  accessors, walkForward `allowNoPriorEvent` flag and per-record `t` for
  paired cross-variant scoring. (Analysis commits landed inside the 0.77.1 and
  0.78.0 merges from a parallel session; recorded here.)
- **Attempt-4 verdict on `/docs/predict/attack`**: "Revisited with faction
  telemetry" block after the what-did-not-help table, plus the script-12
  reproduce line.

</details>

## 0.78.0 - 2026-07-31

- **New:** The page about defends counts, each hour, which events ran at the same time in all wars.

<details>
<summary>Technical notes</summary>

### Added

- **Live concurrency census on `/docs/predict/defend`** (`LiveConcurrency` +
  `computeConcurrencyStats`): every same-season event pair in the database, recomputed
  hourly — defend↔defend (never observed, 0 overlaps), same-faction defend↔attack (never),
  cross-faction defend↔attack and attack↔attack (common), and the max-simultaneity record
  (3 events: both triple-assault and 2-attacks+1-defend compositions, with first seasons).
  Citable live proof for research instead of frozen claims.

### Changed

- **Counterattack-lull handoff v3**: adds the community Steam guide as cross-checked prior
  art — four claims confirmed by our measurements, three promoted to test targets (defend
  hazard gated during assaults; fixed 2.5h/48h event durations; counterattack lands at
  sector 9 "automatically").

</details>

## 0.77.1 - 2026-07-31

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Counterattack-lull handoff v2** (Discord follow-ups): the delta measurement is now
  slot-aware (the one-defend-at-a-time rule means queued counterattacks would smear a
  mechanical delay when pooled — measure slot-free and slot-occupied subsets
  separately), adds verification of attack-attack overlaps and the max-simultaneous-events
  question (owner recalls 2 attacks + 1 defend at once), and a new queueing-confound trap.

</details>

## 0.77.0 - 2026-07-31

- **New:** The predictions have separate pages for attacks and defends, with an interactive chart.

<details>
<summary>Technical notes</summary>

### Added

- **`/docs/predict` split into a hub plus two subpages** (`/docs/predict/attack`,
  `/docs/predict/defend`), per [#478](https://github.com/elfensky/helldivers.bot/issues/478).
  The combined report had grown past the point a single page could serve both a skimmer and
  a reader who wants the full derivation, so the hub is now a two-card summary — attacks
  "solved", defends "partially, honestly" — each linking out to its own page, with matching
  entries added to the docs sidebar and the dashboard `NextWaveCard`'s ⓘ link retargeted from
  `/docs/predict` to `/docs/predict/defend`.
- **Defend explainer rewritten TLDR-first, blog style**
  (`src/app/docs/predict/defend/page.mdx`), leading with the six mechanics found across the
  investigation — including a newly documented sixth: **a failed homeworld assault is always
  answered** (179/179 recorded lulls that began with a still-running, ultimately-failed
  homeworld assault saw the next wave hit the assaulted faction; the mirror case, a
  _succeeded_ assault, is 0/27 by definition since the faction is removed from the game).
  When no assault is in play, the SC9-window rule calls the target 61.4% of the time (189/308,
  within-season permutation placebo, p = 0.0005). The page's live-numbers footer (lull count,
  train starts, seasons) now refreshes hourly straight from the database instead of quoting
  the static counts frozen at analysis time.
- **`GammaExplorer`** (`src/app/docs/predict/defend/GammaExplorer.jsx` +
  `GammaExplorerSection.jsx`): an interactive fit of the reverse-engineered lull scheduler
  against the live lull-length histogram. A slider drags the shape parameter k with preset
  jump buttons, live-updating a KS-distance readout against the real distribution pulled via
  `computeDefendStats` (`src/app/docs/predict/defend/liveStats.mjs`). Demonstrates the
  finding underneath it: one global, end-anchored gamma(k≈4.4, θ≈8.9h) delay timer beats
  every rival shape (KS 0.073, three times closer than the next-best candidate), and the
  k→∞ fixed-timer corner the page calls out is visibly wrong against the real data.
- **Two new analysis scripts** backing the above figures, listed in `scripts/README.md`:
  `12-faction-choice.mjs` (the counterattack rule, SC9-window targeting, and the honest
  near-random remainder once both are excluded) and `13-scheduler-shape.mjs` (distribution
  forensics discriminating six candidate scheduler shapes — KS vs. exponential/gamma/uniform,
  tick combs, per-faction-vs-pooled CV, wave-index stationarity — landing on the single
  global gamma-delay clock with faction drawn at spawn).
- **Counterattack-lull handoff spec**
  (`docs/superpowers/specs/2026-07-31-counterattack-lull-handoff.md`): frames Discord
  feedback (a failed homeworld assault auto-triggering a counterattack train) as a
  potential fourth defend-prediction attempt — the attack-fail→train delta, a
  pre-registered mechanical criterion, a corrected-target gate re-run, and the
  SC9→assault→counterattack pipeline model — for whenever that thread gets picked back up.

</details>

## 0.76.0 - 2026-07-31

- **Better:** The expected attack is on the same line as the label of the card.

<details>
<summary>Technical notes</summary>

### Changed

- **Assault line moved to the subtitle row and reworded.** Now reads
  `SECTOR_PROGRESS · Assault in 14-25h` on the bar-label row rather than sitting in the meta
  row below, and "ETA" became "in". The label and forecast are grouped so the row's
  `space-between` still pushes the pace indicator to the right edge.

</details>

## 0.75.0 - 2026-07-30

- **Better:** The expected attack appears up to 48 hours before, not only 24 hours.
- **Fixed:** The icon on the card for the next wave has the correct shape.

<details>
<summary>Technical notes</summary>

### Changed

- **Assault ETA window widened to 48 hours.** The line renders when the median estimate
  falls under 48h rather than 24h. Moving it out improved every measure at once, which is
  the campaign-state resolution showing through — `h1_status` runs at ~1 bucket/day for most
  of the record, so a 24-hour display window is exactly where the input is least able to
  support an estimate. Coverage 91.5–95.2% → **93.6–96.0%**, false-alarm rate 86.1–94.4% →
  **91.4–97.1%**, and the median hit rate when showing 0.456–0.526 → **0.496–0.535** against
  a nominal 0.500. Both analysis scripts, the emitted model and `/docs/predict` move
  together, so the published numbers describe the shipped configuration.

### Fixed

- **Wave-card icon rendered at the wrong aspect ratio.** `superearth.webp` is 1000×1142 but
  `NextWaveCard` asked for a square 16×16, so the browser preserved the source ratio and
  drew it 16×18.5 — the `next/image` "width or height modified, but not the other" warning
  that fired on every render. Now 14×16, matching the source ratio and the 16px height of
  the square faction icons beside it.

</details>

## 0.74.2 - 2026-07-30

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Roadmap:** added S3a for [#476](https://github.com/elfensky/helldivers.bot/issues/476)
  (Space Mono never loads), flagged as a site-wide typography decision rather than a
  one-line import.

</details>

## 0.74.1 - 2026-07-30

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **Crossed-swords glyph dropped from the assault ETA line.** At 14px U+2694 renders as a
  faint × rather than legible crossed swords, so it conveyed nothing. The label is
  self-describing without it.

### Known issues

- **`--font-mono` never loads** ([#476](https://github.com/elfensky/helldivers.bot/issues/476)). `layout.css` declares `'Space Mono', monospace` but
  `layout.jsx` only imports `Space_Grotesk` and `Inter` from `next/font/google`, so every
  mono element on the site — card points, countdowns, pace indicators, bar labels — falls
  back to the browser's default monospace (8.43px advance rather than Space Mono's metrics).
  Pre-existing and unrelated to this release; noted here because it was found while
  verifying the assault line.

</details>

## 0.74.0 - 2026-07-30

- **New:** Enemy cards show when the attack on the homeworld will probably start.
- **Fixed:** The prediction page no longer says that attacks start at about 90%. They start within
  minutes after the bar is full.

<details>
<summary>Technical notes</summary>

### Added

- **Assault ETA on the faction cards.** Attacks are now forecastable, and the faction card's
  meta row carries a `Assault ETA 4-16h` line when one is expected within a day. A range,
  never a countdown — the measured window is ~21h wide a day out and ~5h wide inside four
  hours, so a single ticking number would claim precision the model does not have. The
  median sits in the `title`. Backed by a committed calibration table
  (`11-emit-attack-model.mjs` → `attackModel.mjs`) and a total pure `attackForecast()` that
  degrades to `{ mode: 'hidden' }` on stalled fronts, running assaults, or missing data.

### Changed

- **`/docs/predict` § Attacks rewritten — a published finding was wrong.** The report
  claimed attacks fire at ~90–98% liberation, with a p25/p50/p75 "trigger band". That was an
  artifact of this project's own sampling rate: `h1_status` runs at ~1 bucket/day for 156 of
  160 seasons, and a hard threshold read through a lagging sensor smears downward into
  exactly that spread. **Attacks fire within minutes of `points == points_max`, exactly.**
  Median liberation at attack start by age of the reading: 94.28% (<24h) → 100.00% (<15min).
  Corrected explicitly rather than silently replaced, including the page's own "not 'all ten
  captured and then it starts'" claim, which was backwards.
- **Defend figures refreshed** after a harness fix (below). Headline baseline 0.753 → 0.789,
  state-conditional 0.644 → 0.675, KM-corrected 0.648 → 0.679, season-pace 0.787 → 0.825. No
  verdict changed; the season-pace row's verdict is corrected to NOT USEFULLY PREDICTABLE,
  which is what its interval now says.
- **`.sector-card-meta` wraps.** The assault span needs `white-space: nowrap`, which makes it
  incompressible; measured against the running app, with a pace indicator also in the row it
  overflowed by 25px at a 300px card and 65px at 260px.

### Fixed

- **`forwardRecurrenceMedian` ignored `momentFilter`.** The constant baseline was fit over
  the unfiltered season span while the model was scored on filtered moments, so every
  `momentFilter` configuration's skill ratio was partly measuring the filter rather than the
  model.
- **Backtest reliability gaps.** The gate's calibration leg pools every moment, so a model
  can pass it while being miscalibrated in every stratum with the errors cancelling. Added a
  by-decile reliability table (which immediately caught an anchoring bug in the attack ETA),
  horizon-clamp rates (a sharpness PASS can otherwise be an artifact of quantiles truncating
  at the horizon), and per-moment records so callers can compute alert-quality metrics.

</details>

## 0.73.1 - 2026-07-30

- **Better:** The card for the next wave is at the top of the event log, under "Future".

<details>
<summary>Technical notes</summary>

### Changed

- **Next-wave card redesigned and relocated** (follow-up to 0.73.0, per owner review): now
  rendered in the same `sector-card` skeleton as the faction cards (Super Earth icon +
  "Predicted Wave" header, `LIKELIHOOD_WINDOW` label row with RUNNING LONG / IMMINENT state,
  band bar with the window range in the stat slot, within-24h/48h sureties as the meta row,
  ⓘ docs link) and moved out of the Season section into the **top of the event log under a
  "FUTURE" day-group** — the log now reads future → today → history. `EventLog` gains an
  optional `futureSlot` prop (homepage-only; archives unchanged); placement follows the sort
  order (top when newest-first, bottom when oldest-first).

</details>

## 0.73.0 - 2026-07-30

- **New:** The live page shows when the next enemy wave will probably come.

<details>
<summary>Technical notes</summary>

### Added

- **Next-wave likelihood card on the dashboard** (`NextWaveCard`): a faction-neutral
  band-not-countdown forecast for the next defend wave — "likely in 14–32h · 63%
  within 24h" — computed from a committed state×elapsed quantile table
  (`scripts/analysis/08-emit-wave-model.mjs`, the #472 attempt-3 STATE-KM model fit on
  full history, with a reliability self-check that refuses to emit miscalibrated
  probabilities). Hidden while a wave runs; IMMINENT badge at ≥51% within 24h;
  RUNNING LONG badge + explainer during the homeworld-assault window (maxSC==9).
  Updates on the existing 10s live poll; no API or DB changes.

</details>

## 0.72.0 - 2026-07-28

- **Better:** The prediction page has the results of the third study of enemy waves.

<details>
<summary>Technical notes</summary>

### Added

- **Third defend-prediction attempt: the homeworld-assault window** (#472). A second covariate
  sweep (`scripts/analysis/06-train-covariates.mjs`) tests eight pre-declared covariates against
  train-start lulls with the same-season placebo machinery the handoff called for — every test is
  a within-season label permutation plus a phase-stratified variant, with a degenerate-control
  guard. Clock features on train starts, previous-train faction, and prevRegion==9 are null; no
  hard cooldown floor exists. Three observable covariates survive at p=0.0005: `maxSC==9` at lull
  start (+20.3h — some faction one sector from the homeworld assault; lulls run ~55h vs ~35h),
  attack active (−11.5h), and prevRegion==10 (+10.1h). A designated SC9-vs-SC10 check rules out a
  season-phase confound (SC10 is later yet reverts to baseline).
- **State-conditional train-start model** (`scripts/analysis/07-train-state-model.mjs`): kNN on
  elapsed within the observable moment state (ATTACK > SC9 > SC10 > NORMAL) through the existing
  `walkForward` harness, with a declared Kaplan-Meier censoring fix (v1 kept in the output). Best
  configuration: skill 0.648 [0.622, 0.674] vs the previous best 0.753 [0.732, 0.773], calibration
  PASS, sharpness PASS (20.4h band vs 22.4h marginal — the first model to pass that leg). The
  pre-registered ship bar (skill CI upper bound ≤ 0.6) is still missed: **verdict INCONCLUSIVE,
  no countdown ships.** Typical error 7.8h on a ~44h cycle.

### Changed

- **`/docs/predict` updated with the third attempt**: the assault-window finding surfaced as the
  one map-visible conditioning fact, the second covariate sweep table (same-season placebos built
  in), the state-model gate table, and the "no automated same-season placebo" caveat rewritten —
  that gap is closed for the new sweep, remaining only for the historical 01/05 scripts. Findings
  doc gains § Attempt 3; `scripts/README.md` documents 05–07 (05 was previously missing).

</details>

## 0.71.2 - 2026-07-28

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Handoff prompt for further defend-prediction attempts**
  (`docs/superpowers/specs/2026-07-28-defend-prediction-handoff.md`). Self-contained brief for a
  fresh session: the established rules, every variable already rejected, the pre-registered bar,
  and the five control-design traps. Front-loads the traps because all four false positives this
  investigation produced came from control construction rather than modelling. Names the most
  obvious untried angle: hour-of-day and weekend effects were measured on all 5,091 defends, 61%
  of which are mechanical follow-ups inheriting their start time — never on train starts alone.

</details>

## 0.71.1 - 2026-07-28

- **Better:** The prediction page has separate parts for attacks and defends.

<details>
<summary>Technical notes</summary>

### Changed

- **`/docs/predict` restructured around the two event types** — "Can we predict events?", then
  Attacks, then Defends, with the statistics moved into collapsed in-depth sections. All measured
  numbers preserved and re-run against fresh data (5,091 defends).

    Two claims were corrected against measurement rather than published as stated: attacks fire at
    **90–100% liberation** (sectors 1–9 captured, 10 in progress — 89.3% at ≥90%), not once all ten
    are captured; and a defend train ending because the war ended is the **minority** case — the last
    defend of a season was a failure in only 49 of 160 seasons (30.6%). The new
    different-faction overlap count (955 defend×attack pairs) confirms the no-concurrent-attack rule
    is per-faction, not global.

    The attack-forecasting question is answered as sound-but-unmeasured: the trigger is a known
    threshold and liberation rate is computable for ~99.6% of moments, so extrapolation is the right
    approach — but no forecast was built and no accuracy figure exists.

</details>

## 0.71.0 - 2026-07-28

- **New:** A new page in the docs explains whether you can predict the next event.

<details>
<summary>Technical notes</summary>

### Added

- **`/docs/predict` — full defend-predictability report.** Publishes the #472
  next-event-timing investigation as a docs page: an ELI14 explainer (trains vs.
  a timetable, the Seattle/Cairo control-group analogy), the mechanics
  discovered (97.1%/0.1% train continuation, zero overlapping same-faction
  defends, zero same-faction defend/attack overlap, attacks gated on a 9-of-10
  sector threshold), the full regularity/prediction-accuracy numbers (headline:
  9.1h median error vs. a 12.1h constant baseline on a ~44h cycle, skill ratio
  0.753 [0.732, 0.773], calibration PASS, sharpness FAIL — verdict
  INCONCLUSIVE, no countdown ships), and every tested-and-rejected variable
  from both the trigger hunt and the covariate sweep. Two Recharts
  visualizations (`DefendRegularityChart`, `LullByTrainLengthChart`) carry
  hardcoded, script-sourced quartile data. All figures re-verified against a
  fresh run of `01-trigger-hunt.mjs`, `02-baseline.mjs`, `04-train-baseline.mjs`,
  and `05-defend-covariates.mjs` at time of writing, plus two ad-hoc queries
  (not committed) confirming the zero-overlap invariants and the exact
  train-continuation counts. Documents the `libVelocity1d`/`libVelocity3d`
  rejection as a cross-season control-design artifact — caught only when a
  reviewer re-ran the test by hand with same-season controls, not by the
  committed scripts.

</details>

## 0.70.1 - 2026-07-28

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Defend train labelling is now scoped per `(season, enemy)`** and a covariate sweep was
  added (`scripts/analysis/05-defend-covariates.mjs`). A defend continues its train only if
  the preceding defend _of the same faction_ ended within 600s. 1,976 → 1,977 train starts
  (one cross-faction pair); continuation-after-failure 96.9% → 97.1%. The `04-train-baseline`
  headline figures are unchanged (skill 0.753 [0.732, 0.773], 9.1h, calibration PASS).

    The sweep tested seven previously-untested covariates. **Adversarial review rejected all
    four apparent positives**, and the raw effect sizes must not be quoted without their
    decomposition — see the review notes before citing any of it. Two genuinely mechanical
    facts did fall out: across all 5,088 defends, two defends _never_ run concurrently
    (0 overlapping pairs), and a defend never runs while its own faction has an attack up.

</details>

## 0.70.0 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Defend train-start analysis, correcting the v0.69.0 defend verdict ([#472](https://github.com/elfensky/helldivers.bot/issues/472)).**
  v0.69.0's defend predictor was measured against a mis-specified target:
  all 4,928 defend-to-defend gaps, a bimodal series dominated by ~2.5h
  mechanical chain gaps. Measured directly this time: a defend train
  continues iff the previous defend in it was FAILED (96.9% vs 0.1% after a
  success) — a game mechanic, not a statistical tendency — so 61.2% of
  defend events are mechanical follow-ups and only the 1,976 train starts
  are forecasting targets (train-start gaps CV 0.45 vs the pooled series'
  1.32).

    Retrained and re-evaluated on the corrected target: skill ratio 0.753
    (95% CI [0.732, 0.773], effective N 1461), median absolute error 9.1h
    vs a constant baseline's 12.1h. Calibration now PASSES (it FAILED
    against the old target); sharpness (23.1h) is still not narrower than
    the train-start gap IQR (22.4h). Verdict unchanged: **INCONCLUSIVE** —
    clears neither the 0.6 ship bar nor the 0.8 dead bar. The trigger hunt
    was re-run restricted to train starts only to rule out dilution
    masking a trigger in the pooled run; it found none (all four
    campaign-state variables still land at "no rule").

    A follow-up test for whether the previous train's length/failure count
    predicts the length of the following lull found no relationship by the
    script's own magnitude threshold (|r| < 0.1, explicitly not a formal
    significance test; lull medians flat at 35.5h-37.9h across every
    `prevTrainLength` stratum, Pearson r = -0.036) — though the
    `prevTrainFailures` stratification has one off-trend point worth noting
    (p50 31.9h at failures=1 vs 38.5h at failures=0). Replaces an earlier
    version of that same test that a reviewer proved was invariant to the
    data (shuffling the input reproduced identical output) and was deleted
    rather than patched.

    Recommendation unchanged: do not ship a countdown. The descriptive
    surface remains "trains continue while you keep losing; once you hold,
    the next wave is usually 28–46h out" — the v0.69.0 lull figures behind
    that band turn out to already be the train-start lull (same n=1,816,
    bit-identical to the corrected measurement), so this correction
    corroborates the band rather than changing it. Full write-up at
    `docs/superpowers/findings/2026-07-27-next-event-timing.md`; the new
    script is `scripts/analysis/04-train-baseline.mjs`, documented in
    `scripts/README.md` under `## analysis/`.

</details>

## 0.69.0 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Next-event timing forecast investigation, findings recorded ([#472](https://github.com/elfensky/helldivers.bot/issues/472)).**
  The question split into two halves with opposite answers. Attacks are
  mechanically triggered, not a forecasting problem: all 925 target the enemy
  homeworld, 83.6% fire at exactly 9 of 10 sectors captured, and liberation at
  attack start has an IQR of 0.051 against a phase-matched control IQR of
  0.378 (permutation p=0.0005, Bonferroni alpha 0.01 across five variables).
  "When is the next attack" reduces to "when will players capture 9 sectors"
  — a campaign-progress readout, already derivable, not a forecast.

    Defends have no deterministic trigger and campaign state does not drive
    them (all four campaign-state variables land at "no rule", p=1.0000). The
    only variable carrying signal is time since the previous event. 63.1% of
    defends chain within 10 minutes of the previous one ending; given no
    chain, the lull runs p25 27.8h / p50 36.8h / p75 46.4h. A features-free
    empirical residual-life model scores a skill ratio of 0.628–0.770
    depending on configuration — better than a constant baseline, but the
    project's pre-registered decision gate (calibration within ±0.05 at each
    quartile, skill-ratio CI upper bound <= 0.6) is not cleared by either.
    Adding evidence-backed features (cyclic hour-of-day, weekend, capped
    elapsed time) in a logistic hazard model made it worse, not better —
    skill ratios of 1.057–1.464, confirmed genuine rather than a bug by a
    dedicated review that cleared five artifact hypotheses and re-implemented
    the fitter independently.

    Recommendation: do not ship a countdown or an ETA. The honest surface, if
    any, is a progress readout on the attack side ("N of 10 sectors captured")
    and a descriptive band on the defend side ("defends typically chain; when
    they don't, the next one is usually 28–46h out") — explicitly not a
    prediction. Full write-up at
    `docs/superpowers/findings/2026-07-27-next-event-timing.md`; the five
    analysis scripts behind the numbers are documented in `scripts/README.md`
    under `## analysis/`.

</details>

## 0.68.0 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Staging deploy pipeline to the Raspberry Pi Docker Swarm ([#474](https://github.com/elfensky/helldivers.bot/issues/474)).**
  A `deploy-staging` job (self-hosted runner), a Swarm stack manifest (`deploy/stack.staging.yml`),
  and an Uptime Kuma maintenance-banner script (`.github/scripts/kuma-maintenance.mjs`). The job is
  **dormant** until the repo variable `STAGING_DEPLOY_ENABLED=true`, so it merges safely before the
  cluster exists (it skips instead of hanging for a missing runner). Scaffold is DRAFT/untested until
  a real run — open TODOs in `deploy/README.md`.
- **`*_FILE` environment convention (`hydrateFileSecrets`).** Populates `<KEY>` from a `<KEY>_FILE`
  path before validation, so Docker/Swarm secrets reach the app as files under `/run/secrets/*`
  rather than plaintext env vars (which leak into `docker inspect`, logs, and error reports). A
  directly-set `<KEY>` still wins, so local `.env` is untouched. Unit-tested.

</details>

## 0.67.6 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- Roadmap **Track G** ([#474](https://github.com/elfensky/helldivers.bot/issues/474)): staging
  deploy of the app to the homelab Raspberry Pi Docker Swarm, gated on the cluster + a
  self-hosted runner being up. The pipeline scaffold and the `*_FILE` Swarm-secrets bridge
  live on `feature/deploy-rpi-staging`.

</details>

## 0.67.5 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Docker images are now built multi-arch (`linux/amd64` + `linux/arm64`).**
  Both the staging (`develop`) and release (tag) workflows set up QEMU and build
  the app and migrate images for arm64 as well, so they run on the Raspberry Pi
  swarm nodes and not just amd64 hosts. arm64 is cross-built under emulation; if
  the `next build` step proves too slow, the follow-up is native arm64 runners
  (`ubuntu-24.04-arm`, free for this public repo).

</details>

## 0.67.4 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Design-debate corrections to the #472 plan ([#472](https://github.com/elfensky/helldivers.bot/issues/472)).**
  A blinded four-model review endorsed the approach and rejected the
  instrumentation. Seven corrections, all load-bearing:

    The one that mattered most — `playerPercentileInSeason` ranked each event
    against its **whole** season including future events, then fed that to the
    model. The walk-forward leakage assert only compares season numbers, so the
    leak passed it cleanly and would have made Phase 3 "beat" Phase 2 on
    information it could never have at prediction time. It now uses an expanding
    within-season window, with a self-check that recomputes causally and fails on
    mismatch.

    Also: censored moments are scored one-sided rather than dropped (dropping
    removed 14.9% of attack moments and 8.5% of defend — structurally the longest
    waits); the constant baseline is the median forward-recurrence wait rather
    than the median gap (54.5h vs 46.8h, ~12% skill inflation); `effectiveN` and a
    season block-bootstrap CI are reported, since 18,810 moments come from only
    774 real intervals; the Phase 1 gate gained a permutation test with Bonferroni
    across five variables, because one uncorrected fluke would have halted the
    whole investigation; gaps are scoped by `(type, enemy)`; and the defend
    estimand splits into P(chain) and conditional lull length.

    Both self-checks were assembled from the plan and executed before merging.
    Doing so caught a vacuous assertion: every synthetic timestamp in the harness
    fixture is even, so a `t % 2` moment filter excluded nothing and the test
    passed while proving nothing.

</details>

## 0.67.3 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Implementation plan for the next-event timing forecast ([#472](https://github.com/elfensky/helldivers.bot/issues/472)).**
  `docs/superpowers/plans/2026-07-27-next-event-timing-forecast.md` — seven tasks
  with runnable code for a shared loader, a walk-forward backtest harness, the
  trigger hunt, the renewal baseline, and the feature hazard model.

    Task 3 is a decision gate rather than code: if the trigger hunt shows attacks
    fire on a campaign-state rule, the modelling tasks are never written. The
    harness carries one assert that matters more than the rest — no training row
    may come from a season at or after the test season, since leakage there
    produces beautiful, wrong numbers.

</details>

## 0.67.2 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **Design spec for the next-event timing forecast ([#472](https://github.com/elfensky/helldivers.bot/issues/472)).**
  `docs/superpowers/specs/2026-07-27-next-event-timing-forecast-design.md` records
  what the event log can actually support before any modelling starts: 6,013 events
  across all 160 seasons, but `h1_status` runs at ~1 bucket/day for 156 of them, so
  only 11 of 925 attacks have more than one status reading in the preceding 24h. A
  fine-grained "faction progress speed" feature therefore does not exist historically.

    The plan leads with a trigger hunt rather than a model — if HD1 fires attacks at a
    liberation threshold, it is a rule and there is nothing to forecast. A
    renewal-hazard baseline follows as the yardstick, and features only if the cheap
    rungs measurably miss. The decision gate (calibration, sharpness, skill ratio) is
    written down before the numbers exist, so "not usefully predictable" stays an
    acceptable outcome.

- `docs/roadmap.md` entry tracking [#471](https://github.com/elfensky/helldivers.bot/issues/471)
  under Track E. (Merged in `8c63b02`, which named v0.67.2 in its message without
  bumping the version — recorded here under the number it claimed.)

</details>

## 0.67.1 - 2026-07-27

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Added

- **`docs/roadmap.md` — execution order for the 43 open issues.** Issues already
  said _what_; nothing said _when_, or how to slice a milestone into sessions
  that fit one context window. Each entry now carries a prep level (none → plan
  → brainstorm → spec refresh), a branch strategy, and its blockers, so a fresh
  session can pick up the next item without re-deriving the ordering. CLAUDE.md
  § Task Tracking points at it.

    Writing it surfaced three things worth recording: `develop` is several versions
    ahead of the last tag on `main`, so finished work isn't deployed; the Archive
    Analytics Phase B/C/D issues are specced against `h1_live_snapshot` /
    `h1_snapshot` / `h1_event_snapshot`, tables dropped in the schema
    normalization, making every field mapping in them wrong; and two issues look
    already-implemented (#274 war narrative, #157 intro-order — the event-log half)
    while #269 and #462 overlap.

</details>

## 0.67.0 - 2026-07-26

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **Four real bugs could ship without failing a single test.** Mutation testing
  the suite — injecting realistic bugs and checking whether anything went red —
  found four that survived all 1,619 tests: `computeLiveMap` computing the map
  from unfiltered events (the drift CLAUDE.md marks Critical), every sector
  path geometry replaced by a stub, the attack percentage losing its `* 100`,
  and the `ProgressExplainer` buffer moving from 0.1 to 0.5. The root causes
  were a self-referential assertion (`expect(mapState).toEqual(computeMapState(...))`,
  where the expected value is produced by the code under test), a fixture whose
  event ordering made the leak a no-op, sliders that were rendered but never
  moved, and geometry assertions satisfied by `"M0 0"`. All four now fail on
  injection; the suite is re-verified at **17 mutations, 17 killed**.
- **The smoke suite reported success when it tested nothing.** `describe.runIf`
  meant an unreachable server produced 12 skipped tests and exit code 0 — and
  no workflow invoked it in the first place. It now fails loudly by default,
  with `SMOKE_ALLOW_SKIP=1` as an explicit local opt-out.

### Added

- **Handler tests for the entire public v1 API**, which previously had none —
  only its pure projections were covered. The auth gate, rate-limit group
  selection, parameter validation, backfill-and-retry, ETag/304 and cache tiers
  across `/status`, `/stats`, `/map` and `/season` are now pinned, along with
  `authGuards` (`requireAdmin` was mocked by all three of its consumers and
  tested by none) and the previously untested `cursor` codec.
- **A composed ingest test** (`ingestInvariants.test.mjs`) that mocks only the
  fetch layer and the database, leaving the season resolver, both cross-season
  guards and the bucket arithmetic real — so the invariants are verified as a
  chain rather than as five sealed units.
- **Schema-scoped HD1 wire fixtures** (`@test-utils/hd1.mjs`). Deliberately not
  unified: the two endpoints' event schemas differ in opposite directions
  (`region` required in one, forbidden on attack in the other), and a superset
  factory was measured to let a real schema regression through, because Zod
  strips unknown keys.
- **A test pinning `role: { input: false }`** in `src/auth.js` — the single line
  preventing a client from submitting `role: 'admin'` at sign-up — plus the
  `BETTER_AUTH_SECRET`-absent branch and the trusted-provider list, so adding an
  unverified provider trips a test rather than shipping silently.

### Changed

- **CI boots the app on every PR, instead of only proving it compiles.** `ci.yml`
  gained a Postgres service, migrate + offline seed, and a standalone boot of the
  build it already produced — then runs the smoke suite against it. Roughly +2
  minutes, because it reuses that build rather than rebuilding container images.
  `main-pr-docker-smoke.yml` stays as a separate release gate answering a
  different question: whether the _shipping artifact_ works. One caveat found
  while verifying: the cron worker polls the HD1 API immediately on boot and
  writes live rows, which would drift the seeded database mid-run, so CI pins the
  HD1 host to `0.0.0.0` — the gate asserts nothing about upstream reachability.
- **The smoke suite covers the public v1 API** (12 → 22 tests), asserting the
  differentiated cache tiers, per-group rate-limit headers, and the ETag/304
  round-trip — regressions that are invisible to unit tests because a wrong
  `Cache-Control` breaks nothing, it just serves stale war data. Gated on a
  deterministic key seeded from its sha-256 digest, present only when `SEED_TEST_API_KEY_HASH` is set;
  these assertions skip cleanly without it.
- **The suite is order-independent.** It passed in file order but failed under
  `--sequence.shuffle` — and `shuffle` reorders tests _within_ a file, which is
  where all the rot was. Three leaks: the global `beforeEach` used
  `vi.clearAllMocks()`, which wipes call history but leaves implementations set
  by `mockResolvedValue` in place, so the documented "logged-out by default"
  session mock only held until the first test logged a user in (both
  `returns auth error when no session` tests passed purely on file order); a
  `document.hidden` override shadowed the prototype getter and was never removed,
  leaving every later test in that file believing the tab was hidden; and a
  `next/dynamic` chart was asserted synchronously, passing only when an earlier
  test had already warmed React's lazy cache. Now green across seeds 42, 7, 11,
  777, 2024 and 31337, and under unseeded shuffle.
- **The unit test tree mirrors the source tree again**, so "does X have a test?"
  is answerable by path. It had drifted into three homes for `src/app/api/`, two
  for `src/db/queries/`, two for `src/shared/utils/format/`, a stale `unit/utils/`
  prefix, two misnamed worker tests, and four tests filed under the wrong feature
  entirely. 57 renames put every test next to the module it covers, and
  `unit/_meta/mirrorTree.test.mjs` now enforces it — a filesystem rule needing no
  import parsing and **no allowlist**, with three name-based escape hatches
  (`_meta/`, `.contract.`, `.integration.`) documented in CLAUDE.md. The drift was
  not cosmetic: `shared/utils/utils.test.mjs` existed because someone checked the
  obvious path, found nothing, and wrote a second formatNumber suite — its unique
  BigInt/NaN/Infinity/0 cases are folded into the real one rather than dropped.

- **Coverage stops flattering itself.** The exclude list waived ~4,000 LOC on the
  grounds that it was "tested via e2e/smoke" — a suite that never ran in CI and
  that, having no coverage instrumentation, could not have produced coverage
  data in any case. Four entries named files deleted long ago, and two excluded
  files were already tested at 100%, so their earned coverage was being
  discarded. The list is now generated code and tests only.
- **The main-PR smoke job runs the smoke suite** instead of a single
  `curl | grep` health check, reusing the compose stack it already builds.
- **Route modules import cache helpers from `config/policy.mjs`** (env-free)
  rather than `config/server.mjs`, which validates environment at import time.
  Behaviourally identical — `server.mjs` was a bare re-export — and it removes a
  class of import-time friction. One convention across all five routes.
- **One db-mocking convention.** Six local `vi.mock('@/db/db')` blocks that
  shadowed the global mock with strict subsets are gone, `api_rate_limit` was
  added to the global mock, and the dead `createMockModel`/`createMockSession`
  helpers (a byte-identical copy of a private setup helper, and an unused one)
  are deleted.
- Corrected `CLAUDE.md` and `README.md`, which both described Playwright smoke
  tests that do not exist, and `CLAUDE.md`'s `bucketing.mjs` path and
  `BUCKET_SIZE` default (900s, not one hour).

</details>

## 0.66.2 - 2026-07-25

- **Better:** API: the docs say which options of `/api/v1/h1/status` work only for the history. The
  answers do not change.

<details>
<summary>Technical notes</summary>

### Fixed

- **The v1 pagination contract no longer contradicts itself.**
  `/api/v1/h1/status?mode=latest` accepted `limit`, never applied it, and echoed
  it back — so `?limit=1` returned `page.limit: 1` alongside three items.
  `cursor`, `order`, `from` and `to` are likewise parsed then unused in that
  mode. Corrected in the **documentation, not the response**: both code fixes
  would be breaking (slicing silently drops factions for `limit < 3`; removing
  the echo deletes a required field), and `/docs/api` promises field names and
  semantics never change within v1. `limit`/`cursor`/`order` now state they are
  paginated-mode concepts, matching how `from`/`to` were already qualified.
  **Zero response bytes change.**

### Added

- **A v1 contract test** covering what the per-endpoint projection tests
  structurally cannot: the behavioural invariant `items.length <= page.limit` on
  the genuinely paginated projections (the offending response validates fine
  against the shape schema, which is why nothing caught this), and that the
  published OpenAPI document still describes the fields the projections emit.
  Verified to have teeth — renaming `updatedAt` to `updated_at` fails the suite.

### Changed

- The map `fronts` object uses per-front `.optional()` instead of `.partial()`.
  `.partial()` made all four optional at once, so no contract test could
  distinguish "narrowed by `?enemy=`" from "dropped by a regression".

### Notes

- Left for a future v2: `?mode=latest&cursor=garbage` returns `200` while the
  same token returns `400` under `mode=history`. Correcting it would break
  requests that succeed today.

</details>

## 0.66.1 - 2026-07-25

- **Fixed:** The archives no longer show a war with missing events after an import that stopped
  halfway.

<details>
<summary>Technical notes</summary>

### Fixed

- **A partially imported season is no longer served as if complete.**
  `updateSeason` creates the `h1_season` row unstamped and only sets
  `last_updated` once every write has landed, but only the "current season" read
  gated on that stamp — explicit-season reads used a bare `where: { season }`. So
  when an import died partway through, the triggering request got one 500 and
  every request afterwards received a silently events-incomplete archive with no
  signal. `/api/v1/h1/status?mode=history` also carries a 1h/24h cache policy, so
  a partial result was cacheable downstream. All four readers
  (`getCampaign`, `reconstructSnapshots`, `getStatusHistory`, `getStats`) now
  gate both branches; an unstamped season reads as a miss so `getCampaignOrSeed`
  re-seeds and surfaces the real error. Healthy seasons are unaffected —
  `upsertSeason` only writes `last_updated` when `confirm` is true, so
  re-imports never clear an existing stamp.
- **Non-fatal ingest warnings now reach GlitchTip.** A throw on the update path
  reaches four channels (GlitchTip, the `worker_heartbeat` error the admin
  dashboard renders, a 500 that reddens the uptime monitor, `console.error`); a
  warning reached only `console.warn`, and the response body carrying warnings is
  `postMessage`'d into the void by the cron worker. Every warning the ingest
  layer already emitted was therefore invisible, so a degrading import stayed
  silent until it became a failing one.

### Notes

- Deliberately **not** the inverse fix: softening `season.mjs`'s event-loop
  throws into warnings would have removed three alerting channels rather than
  adding any. The throw is correct; the reads were the problem.

</details>

## 0.66.0 - 2026-07-25

- **Fixed:** The war story mentions each enemy that joined a war. Before, one was missing in every
  war.

<details>
<summary>Technical notes</summary>

### Fixed

- **Every season's archive narrative was missing a faction-arrival beat.** HD1's
  `introduction_order` is a **0-based** reveal rank indexed by enemy id (`0` =
  the faction the war started against, `1`/`2` = mid-war arrivals, `255` = never
  introduced). `buildWarNarrative` was written under a 1-based assumption, so its
  two guards compounded — `<= 0` correctly dropped rank 0, then
  `firstIntroducedEnemy` dropped rank 1 as well, silently removing a faction that
  genuinely arrived mid-war. Measured across all 160 seasons: 160/160 narratives
  gain exactly one beat, none lose any (Cyborgs 59, Bugs 58, Illuminate 43).
  This **completes** the fix landed for `buildIntroMarkers` in v0.65.4 — that
  release corrected one reader of the encoding; this is the other.
- **Arrival beats are now clamped to the end of the chronicle.** They were
  anchored at the raw `first_seen` while the highlight beats have been clamped
  since v0.65.2, so a faction appearing after the last resolved event sorted
  _after_ the closing outcome beat and rendered as the final line of the page.
  Season 124 already showed this; the current war (160) would have. Both are
  corrected and the 160-season diff shows no other beat reordered.

### Changed

- **`introduction_order` is now documented and validated.** The encoding lived
  nowhere authoritative, which is how it came to be misread twice in three days.
  `prisma/schema.prisma` documents it on the column; `/docs/database` no longer
  describes it as "planet introduction positions"; and both Zod validators are
  tightened from a permissive `z.array(z.number())` to
  `z.array(z.number().int().min(0).max(255)).length(3)`, matching the
  `.length(3)` convention already used for `campaign_status` and `statistics`.
  Verified against all 156 seed payloads — 156/156 validate, and the only shapes
  present are the six permutations of `{0,1,2}`.

### Notes

- Five test fixtures encoded the wrong convention (`[1,0,2]`, `[1,2,3]`,
  `[1,0,0]`) — none is a valid permutation of `{0,1,2}` and no such row exists in
  the database, which is why the suite stayed green through the bug. Corrected,
  plus two new tests covering the late-arrival clamp.

</details>

## 0.65.8 - 2026-07-25

- **Fixed:** Events are always in the same order, on the site and in the API.

<details>
<summary>Technical notes</summary>

### Fixed

- **Event reads are now explicitly ordered.** Five `h1_event` queries had no
  `ORDER BY`, so Postgres made no ordering promise while ~10 consumers read the
  resulting arrays positionally. Visible consequences: the OG image's status
  line could flip between renders when two fronts were live, and the public
  `/api/v1/h1/map` shipped `activeEvents[]` in undefined order despite
  `/docs/api` promising a stable v1 contract. `getCampaign`, `rebroadcast` (×2),
  `getCrossSeasonStats` and `pushNotifier` now order by
  `start_time asc, event_id asc`.

### Changed

- **`findAllCascades` sorts on a total order.** `end_time` alone is partial; on
  a tie, cascade membership depended on the caller's array order, so `/stats`
  and `/archives` could compute different cascade sets and silently break the
  deep link between them. Adds an `event_id` tiebreak — safe because the list is
  pre-filtered to `defend` and `event_id` is unique per type. Hardening only:
  real data has 0 ties across 3,224 failed defends, and the tiebreak changes 0
  cascades across all 160 seasons.
- **`getWarOutcome.mjs` moved to `src/shared/utils/game/`.**
  `db/queries/getCrossSeasonStats.mjs` imported it from `features/` — the only
  `db/ → features/` import in the repo. `getCascadeLeaderboard` already
  establishes `db/ → shared/` as the sanctioned direction. Test file relocated
  to match, and the already-stale doc path corrected.
- `update/season.mjs` passes the snapshot item straight to `upsertStatus`
  (which plucks the three fields explicitly and never spreads), matching how
  `update/status.mjs` already calls it.

### Notes

- Removed a dead `getWarOutcome` mock from `ArchivesClient.test.jsx`:
  `ArchivesClient` no longer imports it and `ArchiveStats` is stubbed, so the
  `mockReturnValue` calls falsely implied the war outcome affected that render.

</details>

## 0.65.7 - 2026-07-25

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- **`npm audit` now reports 0 vulnerabilities.** Migrating to ESLint 10
  (below) lets `brace-expansion` move to the patched `5.0.8`, clearing the
  last 6 dev-only advisory hits from the ESLint tool chain.

### Changed

- **Replaced `eslint-plugin-react` with `@eslint-react/eslint-plugin`** and
  bumped ESLint to 10. `eslint-plugin-react` had no ESLint 10 support;
  `@eslint-react` is actively maintained and framework-agnostic. `react-hooks`,
  `react-compiler`, and `@next/eslint-plugin-next` are unchanged.
- Fixed 2 dead-assignment bugs surfaced by ESLint 10's `no-useless-assignment`
  (unused `check` initializer in the rebroadcast route, trailing `seq++` in
  `buildWarNarrative`).

### Notes

- `@eslint-react` leaves 31 non-blocking warnings (new lint opinions —
  `no-context-provider`, `no-array-index-key`, React-19 context idioms, etc.).
  These don't fail lint and are left for incremental triage. The four
  `web-api-no-leaked-interval` and two `exhaustive-deps` warnings were
  investigated and disabled as false positives / duplicates of
  `react-hooks/exhaustive-deps`.

</details>

## 0.65.6 - 2026-07-25

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- Pinned `@types/node` back to `^24` to match the active-LTS runtime
  (mise pins `node@24`); the previous `26` bump was ahead of the runtime.

</details>

## 0.65.5 - 2026-07-25

- **Better:** Security updates for the software behind the site.

<details>
<summary>Technical notes</summary>

### Security

- **Resolved all shipped-code vulnerabilities** flagged by Dependabot/`npm audit`:
  Next.js 16.2.9→16.2.11 (middleware bypass, Server Action SSRF/DoS, cache
  confusion, image-optimization DoS, internal endpoint disclosure), plus
  overrides forcing patched `postcss` (path traversal), `sharp` (libvips CVEs),
  `valibot`, `find-my-way` (HTTP/2 DoS), and `brace-expansion` (DoS).
- `npm audit` still reports 6 highs in the **dev-only ESLint tool chain**
  (`brace-expansion`/`minimatch` under `eslint`). These are not shipped to
  production, and the installed `brace-expansion@2.1.2` already contains the
  DoS fix — npm's over-broad `<=5.0.7` advisory range flags it anyway. The
  clean resolution is ESLint 10, held back below.

### Changed

- **Dependency updates** to latest in-range: `@prisma/*` 7.8→7.9,
  `@sentry/nextjs` 10.60→10.68, `react`/`react-dom` 19.2.7→19.2.8,
  `better-auth` 1.6.20→1.6.25, `tailwindcss` 4.3.1→4.3.3, `recharts` 3.9→3.10,
  `mermaid`, `vitest`, `prettier`, `serwist`, and others.
- **Major bumps:** `@types/node` 24→26, `@testing-library/jest-dom` 6→7,
  `@asteasolutions/zod-to-openapi` 8→9.
- `jsconfig.json` `lib` es2022→es2024 — the codebase uses `Map.groupBy`
  (Node 24 supports it); the ambient types shifted in the update, so the lib
  is now declared directly.

### Held back

- **TypeScript 6→7**: surfaced 214 new type errors across 35 files (loose
  `object` JSDoc property access under stricter TS 7 inference). Incompatible
  with the codebase's intentional `noImplicitAny: false` style; pinned at ^6.
- **ESLint 9→10**: `eslint-plugin-react@7.37.5` (latest) peers only up to
  eslint `^9.7`; pinned at ^9 until the plugin supports 10.

</details>

## 0.65.4 - 2026-07-25

- **New:** The event log on the live page shows when each enemy joined the war.
- **Fixed:** The event log shows the enemy that started the war on day 1.

<details>
<summary>Technical notes</summary>

### Fixed

- **Missing "Day 1" marker in the event log.** HD1's `introduction_order` is
  0-based — `0` is the faction the war _started_ against, `255` means "not yet
  introduced" — but `buildIntroMarkers` filtered `<= 0`, dropping exactly the
  war-start faction. The archives showed "Day 2 … enters the war" / "Day 3 …"
  with no Day 1. The guard now includes order `0` and excludes the `255`
  sentinel (absent factions stay filtered by their null `first_seen`).

### Changed

- The war-start faction now reads **"{faction} declare war"** (Day 1) to
  distinguish it from the later arrivals' "{faction} enter the war".
- The homepage event log now shows the faction intro markers too — previously
  they were archives-only. `buildIntroMarkers` moved to `features/timeline`
  since both callers share it.

</details>

## 0.65.3 - 2026-07-25

- **Fixed:** The page is no longer drawn twice for visitors whose browser writes numbers in another
  style.
- **Fixed:** After an update, an open page reloads itself when it needs newer files.

<details>
<summary>Technical notes</summary>

### Fixed

- **React hydration mismatch (#418) for non-en-US visitors**. `formatNumber`
  grouped thousands with a bare `toLocaleString()`, so values in the 1K–999K
  range rendered per the _runtime_ locale: the server emitted `"3,522"` while a
  ru-RU client re-rendered `"3 522"`. The differing text tripped React error
  #418 on every affected page load (14 events on 0.65.2 in a single day, all
  from non-en-US locales), forcing React to discard and re-render the
  server-rendered tree on the client. The locale is now pinned to `en-US`,
  matching every other formatter in the codebase and the server default.

- **Post-deploy chunk auto-reload never fired.** Two independent faults, both
  surfaced by ChunkLoadErrors on 0.65.2 from real users on `/archives` and
  `/sign-in`:
    - The detection predicate tested `err.message || err.name`, but a real
      `ChunkLoadError` carries the identifying token in `name` while `message`
      is `"Failed to load chunk X from module Y"`. The non-empty message
      short-circuited away the only field that matched, so nothing was ever
      recognized as a chunk error. Detection now tests name and message
      together, and the Turbopack message wording is matched explicitly.
    - The only trigger was an `unhandledrejection` listener, but Next/React
      catch these internally and report them as _handled_ exceptions — every
      observed production ChunkLoadError arrived that way. A Sentry
      `beforeSend` hook now covers every reporting path; the listener is kept
      as the fallback for when no DSN is configured.
      Detection is extracted to `src/shared/utils/isChunkError.mjs` with unit
      coverage pinned to the verbatim production error shape.

</details>

## 0.65.2 - 2026-07-24

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **Browser-side GlitchTip reporting in Docker deploys**. `NEXT_PUBLIC_SENTRY_DSN`
  is inlined into the client bundle at build time, but the Docker build never
  received it, so shipped images ran `Sentry.init({ dsn: undefined })` on the
  client — no browser error or trace capture (server-side capture via
  `SENTRY_DSN` was unaffected). Now passed as a build arg in the Dockerfile and
  both release/staging workflows. The DSN is public (it ships to browsers), so
  it is a plain GitHub Actions variable, not a secret. Requires adding the
  `NEXT_PUBLIC_SENTRY_DSN` repo variable in CI.

</details>

## 0.65.1 - 2026-07-23

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **Archives architecture deepening** (2026-07-23 review):
    - New `warClock` module (`src/shared/utils/game/warClock.mjs`) — single home for war-start-relative day math (`dayOf`, `dayFraction`, `resolveWarStart`, `warDaySpan`); six duplicated formulas across the archives builders/charts/queries now share it.
    - War Narrative beat generators (`conquestBeats`, `playerBeats`, `numbersBeat`) folded into `buildWarNarrative` as internal implementation; highlight-beat behavior now tested through the public interface, including the previously untested lastTime clamp.
    - New `getCampaignOrSeed` resolver deduplicates the season read-or-seed dance shared by `/archives` and `/api/h1/campaign` (previously two drifting hand-written copies; the page's copy was untested).

### Fixed

- Late highlight beats (telemetry buckets past the final event) now clamp their **day label** to the last war day, not just their sort position.
- `EventLog`'s `selectedEventKey` prop is correctly typed `string | null` (drops a caller-side cast workaround).
- Removed stale doc references to the deleted `buildEngagementSeries` module; corrected the snapshot-shape doc on the conquest beats (no null holes through `getCampaign`).
- Local unit-test runs no longer fail with "localStorage is undefined" under Node 22+ — vitest setup replaces Node's experimental Web Storage stub with a working in-memory Storage for jsdom-environment tests.

</details>

## 0.65.0 - 2026-06-29

- **New:** The war story tells about jumps in the number of players, about captured ground, and
  gives the war in numbers. Its text differs for each war.

<details>
<summary>Technical notes</summary>

### Features

- **War Narrative enrichment on `/archives`**. The Ministry chronicle now varies
  its phrasing per season (deterministic, SSR-stable), and gains player
  surge/collapse beats, offensive conquest milestones (a faction driven to its
  homeworld's gates / the first homeworld to fall), and a "war by the numbers"
  telemetry beat. Computed server-side, so `getCampaign` and the rest of the app
  are untouched; telemetry-backed beats appear only for seasons with telemetry.

</details>

## 0.64.1 - 2026-06-28

- **Better:** The war story has a clear Show and Hide button.

<details>
<summary>Technical notes</summary>

### Changed

- **War Narrative toggle** on `/archives` now uses the shared primary `Button`
  (yellow border, square) reading **SHOW** when collapsed / **HIDE** when
  expanded, replacing the chevron `<details>` affordance. The Ministry subtitle
  stays visible in both states; only the beats list toggles.

</details>

## 0.64.0 - 2026-06-28

- **New:** The event log in the archives shows when each enemy joined the war.

<details>
<summary>Technical notes</summary>

### Features

- **Faction introduction markers in the `/archives` Event Log** (#157).
  Synthetic "a faction enters the war" dividers (`buildIntroMarkers`) are
  interleaved chronologically among the event rows, faction-colored via the
  `--color-faction-*` tokens. Archives-only and opt-in: `EventLog` takes a new
  `introMarkers` prop defaulting to `[]`, so the homepage's output is unchanged.

</details>

## 0.63.0 - 2026-06-28

- **New:** The archives have a chart with the number of players during the war, with a dot for each
  event.

<details>
<summary>Technical notes</summary>

### Features

- **Players Over Time on `/archives`** replaces the Player Engagement scatter.
  A single per-war line plots player count over time, driven by the existing
  faction toggle: `global` shows the total-players line and dots for every
  event; a faction shows that faction's line and only its events. Event dots sit
  on the line at each event's start day with a `type · region · faction ·
outcome` tooltip. `getCampaign` gains an additive `playerTimeseries` field
  (per-bucket player counts from `h1_statistic`); the section hides for
  historical seasons that predate telemetry. Chart math lives in the
  unit-tested pure helper `buildPlayerLine`.

</details>

## 0.62.0 - 2026-06-28

- **New:** The archives tell the story of each war, in the voice of the Ministry of Truth.

<details>
<summary>Technical notes</summary>

### Features

- **War Narrative on `/archives`** (#274). A collapsible, in-world chronicle of
  each season's campaign — generated chronologically from event data in the
  Ministry of Truth's propaganda voice. Native `<details>`/`<summary>` (no JS
  toggle state, keyboard-accessible), reusing the `.event-log-section` visual
  language, and hidden when there is no narrative to tell.

</details>

## 0.61.0 - 2026-06-28

- **New:** A click on a series of lost sectors in the archives shows its events in the log. You can
  share the link.

<details>
<summary>Technical notes</summary>

### Features

- **Cascade deep-linking on `/archives`**. Clicking a cascade card now scrolls
  the event log to that cascade and pins a persistent faction-tinted highlight
  across every one of its events, clearing when you scroll away or pick another
  cascade. The view is shareable via a URL hash (`/archives?season=N#<event>`):
  the highlight rehydrates on direct load and browser back/forward. Scroll
  targeting reads live DOM order, so it stays correct under either log sort.

</details>

## 0.60.0 - 2026-06-26

- **New:** The stats page has charts for friendly fire and accuracy in each war, and the number of
  shots for each planet.
- **New:** The archives show the three defends that came closest to success.

<details>
<summary>Technical notes</summary>

### Features

- **Combat Telemetry on `/stats`** (#178). Three telemetry vizzes fed by the
  sums already carried through `getCrossSeasonStats`: a reusable `RatioTrendChart`
  drives **Friendly Fire Index** (accidentals/kills) and **Accuracy Trend**
  (hits/shots) as cross-season `%` line charts, plus a **Shots per Planet** "big
  number" StatCard. `computeTelemetryStats` filters to telemetry-bearing seasons
  (live-polled wars; historical seasons predate collection) and narrows BigInt
  sums to Number so the result is safe across the server→client boundary. The
  section and each viz hide when no telemetry exists, so it grows as the worker
  records more wars.
- **Player Engagement chart on `/archives`** (#275). A new lazy-loaded
  per-faction scatter of `players_at_start` vs. day-into-war, showing whether the
  community rallied, declined, or surged for the final battles. Hidden when a
  season has no event player data.
- **Closest Calls on `/archives`** (#273). The global archives stats now surface
  the top-3 defend events that came nearest to holding (`points/points_max`
  closest to 1.0 but short), each a danger-accented StatCard with region ·
  faction · % held. Restricted to defend fails — the only events with a clean
  margin signal — and hidden when a war had no genuine nail-biters.

### Fixed

- **Lockfile synced to `0.60.0`** — `package-lock.json` still carried `0.59.1`.
- **`/stats` Combat Telemetry charts deferred via `next/dynamic`** — added
  `RatioTrendChartLoader` so the Recharts bundle stays out of the initial page
  JS, matching the `/archives` chart loaders.
- **`metrics.yml` pinned back to `lowlighter/metrics@v3.34`** — a CI group bump
  had silently moved it to the unreleased `@v4` dev branch (not a release tag).
- **`buildEngagementSeries` hardened and unit-tested** — extracted to its own
  module; the anchor fallback uses `reduce` instead of `Math.min(...spread)` (no
  `RangeError` on large event arrays), and the telemetry ratios guard missing
  BigInt fields with `?? 0n`.

</details>

## 0.59.2 - 2026-06-24

- **Better:** After you sign in, you go directly to your profile.

<details>
<summary>Technical notes</summary>

### Changed

- **`/sign-in` now has its own page title** (`Sign In | Helldivers Bot`) via a
  `sign-in/layout.jsx`, instead of inheriting the generic site-wide default.
- **Removed the post-login `/dashboard → /profile` redirect hop.** OAuth
  `callbackURL`s now point straight at `/profile`, and the redirect-only
  `/dashboard` route (plus its `robots.txt` disallow) is deleted.

</details>

## 0.59.1 - 2026-06-24

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **recharts upgraded 3.8.1 → 3.9.0.** 3.9.0 removed the `<Area baseLine>` prop,
  which `ProgressExplainer`'s on-track buffer band used. Reworked the band to
  recharts 3.9's ranged-area form (a `[expected, bufferCeiling]` tuple dataKey)
  plus a separate dashed `<Line>` for the +10% ceiling edge — visual unchanged.

</details>

## 0.59.0 - 2026-06-23

- **New:** API: the docs describe each public address, with its options and answers.
- **Better:** API: `/api/h1/campaign` is out of date. Use the addresses under `/api/v1/h1/`.
- **Better:** The list of lost series starts at four lost sectors, because three is too common.

<details>
<summary>Technical notes</summary>

### Features

- **OpenAPI coverage for the `/v1` endpoints** (#438). `GET /api/v1/h1/{status,
stats,season,map}` are now registered in the OpenAPI spec with query params,
  typed response schemas, the `{time,code,message,data}` envelope, and the
  401/404/429 + 304 responses — so `/docs/api` documents the real public API.
- **Rebroadcast action reconciliation** (#438). The spec now declares all five
  HD1-API actions; `get_available_entitlements`, `get_leaderboards`, and
  `get_usernames` return an explicit **501 Not Implemented** (Demand-Driven
  Compatibility) instead of a silent 404. Adds `501` to the error envelope.

### Changed

- **Public/internal API boundary.** `/docs/api` (and the OpenAPI spec) now
  document the **public surface only** — the versioned `/api/v1/h1/*` reads,
  `/api/h1/rebroadcast`, and the now-**deprecated** `/api/h1/campaign`. Internal
  plumbing (`/api/h1/live`, `/api/h1/update`, `/api/notifications/subscribe`) is
  excluded from the spec and noted as internal in prose. Deprecated endpoints
  render a badge.
- **Cascade Failures leaderboard requires length ≥4.** `findAllCascades` now
  defaults `minLength` to 4 (was 3) — length-3 runs are too common to be
  noteworthy and made the board noisy. `getCascadeLeaderboard` drops its explicit
  override and uses the new default.

</details>

## 0.58.0 - 2026-06-22

- **New:** API: there is a limit for the number of requests, and each answer says how many you have
  left.
- **Better:** API: a war that is missing is imported when you ask for it.

<details>
<summary>Technical notes</summary>

### Features

- **Postgres-backed fixed-window rate limiter** (#435). New `api_rate_limit`
  table (migration `add_api_rate_limit`) + `src/shared/utils/api/rateLimit.mjs`:
  one atomic `INSERT … ON CONFLICT DO UPDATE count = count + 1 RETURNING count`
  per limited request, so limits survive restarts and span multiple Node
  processes (no Redis). Config-driven groups (`config/policy.mjs`): `public_read`
  120/min·IP (status latest, map, season), `history_read` 30/min·IP (status
  history, stats), `rebroadcast` 60/min·API-key, `backfill_trigger` 5/min·IP,
  `push` 20/min·IP. Emits `RateLimit-Limit/Remaining/Reset` + `Retry-After`
  (429), reusing the standard error envelope. Fails **open** if the store is
  unreachable. The in-memory limiter on `/api/notifications/subscribe` is
  replaced by this one; the worker purges expired windows hourly.
- **Backfill-on-demand for `/v1` reads.** A missing explicit season on
  `status`/`stats`/`season`/`map` now triggers `updateSeason()` (gated by the
  `backfill_trigger` group) and re-serves, instead of a flat 404 — mirroring
  `/api/h1/campaign` and `/rebroadcast`. The seed carries every season, so this
  is a fallback that rarely fires. `season=current` is never backfilled.

### Refactor

- Pure API-policy lookups (cache tiers + rate-limit groups) moved to
  `src/config/policy.mjs` so they can be imported without tripping
  `config/server.mjs`'s eager env validation; `server.mjs` re-exports them.

</details>

## 0.57.1 - 2026-06-22

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Refactor

- **Unify the live map computation** (#437). Add `computeLiveMap(data)` as the
  single source of the "only active events" rule — it returns
  `{ activeEvents, mapState }`. `/api/v1/h1/map` now calls it instead of
  re-implementing the active-events filter inline, so the public map and the
  dashboard map (`/api/h1/live`, via the now-thin `computeLiveMapState` wrapper)
  can no longer drift. `/api/h1/live` also sources its `no-store` header from
  `getCacheControl('live')` for consistency with the other read tiers. No
  response-shape changes; `/live` stays the dashboard's rich internal feed.

</details>

## 0.57.0 - 2026-06-22

- **Better:** API: answers can be cached, so repeated requests are faster.
- **Better:** API: the map gives a list of regions for each front, and the status gives a percentage
  from 0 to 100.

<details>
<summary>Technical notes</summary>

### Features

- **Tiered `Cache-Control` + ETag** (#436) — `/v1` read endpoints now send cache
  headers from the typed config: `latest` (status `mode=latest`, map),
  `current-season` (`season=current` history/stats/season metadata), and
  `closed-season` (explicit past seasons). History reads (status `mode=history`,
  stats) also carry a strong `ETag` and answer `If-None-Match` with `304`.
  Request `season=current` for live freshness — an explicit current-season
  _number_ is cached as a closed season.

### Changed

- **`/v1` map fronts are now arrays.** Each front (`bugs`/`cyborgs`/`illuminate`/
  `superEarth`) is an `id`-sorted array of region objects
  (`{ id, region, capital, points, pointsMax, percent, status, event }`) instead
  of a region-number-keyed object, so consumers can iterate without depending on
  key order. `id` is the region number (0 for Super Earth's homeworld).
- **`/v1` status `progress` → `percent`.** The status item field is renamed and
  rescaled from a 0–1 ratio to a 0–100 percent, matching the map/dashboard
  convention.
- **`/v1` stats drops `season=all`.** Cross-season totals are served by the
  frontend directly (`getCrossSeasonStats`); `season=all` is now ordinary invalid
  input (400). A dedicated totals endpoint can be added if a real consumer needs
  one.

</details>

## 0.56.0 - 2026-06-21

- **New:** API: `/api/v1/h1/season` gives the details of one or more wars. You need an API key.
- **New:** API: `/api/v1/h1/map` gives the full state of the galaxy map, with each region and the
  active events. You need an API key.

<details>
<summary>Technical notes</summary>

### Features

- **`GET /api/v1/h1/season`** (#31) — key-gated season metadata as an array;
  supports multiple `?season=` params (defaults to `current`). Each entry:
  `{ season, isCurrent, lastUpdated, introductionOrder, pointsMax, seasonDuration }`
  (introduction order as faction slugs, points_max slug-keyed).
- **`GET /api/v1/h1/map`** (#33) — key-gated render-ready galaxy geometry via
  `computeMapState`: `{ season, bucket, events, fronts, activeEvents }` where
  `fronts` is the per-faction map (`bugs`/`cyborgs`/`illuminate`/`superEarth`),
  each with regions 1–10 + homeworld and full render state (name, capital, points,
  percent, status). Params: `season`, `at=latest` (historical `at=<datetime>`
  deferred), `enemy` filter, `events=active|none`. Returns the actual 3-front data
  model rather than the spec's flat `sectors[]`/`homeworld` shape.

</details>

## 0.55.0 - 2026-06-21

- **New:** API: `/api/v1/h1/stats` gives the statistics of a war over time, such as missions, kills,
  deaths and players. You need an API key.

<details>
<summary>Technical notes</summary>

### Features

- **`GET /api/v1/h1/stats`** — the second public `/v1` endpoint (#30). Key-gated,
  cursor-paginated statistics timeseries over `h1_statistic`, projected to
  `{ bucket, enemy, enemyId, season, missionsWon, missionsLost, kills, deaths,
shots, hits, players }` (BigInt counts → JSON-safe numbers; `bucketSize` sourced
  from the typed config — its first runtime consumer). `season=current|number`;
  `season=all` is deferred (returns a clear 400 until cross-season pagination is
  needed).

### Refactor

- Extract the keyset pagination cursor into `src/shared/utils/api/cursor.mjs`,
  shared by the `/v1` history endpoints (status now re-exports from it).

</details>

## 0.54.0 - 2026-06-21

- **New:** API: `/api/v1/h1/status` gives the progress and player count of each faction, now or over
  time. You need an API key.

<details>
<summary>Technical notes</summary>

### Features

- **`GET /api/v1/h1/status`** — the first public `/v1` endpoint (#29). Key-gated
  (Bearer API key) human-readable campaign status with two modes: `mode=latest`
  (default) returns the current bucket per faction projected to
  `{ enemy, enemyId, points, pointsMax, progress, players, updatedAt }` (reusing
  the cached `getCampaign` query); `mode=history` returns a cursor-paginated
  timeseries (keyset on `bucket`+`enemy`, opaque base64url cursor) with `limit`
  (default 100, max 500), `order`, `from`/`to`, and `enemy` filters. Zod query
  validation, `{time,code,message,data}` envelope.
- Shared `requireApiKey` guard and `FACTION_SLUG_BY_ID` map underpin the `/v1`
  surface (reused by the remaining `/v1/h1/*` endpoints). Cache headers (#436) and
  rate-limiting (#435) layer on later.

</details>

## 0.53.1 - 2026-06-21

- **New:** The API docs explain the purpose of each address. They also explain how the API handles
  versions and breaking changes.

<details>
<summary>Technical notes</summary>

### Documentation

- Document the public-API versioning policy and endpoint personalities in
  `/docs/api` (#434): human-readable endpoints live under `/api/v1/h1/*` (the
  version is in the path; the `/v1` contract is additive-only, breaking changes go
  to `/v2`, no header negotiation). Each path's role is spelled out — `/v1/*`
  (key-gated), `/api/h1/rebroadcast` (unversioned, stable HD1 drop-in that sits a
  level above `/v1`), `/api/h1/live` (public BFF over status), `/api/h1/campaign`
  (deprecated), `/api/h1/update` (internal). Authentication blurb updated for `/v1`
  key-gating.

</details>

## 0.53.0 - 2026-06-21

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Features

- **Typed server config module** (`src/config/server.mjs`) — the config half of the
  Public API milestone (#204). One Zod schema parses `process.env` once into a frozen,
  typed `config` object: required vars (`POSTGRES_URL`, `UPDATE_KEY`, `UPDATE_INTERVAL`)
  fail fast at boot with a readable message; optional features self-disable via
  presence-as-config. Co-locates the canonical cache tiers and rate-limit groups with
  `getCacheControl(tier)` / `getRateLimitConfig(group)` helpers (consumed by the upcoming
  cache-headers and rate-limiter work).
- **Configurable site origin** — `src/config/site.mjs` exposes `SITE_URL`
  (`NEXT_PUBLIC_SITE_URL` || `https://helldivers.bot`). All hardcoded site-origin
  references (SEO metadata, JSON-LD, sitemap, OG-image branding, Umami hostname) now route
  through it, so self-hosters can deploy under their own domain. Documented in
  `.example.env` and the infrastructure env reference.

### Notes

- `bucketing.mjs` and `initializeEnv.mjs` intentionally keep their existing env reads for
  now (hot-path / boot-critical, well-tested); `config` is the canonical typed source and
  remaining `process.env` reads can migrate incrementally.

</details>

## 0.52.9 - 2026-06-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixes

- **Make the typecheck gate real.** The `jsconfig.json` `include` glob used brace
  expansion (`src/**/*.{js,jsx,mjs}`), which TypeScript's `tsc` silently ignores —
  so `npm run typecheck` was checking almost nothing under `src/` and passed
  trivially in both local and CI. Fixing the glob to explicit patterns makes
  `checkJs` actually cover the codebase, which surfaced 1023 latent errors.

### Changes

- Adopt a pragmatic checkJs policy: `noImplicitAny: false` while keeping
  `strict`/`strictNullChecks`. Typecheck still catches real null bugs and
  type mismatches, but doesn't demand an explicit annotation on every prop/param.
  This narrowed the surfaced set to 249, all of which are now fixed across ~65
  files (JSDoc annotations, null-narrowing, correct object shapes) with no runtime
  behavior change. Notable: `Object.freeze(EVENT_TYPE)` to narrow the
  `'defend'`/`'attack'` literals, `Button` typed for `...rest` DOM passthrough.
- Harden engineering health: `initializeEnv` now requires `AUTH_GOOGLE_ID/SECRET`
  when auth is enabled; `db.js` fails fast on a missing `POSTGRES_URL`;
  `isValidStatus` requires exactly 3 factions; `.example.env` drops the unused
  `POSTGRES_SSL` toggle and documents `PORT`/`DEPLOY_ENV`; `test:e2e` added as a
  smoke-suite alias. New tests cover the db singleton, package scripts,
  `.example.env`, and the typecheck include scope.

</details>

## 0.52.8 - 2026-06-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- Drop the GitHub project board from the tracking convention — work is now tracked with
  issues + milestones + labels only (`CLAUDE.md` Task Tracking). The board was unused and
  has been deleted.

</details>

## 0.52.7 - 2026-06-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixes

- Fix the staging GHCR image-cleanup job that failed on every `develop` push:
  `snok/container-retention-policy@v3` rejects the default `GITHUB_TOKEN` and can't
  delete user-account packages, so it now authenticates with a classic-PAT secret
  `GHCR_CLEANUP_TOKEN` (`delete:packages`). Also corrected the stale infrastructure
  docs that claimed production used a (now-removed) `ACCESS_TOKEN`; production uses
  `GITHUB_TOKEN` with `contents: write`.

</details>

## 0.52.6 - 2026-06-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- Resolve five transitive-dependency advisories via `npm audit fix` (semver-compatible,
  lockfile-only — `package.json` unchanged): `undici` (high, multiple CVEs), `form-data`
  (high, CRLF injection), `dompurify` (moderate, XSS bypasses), `js-yaml` (moderate, DoS),
  and `@babel/core` (low, arbitrary file read). `npm audit` now reports 0 vulnerabilities.

</details>

## 0.52.5 - 2026-06-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- Remove dead code surfaced by an over-engineering audit: four uncalled `time.mjs`
  helpers (`formatDate`, `elapsedSeconds`, `elapsedMilliseconds`, `elapsedSeasonTime`)
  and their tests, and unused `451`/`501`/`203` cases in the API response builder.
- Replace the hand-rolled `JSON.parse(JSON.stringify(...))` deep clone in
  `computeMapState` with native `structuredClone`.
- Merge the mirror-image `EventLogSortToggle` and `CascadeLogSortToggle` into a
  single `SortToggle` component.
- Remove five more dead exports surfaced by the over-engineering audit and their
  tests: `addOrdinalSuffix`, `getActiveEvents`, `isDismissedAtStatus`, the registry
  `size()` method, and the `adminGetUserApiKeys` server action. (#427)
- Collapse the `errorResponse`/`successResponse` status `switch` blocks into
  `ERROR_MESSAGES`/`SUCCESS_MESSAGES` lookup maps. (#429)
- Replace the hand-rolled grouping loops in `groupEventsByDay` and
  `groupCascadesBySeason` with native `Map.groupBy`. (#428)
- Dedup `useEventLogSort` and `useCascadeLogSort` onto one generic `useToggleSort`
  hook. (#430)
- Inline `usePreferenceSnapshot` into its only consumer, `PreferenceTracker`. (#431)
- Clear one of two React Compiler skip warnings in `Hijackable` by destructuring the
  cycle hook so `exhaustive-deps` passes; the remaining disable is documented as an
  intentional run-once registration. (#413)
- Add unit tests for three previously-untested pure-logic modules: `computePulseDelays`,
  the `sortOrder` validators, and the `getKillsTrend` DB query. (#404)

</details>

## 0.52.4 - 2026-06-19

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- Bump `eslint-plugin-jsdoc` from 62.9.0 to 63.0.2.
- Bump `hono` from 4.12.18 to 4.12.25.

</details>

## 0.52.3 - 2026-06-19

- **Better:** The stats page shows the All-Time Records above the Cascade Failures.

<details>
<summary>Technical notes</summary>

### Changes

- Move the All-Time Records section above Cascade Failures on the stats page.

</details>

## 0.52.2 - 2026-06-11

- **Fixed:** Profile pictures and icons load again. Before, the server failed to prepare them.

<details>
<summary>Technical notes</summary>

### Fixes

- **Fix image-optimizer 500s (broken avatars/icons; 502s at the edge) caused by Sharp's native binary not loading on the Chainguard runtime.** A latent bug unmasked by the 0.52.1 `.next/cache` permission fix: with the cache now writable, the Next.js image optimizer finally runs far enough to load **Sharp** — and fails. `Dockerfile.app` built on `node:24-alpine` (musl) and stripped Sharp's glibc binaries, but the runtime image `cgr.dev/chainguard/node` is **glibc** (Wolfi), so only `@img/sharp-linuxmusl-x64` shipped into a glibc runtime → `Could not load the "sharp" module using the linux-x64 runtime` → every `/_next/image` request 500s. Fixed by building on a glibc base (`node:24` Debian) and removing the musl-only strip, so Sharp's glibc binary (`@img/sharp-linux-x64`) is installed, traced into the standalone output, and loads at runtime. Verified by building the production `linux/amd64` image and confirming Sharp both loads and encodes a WebP. (Prisma was unaffected because it uses the `@prisma/adapter-pg` JS driver, not a native query engine.)

</details>

## 0.52.1 - 2026-06-10

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixes

- **Fix the `EACCES: permission denied, mkdir '/app/.next/cache'` flood in the production container by chowning the runtime image by numeric uid instead of the unresolvable name `nonroot`.** Root cause: the Chainguard runtime (`cgr.dev/chainguard/node:latest`) has **no `nonroot` entry in `/etc/passwd`** — uid 65532 is named `node` — so the runner-stage `COPY --from=builder --chown=nonroot:nonroot …` lines silently fell back to root (`0:0`). That left `/app/.next` root-owned (mode 755), and since the container runs as uid 65532, the Next.js image optimizer's first remote-avatar optimization (`mkdir('.next/cache/images', { recursive: true })` in `next/dist/server/lib/disk-lru-cache.external.js`, triggered by Discord/GitHub/Google/Gravatar avatars) failed with `EACCES` and rejected on every subsequent cacheable image request. `Dockerfile.app` now uses `--chown=65532:65532` (numeric IDs need no passwd lookup) on all three runner COPY lines, so the runtime user owns the standalone tree as intended and creates `.next/cache` on demand. Verified by reproducing the exact production state (`/app/.next` `uid=0`, `mkdir FAILED:EACCES`) and confirming the numeric-chown image yields `uid=65532` and a successful write. No application code or schema change; the image cache is ephemeral (Postgres holds all persistence). Requires a rebuilt image to deploy — production was on `v0.47.7`, which carries the same defect.

</details>

## 0.52.0 - 2026-05-24

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Features

- **Floating admin-only "Trigger Ministry" widget on every page so the Ministry Interference easter egg can be reproduced on demand instead of waiting on the 2–5 min random scheduler.** Sits bottom-right (above the mobile BottomNav), mounts only when `session.user.role === 'admin'` (server-resolved in `src/app/layout.jsx` via the BetterAuth session lookup; auth-disabled deploys correctly render no widget because `auth` is `null`). Clicking the button calls the new `MinistryContext.forceHijack()` method, which picks the first eligible Hijackable on the current page, fires its `onHijack` cycle with a propaganda string from the existing content pools, and resets idle state after `CYCLE_MS` — same code path the random scheduler uses. Sonner toasts report the outcome: success ("Hijack triggered"), no eligible elements ("No eligible Hijackable on this page"), or disabled state ("Ministry disabled — no war tone resolved"). Admin can stand on any page and reproduce the effect without tab juggling or devtools.

### Changes

- **Promote `forceHijack` from the dead `window.__ministry_test__` debug hook to a first-class `MinistryContext` method.** The dev-only `useEffect` that exposed `forceHijack(predicate)` on `window` was orphaned after the Playwright spec it served was replaced with Vitest smoke tests in commit `4ef57c3c`. Repurposed the existing logic into a `useCallback` on the `MinistryContext` value (memoized against `warTone`), updated the context JSDoc to document the new method, and deleted the dead window hook entirely. Public consumer is the new admin-trigger widget; the underlying behavior — pick the first eligible registered descriptor matching the predicate, fire `onHijack(altText)`, reset idle after `CYCLE_MS` — is unchanged. Five new tests in `MinistryProvider.test.jsx` cover the success path, predicate filtering, no-match, `warTone: null`, and scope rejection.

</details>

## 0.51.7 - 2026-05-24

- **Fixed:** API: `/api/h1/rebroadcast` answers with error 503 when the database is down. Before, it
  said that your API key was not valid.
- **Fixed:** Your profile page shows an error message when an export, an account deletion or the
  list of API keys fails.

<details>
<summary>Technical notes</summary>

### Changes

- **15 bugs fixed across the `db/queries/` split surface (PRs #411 + #412) from a max-effort code review — one production-broken feature, three concurrency races, one mis-mapped HTTP status, four UI error-handling gaps, plus six smaller correctness fixes.** Patch release. No new behavior; only edge cases get better. Files touched: `src/features/account/actions.mjs`, `src/features/admin/actions.mjs`, `src/features/admin/AdminApiKeys.jsx`, `src/features/account/AccountActions.jsx`, `src/features/account/ApiDashboard.jsx`, `src/shared/utils/api/{authGuards,validateApiKey}.mjs`, `src/app/api/h1/rebroadcast/route.js`, and `src/app/docs/data-flow/page.mdx`, plus matching test updates.

    - **Admin Revoke API key button was completely broken in production.** `<form action={adminRevokeApiKey}>` in `AdminApiKeys.jsx:58` is a bare form action (no `useActionState` wrapper), so Next.js invokes the action with one argument (the FormData). The action's signature was `(_, formData)` — FormData landed in `_` and the named `formData` parameter was `undefined`, throwing `TypeError: Cannot read properties of undefined (reading 'get')` on every click. Fixed by dropping the unused first arg, matching the actual call convention. Tests updated accordingly.

    - **Three TOCTOU races wrapped in `db.$transaction` with `Serializable` isolation.** (1) `updateUserRole` read `db.user.count({ where: { role: ADMIN } })` then `db.user.update` without a transaction — two concurrent admin demotions could both pass the last-admin guard with count=2 and both succeed, leaving zero admins and locking the role out of the admin panel. (2) `toggleUserBan` had the identical count-then-update pattern when banning an admin. (3) `generateApiKey` similarly read `db.ApiKey.count` then called `db.ApiKey.create` non-transactionally, so parallel calls could bypass the 5-key cap. All three now use `db.$transaction(async (tx) => { ... }, { isolationLevel: 'Serializable' })` so the read-then-conditional-write is atomic and concurrent transactions either serialize or one retries.

    - **`validateApiKey` DB outages no longer surface as 401 Unauthorized.** The function previously collapsed Prisma errors and missing-keys into the same `INVALID` code (`if (dbError || !row) return code: INVALID`), so a database outage on `/api/h1/rebroadcast` made operators see a flood of "bad API key" 401s instead of the actual infrastructure failure. Added `API_KEY_ERROR.DB_ERROR` and split the collapse; the route now returns 503 "database unreachable" on DB errors (matching `/api/healthcheck`'s 503 wording) and keeps 401/403 for missing/disabled keys. Pre-existing regression carried verbatim from the old `db/queries/validateApiKey.mjs`.

    - **`deleteUserAccount` Zod-validates input, reorders revoke/delete, fires `revalidatePath`.** (1) The function's JSDoc claimed "Requires email confirmation" / "Must contain userId and confirmEmail fields" but no validation existed and the client never sent `confirmEmail`. Added a Zod schema validating `userId` (matching the sibling `deleteApiKey` pattern) and dropped the false `confirmEmail` claim from the docstring — the existing `window.confirm` dialog remains as the user-facing safeguard (adding an email-confirmation input is a UX decision deferred). (2) Reversed `revokeSessions → delete` order to `delete → revoke` so a transient delete failure leaves the user logged in to retry instead of locked out of a still-existing account. (3) Added the missing `revalidatePath('/profile', 'layout')` that every sibling action already calls, so admin views (UserTable) refresh after a user self-deletes.

    - **Four UI consumers now handle the `result.errors` envelope explicitly.** `ApiDashboard.jsx` rendered "No API keys yet" silently when `getApiKeysByUserId` returned `{ errors: { auth: ... } }` from a mid-render session lapse — now shows a danger-styled "Could not load API keys" message. `AccountActions.jsx::handleExport` produced no toast and no console output when `exportUserData` returned an errors envelope — now fires a Sonner `toast.error`. `AccountActions.jsx::handleDelete` redirected to `/` on _any_ falsy `result?.errors`, including `undefined` (a future regression dropping `return { data: { deleted: true } }` would silently lie about deletion success) — now checks `result?.data?.deleted` explicitly and toasts on every non-success path. Two new test cases pin both `AccountActions.jsx` branches.

    - **`authGuards.mjs` `'use server'` directive removed.** The directive made `requireSession` / `requireUser` / `requireAdmin` callable as RPC server actions even though every importer (`features/admin/actions.mjs`, `features/account/actions.mjs`, `features/archives/reseedSeason.mjs`) is itself a `'use server'` module — they are never reached from `'use client'` code. The directive was carried over verbatim from the old `src/db/queries/_authGuards.mjs` (which had it as an R100 byte-identical rename predecessor). Removing it closes the unintended whoami-probe RPC surface and aligns the file with its `src/shared/utils/api/` siblings (`responses.mjs`, `methodNotAllowed.mjs`, `validateApiKey.mjs`), none of which has the directive.

    - **Six smaller correctness fixes.** (1) `generateApiKey` returned the Prisma model instance after mutating it (`newApiKey['key'] = key`); now returns `{ ...newApiKey, key }` as a fresh DTO to keep the RSC serialization boundary clean. (2) `getSystemStats` did `currentSeason ? <SQL> : Promise.resolve(0)` — falsy-zero would skip the active-factions count when season 0 (a valid early-war value referenced by `sendTestNotification`) was current; fixed to `currentSeason !== null ?`. (3-5) Three server actions (`updateUserRole`, `adminGetUserApiKeys`, `deleteApiKey`) used raw `formValues.*` for DB queries and ownership checks instead of the validated `check.data.*`; switched to `check.data.*` everywhere to match the `toggleUserBan` / `generateApiKey` convention and pre-empt fragility if a future `.trim()` or `.transform()` is ever added to any of those schemas. (6) `src/app/docs/data-flow/page.mdx` code samples called `isValidStatus(fetchedData)` and `isValidSeason(fetchedData)` as if the validators were callable functions; both are `z.object({...})` instances — switched the doc to `.safeParse(...)` so a reader copy-pasting the example doesn't immediately hit `TypeError: isValidStatus is not a function`.

</details>

## 0.51.6 - 2026-05-24

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- **Drop the redundant `rootSchema` intermediate from `isValidStatus.mjs` and `isValidSeason.mjs` — all 5 Zod validators now export their schema directly.** Three of the five `src/validators/isValid*.mjs` files (`isValidContentType`, `isValidNumber`, `isValidFormData`) wrote `export const isValidX = z.<schema>(...)` directly. The other two bound the root schema to a local `const rootSchema = ...` first and re-exported it on the next line — an unused indirection (the name was never referenced elsewhere in the file). Converged on the direct-export form. The `@typedef {z.infer<typeof isValidStatus>} StatusPayload` / `@typedef {z.infer<typeof isValidSeason>} SeasonPayload` annotations continue to work unchanged because they reference the exported name. Pure refactor — no runtime behavior change. Closes the `validator-protocol-unification` cluster and 3 `contract_coherence` findings from /desloppify (issue #406).

</details>

## 0.51.5 - 2026-05-24

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- **Split `src/db/queries/` by responsibility — pure data-access stays, server actions and boundary helpers move out.** The `src/db/queries/` directory had drifted into a misleading mix of pure DB queries (`get*` / `upsert*`), auth-gated server actions (`admin.mjs`, `api.mjs`, `account.mjs`), and HTTP-boundary helpers (`validateApiKey.mjs`, `_authGuards.mjs`) — all behind a "queries" label. Now reorganized so each layer lives next to its consumer: the seven admin server actions (`getAllUsers`, `updateUserRole`, `toggleUserBan`, `adminGetUserApiKeys`, `adminRevokeApiKey`, `getSystemStats`, `getAllApiKeys`) merge into the existing `src/features/admin/actions.mjs` (next to its UI), the three API-key actions (`getApiKeysByUserId`, `generateApiKey`, `deleteApiKey`) plus the two account lifecycle actions (`exportUserData`, `deleteUserAccount`) consolidate into a new `src/features/account/actions.mjs` (next to `ApiForm.jsx` / `AccountActions.jsx`), the three auth guard helpers (`requireSession` / `requireUser` / `requireAdmin`) move to `src/shared/utils/api/authGuards.mjs` next to `responses.mjs` and `methodNotAllowed.mjs`, and the API-key request validator (`validateApiKey`) moves to `src/shared/utils/api/validateApiKey.mjs` alongside it. After the relocation `src/db/queries/` contains only the pure data-access set (`getCampaign`, `getCascadeLeaderboard`, `getCrossSeasonStats`, `getKillsTrend`, `getPlayersAvg24h`, `rebroadcast`, `upsertEvent*` / `upsertSeason` / `upsertStatistic` / `upsertStatus`). Pure relocation — no behavior changes; imports updated across 9 source files, 7 test files, and 2 docs MDX pages. Closes `db-queries-actions-split` cluster + `db_queri` + `admin_ac` design_coherence findings from /desloppify (issue #406).

</details>

## 0.51.4 - 2026-05-23

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- **Desloppify mechanical cleanup** — closes three filed issues in one PR. (1) Adds JSDoc `@param` descriptions to `CascadeLog.jsx` (`props`) and `seasonAnalytics.mjs` (`opts`), clearing the two `jsdoc/require-param-description` lint warnings (#400). (2) Renames the cross-file `makeFactionMap` test helpers — `EventCard.test.jsx` uses `makeSectorMap` (it builds a per-faction sectors map for one event card) and `DashboardClient.test.jsx` uses `makeDashboardMap` (it builds the full mapState shape including region 0/11) — each helper is a genuinely different shape (regions 1-11 vs 1-10 vs 0-11 with different field sets), so renaming is more honest than extracting a fake shared abstraction; the third occurrence in `computeFrontier.test.mjs` is already scoped inside a `describe()` block (#401). (3) Annotates the two intentional empty-`catch` swallows in `MinistryProvider.jsx` (flicker scheduler) and `useLiveData.mjs` (`saveCachedState`) — both now capture `err` and `console.debug` it so the swallow is visible during diagnosis, with the existing rationale promoted from inline comment to a fuller multi-line explanation of why each path is non-critical (#399). No runtime behavior change.

</details>

## 0.51.3 - 2026-05-23

- **Fixed:** API: `/api/h1/rebroadcast` answers with error 404 when a war does not exist. Before, it
  answered with error 500.

<details>
<summary>Technical notes</summary>

### Changes

- **`/api/h1/rebroadcast` reconstruction logic extracted to `src/db/queries/rebroadcast.mjs`; `SEASON_NOT_FOUND` sentinel becomes a named export; rebroadcast snapshots path returns `404` for missing seasons instead of `500`.** The rebroadcast route inlined ~130 LOC of `reconstructCampaignStatus` + `reconstructSnapshots` alongside the POST handler — the same DISTINCT-ON + bucket-merge logic already encapsulated in `db/queries/`, just producing a different wire shape. Moves both functions out into `src/db/queries/rebroadcast.mjs` so the route file becomes pure orchestration (147 LOC → 152 LOC handler kept; ~140 LOC of data-access removed from route layer). The `SEASON_NOT_FOUND` magic string used as `Error.cause` in `src/update/season.mjs` was previously a hand-typed literal duplicated across the throw site and the campaign-route consumer (`fetchError.cause === 'SEASON_NOT_FOUND'`); now exported as a named constant from `src/update/season.mjs` and imported by both campaign and rebroadcast routes — typos fail at `tsc --noEmit` time. **Behavior change:** the rebroadcast `get_snapshots` backfill path previously returned `500` when the requested season didn't exist on the HD1 API; now correctly returns `404`, matching the campaign route's existing behavior. Closes the `rebroadcast-getcampaign-consolidation` cluster + `rebroadcast-churn-hotspot-decoupling` strategic issue from /desloppify (issue #406).

</details>

## 0.51.2 - 2026-05-23

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- **Type-safety: Zod-inferred validator types + shared enum literal typedefs + tightened JSDoc across the event pipeline.** Adds `@typedef {z.infer<typeof Schema>} TypeName` exports to `isValidStatus.mjs` (`StatusPayload`), `isValidSeason.mjs` (`SeasonPayload`), and `isValidFormData.mjs` (`FormDataPayload`) so downstream consumers can reference the real wire-format shape instead of typing as `object`. Adds five literal-union typedefs (`EventType`, `EventStatus`, `CampaignStatus`, `MapStatus`) plus a shared `Event` shape and `EventChangeKind` union (`'event_started'|'event_won'|'event_lost'|'catch_up'`) to `src/shared/enums/events.mjs`. Tightens previously widened JSDoc on `detectChanges.mjs` (return shape now refers to the shared `Event` type instead of `event: object`), `EventToast.jsx` (both `toastLabel` and `showEventToast` now consume `Event` + `EventChangeKind`), and consolidates the duplicate `LiveStatus` typedef declaration between `useLiveData.mjs` and `LiveDataContext.mjs` — the hook is now the single source of truth and the context imports via `@typedef {import('...').LiveStatus} LiveStatus`. Pure refactor — no runtime behavior change; protects momentum on the only improving high-weight desloppify dimension (type_safety 55 → 68 → 71).

</details>

## 0.51.1 - 2026-05-23

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changes

- **Shared auth-guard helpers (`requireSession` / `requireUser` / `requireAdmin`) replace 5+ inlined session+ownership patterns across `src/db/queries/` and `src/features/`.** The auth-guard pattern (`if (!auth) → session lookup → optional ownership/role check → return uniform error envelope`) was duplicated 5 times in `api.mjs` (`getApiKeysByUserId`, `generateApiKey`, `deleteApiKey`), 2 times in `account.mjs` (`exportUserData`, `deleteUserAccount`), and reimplemented inline in `features/archives/reseedSeason.mjs` and `features/admin/actions.mjs` (`sendTestNotification`) — each with a slightly different error string for the same auth-failure condition (`'No session found'`, `'User does not match'`, `"You must be signed in to generate an API key"`, `"You don't have permission to delete this API key"`, `'Unauthorized'`, `'Forbidden'`). Extracted to a new `src/db/queries/_authGuards.mjs` module returning a `{ user, error }` discriminated-union with both keys always present (one nullable) — matching how callers were already destructuring the previous `requireAdmin` and fixing a long-standing JSDoc lie. Error strings standardize to `'Auth not configured'` / `'Not authenticated'` / `'Not authorized'` / `'Forbidden'`, which also distinguishes "no session at all" from "wrong user" in places (e.g. `deleteApiKey`) that previously collapsed both into one generic "permission" message. Closes the auth_consistency 87.5 → 80.0 strict-score regression flagged by `/desloppify`. Affected tests updated to assert the new uniform strings.

</details>

## 0.51.0 - 2026-05-23

The stats page and the archives show the worst series of lost defenses.

- **New:** The stats page lists the worst cascades of all wars. A cascade is three or more failed
  defenses in a row against one faction.
- **New:** The archives show the cascades of each war below the statistics. This list replaces the
  old worst cascade card.
- **New:** You can sort the cascades by worst or by most recent. Select a cascade on the stats page
  to open its war in the archives.

<details>
<summary>Technical notes</summary>

### Features

- **Cross-season Cascade Failures section on `/stats` plus a per-season cascade log on `/archives` (#272).** A "cascade" is a sequence of failed defends for one faction with strictly decreasing region numbers and no more than a 1-hour gap between consecutive events — the back-to-back collapses that mark a war's worst moments (e.g. season 155's Illuminate push from region 8 all the way to the homeworld). New `findAllCascades` algorithm in `seasonAnalytics.mjs` returns every qualifying cascade with min length 3, sorted by length DESC then speed (regions/hour) DESC then `endTime` DESC. A new `getCascadeLeaderboard()` cached server query pulls all failed defends in one indexed Prisma read and groups by season. On `/stats` a new `<CascadeLog>` section renders between **War Outcomes & Streaks** and **All-Time Records**, mirroring the existing `EventLog` layout (`event-log-section` → header + sort toggle → day-grouped grid) but grouped by season instead of by day. A persisted cookie (`cascade-log-sort`) tracks the user's choice between "worst first" (default) and "recent first"; an auto-generated lede sentence summarizes the dataset (`"N cascades across M wars. Worst: season X, where the FACTION pushed all the way home / swept N regions in DURATION."`). Each cascade card shows faction icon + title (`Defend cascade · N regions`), a duration pill, the start/end timestamp line, and the faction-colored region chain (`8 → 7 → 6 → … → 0`); clicking it deep-links to `/archives?season=N#cascade`. On `/archives` the same component renders below the `StatGrid`, filtered to the current season via `findAllCascades(events)` — same visual grammar, no `lede` prop. The cascade chain is the only genuinely new visual element; the existing `EventLog.css` provides the section layout via three additive classes (`.event-log-card-chain`, `.event-log-card--cascade`, `.event-log-lede`). Per-season outcome strings in group headers (`"1 cascade · Defeat"`) are deferred to a follow-up.

### Changes

- **`findWorstCascade` and the `WORST_CASCADE` stat card on `/archives` are removed.** The legacy detection helper had no time-gap awareness and accepted length-2 sequences with arbitrary spacing, so it could surface stale streaks weeks apart as "cascades". Replaced by the stricter `findAllCascades` algorithm above, with the dedicated `<CascadeLog>` panel taking over the storytelling that the lone stat card used to gesture at. The archives extras grid keeps OUTCOME, DEFENSE_RATE, ATTACK_RATE, and AVG_DIFFICULTY; the cascade story moves into its own section directly below.

</details>

## 0.50.0 - 2026-05-23

- **New:** Now and then, a heading glitches and shows a hacked message for a few seconds. The
  message depends on how many wars humanity won.
- **Better:** The old glitch effect in the archives and its button are gone. The new effect stays
  off if your device asks for less motion.

<details>
<summary>Technical notes</summary>

### Features

- **Sitewide "Ministry Interference" easter egg replaces the archives-only Cyberstan effect.** A single root-level `<MinistryProvider>` (mounted inside the existing `<LiveDataProvider>` in `layout.jsx`) drives two `setTimeout`-based schedulers across the whole app: a **rare hijack** every 2-5 minutes picks one opt-in `<Hijackable>` element at random and runs a 2.6-second `takeover → hold → restore` glitch cycle on it; a separate **ambient micro-flicker** every 15-30 seconds swaps one random character of one random element to a Cyberstan glyph for 150-300ms. Both schedulers honor `prefers-reduced-motion: reduce` (no manual toggle survives — the old `EffectsToggle` ⚡ button is gone). Tone is computed server-side from humanity's all-time war record via the existing `getCrossSeasonStats()` (React-`cache()`d, no extra DB hit): `'winning'` (≥50% completed wars won) → sardonic Resistance hackers mock the regime's victory framing; `'losing'` → an Underground pirate-radio broadcast cuts in with surveillance-state imagery aimed at the regime. On DB errors or zero completed wars `getWarTone()` returns `null` and the effect disables entirely rather than forcing a tone. Accessibility-first: during a hijack the wrapper element keeps an `sr-only` truth sibling so assistive tech always reads the real text, while the propaganda is rendered in an `aria-hidden` overlay (no visible/accessible-name divergence, no WCAG 2.5.3 risk). Banned categories (`nav`, `button`, `link`) throw in dev mode. **96 propaganda strings** across 8 pools (4 categories × 2 tones), 12-entry minimum enforced via a Vitest assertion. **v1 wrapping scope** is intentionally narrow — h1/h2 headings on the dashboard, archives header (h1 + body), archives OUTCOME card, `/stats`, `/legal`, `/docs/brandkit`, `/sign-in` — with nav/buttons/footer/stat-values deferred until layout-shift is measured. The existing `GlitchText.jsx` rendering machinery is reused unchanged; the old `useGlitchCycle`, `useCyberstanEffects`, `resistanceMessages`, `CyberstanInterference.css`, and `EffectsToggle` are deleted. The full design went through a 3-round adversarial AI debate before implementation; spec and plan archived under `docs/superpowers/specs/` and `docs/superpowers/plans/`.

</details>

## 0.49.0 - 2026-05-22

A new stats page compares all the wars of Helldivers 1.

- **New:** The new stats page shows which faction is the most dangerous, based on the win rate
  against each one.
- **New:** The stats page shows total victories and defeats, the longest streaks and a timeline with
  the result of each war.
- **New:** The stats page shows all-time records, such as the longest war and the war with the most
  events.
- **Better:** The extra cards in the archives use the full width of the page, like the cards above
  them.

<details>
<summary>Technical notes</summary>

### Features

- **New `/stats` page surfaces cross-season analytics across every Helldivers war (#394).** The other half of the Phase A split (Part 2 = #391, shipped in 0.48.0). A new top-level route reads the full 157-season history via a single `getCrossSeasonStats()` query — SQL `GROUP BY` aggregates over `h1_event` / `h1_status` / `h1_season` / `h1_statistic`, plus a per-season war-outcome derivation that reuses `getWarOutcome`'s algorithm on a slim per-season slice (final faction states + relevant events + a synthetic any-all-3-defeated snapshot flag). Three components ship: **Faction Threat Ranking** — per-faction overall HD win rates as a faction-colored horizontal bar chart, sorted ascending so the most-threatening enemy reads first; **War Outcomes & Streaks** — total wars, victories, defeats, win rate, longest win/loss streaks with season ranges, plus a wrapping per-season outcome timeline; **All-Time Records** — longest war, most events, longest avg battle, most defends/attacks won, each card attributed to the season that owns the extremum. The three telemetry charts originally listed in #178 (Friendly Fire Index, Accuracy Trend, Shots per Planet) are deferred until telemetry accumulates beyond season 157 — the query already returns telemetry fields so the charts drop in cleanly later. `HeaderNav` and `BottomNav` gain a `Stats` entry.

### Changes

- **Archives extras grid now matches the homepage hero's auto-fit layout.** `ArchiveStats` (the per-faction / per-war extras grid on `/archives`) was hard-capped at `lg:grid-cols-3`, so its 4th and subsequent cards wrapped to a new row below the hero's wider auto-fit grid — visually inconsistent with the 6-across `StatGrid` directly above it. Switched to the same `.stat-grid` class (`repeat(auto-fit, minmax(11rem, 1fr))`), and made the previously-implicit CSS dependency on `StatGrid.css` explicit. Both grids now breathe with the viewport identically; at typical desktop widths every extras card sits on one row.

</details>

## 0.48.0 - 2026-05-22

- **Better:** The archives show the same statistics cards as the homepage, with a few extra cards
  below them.
- **Better:** Old wars without combat data show "Data redacted" on the affected cards. Before, they
  showed misleading zeros.

<details>
<summary>Technical notes</summary>

### Features

- **`/archives` statistics now reuse the homepage `StatGrid`, with a Ministry of Truth redaction for pre-telemetry seasons (#391).** The archives page carried its own `ArchiveStats` (global) and `FactionStats` (per-faction) components — a parallel, partly-duplicated reimplementation of the homepage hero's per-faction `StatGrid` that had drifted from it. The archives stats section now renders the shared `StatGrid` itself for the six core cards (`HELLDIVERS_ONLINE`, `ENEMIES_KILLED`, `HELLDIVERS_LOST`, `MISSIONS_WON`, `EVENTS`, `WAR_DURATION`) — one source of truth, no drift — above a slim archives-only extras grid (`OUTCOME`, `DEFENSE_RATE`, `ATTACK_RATE`, `AVG_DIFFICULTY`, `WORST_CASCADE`; plus `HOTSPOT`, `CONQUEST`, `AVG_BATTLE` on a faction tab). `ArchiveStats` and `FactionStats` collapse into one component and the duplicated cards (`DURATION`, `KILLS`, `BATTLES`, `K/D`) are dropped. `StatGrid` gains an additive `archived` prop (default off, so the homepage is byte-for-byte unchanged): on seasons that predate combat-stat collection, the four telemetry cards render a censored `DATA REDACTED — MINISTRY OF TRUTH` treatment instead of misleading zeros. A new shared `formatRatio` formatter was extracted; built test-first throughout.

</details>

## 0.47.17 - 2026-05-22

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixes

- **Pagespeed workflow pins `lowlighter/metrics` to the `v3.34` release tag.** The workflow used `lowlighter/metrics@v4`, which has no matching release tag — `@v4` silently resolved to the action's long-running `v4` rewrite _branch_. A push to that branch removed the root `action.yml`, so runs began failing with `Can't find 'action.yml', 'action.yaml' or 'Dockerfile'`. Pinned to `@v3.34`, the latest stable release, restoring reproducible runs.

</details>

## 0.47.16 - 2026-05-21

- **New:** Point at the territory of a faction on the galaxy map to highlight its cards on the
  homepage.

<details>
<summary>Technical notes</summary>

### Features

- **Hovering a faction's map territory highlights its dashboard card(s) (#390).** Completes the bidirectional hover link from #185, which shipped the card → map direction only. Hovering anywhere in a faction's galaxy-map territory now firms up that faction's sidebar card border — `var(--color-ghost)` → `rgba(255,255,255,0.55)`, the mirror of the dim → bright lift the card → map direction gives the map's lost sectors. A faction's frontier and homeworld cards both highlight; during a Super Earth defense the attacking faction's card (filed under Super Earth) carries a `data-attacker-index` so hovering the attacker's own territory highlights it too. Implemented by extending `sectorLink.mjs` with `highlightCard`/`clearCardHighlight` — DOM class toggling on the card `<li>`s, no React state, zero re-renders — and `onMouseEnter`/`onMouseLeave` on the map's faction `<g>` groups. TDD: 6 new `cardLink` tests.

</details>

## 0.47.15 - 2026-05-21

- **Better:** When you point at a region card, the galaxy map no longer goes dim. The territory of
  that faction becomes brighter instead.

<details>
<summary>Technical notes</summary>

### Changes

- **Region card → map hover highlight is additive instead of dimming (#185).** Hovering a dashboard region card previously dimmed the whole galaxy map to `opacity: 0.25` and spared the hovered area — a three-tier _subtractive_ focus. It now leaves every sector at full opacity and instead firms up the hovered faction's see-through `.lost` sectors — their translucent ghost stroke and near-invisible fill gain opacity so the faction's full reach reads at a glance. Gold (`.captured`/`.in_progress`) strokes are left untouched so they stay gold, and the one active sector takes a heavier 3px outline. Nothing on the map dims. The highlight changes only stroke and fill — never `filter` — and its lost-sector rule never matches an active sector, so it composes cleanly with the red pulse animation. Purely a `Map.css` restyle; the `sectorLink.mjs` class-toggling logic and its 5 tests are unchanged.

</details>

## 0.47.14 - 2026-05-21

- **New:** The enemies killed card compares the last 24 hours with the 24 hours before. An arrow
  shows if the pace goes up or down.
- **Better:** Numbers from one million are shorter, for example 3.5M, so they fit on the cards.

<details>
<summary>Technical notes</summary>

### Features

- **`ENEMIES_KILLED` subtitle compares the last 24h of kills against the 24h before it.** The card's `Last 24h` subtitle previously showed only the raw kill volume with a permanently green arrow — a count, not a verdict (a cumulative counter only ever grows). It now derives two consecutive 24h volumes (`last24h = current − kills(24h ago)`, `prev24h = kills(24h ago) − kills(48h ago)`) and shows the last-24h volume with a ▲/▼/▪ arrow marking whether the killing pace rose, fell, or held versus the previous 24h — a genuine better/worse signal, matching how `HELLDIVERS_ONLINE` already reads against its rolling-average baseline. `getKills24hAgo` was renamed to `getKillsTrend` and now fetches two point-in-time snapshots (~24h and ~48h ago) instead of one; the prop is threaded through as `killsTrend`. For a season 24–48h old there is no 48h baseline to compare against, so the arrow falls back to a neutral ▪. The ▲/▼/▪ arrow rendering shared by both delta subtitles was extracted into a `deltaArrow` helper.

### Changes

- **`formatNumber` applies the `M` suffix from 1M, not 10M.** A 7-digit locale-grouped number (`3,522,088`) overflowed the dashboard stat-card subtitles; numbers ≥ 1M now collapse to `X.XM` (`3.5M`). Since this is the shared number formatter, 1M–10M values also compact on the archive stat cards, the admin overview, and event-card point totals. Numbers below 1M are unchanged (still locale-grouped).

</details>

## 0.47.13 - 2026-05-21

Region cards and the galaxy map work together, and two stat cards are clearer.

- **New:** Point at a region card on the homepage to highlight its location on the galaxy map.
- **Better:** The war duration card shows the date when the war started, or the date when the
  faction joined it.
- **Better:** The Helldivers lost card shows accidental deaths as "Martyrs", without a percentage.

<details>
<summary>Technical notes</summary>

### Features

- **Region cards highlight their location on the galaxy map on hover (#185).** Hovering a dashboard region card now lights up the matching area of the map — the hovered faction's whole territory faintly, its one active sector strongly, the rest of the map receding (a three-tier opacity focus). Implemented by toggling CSS classes directly on the map's SVG nodes (`sectorLink.mjs`) rather than through React state, so a hover costs no re-render of the card grid or the ~33 map paths. This ships the card → map direction; the reverse (map sector → card) can be layered on later by calling the same helper from the map's own hover handlers — the cards already carry `data-faction-index`/`data-sector` for it.

### Changes

- **War-duration card shows a start date.** The `WAR_DURATION` stat card's subtitle now shows the date the span began — war start on the global tab, faction introduction date on a faction tab (`DD MONTH`, UTC) — rather than a repeated humanised duration, so the value and subtitle read as a coherent pair.
- **`HELLDIVERS_LOST` teamkill subtitle relabelled "Martyrs".** The accidental-death subtitle showed the count plus its rate as a percentage of total deaths; it now shows the count with a `Martyrs` label and drops the percentage.

</details>

## 0.47.12 - 2026-05-21

- **New:** A new card on the homepage shows how long the current war lasts. For one faction, it
  shows how long that faction is in the war.

<details>
<summary>Technical notes</summary>

### Features

- **War-duration stat card on the dashboard (#386).** A 6th `WAR_DURATION` card joins the `StatGrid`: on the **global** tab it shows how long the current war has been running (`season_duration`); on a **faction** tab it shows how long that faction has been deployed — total war duration minus the span it spent `hidden` before introduction. `getCampaign` now derives a per-faction `first_seen` (the earliest non-`hidden` `h1_status` bucket) and a top-level `war_start`. The non-`hidden` filter is essential: `updateStatus` writes an `h1_status` row for all 3 factions every poll, so a pre-introduction faction carries `hidden` rows from war start — a plain `min(time)` would report day 0 for everyone. Mirrors the archives `DURATION` card; the `auto-fit` stat grid absorbs the 6th card with no layout change.

</details>

## 0.47.11 - 2026-05-21

- **Better:** The homepage statistics react faster when you select a different faction.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Stats faction-tab switch no longer blocks the interaction frame (#388).** Switching the `FactionTabs` selection fans a re-render across ~10 `react-slot-counter` instances in `StatGrid` at once; a DevTools profile measured a ~41ms synchronous block (72ms INP) — a visible hitch. `setFaction` is now wrapped in React's `startTransition`, marking the re-render non-urgent so React can yield through it rather than blocking the frame. Measured INP for a Global→Bugs switch dropped 72ms → 39ms. The odometer roll itself is unchanged. (The obvious `key`-remount approach was profiled and rejected — it was 10× worse, 722ms, from layout thrashing as ~10 slot counters re-measured glyph width on mount.)

</details>

## 0.47.10 - 2026-05-21

- **Fixed:** The event log no longer shows an empty "Today" heading on days without events.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Empty "Today" section no longer renders in the event log (#385).** `groupEventsByDay` injected a synthetic empty `{ label: 'TODAY', events: [] }` group whenever the homepage event log had no events for the current day — it rendered as a bare "TODAY" header with no cards beneath it. Removed the mechanism outright: the `includeToday` option (archives already passed `false`, and the homepage relied on the `true` default), the injection block, the `.event-log-day--no-events` className branch in `EventLog` (only ever reachable via the injected group), and its two CSS rules. A real event starting today is unaffected — it is still grouped and labelled "TODAY" by `formatDayLabel`, which is wholly independent of the removed injection (covered by a new regression test).

</details>

## 0.47.9 - 2026-05-21

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Documentation

- **`timeago.js` adoption rationale documented in code (#360).** Added a comment to `formatTimeAgo.mjs` explaining that `timeago.js` is a deliberate dependency — it replaced a hand-rolled `Intl.RelativeTimeFormat` helper that lacked edge-case handling — and why a prior "save ~4.2KB by reverting to native `Intl.RelativeTimeFormat`" suggestion was rejected, so a future desloppify pass does not re-flag it. The optional dynamic-import sub-task was not pursued: `formatTimeAgo` is a synchronous helper used by two components, and making it async to defer a ~4.2KB import would ripple through callers for a marginal gain.

</details>

## 0.47.8 - 2026-05-21

- **Better:** The homepage, the archives and the profile page show a placeholder immediately while
  they load.
- **Better:** Your browser keeps images and icons for longer, so it does not download them again on
  your next visit.

<details>
<summary>Technical notes</summary>

### Performance

- **Rebroadcast route DB queries parallelized (#351).** `reconstructCampaignStatus` ran its three season-keyed queries (`latestStatus`, `latestStats`, `activeEvents`) sequentially, and `reconstructSnapshots` ran `allStatus` + `allEvents` sequentially — all mutually independent. Wrapped each set in `Promise.all`, collapsing ~3 round-trips into 1 for the campaign path and ~2 into 1 for the snapshots path. Query invocation order is preserved, so the route's `$queryRaw` DISTINCT-ON results still map identically.
- **`FactionHealthChart` is now lazy-loaded (#352).** The archives conquest-progress chart statically imported 10 recharts components (~50 KB gzipped) into the `/archives` initial bundle, even though it only renders once a season has snapshot data. New `FactionHealthChartLoader.jsx` wraps it in `next/dynamic` (`ssr: false`) — mirroring the existing `ProgressExplainerLoader` pattern — and `ArchivesClient` imports the loader. recharts now ships in an on-demand chunk.
- **Update route push-notify uses `after()` (#353).** The `/api/h1/update` route fired `checkAndNotify()` as a `.catch()`-guarded fire-and-forget — the one API route not already using `after()`. Switched to `after()` plus the `tryCatch` wrapper so the event-transition check and push delivery are tied to the request lifecycle (proper resource cleanup and error reporting), consistent with `/api/h1/campaign` and `/api/h1/rebroadcast`.
- **Live-data localStorage cache key is versioned (#354).** `useLiveData`'s cache key `hd1-live-cache` had no version suffix, so a future change to the `/api/h1/live` payload shape could let a stale cached entry seed the UI on first paint before the first poll. Renamed to `hd1-live-cache-v1`; bump the suffix on any payload-shape change and old entries are abandoned untouched. Cross-references in the legal page's localStorage table and the notifications flow diagram were updated to match.
- **Event-log day groups skip off-screen layout (#355).** Added `content-visibility: auto` + `contain-intrinsic-size: auto 320px` to `.event-log-day`, so day groups below the fold skip layout/paint until scrolled near — a long season can render 30+ groups. Deliberately scoped to the default `grid` layout via `:not(.event-log-days--stack)` and excluded from the archives `--stack` layout: `useScrollEvent` reads every card's `getBoundingClientRect` and early-breaks on DOM order, and `content-visibility` would collapse off-screen cards to zero-rects and break that scan.
- **Sentry transaction sampling reduced in production (#356).** `tracesSampleRate` was a flat `1.0` (100% of transactions traced). It is now `0.1` in production / `1.0` in dev & preview — trimming per-navigation and per-request SDK overhead for real users while keeping full local traces.
- **`loading.jsx` skeletons added to high-traffic routes (#358).** No route had a `loading.jsx`, so client-side navigation showed a frozen page while the server component streamed. Added a shared `PageSkeleton` component and `loading.jsx` for `/` (campaign + 24h aggregations), `/archives` (campaign + on-demand season backfill) and `/profile` (auth + DB queries). Next.js wraps each in a `<Suspense>` boundary, giving instant navigation feedback and enabling streaming.
- **Static asset cache headers bumped to 1-year immutable (#359).** `/icons`, `/images` and `/svgs` served `Cache-Control: public, max-age=604800` (7 days). These files never change without a redeploy, so they now use `max-age=31536000, immutable` — matching `/fonts` — eliminating repeat downloads on return visits.

</details>

## 0.47.7 - 2026-05-21

Event cards are easier to read, also with a screen reader.

- **Better:** Event cards show with an arrow and a color if an attack or defense is ahead, behind or
  on track.
- **Fixed:** The number and the word next to it no longer run together on event cards.
- **Fixed:** Screen readers announce what each progress bar is for.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Pace indicator adopts the ▲/▼/▪ glyph pattern (#357).** The event pace label ("175,259 behind") routed a single mixed number-plus-word string through `AnimatedStat` → `react-slot-counter`, which slots every character individually and visually compressed the space between the number and the status word into "175,259behind". `evaluateProgress` no longer returns a presentation `label` string — it returns pure data (`status`, `delta`, rates), and a new `PaceIndicator` component in `EventCard` renders a colour-coded ▲ (ahead, green) / ▼ (behind, red) / ▪ (on_track) glyph as a separate inline-flex sibling of the slotted number. Because the glyph and the digits are now distinct flex children, the slot counter only ever animates digits and the gap can no longer collapse. This also aligns the pace display with the existing `StatGrid` delta-subtitle pattern. The `label` field was consumed only by `EventCard`; the OpenGraph image route reads `pace.status`, which is unchanged.
- **Progress bars now expose an accessible name (#361).** A Lighthouse accessibility audit flagged the `role="progressbar"` bars in `EventCard` and `DefeatedCard` for having no accessible name, leaving screen-reader users with an unlabelled control. Added `aria-label` to both — `"{region} {action} progress"` (e.g. "Super Earth defending progress") for `EventCard` and `"{faction} defeat progress"` for `DefeatedCard` — alongside the existing `aria-valuenow`/`aria-valuemin`/`aria-valuemax`.

</details>

## 0.47.6 - 2026-05-21

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **TypeScript strict mode enabled, plus two JSDoc lint rules turned on.** Flipped `jsconfig.json` from `"strict": false` (with an explicit `"noImplicitAny": false`) to `"strict": true`. Because `npm run typecheck` has long been a mandatory merge gate running with `checkJs: true`, the codebase was already strict-clean — `tsc --noEmit` reports zero errors under all seven strict sub-flags (verified with both `strictNullChecks` alone and full `strict` via `--showConfig`). No type-checker fixes were needed; this just stops leaving `strictNullChecks` and friends switched off. Separately enabled `jsdoc/require-param-description` and `jsdoc/reject-any-type` in `eslint.config.mjs` (both previously explicitly `off`). The first surfaced 30 `@param` tags that had a type but no prose description across 21 files — all filled in. The second surfaced 5 `@param {*}` (`any`) annotations in `src/db/queries/account.mjs`, `src/db/queries/api.mjs`, and `src/shared/utils/api/responses.mjs`; each was a genuine "could be anything" boundary (an unused server-action `prevState` arg, the `error`/`data` response payloads) and was retyped `{unknown}` — type-safe, forces narrowing at any use site, and needed no `eslint-disable`. `npm run lint` remains at zero warnings.

</details>

## 0.47.5 - 2026-05-21

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **CLAUDE.md milestone-status note de-staled.** The Task Tracking section claimed "Phases 4, 7, and 11 are closed" and capped the phase range at 11 — all three points were stale: Phase 11 is open with 10 issues, milestones now run to Phase 13, and every phase 0–8 is closed. Replaced the enumerated, snapshot-style claim with a range note that points readers at the GitHub milestones list as the source of truth, so it stops rotting on every milestone change. Docs-only; no code or behavior change.

</details>

## 0.47.4 - 2026-05-19

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **`postcss` pinned to `^8.5.10` via `package.json#overrides`** to remediate the GHSA-qx2v-qp2m-jg93 / CVE-2026-41305 advisory (PostCSS XSS via unescaped `</style>` in stringified CSS output, < 8.5.10). The vulnerable copy came in transitively via `next@16.2.6 → postcss@8.4.31`; Tailwind 4's own `@tailwindcss/postcss` dependency already pulled `postcss@8.5.14`, proving the 8.5.x line works in our build pipeline. Real-world exploit risk for this app is essentially zero (the vuln requires processing **user-submitted CSS** through PostCSS's stringifier and embedding the output in an HTML `<style>` tag — we author all our own CSS via Tailwind utilities and design tokens), but the override is a one-line hygiene fix that drops us from 1 moderate dependabot alert to 0. After install all three postcss consumers (Tailwind, Next, Vite) dedupe onto `8.5.15`. Verified end-to-end with the local `docker compose -f docker-compose.ci.yml up --build` stack.

</details>

## 0.47.3 - 2026-05-19

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Bug fixes

- **Second migrate-container crash from the v0.46.4 validator-protocol cleanup.** The v0.46.4 "Validator protocol unified to raw-schema exports" change turned `isValidSeason` from `(data) => rootSchema.safeParse(data)` (callable wrapper) into a raw Zod schema (`export const isValidSeason = rootSchema`). The CHANGELOG noted that callers in `src/update/season.mjs` and `src/update/status.mjs` plus tests were updated — but the `prisma/seed/seed.mjs:51` caller was missed. With v0.47.0 in production, the migrate container ran the seed and crashed with `TypeError: isValidSeason is not a function`. v0.47.1 fixed the prior `@/shared` import error in the same file but only verified the file LOADED under raw Node, not that downstream callers EXECUTED — so this latent bug surfaced only on the next docker-compose-up. Fix: changed the single seed call to `isValidSeason.safeParse(seasonData)` to match every other caller in the codebase. Verified end-to-end with a full local `docker compose -f docker-compose.ci.yml up --build` run that brought the stack to healthy (the exact verification step the v0.47.1 hotfix should have done).

</details>

## 0.47.2 - 2026-05-18

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **Docker smoke CI for main PRs.** New `.github/workflows/main-pr-docker-smoke.yml` (scoped to `pull_request: branches: [main]` only) brings up the full production-shaped stack — postgres + migrate + helldiversbot, all built from the working-tree Dockerfiles — and asserts both that migrate exits 0 and that the app's `/api/healthcheck` returns a sensible payload. Backed by a new `docker-compose.ci.yml` (standalone, not an override) that swaps `image: ghcr.io/...` for `build:` and replaces `env_file: .env.development` with inline `environment:` blocks so CI can inject stub credentials. Closes the gap exposed by the v0.47.1 hotfix, where `npm run lint`/`typecheck`/`test:unit`/`build` all passed locally while the production migrate container crashed on a jsconfig-alias import (`@/shared/...`) that only fails under raw Node. The compose file is also usable locally — `docker compose -f docker-compose.ci.yml up --build` reproduces the exact CI check before pushing. Cold-cache cost is ~7 minutes per main PR; no GHA build cache configured yet (revisit if it becomes painful).

</details>

## 0.47.1 - 2026-05-18

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Bug fixes

- **Migrate container crashed at seed step on `@/shared` import.** The v0.46.x "enum migration" replaced inline string enums in `src/validators/isValidSeason.mjs` and `isValidStatus.mjs` with `import { CAMPAIGN_STATUS, EVENT_STATUS } from '@/shared/enums/events.mjs'`. The `@/*` alias is a `jsconfig.json` construct honored by Next.js and Vitest but not by raw Node — so `npm run build` and `npm run test:unit` passed locally while the production migrate container (which runs `node --experimental-strip-types prisma/seed/seed.mjs` after `prisma migrate deploy`) crashed with `ERR_MODULE_NOT_FOUND: Cannot find package '@/shared' imported from /app/src/validators/isValidSeason.mjs`. Fix: switched both validator imports to relative paths (`../shared/enums/events.mjs`), added a clarifying comment on the seed-loaded file documenting the constraint, and updated `Dockerfile.migrate` to also `COPY src/shared/enums/events.mjs` alongside the validator (the enums module has no further imports, so the copy chain terminates there).

</details>

## 0.47.0 - 2026-05-18

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Features

- **GlitchTip / Sentry observability wired up across the app.** The Sentry SDK was initialised but most error sources never reached GlitchTip in practice: every `errorResponse(5xx, ...)` was a `console.error` followed by a generic 500, error boundaries discarded the error param while telling users _"this incident has been logged"_, server-side init was gated to `NODE_ENV === 'production'` so localhost was dark, staging and production both tagged as `environment: 'production'`, and `GLITCHTIP_HEARTBEAT_URL` was documented but never read. Fixed end-to-end:
    - New `src/shared/utils/observability.mjs` `reportError(error, context)` helper, no-op-safe on falsy errors, accepts `{ level, ...extra }` so the closing-pass non-fatal error path lands at warning level.
    - Wired at every API-route 5xx path with `{ route, stage }` context — `/api/h1/update` (status / season / closing-pass / push-notify), `/api/h1/live`, `/api/h1/campaign`, `/api/h1/rebroadcast`, `/api/notifications/subscribe`, `/api/healthcheck`, `/api/umami`. Explicit skips: `/api/glitchtip` (would self-loop when GlitchTip is the failing upstream) and `/api/auth/[...all]` (BetterAuth owns its own errors).
    - Wired at every React error boundary (`error.jsx`, `global-error.jsx`, `archives/error.jsx`, `ComponentErrorBoundary`) with a `boundary` tag — the class component also passes React's `componentStack` for attribution.
    - Server-side Sentry init switched from `NODE_ENV === 'production'` to `SENTRY_DSN`-presence gating, so localhost reports too when `SENTRY_DSN` is set in `.env.development`.
    - `environment` tag now derived from `NEXT_PUBLIC_DEPLOY_ENV` → `DEPLOY_ENV` → `NODE_ENV`. CI passes `staging` and `production` as Docker build-args (`staging.docker.yml`, `release.docker.yml`); both the builder and runner stages of `Dockerfile.app` plumb it through so the value is inlined into the client bundle _and_ available to the server process at runtime. GlitchTip now distinguishes all three environments.
    - Worker `public/workers/cronLogic.js` POSTs to `GLITCHTIP_HEARTBEAT_URL` after each `response.ok` poll — fire-and-forget, swallows failures, gives GlitchTip's uptime monitor a signal that flips red on sustained 5xx, DB outage, or worker crash. 4 new tests under `cron.test.mjs`.
    - `docs/infrastructure/page.mdx` Section 4 brought into agreement with the code: removed the false claim that error boundaries auto-capture (they didn't, until this change), removed the CSP `report-uri` paragraph (`src/proxy.js` doesn't exist), removed the misleading _"Behavior note on `NODE_ENV=staging`"_ subsection (CI never actually passed `NODE_ENV=staging`), added the new environment-tag derivation chain and worker heartbeat docs.

    Refs [#373](https://github.com/elfensky/helldivers.bot/issues/373).

- **`tryCatch` wrapper auto-captures caught errors at warning level.** Builds on the `reportError` helper from the prior entry: every Promise rejection routed through `src/shared/utils/tryCatch.mjs` — the project's canonical error-handling pattern, used at ~30+ call sites — is now reported to GlitchTip with `source: 'tryCatch'` and `level: 'warning'`. Severity tagging is load-bearing: Sentry's stack-trace fingerprint groups these with the explicit `reportError(...)` calls at 5xx sites into one issue per error, but the warning level keeps caught-and-recovered errors visually distinct from user-visible failures in the GlitchTip inbox. 4 new tests under `tryCatch.test.mjs` mock the helper and assert the call shape, the no-call-on-resolve invariant, and that the return-tuple semantics are unchanged. Closes [#372](https://github.com/elfensky/helldivers.bot/issues/372).

- **Service worker push and notificationclick handlers report errors via a client bridge.** The SW context can't import the Sentry browser SDK (separate worker context, no DOM), so failures inside `src/sw.js` previously surfaced only in `chrome://serviceworker-internals`. Both handlers are now wrapped: synchronous throws and promise rejections from `showNotification` / `clients.matchAll` postMessage a structured `{ type: 'sw-error', error: { message, name, stack }, context }` payload to all controlled clients. A new `src/shared/utils/swErrorBridge.mjs` (`handleSwErrorMessage` + `registerSwErrorBridge`) listens on `navigator.serviceWorker` from `instrumentation-client.js`, reconstructs the Error, and calls `reportError(err, { source: 'sw', ...context })`. When no client is open (push received with all tabs closed), the SW falls back to `console.error` — the only path left, since there's no SDK to invoke. Original handler behavior preserved: errors are re-thrown after the postMessage, so the SW event loop still sees the rejection. 5 new tests under `swErrorBridge.test.mjs` cover the message reconstruction, type guard, malformed-event tolerance, and the missing-fields fallback. Closes [#371](https://github.com/elfensky/helldivers.bot/issues/371).

</details>

## 0.46.4 - 2026-05-17

- **Better:** API: `/api/h1/live` returns its data in the same standard format as the other
  addresses.

<details>
<summary>Technical notes</summary>

### Chores

- **Uniform `warnings[]` return shape on the update orchestrators.** `updateStatus` previously `console.error`'d non-fatal `upsertEventProgress` failures and `updateSeason` did the same for per-snapshot `upsertStatus` failures — silent for the caller. Both now collect non-fatal errors into a `warnings: [{ stage, message }]` array on the return value. `/api/h1/update/route.js` logs them with a `[update] warning:` prefix for operator visibility and returns them in the response body so clients have signal too. The `update/season.test` "logs but does not throw" test updated to assert on `result.warnings[]`.

- **`/api/notifications/subscribe` enforces same-origin + per-IP rate limit.** The POST and DELETE handlers previously accepted any caller — no auth, no rate limit, no ownership binding. Added a same-origin Origin/Host header check (rejects with 403 when the Origin header is missing or points anywhere except the app's own host) and a per-IP token bucket (20 requests per 60s, rejects with 429 thereafter). The IP comes from `X-Forwarded-For` or `X-Real-IP` (Cloudflare/proxy) with an `anonymous` fallback. Full session binding still pending — needs a `push_subscription.user_id` schema migration; deferred to a follow-up.

- **`validateApiKey` no longer collides with the `tryCatch` tuple shape.** `validateApiKey()` returned `{ data, error: string }` where every other helper in the codebase returns `{ data, error: Error | null }`. A destructuring caller using the project's `tryCatch` convention would silently treat the `API_KEY_ERROR` enum string as a thrown error. Renamed the field to `code` so the type difference is explicit; updated `src/app/api/h1/rebroadcast/route.js` to destructure `{ code: keyCode }` and the unit + route tests to match. Added a JSDoc note on the helper documenting why the shape differs.

- **Small-mechanical-wins bundle.** Eight low-risk cleanups grouped into one diff to amortise PR cost:
    - **CLAUDE.md path drift fixed.** The four `src/utils/{tryCatch,responses,time,computeMapState}.mjs` citations now point at the real `src/shared/utils/...` locations; the map-state line also mentions the new `computeLiveMapState` helper.
    - **`diagram.mjs` moved next to its consumers.** The flow/diagram helper had 10/10 importers in `src/app/docs/*` but lived under `src/shared/utils/`. Moved to `src/app/docs/_diagram.mjs` (underscore prefix matches the docs subdir convention for non-route files) and updated all 10 importers + the unit test. The empty `src/shared/utils/diagram.mjs` is gone.
    - **`umami.mjs` uses `tryCatch` and a clear log.** The `sendUmamiEvent` helper previously chained `.then().catch()` and logged `Error:` with no context. Now uses `tryCatch` and logs `[umami] sendUmamiEvent failed: <message>`. Inlined the production hostname (`helldivers.bot`) and removed the dead `getHostname()` switch — the function early-returns in non-production, so the dev/staging branches were never reachable.
    - **`reloadGuard.mjs` flattened.** The two stacked conditionals around localStorage parsing collapsed into a single `prevAttempts` decision: parse → bail-if-too-many → write fresh state → reload. Semantics unchanged; one fewer write site to reason about.
    - **`responses.mjs` numeric range check.** Replaced `String(code).startsWith('1' | '2' | '3')` with `code < 400 || code > 599` (and the success equivalent). Reads as the actual intent.
    - **Scaffolding comments removed.** Dropped the `//0. initialize`, `//1. validate`, ... step-prefix comments from `/api/h1/campaign` and `/api/h1/rebroadcast` — they were a bullet-pointed outline of code that no longer needed it.
    - **`seed.mjs` indirection dropped.** `let files; ...; files = data;` collapsed into a single destructure `const { data: files, error } = ...`.
    - **`initializeEnvironmentVariables` kept `async` deliberately.** Observed as `async-without-await`, but dropping it would convert internal sync throws into unhandled exceptions at the call site, forcing a raw try/catch (banned by CLAUDE.md). Added a comment documenting why the keyword is load-bearing for error semantics.

- **`computeLiveMapState` helper protects the active-events invariant.** The pattern `events.filter(status === ACTIVE) → computeMapState(status, ...)` was duplicated across `src/app/layout.jsx`, `src/app/api/h1/live/route.js`, and `src/app/opengraph-image.jsx`. Encapsulated into `computeLiveMapState(data)` in `src/shared/utils/game/computeMapState.mjs` — call sites can no longer accidentally pass completed events. The existing JSDoc warning on `computeMapState` about live-view filtering is now load-bearing in only one place.
- **`X-Worker-Startup` header is a named constant.** Both ends of the worker → `/api/h1/update` contract previously used a magic string. Now `public/workers/cronLogic.js` exports `WORKER_STARTUP_HEADER` and `src/app/api/h1/update/route.js` exports the same name; a new cross-module test (`src/__tests__/unit/workers/cron.test.mjs`) asserts the two stay in sync case-insensitively.

- **`/api/h1/live` returns the standard success envelope.** Previously the live polling route bypassed `successResponse` and returned a bare `{ data, mapState, appVersion }` body with raw `Cache-Control: no-store`. Now wraps the payload in the standard `{ time, code, message, data }` envelope and passes `Cache-Control: no-store` through a new `headers` option on `successResponse`. `useLiveData` reads from `envelope.data` instead of the top level. The OpenAPI schema for the route was updated to document the wrapped shape. The five ad-hoc `{ time, error_code, error_message }` schemas in the rebroadcast registry entry were replaced with the shared `ErrorResponseSchema`.

- **`db/queries/` upsert exports normalised.** Dropped the redundant `query` prefix on the 5 upsert exports — the directory name already says "queries", so `queryUpsertSeason` / `Status` / `Statistic` / `Event` / `EventProgress` are now `upsertSeason` / `upsertStatus` / etc. All ~15 import sites and 5 test files updated. Tied into the same edit: `upsertEventProgress` now takes `(season, type, event, pollTime)` matching the sibling `upsertEvent(season, type, event)` shape, and the cross-season `if (event.season !== season) return { skipped }` guard moved into the function (out of the call sites in `update/status.mjs`) so all event upserts share one guard pattern.

- **Type-safety JSDoc tightening.** Replaced `string` widenings with literal-union typedefs across the live-data and event surfaces. `useLiveData` and `useLiveDataContext` now expose a `LiveStatus = 'polling'|'live'|'offline'` typedef instead of a bare string, and the `data`/`mapState`/`prevData` return fields are explicitly `object | null`. `detectChanges` returns `kind: 'event_started'|'event_won'|'event_lost'` instead of `kind: string`, and `prevEvents` is documented as nullable. `upsertEventProgress` and `upsertEvent` now type their `type` parameter as `'attack' | 'defend'`. `EventToast`'s `event` typedef was corrected from `id: string|number` to `event_id: number` to match what `showEventToast` and `toastLabel` actually read.

- **Validator protocol unified to raw-schema exports.** `src/validators/isValidStatus.mjs` and `src/validators/isValidSeason.mjs` previously exported `(data) => rootSchema.safeParse(data)` wrapper functions while the other three validators (`isValidContentType.mjs`, `isValidFormData.mjs`, `isValidNumber.mjs`) exported raw Zod schemas. Both wrappers replaced with raw-schema exports so all five validators share one invocation convention: `schema.safeParse(data)`. Callers in `src/update/status.mjs` and `src/update/season.mjs` plus the corresponding unit tests and mocks updated to call `.safeParse()` explicitly.

- **Legacy-wording cleanup.** Replaced "legacy" wording that actually described the public HD1 wire format / public getCampaign shape. `src/db/queries/getCampaign.mjs` JSDoc now says "public getCampaign shape" instead of "legacy getCampaign output"; `src/app/api/h1/rebroadcast/route.js` calls the format "HD1 wire format" not "legacy wire format"; `src/features/admin/actions.mjs` reworded the random-id fallback comment to describe the actual default behavior. Matching test comments in `src/__tests__/unit/queries/getCampaign.test.mjs` updated to "public-shape". Genuine deprecated-format usages (Prisma client migration, Playwright output dir, dismissedEvents storage migrators) left untouched.

### Bug fixes

- **`LiveToasts` catch-up branch was unreachable.** `getDismissedEvents()` returns `Record<string, {status, ts}>` but the catch-up loop was comparing that whole object to `event.status` (and to `EVENT_STATUS.ACTIVE`), so both branches always evaluated `false` — fully-suppressed events and the "dismissed at active → now transitioned" path never fired. The unit test masked it by mocking the legacy string shape (`{1: 'active'}`) that production never produces. Fixed by reading `dismissed[id]?.status` once per iteration and comparing the string against the string. Test mocks updated to `{status, ts}` so future regressions surface.

</details>

## 0.46.3 - 2026-05-17

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **Soft CDN cache header on HTML page routes** — `next.config.mjs` now emits `Cache-Control: public, s-maxage=30, stale-while-revalidate=60` for all non-API, non-asset paths so a shared cache (e.g. Cloudflare) can collapse concurrent visitors into one origin render per 30s window, and serve the stale copy for another 60s while it refetches. `s-maxage` targets shared caches only, so browsers still revalidate normally and `useLiveData` keeps polling `/api/h1/live` for fresh game state. The source pattern uses a negative lookahead to exclude `/api/*` (preserves `no-store` on live data), `/_next/*` (content-hashed), the asset directories that already have `immutable` long-TTL headers, `/sw.js`, `/workers/*`, and `/profile/*` (per-user content that must not be shared). Note: Cloudflare ignores `s-maxage` on HTML by default — a Cache Rule with "Respect existing headers" is required for this to take effect at the edge.

</details>

## 0.46.2 - 2026-05-16

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **GitHub Actions pin format switched from SHA → semver tag** across all six workflows (`ci.yml`, `codeql.yml`, `dependency-review.yml`, `metrics.yml`, `release.docker.yml`, `staging.docker.yml`). Bumped each action to its latest released tag at the same time: `actions/checkout@v6.0.2`, `actions/setup-node@v6.4.0`, `github/codeql-action/*@v4.35.5`, `docker/setup-buildx-action@v4.0.0`, `docker/login-action@v4.1.0`, `docker/build-push-action@v7.1.0`, `dorny/paths-filter@v4.0.1`, `lowlighter/metrics@v3.34`. `actions/dependency-review-action@v5.0.0` and `snok/container-retention-policy@v3.0.1` were already current — only the pin format changed. Dependabot's `github-actions` ecosystem will now bump these in-place without needing SHA resolution.

</details>

## 0.46.1 - 2026-05-16

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **desloppify cleanup pass** — knocked out 9 trivial review issues across the codebase:
    - `getCampaign.mjs` JSDoc now documents `season_duration` in the return shape.
    - `eventFilters.mjs` JSDoc trimmed: removed English description lines that just restated the function names, kept `@param`/`@returns` for type info.
    - `glitchtip/route.js`: `SENTRY_DSN` is read inside the `POST` handler (was module-scope const), `parseDsn()` no longer wrapped in `Promise.resolve().then()` (uses local try/catch since the project `tryCatch` is async-only), `OPTIONS` handler added to match the `methodNotAllowed` convention used by all sibling routes.
    - `season.mjs`: raw `ZodError` throw wrapped in `Error` with `cause` to match `status.mjs` pattern; `getSeasonFromSnapshot()` no longer wrapped in `Promise.resolve()` (uses local try/catch since the function is synchronous-throwing); `updateSeason` return shape now includes `time` to match `updateStatus`.
    - Validators (`isValidStatus.mjs`, `isValidSeason.mjs`): `z.enum` derived from `CAMPAIGN_STATUS` and `EVENT_STATUS` constants instead of inline string arrays.
    - `admin.mjs` Zod schema: `newRole` now uses `z.enum(Object.values(ROLE))`.
    - `auth.js`: BetterAuth `role` field `defaultValue` now uses `ROLE.USER`.
    - `getEventRegionLabel.mjs`, `computeMapState.mjs`, `FactionHealthChart.jsx`: raw `'defend'` / `''` / `'hidden'` / `'defeated'` strings replaced with `EVENT_TYPE.DEFEND` / `MAP_STATUS.IDLE` / `CAMPAIGN_STATUS.*` constants.

- **Deleted single-consumer `formdata.mjs` wrapper** — `formDataToObject` was a one-liner used by exactly one caller. Inlined `Object.fromEntries(formData.entries())` at the call site (`rebroadcast/route.js`) and removed the module + test + docs entries.

- **Moved vestigial `features/docs/` module** — `overviewConfig.mjs` and `overviewDefinition.mjs` relocated to `src/app/docs/` next to their only consumer (`page.mdx`); imports rewritten to relative paths; empty `features/docs/` directory removed.

- **Added `computeMapStateAtEvent` test coverage** — 7 cases covering hidden-state fallback for empty/null inputs, nearest-snapshot selection by time delta, snapshot fallback when none precedes the event, gap-event replay between snapshot and selected time, active-event overlay, and the `campaign.points_max` fallback path.

</details>

## 0.46.0 - 2026-05-17

- **Fixed:** An open page reloads itself after an update of the site. Before, the page could crash.

<details>
<summary>Technical notes</summary>

### Features

- **Stale version auto-reload** — three-layer detection prevents `ChunkLoadError` crashes after deployments: (1) Next.js `deploymentId` triggers hard navigation on version skew, (2) `appVersion` field in `/api/h1/live` enables poll-based detection within ~10s, (3) global `unhandledrejection` handler catches chunk/module load failures across all browsers including Safari. Shared `guardedReload()` utility uses localStorage circuit breaker (30s TTL, max 3 attempts) to prevent infinite reload loops.

### Fixes

- **`ApiForm.jsx` Rules of Hooks violation** — `useActionState`/`useState` were called after an early `return` on `!userId` in `GenerateApiKeyForm` and `DeleteApiKeyForm`. Moved hooks above the guard so React's hook call order stays consistent across renders.
- **`UserSection.jsx` exhaustive-deps** — `useEffect` accessed `session.user.image`/`.email` directly while depending on optional-chained property paths; extracted `const user = session?.user` and depend on the whole user object.
- **`DebugTools.jsx` exhaustive-deps** — `handleTestPush` `useCallback` referenced `buildOrUpdatePushEvent` but had `[]` deps; added the dependency (the callee itself has stable `[]` deps so no re-render cascade).

### Chores

- **ESLint v9 flat config + tsc checkJs** — `npm run lint` now gates Prettier formatting, JSDoc validity, React Hooks rules, React Compiler hints, and Next.js core-web-vitals rules through a single command. `npm run typecheck` runs `tsc --noEmit` against an expanded `jsconfig.json` with `checkJs: true`, validating JSDoc annotations across the project without converting any files to TypeScript. CI runs both before tests/build. CLAUDE.md verification rule updated to require all four (`lint`, `typecheck`, `test:unit`, `build`).
- **`<img>` → `next/image`** in 6 spots (faction icons in `DefeatedCard`, `EventCard`, `EventToast`, `EventLogCard`, `FactionTabs`; backstab icon in `StatGrid`). All had explicit width/height; converted to satisfy `@next/next/no-img-element`.
- **`console.log` → `console.info`** in worker lifecycle (`initializeWorker.mjs`), season-transition closing pass (`/api/h1/update`), and push-notification cleanup messages.
- **Dead `start = performance.now()` declarations** removed from `getCampaign.mjs` and `initializeWorker.mjs` (leftover timing scaffold with no `performanceTime(start)` callers).
- **Unused destructures** in `admin.mjs` simplified — `{ user, error: authError } = await requireAdmin()` shortened to `{ error: authError }` in paths where `user` was never read.

</details>

## 0.45.2 - 2026-05-14

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **Test script reorganization** — `test:e2e` renamed to `test:smoke` for accuracy; `test` now runs unit tests only; added `test:all` for running both unit and smoke tests.
- **Agent skills reference docs** — added `.agents/skills/` reference documentation for React, Next.js, Prisma, Vitest, Zod, Tailwind, and more.
- **Desloppify skill** — added `.opencode/skills/desloppify/SKILL.md` codebase health scanner definition.
- **`formatTimeAgo` simplification** — removed try/catch fallback wrapper; `timeago.js` `format()` is called directly.

### Tests

- **ArchiveComponentsIntegration tests** — added integration tests for archive page components.
- **Async test stabilization** — inlined archive seed data, fixed `act()` usage and suppressed spurious log noise.
- **LastUpdated test timing fix** — adjusted test timing to account for `timeago.js` formatting behavior.

</details>

## 0.45.1 - 2026-05-13

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Features

- **Healthcheck probes database** — `/api/healthcheck` now runs `SELECT 1` via Prisma and returns 503 when the database is unreachable, instead of a hardcoded `{ alive: true }`.

### Fixes

- **Dependency security** — bumped hono override to >=4.12.18 (5 CVEs).
- **Docker migrate image** — added missing `zod` + `isValidSeason.mjs` deps for seed script validation; switched CMD to JSON exec form for proper signal handling.
- **`useLiveData` dead code removal** — removed `navigator.onLine` check in `connect()` that was immediately overwritten by `poll()`.
- **`useTrack` partial-umami guard** — guard now checks `typeof window.umami?.track === 'function'` so ad-blocker stubs (`window.umami = {}`) no-op instead of throwing.
- **`vitest.setup.mjs` `after()` mock** — stopped auto-invoking callbacks synchronously. Now records calls without executing, exposing response-timing bugs that were previously hidden.
- **Dismissed-toast-events garbage collection** — entries now carry timestamps and are capped at 200. Oldest entries are pruned on write. Migrates legacy formats (arrays, plain strings) on read.

### Chores

- **Hardened app runtime** — production runner stage switched from `node:24-alpine` to `cgr.dev/chainguard/node:latest` (Chainguard Wolfi-based, near-zero CVEs). Build stages remain Alpine. Removed tini (Next.js standalone handles SIGTERM natively). Healthcheck switched from wget to Node.js `fetch()` for shell-less compatibility.
- **CI deduplication** — added concurrency groups to prevent redundant CI and CodeQL workflow runs; renamed Build Staging workflow to Build Develop.

</details>

## 0.45.0 - 2026-05-13

The homepage statistics show more totals, and the numbers move when they change.

- **New:** The global statistics show the missions won. The card also shows the total number of
  missions.
- **New:** The events card shows the total number of events below the wins and losses.
- **New:** The digits of the homepage statistics roll when a value changes.
- **Better:** Numbers below ten million show all their digits, for example 5,000,000.

<details>
<summary>Technical notes</summary>

### Features

- **Global MISSIONS_WON card** — the global stats view now shows a `MISSIONS_WON` card (sum of `successful_missions` across factions), matching the per-faction view. Both global and per-faction cards display a "N TOTAL" subtitle showing total missions attempted.
- **Event total subtitle** — the `EVENTS` W : L scoreline card now shows a "N TOTAL" subtitle with the combined win + loss count, in both global and per-faction views.
- **Animated stat counter** — live stat values on the homepage use a slot-counter animation (`AnimatedStat` component via `react-slot-counter`) that rolls digits when values change. Sandbox page at `/sandbox/slot-counter` for development.

### Fixes

- **formatNumber M threshold raised to 10M** — compact "M" suffix now kicks in at 10,000,000 instead of 1,000,000. Values between 1M and 9.99M display with full locale grouping (e.g. `5,000,000`) so users see precise numbers in the range most relevant to Helldivers stats.

### Chores

- **Supply chain quarantine** — new `npm run update:safe` script uses `npx npm-check-updates --cooldown 7d` to only bump to package versions published at least 7 days ago, giving the community time to detect compromised releases.
- **Dependency bumps** — all npm dependencies updated to latest versions.

</details>

## 0.44.1 - 2026-05-13

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### CI & dev tooling

- **CodeQL now runs on pull requests** — `Analyze (javascript-typescript)` is a required status check on `main`'s branch protection, but the workflow only triggered on `push` to `main`/`develop`. PRs that needed it to merge were permanently `BLOCKED`. Added `pull_request: { branches: [main, develop] }` to `.github/workflows/codeql.yml` so the required check actually fires on PR heads.
- **GitGuardian secret scanning excludes test fixtures** — synthetic VAPID-shaped keys, push subscription endpoints, and JWT-shaped tokens in `src/__tests__/**`, `**/*.test.{js,jsx,mjs,ts,tsx}`, `**/*.spec.{js,jsx,mjs,ts,tsx}`, `**/__fixtures__/**`, and `**/__mocks__/**` are now excluded from secret scanning via `.gitguardian.yaml`. These fixtures are designed to look real so the code-under-test exercises the same validation paths it would in production, but they're random/hand-crafted and not valid anywhere.
- **VAPID test fixtures use obvious placeholder strings** — `notifications-subscribe.test.mjs` previously used an 87-char base64url-shaped `p256dh` that was indistinguishable in shape from a real VAPID public key (GitGuardian flagged it). Replaced both keys with `TEST_*_PLACEHOLDER` strings that still satisfy the Zod regex + length constraints. Suite still 1244/1244.

</details>

## 0.44.0 - 2026-04-18

The homepage shows more statistics and opens with your own choices.

- **New:** The players online card compares the current number with the average of the last 24
  hours.
- **Better:** Your selected faction, region view and event log order appear immediately. Before, the
  page showed the default choices for a moment.
- **Better:** The heading above the region cards shows the number of the current war. The event log
  follows directly below the statistics.
- **Fixed:** The statistics of each faction include the enemies killed. Before, only the global
  statistics showed them.

<details>
<summary>Technical notes</summary>

### Features

- **Cookie-backed user preferences** — faction selector, regions view toggle, and event log sort now persist via cookies instead of localStorage. Server components read them via `next/headers.cookies()` and pre-render the correct initial state, eliminating the brief post-hydration flash where the UI switched from default to stored value. New `src/shared/preferences/*.mjs` modules hold each preference's key + default + validator; `usePersistedState(key, initial)` is now a thin wrapper over `useState` + cookie write; the old mount-effect reads are gone. Cookies use `path=/`, `max-age=1yr`, `SameSite=Lax`, `Secure` on HTTPS; classified as "strictly functional" so they sit under the GDPR consent exemption.
- **Preference analytics** — fires a `preference-snapshot` Umami event once per session reporting the user's current faction / regions_view / sort_order. Complements the existing per-toggle click events: clicks capture churn ("how often do users flip?"); the snapshot captures distribution ("what % prefer X?", including default-stickers who never interact). Session-scoped via `sessionStorage` so SPA navigation doesn't double-count.
- **24h player-count delta** — the `HELLDIVERS_ONLINE` / `ONLINE` stat card now shows a signed delta below the number comparing current concurrent players to the 24h rolling average baseline. `getPlayersAvg24h(season)` query returns `{ global, bugs, cyborgs, illuminate }`: per-faction averages come from `AVG(players) GROUP BY enemy` over buckets in the last 24h window, and `global` is the average of per-bucket SUMs (disjoint per-front counts) — more robust to sparse buckets than a single-point "24h ago" snapshot would be. Arrow (▲/▼) carries the success/danger colour, number + `LAST 24H` caption render in uppercase ghost text to match the card label. Hidden on new seasons (no baseline) or when delta is zero.

### Test suite quality (Phase 12)

Suite went from **882 → 1244 tests** (+362 high-signal). Coverage moved from **63.5% → 81.8% statements** / 58.3% → 73.7% branches. Five multi-LLM code review rounds (Codex + OpenCode) applied across the work; every must-fix finding addressed.

- **Theater removal** — rewrote 5 highest-theater test files (`healthcheck`, `useTrack`, `ArchiveMap`, `Header`, `Navigation`) to verify real behaviour instead of stub-rendering. Stopped globally mocking `console.error/warn/log/info` in `vitest.setup.mjs` so React `act()` warnings and source error logs are audible.
- **API route coverage** — 0% → comprehensive for `/api/notifications/subscribe` (Zod validation + Prisma upsert/delete contract + 410-graceful + 500-with-DB-call-asserted), `/api/glitchtip` (DSN parsing, ingest URL forwarding, 502 upstream failure), `/api/auth/[...all]` (auth-disabled 503 vs configured delegate to BetterAuth). Added `expectSuccessEnvelope` / `expectErrorEnvelope` helpers in `@test-utils` and retrofitted `live` + `update` route tests to use them.
- **Hook coverage** — `useLiveData` (was 0% / 284 L): 23 tests covering polling cadence, status state machine, visibility-change handler, singleton-with-multiple-consumers, localStorage cache hydration + write, and BroadcastChannel leader election. `usePersistedState` (foundation hook): 16 tests covering value hydration, validator gating, key changes, and storage failure modes. `useTrack`, `useHeaderGlassFilter`, `useScrollEvent`, `useCyberstanEffects`, `useGlitchCycle` — all now have meaningful coverage with cleanup discipline.
- **Component coverage** — `UserSection`, galaxy `Map`, `eventToast`, `NotificationToggle`, `LiveToasts`, `FactionHealthChart`, `HomeClient`, `ArchivesClient`. Used a capture-style child-mock pattern (`testid` with JSON-encoded prop data) to verify orchestrator wiring without rendering real children.
- **Worker coverage** — `public/workers/cron.js` split into a thin entry shell + `cronLogic.js`. The shell is tested via `Module._load` monkey-patching; the logic via direct unit tests covering setTimeout-not-setInterval non-overlap, X-Worker-Startup first-poll header, error recovery without crashing the loop, and config wiring.

### Fixes

- **Per-faction stats missed ENEMIES_KILLED** — the per-faction view on the homepage never rendered `stats.kills` even though the data was present on each `h1_statistic` row. The global view already summed it. Added as position 2 in the per-faction grid (matching global's ordering).
- **`/api/h1/update` worker thread was broken in production** — `public/workers/cron.js` uses CommonJS `require('worker_threads')`, but the project's root `"type": "module"` made Node load it as ESM, crashing on every spawn. Fixed by adding `public/workers/package.json` with `{"type": "commonjs"}` to scope just the worker directory to CJS. Worker now stays online; worker-heartbeat data should resume in production.
- **`sendWithConcurrencyLimit` reported failed sends as "sent"** — the function returned `sent: subscriptions.length - staleEndpoints.length`, which counted 5xx and network errors as if they had succeeded. Now counts only `Promise.allSettled` results with status `'fulfilled'`. The admin `sendTestNotification` UI is the only consumer; its `{ sent, stale }` display is now truthful.
- **`formatCompactDuration` produced "1h, 30m" instead of "1h30m"** — set `delimiter: ''` alongside the existing `spacer: ''` to match the function's compact-output intent. Consumers (`FactionStats` avg duration, `RefreshSeasonButton` countdown, `EventLogCard` duration) all benefit from the tighter formatting.

### Refactors

- **Homepage layout consolidation** — merged the previously-separate `.home-hero-sidebar` and `.home-scrolly-log` into a single `.home-sidebar` flex column so the dashboard blocks (hero intro, season heading, region cards, stats) flow naturally into the event log below. Desktop grid drops from a 2-row-spanning-map to a straightforward 2-column layout: sidebar on the left, sticky galaxy map on the right. `DashboardClient` returns a Fragment instead of wrapping in `.dashboard-sidebar` so its sections sit directly as flex items of the sidebar, and the sidebar's `gap` provides uniform spacing across all boundaries. `ArchivesClient` and `src/app/archives/page.jsx` got the mirror cleanup (Fragment + Tailwind flex classes on the page wrapper).
- **Homepage region heading** — the `<h2>Regions</h2>` becomes `<h2>Season N</h2>` (reads the active season from live data).

### Documentation

- `/docs/frontend-layout` updated to describe the simplified 2-column grid (no more `grid-template-areas` with `hero-sidebar` / `scrolly-log`).

### Follow-ups filed during the campaign

- `#319` `/api/healthcheck` should probe DB on health check (currently returns a hardcoded `{ alive: true }`)
- `#320` `useLiveData` `navigator.onLine` check is dead code (overwritten by `poll()`)
- `#321` `useTrack` partial-umami guard (throws when `window.umami` exists but `track` is missing)
- `#322` `vitest.setup.mjs` `after()` mock auto-invokes synchronously (hides response-timing bugs)
- `#323` `public/workers/*` needed local `package.json` with `type: commonjs` (fixed in this release)

</details>

## 0.43.1 - 2026-05-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **Dependency bumps (npm minor/patch group)** — `next` & `@next/mdx` 16.2.4 → 16.2.6 (multiple HIGH-severity security advisories: SSRF via WebSocket upgrades, middleware/proxy bypasses, RSC DoS, RSC cache poisoning), `@prisma/client` & `@prisma/adapter-pg` & `prisma` 7.7.0 → 7.8.0, `@sentry/nextjs` 10.49.0 → 10.52.0, `@serwist/next` 9.5.7 → 9.5.11, `better-auth` 1.6.5 → 1.6.10, `axios` 1.15.0 → 1.16.0 (resolves `follow-redirects` 1.15.11 → 1.16.0 transitively), `react` & `react-dom` 19.2.5 → 19.2.6, `@tailwindcss/postcss` 4.2.2 → 4.3.0, `@vitest/coverage-v8` 4.1.4 → 4.1.5, `jsdom` 29.0.2 → 29.1.1, `prettier-plugin-tailwindcss` 0.7.2 → 0.8.0.
- **GitHub Actions bumps (actions group)** — `actions/setup-node` 6.3.0 → 6.4.0, `github/codeql-action` 3.30.6 → 3.30.8, `actions/dependency-review-action` 4.8.0 → 4.8.2, `docker/build-push-action` 6.21.1 → 6.22.0.

</details>

## 0.43.0 - 2026-04-18

The homepage has a second view for the regions, and the site remembers your faction.

- **New:** A new campaign view on the homepage shows the progress against each faction as one bar
  with 11 parts.
- **New:** The site remembers your selected faction. The homepage and the archives share this
  choice.
- **Better:** The time since the last update counts every second and is at the top of the homepage.
- **Fixed:** The title and text of a lost war in the archives appear immediately. Before, they
  appeared after the rest of the page.

<details>
<summary>Technical notes</summary>

### Features

- **Regions campaign bar** — new `Sector / Campaign` toggle above the Regions cards on the homepage. Campaign view renders an 11-segment continuous progress bar per faction (sectors 1–10 driven by campaign points, segment 11 by the homeworld attack event). User preference persists in `localStorage`. In campaign view the dedicated homeworld-assault card is absorbed into segment 11 of the main card.
- **Live "Updated Xs ago" counter** — extracted `LastUpdated` into a shared component (`src/shared/components/LastUpdated.jsx`) and moved it from a static footer under the StatGrid to the hero sidebar, on the same row as the notifications toggle. Ticks every second (was 5s and effectively frozen under `reactCompiler: true`) and resets when the next poll arrives. Pass `now` as state so the compiler can't elide re-renders on the hidden `Date.now()` dependency.
- **Faction preference persistence** — homepage and archives both persist the selected faction (Global / Bugs / Cyborgs / Illuminate) to localStorage under `hd1-faction` and share the value across pages. Backed by a new generic `usePersistedState(key, default, isValid)` hook with domain wrappers (`useFactionPreference`, `useEventLogSort`).

### Fixes

- **Archives page flash** — `GlitchText` no longer uses `next/dynamic` with `ssr: false`. The h1 title and body text now ship in the initial HTML on defeat-season views instead of popping in after hydration. The glitch animation still plays as progressive enhancement post-hydration.
- **Footer alignment** — the "Not affiliated…" disclaimer is now top-aligned with the "Humblebee UAV Drone Mk. IV" line on the bottom separator row (was centered between the two lines of the Humblebee stack).

### Refactors

- **Shared `<Button>` primitive** — consolidated all bordered-button patterns across the app (stats faction toggles, regions view toggle, event log sort, archives effects toggle, admin buttons, error pages, account actions, API form buttons) into one `src/shared/components/Button/Button.jsx` with variants (`primary` / `danger` / `success` / `ghost` + three `faction-*`) and sizes (`icon` / `sm` / `md` / `lg`). Replaces ~15 inline Tailwind button signatures with a single primitive. Touch targets improve on mobile: icon mode is 40×40 below the `md:` breakpoint and 30×30 above. Dropped the now-obsolete `FactionTabs.css` file.
- **Homepage stats faction selector** — replaced the horizontal `FactionTabs` tab-bar with 4 faction-colored icon buttons rendered inline with the h2, matching the existing `RegionsViewToggle` convention. Static h2 reads "Stats" (was "Stats — {FactionName}").
- **Archives stats header** — moved `FactionTabs` inline with the "Statistics" h2 (previously a full-width row below), and reordered the right-side control cluster to place `SeasonSelector` before `EffectsToggle`.
- **`usePersistedState` hook** — extracted the scattered localStorage-backed preference logic (regions view, event log sort, faction) behind a single generic hook. Domain-named wrappers where de-duplication pays off; inline calls otherwise.

### Audit / correctness

- **StatGrid**: `ACCIDENTALS` replaced with `ACCIDENTAL_RATE` (accidentals/deaths as %) on global and per-faction views, with the absolute counts as hover title. Per-faction `MISSIONS` relabelled to `MISSIONS_WON` since the field is `successful_missions`. Added a clarifying comment noting why per-faction `players` sum is correct (disjoint populations) and that `total_unique_players` must never be summed (globally replicated field).
- **`evaluateProgress`** JSDoc now documents the linear-rate model and its known bias in early/late-season reads.
- **`countOutcomes`** locked in with a unit test asserting strict `status ∈ {'success','fail'}` matching (no case-folding, no loose match on `'won'`/`'lost'`).

</details>

## 0.42.0 - 2026-04-16

- **New:** You can sign in with Google, and you can link your Google account to your profile.
- **Fixed:** Old data no longer overwrites the live progress of the current war.

<details>
<summary>Technical notes</summary>

### Features

- **Google OAuth** — added Google as a third sign-in provider alongside Discord and GitHub via BetterAuth. Includes official Google branding button on the sign-in page and profile account linking (supports different emails).

### Fixes

- **Worker bucket collision** — `updateSeason` no longer overwrites live `h1_status` buckets when reseeding historical data. Prevents stale snapshot data from clobbering active campaign progress.

### Chores

- Added `@references/` to `.gitignore` to prevent accidental commit of local SQL dumps containing secrets.
- Removed implemented `h1-tables-cleanup` design spec.

</details>

## 0.41.1 - 2026-04-16

- **Fixed:** The galaxy map no longer shows finished events as active when the event log is out of
  view.
- **Fixed:** Your browser checks for a new version of the site when you open a page. Before, you
  could see an old version after an update.

<details>
<summary>Technical notes</summary>

### Fixes

- **Galaxy map** — fixed false active-event indicator when the event timeline was off-screen. `useScrollEvent` now checks actual viewport visibility instead of pixel distance, preventing completed events from being shown as active on the map.
- **Service worker caching** — added `Cache-Control: no-cache` header on `/sw.js` so browsers always check for updates on navigation, preventing stale app code after deploys.

</details>

## 0.41.0 - 2026-04-16

- **Better:** API: `/api/h1/rebroadcast` no longer includes the four event counts in its statistics.
  You can calculate them from the events.

<details>
<summary>Technical notes</summary>

### Database

- **Schema consolidation** — 10 h1\_\*/rebroadcast tables → 5 normalized tables (`h1_season`, `h1_status`, `h1_statistic`, `h1_event`, `h1_event_progress`). Dropped `h1_live`, `h1_live_snapshot`, `h1_snapshot`, `h1_introduction_order`, `h1_points_max`, `h1_event_snapshot`, `rebroadcast_status`, `rebroadcast_snapshot`, `App`, `Review`.
- **Bucket-upsert pattern** — all timeseries tables use tumbling-window UPSERTs keyed on `(entity, bucket)` where `bucket = floor(poll_time / BUCKET_SIZE) * BUCKET_SIZE`. Sub-15s homepage freshness with ~120 MB bounded storage. `BUCKET_SIZE` is env-configurable (default 900 = 15 min).
- **`h1_season` inlining** — `introduction_order Int[]`, `points_max Int[]`, and `season_duration Int` are now direct columns on `h1_season` (previously in separate 1:1 tables).
- **`h1_snapshot.data` normalized** — stringified JSON-in-JSON column replaced by typed columns on `h1_status`. Consumers no longer need defensive `typeof === 'string' ? JSON.parse : data` parsing.
- **`h1_live.map` dropped** — precomputed galaxy map column was never read; `computeMapState` already rebuilds at request time.

### Worker

- **`snapshotTimers.mjs` deleted** — 91 lines of stateful in-memory throttle tracking replaced by 5-line deterministic `src/update/bucketing.mjs` helper. The DB uniqueness constraint IS the throttle.
- **`computeFactionMap` deleted** — precomputation removed; `computeMapState` rebuilds at request time.
- **`data.live` → `data.status`** — cascade rename across all consumers to match the `h1_live` → `h1_status` table rename. `/api/h1/live` URL and `useLiveData` hook stay.

### API

- **Rebroadcast endpoint** — reconstructs HD1 wire format from normalized tables on demand (no raw cache dependency). 4 event-count stats fields (`defend_events`, `successful_defend_events`, `attack_events`, `successful_attack_events`) omitted from statistics[] (derivable from `h1_event`).
- **`h1_event.players_at_start` null-protection** — update path only sets the field when a non-null value is present, preventing `get_snapshots` reseeds from clobbering live-captured values.

### Tooling

- **`scripts/backfill-h1-tables.mjs`** — offline reseed tool for production migration. Reads from pg_dump restore, writes to new schema via Prisma. Per-season transactional, resumable, `--force` flag.

### Documentation

- Updated DataFlowDiagram component, CLAUDE.md architecture section, and `/docs` pages (database, data-flow, utilities) for the new 5-table schema.

</details>

## 0.40.7 - 2026-04-15

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Documentation

- **`CLAUDE.md`** — replaced stale `fetchAndSeedSeason` reference on
  the "On-demand season fetching" bullet. That function was deleted in
  0.40.5 during the backfill consolidation; the bullet now correctly
  names `updateSeason` (`src/update/season.mjs`) and enumerates which
  tables it writes plus the `last_updated` stamping behavior.
- **`prisma/seed/readme.md`** — expanded from a 4-line placeholder to
  a full workflow guide. Covers the layout of the seed directory, when
  and how to refresh the JSON files via `fetch-seasons.mjs` (including
  the post-0.40.6 "never active season" guarantee), how `seed.mjs`
  loads them via `prisma db seed`, the `FORCE_SEED=true` override for
  re-seeding when the DB already has parity, and how the three
  backfill paths (seed, fetch-seasons, runtime `updateSeason`) relate
  without conflict.
- **`src/app/docs/infrastructure/page.mdx`** — added a paragraph to
  the `Dockerfile.migrate` section explaining where the
  `seasons/*.json` files come from (`fetch-seasons.mjs`), why the
  active season is never captured, and pointing readers to
  `prisma/seed/readme.md` for the full workflow. Also noted the
  `seed.mjs` short-circuit behavior (`dbCount === jsonFiles.length`)
  and the `FORCE_SEED=true` override.

</details>

## 0.40.6 - 2026-04-15

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Changed

- **`prisma/seed/fetch-seasons.mjs` no longer fetches the currently-active
  season.** The script's `--to` default used to resolve to the
  auto-detected current season from `get_campaign_status`, which meant
  every run captured the active season's partial mid-war state to disk.
  That partial file would then reseed incomplete data on every fresh
  deploy until the next manual refresh — exactly the failure pattern
  that caused season 156 to have only 17 snapshots on disk when its
  final state was 37. Now:
    - `--to` defaults to `currentSeason - 1` (the last completed season).
    - An explicit `--to=<current-or-higher>` is clamped to
      `currentSeason - 1` with a warning, so users cannot accidentally
      capture the active war.
    - A new guard exits early with an informative message if
      `--from > --to` after clamping (e.g. `--from=157 --to=157` when
      season 157 is active).

### Data

- **Refreshed all 156 completed-season seed files in
  `prisma/seed/seasons/`.** Running the updated script against the live
  API brought disk data to parity for 9 seasons with real drift:
    - Seasons 148-152: each was missing exactly one snapshot + one event
      (the closing frame pattern the 0.40.5 worker fix now prevents going
      forward).
    - Season 153: missing 21 snapshots + 39 defend events + 3 attack
      events (unusual drift — suggests an earlier run captured 153
      mid-war; 0.40.5 + the script guard would have prevented this).
    - Season 156: missing 20 snapshots + 33 defend events + 1 attack
      event (the known Apr 4 mid-season fetch, now complete).
    - Seasons 1-147, 154, 155 had no data changes; only the top-level
      `time` field (fetch timestamp) was refreshed. The `time` field is
      kept intentionally — it serves as a provenance marker for when each
      seed file was last validated against the live API.

    Fresh deploys using `prisma db seed` now get complete historical data
    for all 156 completed seasons instead of the partial Apr 4 snapshot.

</details>

## 0.40.5 - 2026-04-15

- **Fixed:** The site saves the last update of a war when a new war starts. Before, this update was
  missing from the archives.

<details>
<summary>Technical notes</summary>

### Fixed

- **Worker now captures the closing snapshot of an outgoing season during
  transitions.** When the HD1 API transitions from one season to the next,
  it writes one final "closing" snapshot to the old season's history a few
  minutes after the transition point. Previously,
  `src/app/api/h1/update/route.js` called `updateSeason(currentSeason)`
  only — once `getSeasonFromStatus` flipped to the new season, the worker
  abandoned the old one and never fetched that closing frame. Verified on
  season 156: DB had 36 snapshots, live API had 37 (the missing one at unix
  time `1776189902`, 4 minutes after our DB's `last_updated`). Fix:
  module-level `lastSeasonObserved` state in the route handler; if the
  current poll's season is higher, run `updateSeason(previousSeason)` once
  before processing the current season. Non-fatal on error — the current
  season's update still proceeds. Three new unit tests in
  `update.test.mjs` cover transition detection, no-op when season stays
  the same, and closing-pass failure isolation.
- **Season 156 missing closing snapshot.** One-time recovery: click the
  admin "Refresh" button on `/archives?season=156` after deploy to
  backfill the missing frame. The transition fix above prevents this
  recurring on future transitions.

### Changed

- **Consolidated `updateSeason` and `fetchAndSeedSeason` into one helper.**
  `src/db/queries/fetchAndSeedSeason.mjs` was a near-duplicate of
  `src/update/season.mjs` (`updateSeason`) — both did "fetch
  `get_snapshots`, validate, upsert into normalized tables."
  `updateSeason` does strictly more (also writes to `rebroadcast_season`
  and stamps `h1_season.last_updated` via `queryUpsertSeason(season, true)`).
    - Deleted `src/db/queries/fetchAndSeedSeason.mjs` and
      `src/__tests__/unit/queries/fetchAndSeedSeason.test.mjs`.
    - Migrated `src/app/archives/page.jsx` to call `updateSeason(season)`.
    - Migrated `src/features/archives/reseedSeason.mjs` to call
      `updateSeason(season)` and removed the now-redundant manual
      `db.h1_season.update({ last_updated: new Date() })` block
      (`updateSeason` stamps it internally). Updated
      `reseedSeason.test.mjs` accordingly.
    - Net effect: one backfill helper instead of two, no behavioral
      regression. The `/archives` on-demand path now also writes to
      `rebroadcast_season` — a pure addition; nothing previously depended
      on the absence of that write.

### Documentation

- **`CLAUDE.md`** updated the data-source separation rule to refer to
  `updateSeason` (post-consolidation) and added a new bullet documenting
  the season transition closing pass pattern.
- **`src/app/docs/utilities/page.mdx`** — section 13 rewritten from
  "On-Demand Season Fetching — `fetchAndSeedSeason`" to
  "On-Demand Season Fetching — `updateSeason`" with the three caller
  paths enumerated (worker poll, `/archives` on-demand, admin refresh).
- **`src/app/docs/data-flow/page.mdx`** — frontend on-demand fetching
  section updated to reference `updateSeason`; new "Season transition
  closing pass" subsection added.

</details>

## 0.40.4 - 2026-04-15

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixed

- **Worker no longer spams `Multiple seasons present in status data`
  on every poll.** `getSeasonFromStatus` was aggregating the season
  field from `defend_event` into the current-season resolver, but the
  HD1 API's `defend_event` slot is a "most recent event" slot that
  persists across season transitions until replaced by a new defend
  event — exactly the same reason `attack_events` was already
  excluded with a `//can be from old season` comment. After the
  156→157 transition, `defend_event.season: 156` stuck around while
  `campaign_status` and `statistics` were all on 157, and the
  resolver's dedup log warned on every 10s poll. The algorithm's
  output was still accidentally correct (because `campaign_status`
  came first in the aggregation and `Set` iteration preserved
  insertion order, so `uniqueSeasons[0]` = 157), but the signal was
  fragile and the noise floor was unacceptable. Fix: exclude
  `defend_event` from `getSeasonFromStatus` entirely. The existing
  cross-season safety guard in `queryUpsertEvent`
  (`if (event.season !== season) skip`) already prevents lagged
  events from leaking into the wrong season bucket, so no new guards
  are needed downstream.

### Changed

- **`isValidStatus` now requires at least one entry in both
  `campaign_status` and `statistics`.** Previously the Zod schema
  accepted empty arrays, which would have crashed
  `getSeasonFromStatus` with `No seasons found in status data`. The
  real HD1 API always returns 3 entries each, so this `.min(1)`
  tightening codifies an assumption the resolver already made;
  malformed responses now fail at the input validator boundary
  instead of deeper in the worker pipeline. Replaced the old
  "accepts empty arrays" test with three separate cases covering
  the new contract.

### Documentation

- **`CLAUDE.md` now documents the data-source separation rule and
  the lagged event slots.** Added two bullets under
  **Architecture — Stack**:
    - `get_campaign_status` → `h1_live` (homepage live section) +
      `h1_event` (new events); `get_snapshots` → `h1_snapshot` +
      `h1_event` (historical); the two pipelines must not interact in
      backfill paths, and `fetchAndSeedSeason` must never touch
      `h1_live`. `h1_live_snapshot` is currently write-only — no
      consumers except `snapshotTimers.mjs`' throttle bootstrap.
    - `defend_event` and `attack_events` in `get_campaign_status` are
      "most recent event" slots that persist across transitions;
      `getSeasonFromStatus` must not use their `.season` as a
      current-season signal, and `queryUpsertEvent` has the skip guard
      as a safety net.

</details>

## 0.40.3 - 2026-04-15

- **Fixed:** The archives no longer crash when you open some wars.
- **Fixed:** The archives show the correct number of total players for a war. Before, the number was
  three times too high.

<details>
<summary>Technical notes</summary>

### Fixed

- **`/archives?season=N` no longer crashes with `TypeError: Cannot mix
BigInt and other types` for seasons that have both events and
  `h1_live` rows** (i.e. any season the worker was polling during).
  `ArchiveStats.sumBigInt` seeded its accumulator with `0n` and added
  `(f[field] ?? 0n)`, but only 5 of the 16 numeric fields in `h1_live`
  are actually `BigInt` in the Prisma schema (`kills`, `deaths`,
  `shots`, `hits`, `accidentals`); the others (`missions`,
  `successful_missions`, `total_unique_players`, `players`, ...) are
  `Int` and come back from Prisma as plain JS `Number`. Mixing them
  with a BigInt accumulator threw. Fix: coerce to BigInt explicitly
  with `BigInt(f[field] ?? 0)`, which is idempotent on BigInt input
  and safely converts integer Numbers. Added a JSDoc warning on
  `sumBigInt` listing the BigInt-vs-Int column split and the
  per-season fields that must never be summed.
- **`TOTAL_DIVERS` on `/archives` no longer triple-counts.**
  `ArchiveStats.jsx:160` was calling `sumBigInt(live, 'total_unique_players')`,
  but that field is documented in `/docs/database` and `/docs/hd1-api`
  as "Unique players across the season" — a global per-season value
  that the API repeats verbatim across all three faction rows. Summing
  turned a real `983` into `2,949`. Fixed by reading from a single row
  (`live[0]?.total_unique_players`). This was a latent bug masked by
  the BigInt crash; fixing the crash alone would have shipped wrong
  numbers publicly, so both fixes land together. Caught during a
  4-way adversarial design review (Gemini flagged it first).
- **Test fixtures now mirror real Prisma return types.** The existing
  `mockLive` in `ArchiveStats.test.jsx` used BigInt literals for every
  field including `missions`, `successful_missions`,
  `total_unique_players`, and `players` — fields that Prisma actually
  returns as JS `Number`. The test never reproduced the production
  bug. Rewrote the fixture so Int columns use `Number` and only the
  five actual BigInt columns use BigInt literals. Added a correctness
  assertion verifying `total_unique_players` is read from a single
  row (`100,000`), not summed across all three (`300,000`), so the
  triple-count regression cannot sneak back in.
- **Defensive zero-check in `formatPercent`/`formatRatio`.** Changed
  `denominator === 0n` → `!denominator`, which works for both BigInt
  `0n` and plain `0`. Safe today because denominators come from
  `sumBigInt` and are always BigInt, but the strict-equality check was
  brittle against any future caller passing a plain Number.

</details>

## 0.40.2 - 2026-04-14

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Documentation

- **Release process in `CLAUDE.md` now documents the merge-back step.**
  After tagging `vX.Y.Z` on `main`, `main` must be merged back into
  `develop` (`git checkout develop && git merge origin/main && git push`)
  so that the PR merge commit GitHub creates on `main` lands on
  `develop` too. Without this, every release PR eventually fails the
  "head branch not up to date with base" protection check, because
  `main` accumulates merge commits `develop` has never seen — even
  though no actual code diverges. Discovered while releasing v0.40.1:
  three prior release merge commits (#276, #263, #237) had to be
  back-merged in one lump before the release PR could be merged.
  Going forward, doing the merge-back after every release keeps the
  topology clean.

</details>

## 0.40.1 - 2026-04-14

- **Better:** The archives show all statistics in one section. It opens with the whole war, and you
  can then select a faction.

<details>
<summary>Technical notes</summary>

### Changed

- **Archives `Statistics` and `Faction Analysis` sections merged into
  one.** The `Global` tab in `FactionTabs` previously rendered nothing
  (since `FactionStats` only maps Bugs/Cyborgs/Illuminate to enemy
  indices); it now renders the whole-war `<ArchiveStats>` overview
  instead. Bugs/Cyborgs/Illuminate tabs continue to render
  `<FactionStats>` per-faction. `/archives` now defaults to the
  `Global` tab on first load so visitors land on the overview before
  drilling into factions. The standalone `Faction Analysis` H2 is
  gone; all stat cards live under the single `Statistics` heading now.
  Composition change only — `ArchiveStats`, `FactionStats`, and
  `FactionTabs` internals are unchanged.

</details>

## 0.40.0 - 2026-04-14

The archives describe the result of each war better.

- **New:** The outcome card in the archives names the faction that Helldivers defeated last, or the
  faction that won the war.
- **Better:** The archives show separate win rates for defenses and attacks. The cards for the
  narrowest win and loss are gone.
- **Better:** The archives show the duration of a war in whole days, with weeks and days below it.
- **Fixed:** The background of the pinned galaxy map no longer flickers when you scroll. The map
  also has more space above it.

<details>
<summary>Technical notes</summary>

### Fixed

- **Pinned map gets symmetric 1rem top padding** to match the existing
  bottom padding, so the galaxy SVG no longer sits flush against the
  header's bottom edge. Applied to both `.home-map--sticky` and
  `.archives-map-col--sticky`, with matching `padding-top: 0` resets
  in the lg+ grid-cell overrides.
- **Pinned map backdrop no longer flickers transparent on scroll-down
  or when the header hides.** `public/scripts/headerGPU.js` was
  publishing `--header-bg` and `--header-glass-filter` via the same
  `setHeaderBg` function that mutated the `<header>` element's own
  `backgroundColor`. The header's direction-aware logic (paint
  transparent on scroll-down, glass on scroll-up) was correct for the
  header element itself but wrong for the pinned map, which is
  on-screen continuously and should not flicker. Split into
  `setHeaderElementBg` (direction-aware, header DOM only) and a new
  `publishMapBackdrop(scrollTop)` (direction-agnostic, CSS vars only).
  Map backdrop now follows a pure function of `scrollTop`: 0 alpha in
  the top zone (≤80px), linearly interpolated 0→0.85 through 80–240 px,
  full `rgba(19,19,19,0.85)` + `blur(8.8px)` past 240 px, regardless
  of scroll direction or whether the header element is currently
  visible. Mobile (<md) is unaffected — it already uses a solid
  `--color-surface-1` background and does not consume `--header-bg`.
  Also updates `src/app/docs/frontend-layout/page.mdx` to document
  the new direction-agnostic contract.

### Added

- **Admin-only "Refresh" button next to the season selector on
  `/archives`** — force re-fetches the currently-viewed season from the
  official HD1 API via `fetchAndSeedSeason()` and revalidates the page.
  Motivation: found an ingestion gap on season 153 where a failed
  region-0 defend (event_id 4774, Bugs attacker) was present in the
  raw rebroadcast snapshot but missing from the normalized `h1_event`
  table — likely because it was still `active` at the last poll
  before the worker rolled over to season 154, tripping the
  `isValidSeason.mjs` "no active defends" refinement and dropping the
  whole batch. New server action `src/features/archives/reseedSeason.mjs`
  wraps `fetchAndSeedSeason` with a BetterAuth admin check, stamps
  `h1_season.last_updated = now`, and calls `revalidatePath('/archives')`.
  Client button `src/features/archives/RefreshSeasonButton.jsx` uses
  `useTransition` for a pending state and calls `router.refresh()` on
  success. Disabled for 24 hours after the most recent refresh
  (driven by `data.last_updated` read from `getCampaign()`) to prevent
  API hammering — during cooldown the button label changes to
  `Next refresh in Nh` (via `formatCompactDuration`) so the reason is
  visible without hovering. The cooldown check runs in a `useEffect`
  so SSR always emits the static `Refresh` label and hydration stays
  clean. Hidden entirely for non-admin users. No UI change for regular
  visitors.

### Changed

- **Archives Statistics section: `WIN_RATE` split into `DEFENSE_RATE` +
  `ATTACK_RATE`; `NARROWEST_WIN` / `NARROWEST_LOSS` cards removed.**
  The old global `WIN_RATE` lumped defends and attacks together, which
  was dominated by defend counts (~77 defends vs ~3 attacks per season)
  and didn't correlate with the actual war outcome. It's now two
  independent cards: `DEFENSE_RATE` (`successfulDefends / defends`) and
  `ATTACK_RATE` (`successfulAttacks / attacks`), each with
  `N / total` subtitles and the same `>50% → success, ≤50% → danger`
  accent flip. `NARROWEST_WIN` / `NARROWEST_LOSS` were per-event cards
  with inverted mental models ("WIN" = defensive hold, "LOSS" = failed
  offensive) and vanished on blowout seasons due to a `> 0.5` gate —
  removed entirely. `WORST_CASCADE` retained since it tells a clear
  narrative ("N regions lost in a row to faction X"). The now-dead
  `findClosestCalls` function in `src/shared/utils/game/seasonAnalytics.mjs`
  and its unit tests have been deleted.
- **Archives stats flattened under single `Statistics` heading** — removed
  the internal `War Summary`, `Notable Moments`, and `Combat Record`
  sub-headings from `ArchiveStats.jsx`. All stat cards (outcome, duration,
  win rate, close calls, cascade, combat record) now flow as a single grid
  under the existing `<h2>Statistics</h2>` in `ArchivesClient.jsx`. Dropped
  the now-unused `sectionHeading` constant and `hasNotableMoments` gate.
- **Archives `DURATION` now derived from `h1_snapshot` poll span** —
  `ArchiveStats.jsx` reads `data.snapshots` (already selected by
  `getCampaign()`, ordered by `time: 'asc'`) and uses `last.time −
first.time`. Event span remains as a fallback for archives with fewer
  than two snapshots. Rendered in whole days as the main value
  (e.g. `52 days`, `1 day`) with a humanized breakdown as the
  subtitle (`humanize-duration` with `{ largest: 2, round: true }` —
  e.g. `8 weeks, 3 days`). The day-only headline makes season-to-season
  comparison easy; the humanized subtitle surfaces the shape of the
  war without forcing a mental conversion from raw minutes. Reason:
  archive analytics must derive from snapshot data, not `h1_live`
  (homepage-only).
- **Archives `OUTCOME` card now shows the attributed faction as a
  subtitle** — `getWarOutcome.mjs` returns a new `faction` field
  (number 0–2 or null). Victory: enemy id of the latest successful
  attack event ("who did the Helldivers defeat last"). Defeat: enemy id
  of the latest failed region-0 defend event ("who were the Helldivers
  defeated by"). `null` when no such event exists — no fallback
  guessing from other signals. `ArchiveStats.jsx` renders the faction
  name from `src/shared/enums/factions.mjs` as the card subtitle, or
  hides it when faction cannot be attributed.

</details>

## 0.39.15 - 2026-04-13

- **New:** The docs have a new page that explains the page layout and how the pinned galaxy map
  works.

<details>
<summary>Technical notes</summary>

### Documentation

- **New `/docs/frontend-layout` page** covering the pinned-map state
  machine end-to-end: class layering (`--sticky` vs `--pinning`), the
  slide-in-from-behind-header animation, the scroll-hiding header
  integration via `--header-offset`, the tablet background mirror
  (`--header-bg`), the Lightning CSS backdrop-filter workaround and
  the `useHeaderGlassFilter` hook, desktop `lg+` grid cell layout,
  and a full reference of source files and changelog entries that
  led to the current implementation. Added to the `DocsSidebar` under
  the `Architecture` section.
- **Expanded top-of-file JSDoc** in the critical files that
  participate in the pinned-map pipeline: `HomeClient.jsx`,
  `ArchivesClient.jsx`, `HomeClient.css`, `ArchivesLayout.css`,
  `public/scripts/headerGPU.js`, `Header.jsx`, `Map.jsx`. Each file
  now carries a brief narrative of what it does, how it relates to
  the three CSS custom properties published by `headerGPU.js`, and
  why specific values (`z-40` / `z-50`, `top: 49/79px`,
  `preserveAspectRatio="xMaxYMid meet"`) were chosen.
- **`README.md` refresh** to reflect the current app state:
  corrected the outdated "Server-Sent Events (SSE)" reference to
  match the actual polling-based live data loop (`useLiveData` hook
    - `BroadcastChannel` leader election); added a "Stack at a glance"
      table covering framework, database, auth, PWA, observability,
      analytics, and testing; added a "Frontend at a glance" section
      summarizing the interactive galaxy map, scrollytelling event log,
      pinned-map state machine, and live polling loop; updated the API
      section with `/api/h1/live` and the internal routes
      (`/api/healthcheck`, `/api/notifications/subscribe`,
      `/api/auth/[...all]`, `/api/umami`, `/api/glitchtip`); and noted
      that all user features are gated behind `BETTER_AUTH_SECRET` so
      auth is optional.

</details>

## 0.39.14 - 2026-04-13

The pinned galaxy map looks better and moves more naturally.

- **Better:** The galaxy map slides in from behind the header when you pin it.
- **Better:** The galaxy map shows at full size until you pin it.
- **Better:** The galaxy map in the archives is pinned from the start. You can still unpin it with
  the button.
- **Better:** On tablets, the background of the pinned map matches the header.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Max-height cap now only applies when the map is pinned**, not in its natural flow position. v0.39.12 applied `max-height: 55dvh` + aspect-width cap + `margin-inline: auto` centering to `.home-map #map > svg` / `.archives-map-col #map > svg` regardless of pin state. Moved the rule to `.home-map--sticky #map > svg` / `.archives-map-col--sticky #map > svg`. On homepage, an unpinned galaxy renders at its full natural size; after FAB click, the cap kicks in. (Archives defaults to `--sticky` on from mount — see below — so the cap is still active from first paint on that page; the user accepted the trade-off.)
- **Replaced the clip-path pin-in animation with a slide-in-from-behind-header keyframe.** v0.39.10's `clip-path: inset(0 0 100% 0) → inset(0 0 0 0)` unfurled the map top-down at its sticky position — subjectively felt more like "drawn in place" than "slid in." New keyframe uses `transform: translateY(calc(var(--header-offset, 0px) - 100% - 80px))` → `translateY(var(--header-offset, 0px))` so the map starts fully above the viewport (shifted by its own height + an 80px header-height buffer) and slides down to its resting position. During the slide, a transient `.home-map--pinning` / `.archives-map-col--pinning` class drops the map's `z-index` from `50` to `10`, which puts it below the header's `z-40` — the header literally occludes the map while it slides, so it emerges from behind the header rather than sliding on top. After 400ms JS removes the transient class, `z-index` snaps back to `50`, and the 1px border-overlap trick works again. Composes cleanly with the live `--header-offset` tracking via the same transform property.
- **Pinned-map styles are now split between two classes** so the slide animation only plays on explicit pin transitions. Previously `.home-map--sticky` carried both the pinned visuals (`position: sticky`, `top`, `z-index`, `background`, etc.) AND the `animation` property, which meant the animation re-triggered on every mount — fine for the homepage (default unpinned → FAB click adds class) but wrong for archives default-pinned (class applied from first paint would auto-play the animation). New split: `--sticky` owns the persistent pinned styles only; `--pinning` is a transient class added for exactly 400ms by `togglePin`'s `setTimeout` when the React state flips from unpinned → pinned, and it owns `z-index: 10 + animation`. On mount (including archives default true), `isAnimating` starts `false`, no `--pinning` class, no animation.
- **Pinned map background on tablet+ now mirrors the header's live state via CSS vars + a React hook.** Mobile (<md) keeps its solid `var(--color-surface-1)` + ghost border. At md+ (≥768px) where the header is transparent by default and gains `rgba(19, 19, 19, 0.85)` + `backdrop-filter: blur(8.8px)` when scroll-revealed mid-page, the map now reads `background: var(--header-bg, transparent)` directly from CSS via a custom property published on `<html>` by `headerGPU.js`'s new `setHeaderBg()` helper. The map's background tracks the header 1:1 at every scroll state with no separate JS coupling on the React side. The matching `backdrop-filter: blur(8.8px)` had to be applied via inline `style={{ backdropFilter, WebkitBackdropFilter }}` in `HomeClient.jsx` / `ArchivesClient.jsx` because Lightning CSS (Turbopack's CSS optimizer) strips `backdrop-filter` declarations that reference custom properties from the built stylesheet — same issue that bit v0.39.7. A new `useHeaderGlassFilter` hook (`src/shared/hooks/useHeaderGlassFilter.mjs`) reads the `--header-glass-filter` var and updates via `MutationObserver` on `<html>`'s style attribute, bailing on no-op re-renders so the 60-fps scroll updates to `--header-bg` don't cause React churn.
- **Archives is pinned by default.** `ArchivesClient.jsx:isMapSticky` initial state flipped from `false` to `true`. The map starts in its natural flow position below the stats section; native `position: sticky` engages silently as the user scrolls down to it (same semantics as clicking the homepage FAB when already past the threshold). The slide animation deliberately does NOT play on first load because `isAnimating` remains `false` through mount. The FAB stays present on both pages — it still toggles pinned state, and re-pinning via the FAB plays the slide animation on both. Only the initial state differs.

</details>

## 0.39.13 - 2026-04-13

- **Fixed:** On tablets, the pinned galaxy map moves up when the header hides. Before, an empty band
  stayed above the map.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Pinned galaxy map now follows the scroll-hiding header on tablet.** At `md+` (≥768px) the header uses `public/scripts/headerGPU.js` to shift its own `top` by scroll delta (0 at rest, `-80px` when fully hidden), creating a "parks just above the viewport" effect. The sticky pinned map stayed fixed at `top: 79px` regardless, so when the header scrolled away there was an 80px empty band above the map — the map looked disconnected from the header bar it visually belongs to. Now `headerGPU.js` also writes the current offset as a `--header-offset` CSS custom property on `<html>`, and `.home-map--sticky` / `.archives-map-col--sticky` apply `transform: translateY(var(--header-offset, 0px))` so the map's visual position tracks the header 1:1. Layout-wise the sticky box still pins at `top: 49/79px`, so pin/unpin geometry and the `clip-path` reveal animation are untouched — only the rendered pixels shift.
- Uses `transform` rather than mutating `top` so the browser's sticky-engagement math (which looks at the element's natural layout position, not its transform) continues to work, and shifts happen on the GPU without triggering layout recalcs during scroll.
- `headerGPU.js` drops the custom property in `resetHeader()` when the breakpoint drops below `md`, so the fallback `0px` kicks in and the map visually sits at its normal sticky position — no stale offset bleeding between breakpoints. Desktop `lg+` reset block also explicitly sets `transform: none` for stale-class safety when a viewport resize from tablet to desktop leaves the `--sticky` modifier on.

</details>

## 0.39.12 - 2026-04-13

- **Fixed:** On phones and tablets, the galaxy map is centered and uses about half of the screen
  height. Before, it could cover most of the screen.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Mobile galaxy map is now capped at `55dvh` and horizontally centered.** The galaxy's natural aspect ratio (`806.93 / 868.81` ≈ 0.928) means at a portrait-tablet viewport width like 768px the SVG would render ~827px tall, filling >80% of a 1024px iPad viewport and visually "covering" the page. Cap the SVG's `max-height` at `55dvh` so it takes about half the visible viewport and the rest of the dashboard (event log, etc.) stays in view.
- **Horizontal centering was tricky** because `Map.jsx`'s SVG uses `preserveAspectRatio="xMaxYMid meet"` — when the SVG box has leftover horizontal space, that alignment pushes content hard against the right edge, which on a capped-height tablet layout would leave a big empty dark band on the left instead of centered content. Rather than change the preserveAspectRatio (which affects the desktop right-column map too), cap `max-width: calc(55dvh * 806.93 / 868.81)` so the SVG box itself matches the content's aspect ratio exactly — no leftover horizontal space inside the SVG for `xMax` to push into — and then `margin-inline: auto` centers the whole shrunk box inside the full-bleed sticky panel.
- Applies to `.home-map #map > svg` and `.archives-map-col #map > svg` (scoped to the galaxy's Map.jsx wrapper so incidental icon SVGs elsewhere aren't caught). Explicit `max-height: none` / `max-width: none` / `margin-inline: 0` reset inside the `@media (min-width: 1024px)` block unwinds all three at desktop so the real grid cell is sized by its flex chain.

</details>

## 0.39.11 - 2026-04-13

- **Better:** On phones, the pinned galaxy map joins the header without a visible line and uses the
  full width of the screen.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Sticky mobile map is now visually seamless with the header.** Four small changes combined: (1) map `top` dropped from `50px` → `49px` (and `80px` → `79px` at sm+) so the map's top row lands on the exact pixel where the header's 1px bottom border is drawn; (2) header demoted from `z-50` → `z-40` and pinned map bumped from `z-10` → `z-50` so the map wins at that 1px overlap and its `surface-1` background overpaints the ghost hairline — no more visible seam between the two dark panels; (3) full-bleed `margin-inline: calc(50% - 50vw)` + `padding-inline: calc(50vw - 50%)` pull the pinned map's background out past the `.gutters` horizontal padding so the surface-1 panel spans edge-to-edge like the header does; (4) `padding-bottom: 1rem` added so the galaxy SVG no longer touches the map's own ghost-colored bottom border (matches the mobile gutter `px-4`).
- All four apply to `.home-map--sticky` (homepage) and `.archives-map-col--sticky` (archives) identically. The desktop `lg+` reset block explicitly unwinds all of them so a stale modifier class left over from a mobile→desktop viewport resize can't leak into the desktop grid column. Only the header's Tailwind class (`src/shared/components/Header/Header.jsx:15`) changes on the JSX side.
- Grepped for `z-40` / `z-50` collisions before demoting the header: none found. BottomNav at `z-50` is bottom-of-viewport and doesn't visually overlap with the top-pinned map; the `focus:z-50` skip-to-content link (`src/app/layout.jsx:187`) still sits above both the demoted header and the pinned map when focused; Navigation's own inner `z-50` lives inside the header's own stacking context (now rooted at 40 globally) and is visually unaffected.

</details>

## 0.39.10 - 2026-04-13

- **Better:** The pinned map on a phone has the same background as the header, and slides out from
  below it.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Sticky mobile map now shares the header's background for a continuous "plane" look.** v0.39.8 drew a `filter: drop-shadow()` halo around the pinned galaxy; v0.39.10 replaces that with a solid `background: var(--color-surface-1)` + `border-bottom: 1px solid var(--color-ghost)` applied only on mobile (reset to transparent at `lg+`). This matches the header's own mobile styling so the pinned map and fixed header read as one dark panel at the top of the viewport.
- **Pin-in animation switched to a `clip-path: inset(0 0 100% 0) → inset(0 0 0 0)` reveal** instead of a `translateY` slide. The translate variant would have revealed the map's bottom edge first — with `position: sticky; top: 50px`, a negative translate shifts the whole box up so its bottom sits at y=50, meaning the _bottom half_ arrives first, not the top. The clip-path variant reveals top-down from the header's bottom edge, which is the intended "slide out from behind the header" feel. Duration bumped from 280ms → 400ms for the larger reveal. `@media (prefers-reduced-motion: reduce)` still disables the animation entirely.
- Applies identically to `.home-map--sticky` and `.archives-map-col--sticky`.

</details>

## 0.39.9 - 2026-04-13

- **Fixed:** On a phone, the selected event is no longer hidden behind the pinned map.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Scroll-sync "selected event" anchor now sits at 75% of viewport height on mobile (<1024px), up from 38%.** On mobile, when the user pins the galaxy map to the top via the FAB, the pinned map occupies roughly the upper half of the viewport — with the previous 38% anchor, the scroll-sync hook selected whichever event card was closest to 38% down the visible area, which landed _behind_ the pinned map's drop-shadow halo. The selected card was effectively invisible. Bumping the mobile anchor to 75% keeps the highlighted card in the lower quarter of the viewport, always visible below the pinned map area. Desktop anchor stays at 38% because the map is in the right column there, not overlapping the event log. Drift range on mobile (`0.15`) is also tighter than desktop (`0.24`) so the anchor stays below 90% even at page bottom.
- Single change to `src/features/archives/useScrollEvent.mjs` — self-detects mobile viewport via `window.innerWidth < 1024` inside the scroll handler, no caller changes.

</details>

## 0.39.8 - 2026-04-13

- **Better:** Around the pinned map on a phone, you can see the event log again.

<details>
<summary>Technical notes</summary>

### Changes

- **Sticky mobile map now uses a CSS drop-shadow halo instead of a radial gradient fill.** v0.39.7 used `background: radial-gradient(...)` + `backdrop-filter: blur()` to create a frosted-glass effect, but the gradient filled the full rectangular map container and occluded content in corners. Replaced with a two-layer `filter: drop-shadow()` stack that casts a soft dark halo around the SVG galaxy's actual visible shape — the shadow follows the paths of the map and fades radially away from them. Content scrolling behind the map stays fully visible wherever the galaxy shape doesn't reach, so event log cards are clearly readable at the corners and sides; only the area immediately around the map's visible content is darkened. The double-layered shadow (24px blur + 8px blur, both near-black) gives the halo enough density to read against bright scrolling content without using any backdrop-filter or background fill. Applies to both `.home-map--sticky` and `.archives-map-col--sticky`, both now pure CSS (no inline-style workaround — `filter: drop-shadow` isn't stripped by Lightning CSS the way `backdrop-filter` was).

</details>

## 0.39.7 - 2026-04-13

- **Better:** The pinned map on a phone looks like frosted glass.

<details>
<summary>Technical notes</summary>

### Changes

- **Sticky mobile map now uses a frosted-glass effect instead of a solid black background.** Both `.home-map--sticky` (homepage) and `.archives-map-col--sticky` (archives) previously had `background: var(--color-surface-0)` which painted a hard rectangular occlusion over scrolling content. Replaced with `background: radial-gradient(ellipse at center, rgba(19,19,19,0.85) 20%, rgba(19,19,19,0.45) 65%, rgba(19,19,19,0) 100%)` — the center stays opaque enough for map legibility while the edges fade to fully transparent. A `backdrop-filter: blur(10px)` adds a soft blur to whatever content scrolls behind the map, completing the frosted-glass feel. Event log cards are now visible through the gradient edges rather than disappearing behind a dark rectangle.

### Workaround

- **`backdrop-filter` applied via inline style, not CSS.** Lightning CSS (the Turbopack-integrated optimizer) strips the un-prefixed `backdrop-filter` declaration from stylesheets and leaves only the `-webkit-backdrop-filter` prefix. Chrome does not apply the `-webkit-` prefix as a fallback for the standard property, so the blur ended up as a no-op when declared in `HomeClient.css`/`ArchivesLayout.css`. Declaring it via `style={{ backdropFilter, WebkitBackdropFilter }}` on the JSX elements bypasses Lightning CSS entirely.

</details>

## 0.39.6 - 2026-04-13

- **Better:** In the archives on a phone, you decide if the map stays in view.

<details>
<summary>Technical notes</summary>

### Changes

- **`/archives` mobile map toggle now matches the homepage's pin/unpin semantics** instead of show/hide. Default is **unpinned** — the archives galaxy map is at the top of the mobile flex column in normal flow and scrolls away as you read the event log, like a regular section. Tap the `.archives-map-toggle` FAB (📌 icon) to add the `.archives-map-col--sticky` modifier class, which applies `position: sticky; top: 50px` (80px at `sm+`), `z-index: 10`, `background: var(--color-surface-0)`, and a 280ms fade-in animation. The map pins at the top of the viewport and stays visible as you continue scrolling. Tap again (✕ icon) to unpin — map returns to normal flow.
- This is a behavior change from the previous version where `.archives-map-col` was always sticky on mobile and the FAB toggled visibility via conditional rendering. The map is now always rendered (scroll-sync selection still fires) but only becomes sticky on opt-in. Matches `v0.39.5`'s homepage implementation exactly.

</details>

## 0.39.5 - 2026-04-13

- **New:** On a phone, a button keeps the map in view while you scroll on the live page.

<details>
<summary>Technical notes</summary>

### Features

- **Homepage mobile map pin/unpin toggle.** Added a floating-action button that toggles whether the galaxy map is sticky (pinned at the top of the viewport) or scrolls away with the page. Default is **unpinned** — the map renders in normal flow at the top of the mobile layout and scrolls away like it did before. Tap the FAB (📌 icon) to pin the map: `.home-map` gains the `.home-map--sticky` modifier class, which adds `position: sticky; top: 50px` (80px at `sm+`), `z-index: 10`, and `background: var(--color-surface-0)` — the map snaps to the top of the viewport below the header and stays visible as the user continues scrolling. Tap again (✕ icon) to unpin. A subtle 280ms fade-in + slide-down animation (`@keyframes home-map-pin-in`) softens the pinning transition when pinning an already-scrolled-past map, disabled under `prefers-reduced-motion: reduce`.
- The FAB is fixed at the bottom-right of the viewport above the BottomNav, mirroring the `.archives-map-toggle` pattern. Hidden at `lg+` (desktop) since the desktop grid layout applies its own permanent sticky behavior to the map column regardless of this state.

</details>

## 0.39.4 - 2026-04-13

- **Fixed:** The bottom of the map is no longer cut on a computer screen.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Galaxy SVG no longer overflows its `#map` wrapper.** v0.39.3 fixed `.home-map` → `#galaxy` sizing via the flex chain, but the leak continued one level deeper: inside `src/features/galaxy/Map.jsx`, the `<div id="map" className="max-h-full w-full">` wrapper had no concrete height, and Tailwind's `max-h-full` resolves to `max-height: 100%` which needs an explicit parent height to apply. The SVG inside had `h-full w-full` with the same problem, so it fell back to its intrinsic size derived from its viewBox and the parent's width — ending up ~32px taller than its container at desktop widths, clipping the bottom of the map below the viewport fold. Fixed by extending the flex-layout chain through Map.jsx: `#map` is now `flex flex-col flex-1 min-h-0 w-full` (a flex child of `#galaxy`), and the `<svg>` is `flex-1 min-h-0 min-w-0 w-full` (a flex child of `#map`). Every layer down to the SVG now correctly resolves height from its flex parent. Fix applies to both `/` and `/archives` since `Map.jsx` is the shared rendering component.

### Testing

- DevTools verification on `/` at 1710×934: all four layers (`.home-map`, `#galaxy`, `#map`, `<svg>`) are now 822px tall with `bottom: 918px` (16px of breathing room before the viewport edge at 934). Before the fix the SVG was 854px and extended to 949.99 — 16px below the viewport.
- DevTools verification on `/archives` at the same viewport: all layers in sync at 822px when unscrolled, and sticky map pins correctly when scrolled (clamped to whatever the max-height resolves to at the current scroll position).

</details>

## 0.39.3 - 2026-04-13

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Homepage galaxy map no longer overflows its container at the bottom.** v0.39.1's new `.home-map` grid cell had `max-height: calc(100dvh - 80px - 2rem)` but no `display: flex` — so Galaxy's inner `<section class="h-full w-full">` had no concrete parent height to resolve `h-full` against, and the SVG fell back to its intrinsic size and spilled past the cell boundary into the viewport below. Fixed by making `.home-map` a flex column and setting `flex: 1; min-height: 0; min-width: 0` on its first child, matching the pattern `.archives-map-col` already uses.

</details>

## 0.39.2 - 2026-04-13

- **Better:** The archives no longer show the details of an event twice.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Removed the redundant "selected event" info card overlay on `/archives`.** The small card that displayed region + faction + duration + WON/LOST status below the map when an event was scroll-selected is now unnecessary — the event log itself (now in the left column of the scrollytelling grid with `border-l-primary` highlighting the selected card) already shows all that information more clearly. Dropped the unused `factions` and `getEventRegionLabel` imports that only fed that overlay.

</details>

## 0.39.1 - 2026-04-13

- **Better:** The map on the live page keeps its size while you scroll.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Simplified the homepage scrollytelling map.** v0.39.0's fixed-position overlay + size-transition animation was overengineered — the event log column has the same width as the hero sidebar, so the map doesn't need to resize at all, it just needs to stay pinned at the same size across both sections. Replaced the overlay with a single grid-spanning sticky map: `HomeClient` owns one continuous two-row grid where the right column (the galaxy map) spans both the hero row and the scrollytelling row, with `position: sticky; top: 80px`. One `<Galaxy>` instance, one `mapState` prop that switches between live and `computeMapStateAtEvent(selectedEvent, data)` depending on whether `useScrollEvent` has latched onto a card.
- **`/archives` grid now matches the homepage dimensions.** Changed `ArchivesLayout.css` `.archives-scrollytelling` from `grid-template-columns: minmax(260px, 1fr) minmax(0, 50dvh)` to the same `minmax(260px, 1fr) minmax(0, calc((100dvh - 80px) * 806.93 / 868.81))` the homepage uses. Both pages now present the same visual map anchor; only the data (live now vs. historical season) differs. The archives grid also moved from the `md:` (768px) breakpoint to `lg:` (1024px) to match the homepage.

### Chores

- **Deleted** `HomeGalaxyOverlay.jsx`, `HomeGalaxyOverlay.css`, `HomeScrollytelling.jsx`, `HomeScrollytelling.css`, `useHomeMapPinned.mjs`, and `useHomeMapPinned.test.mjs` — the entire overlay + scroll-threshold animation infrastructure from v0.39.0.
- **Stripped `DashboardClient`** of its grid layout and inline galaxy map — it's now a pure sidebar-content component. The grid layout and the galaxy map both live in `HomeClient` now. `.dashboard-scroll-hint` also removed (the grid is continuous; no scroll hint needed).
- New `src/features/dashboard/HomeClient.css` owns the home grid: flex column at mobile, two-row grid with a spanning map column at `lg+`.
- Removed the obsolete `galaxy` and `scroll-hint-button` assertions from `DashboardClient.test.jsx`.

</details>

## 0.39.0 - 2026-04-13

- **New:** On the live page, the map goes back in time while you scroll through the event log.

<details>
<summary>Technical notes</summary>

### Features

- **Homepage scrollytelling galaxy map.** Ported the archives "animate map + select event on scroll" pattern to `/`. Below the hero, the homepage now has a 2-column scrollytelling section: single-column event log on the left, pinned galaxy map on the right. As you scroll through the event log, the map time-travels to show what the galaxy looked like at the currently-focused event's moment (same `computeMapStateAtEvent` logic archives uses). The map itself transitions from its big hero size to a small pinned sidebar position via a state-driven CSS transition — the boolean flips when ≤25% of the hero is still visible, and a single 400ms `top/right/width/height` animation handles the shrink + reposition. Narrative: "live now" (hero) → "recent past" (scrollytelling).
- Homepage event log now uses `layout="stack"` — same vertical single-column layout archives uses, required for `useScrollEvent`'s DOM-order optimization.

### Chores

- Extracted `computeMapStateAtEvent` from `src/features/archives/ArchiveMap.jsx` into `src/shared/utils/game/computeMapStateAtEvent.mjs` so it can be reused by both `ArchiveMap` and the new homepage `HomeGalaxyOverlay`.
- Deleted `src/features/timeline/HomeEventLog.jsx` — its only job (feeding `LiveDataContext` into `EventLog`) is now inlined inside `HomeScrollytelling`.
- New `HomeClient.jsx` wrapper owns the hero `useRef` and lets `src/app/page.jsx` remain a server component with its metadata/JSON-LD exports intact.

### Mobile

- Mobile (<1024px) is unaffected: the inline galaxy map stays inside the hero, the event log stacks below it in normal flow, no sticky map or scroll-driven transitions. The `HomeGalaxyOverlay` is hidden via `display: none` below `lg:`.

</details>

## 0.38.2 - 2026-04-13

- **Better:** On a phone, notifications in the page are at the top. They no longer cover the menu.

<details>
<summary>Technical notes</summary>

### Improvements

- **Toasts now render at `top-center` on mobile, `bottom-right` on desktop.** Matches native iOS/Android push notification placement (where users instinctively look for "something just happened" feedback) and clears the bottom of the screen which is occupied by `BottomNav` on mobile. Desktop layout is unchanged. Implemented in `LiveToasts.jsx` by detecting viewport once on mount via `window.matchMedia('(max-width: 767px)')` and keying the `<Toaster>` so Sonner remounts with the correct `position` (it reads the prop only at first mount and ignores subsequent changes). Page-load detection only — resize-during-session is intentionally not supported. Closes #285.

</details>

## 0.38.1 - 2026-04-13

- **Fixed:** The map in the archives follows the event log again while you scroll.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **`/archives` — restored scroll-sync ("animate map + select event") and the vertical stack layout** that was lost in v0.38.0. The unified-event-log rename (`timeline-day-grid` → `event-log-day-grid`) left a stale CSS override in `ArchivesLayout.css` that used to force the archive event rail to a single vertical column; without that override, the new `EventLog.css` desktop grid (`repeat(2/3/4, 1fr)` at md/lg/xl) took over and wrapped cards into columns. The multi-column grid in turn broke `useScrollEvent`'s DOM-order early-break optimization (which only holds when cards are vertically stacked), so scrolling the event rail no longer synced the selected event to the map.
- **Fix:** `EventLog` gains an explicit `layout: 'grid' | 'stack'` prop. `ArchivesClient.jsx` passes `layout="stack"` to force a single-column flex layout at all widths via the new `.event-log-days--stack` class in `EventLog.css`. `useScrollEvent` is unchanged — once cards are stacked vertically again, the DOM-order assumption holds and scroll-sync works.
- Removed stale `.archives-event-col .timeline-*` overrides from `ArchivesLayout.css` (they targeted classes that no longer exist).

</details>

## 0.38.0 - 2026-04-13

- **New:** You can sort the event log from new to old or from old to new.
- **Better:** The live page and the archives have the same event log.

<details>
<summary>Technical notes</summary>

### Features

- **Unified event log across homepage and archives.** Removed the vertical timeline rail from the desktop homepage event log — the day-grouped card list is now the single source of truth for both `/` and `/archives`, fed different data by each page via a new shared `EventLog` component. Added a square sort-order toggle (newest ↔ oldest) next to the event log title, with preference persisted to `localStorage` and shared between both pages. Archives cards now show an absolute date/time (e.g. `Apr 4, 2026 · 14:23`) instead of a relative "ended X ago" string; homepage cards continue to tick live with "Started X ago" / "Ended X ago" plus points progress.

### Chores

- Consolidated `Event.jsx` + `ArchiveEvent.jsx` → single `EventLogCard` with a `timeFormat` prop that flips between ticking relative time (`'live'`) and static absolute timestamps (`'absolute'`).
- Consolidated `TimelineSection.jsx` + `ArchiveEventRail.jsx` → single `EventLog` component consumed by `HomeEventLog.jsx` (homepage wrapper) and directly by `ArchivesClient.jsx`.
- Extended `groupEventsByDay` with an optional `sortOrder: 'asc' | 'desc'` parameter; default remains `'desc'` for backwards compatibility.
- Deleted `TimelineSection.css`, `Event.jsx`, `ArchiveEvent.jsx`, `ArchiveEventRail.jsx`, and their stale test files (`TimelineSection.test.jsx`, `ArchiveEventRail.test.jsx`, `Event.test.jsx`).

</details>

## 0.37.11 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Security

- **Stopped leaking `SENTRY_AUTH_TOKEN` (and the other Sentry credentials) via the image's BuildKit provenance attestation.** `Dockerfile.app` previously declared `ARG SENTRY_AUTH_TOKEN` etc., and `staging.docker.yml` / `release.docker.yml` populated them via `build-args:` from `secrets.SENTRY_AUTH_TOKEN`. The substituted values landed in the SLSA provenance metadata that BuildKit pushes alongside each image — for the public `ghcr.io/elfensky/helldiversbot:staging` and `:latest` packages, that meant anyone with anonymous `docker pull` access could extract the token via `docker buildx imagetools inspect`. Replaced with BuildKit `--mount=type=secret,id=...,env=...` directives in the build RUN, plus matching `secrets:` inputs in both workflow files. Secrets mounted this way live only in the RUN's tmpfs, never touch any image layer, build cache, or attestation. The `SENTRY_AUTH_TOKEN` has been rotated. Closes #284.

### Chores

- Same change also resolves the recurring `SecretsUsedInArgOrEnv` BuildKit lint warning that has been present in every CI build since #283 added `# syntax=docker/dockerfile:1`.

</details>

## 0.37.10 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **`Dockerfile.app` HEALTHCHECK was silently failing on every probe** because the directive shelled out to `curl`, which is not installed in `node:24-alpine` (only busybox `wget` exists). Containers were being reported as `unhealthy` forever — broken monitoring and a real issue if anything downstream consumes the health status. Replaced with `wget --quiet --spider --tries=1 http://127.0.0.1:3000/api/healthcheck`. Also bumped `--start-period` from 5s to 30s so a Next.js cold-start (5–15 seconds) doesn't trip the probe before the server is ready.

### Chores

- **`Dockerfile.app` slim-down**: stripped Sharp's glibc-arm64 and glibc-x64 binaries (`@img/sharp-libvips-linux-{arm64,x64}` and `@img/sharp-linux-{arm64,x64}`) immediately after `npm ci`. Alpine is musl, so the linuxmusl variants are the only ones loaded at runtime; the glibc variants are pulled in defensively as npm optional deps but never `dlopen()`'d on a musl host. Saves ~16.6 MB on the final image because Next.js's `@vercel/nft` standalone trace would otherwise include them. Image: 407 MB → ~390 MB.
- **Added BuildKit cache mounts** to both deps (`/root/.npm`) and builder (`/app/.next/cache`) RUN steps. The npm download cache and Next.js webpack/turbopack compilation cache now persist outside the image across builds — typically 60–80% faster rebuilds in CI once the cache is warm. Zero impact on the final image (cache lives in BuildKit storage, not in any image layer). Requires the `# syntax=docker/dockerfile:1` directive at the top of the file, which is now present.
- **Improved `.dockerignore`** with exclusions for IDE configs (`.vscode`, `.idea`), test files (`src/**/*.test.*`, `src/**/__tests__`), vitest configs, prettier configs, and explicit `coverage`/`docs`/`CHANGELOG.md` entries. Doesn't affect image size — improves build context transfer speed (~5–10%) and prevents the `COPY . .` builder cache layer from being invalidated when test files or docs change.

Closes #283.

</details>

## 0.37.9 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **Synced `package-lock.json`** — committed the pending Next.js patch bump (`16.2.2 → 16.2.3`, plus matching `@next/env`, `@next/mdx`, and `@next/swc-*` platform variants) that had been sitting unstaged after an out-of-band `npm install`. Also corrected the lockfile's project `version` field, which had drifted from `0.33.0` because successive `package.json` version bumps weren't paired with `npm install` runs. Closes #282.

</details>

## 0.37.8 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **`Dockerfile.migrate` is now self-documenting.** Added detailed inline comments explaining each section: why this image exists separately from `Dockerfile.app`, why the install pattern looks unusual (project package.json on disk = npm pulls 1.2 GB of Next.js deps; the `/tmp` reference + minimal `package.json` workaround keeps the install to ~300 MB), why each of the 4 packages is needed, why everything is one big chained `RUN` (single image layer), and why `chown -R` was deliberately omitted (~1.4 GB of layer-doubling waste). No behavior change — purely documentation. Closes #281.

</details>

## 0.37.7 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **Removed commit SHA from the footer and build-time console.info.** Footer now shows only `v{version} – {environment}` instead of `v{version} – {sha} – {environment}`. Dropped the `COMMIT_SHA` computation and `NEXT_PUBLIC_COMMIT_SHA` env var from `next.config.mjs` entirely, along with the `console.info` line it used. Sentry's own release tracking is unaffected — it reads from distinct CI-provided env vars (`CI_COMMIT_SHA`, `VERCEL_GIT_COMMIT_SHA`, etc.).

</details>

## 0.37.6 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Admin push notification tester now supports stateful transitions** — same pattern as the toast tester in 0.37.5. Push `Started` creates a fresh notification with a new high-range random `event_id` (900M+ range, no collision with real ids). `Won`/`Lost` re-use the same `event_id`, which matches the existing pushNotifier tag convention (`tag: event-${event_id}` + `renotify: true`) so the browser replaces the previous notification in place. `sendTestNotification` server action accepts an optional `event_id` parameter; legacy calls without it still get a fresh random id.

</details>

## 0.37.5 - 2026-04-12

- **Better:** Notifications in the page have a close button.
- **Fixed:** A notification that you close stays closed until the event changes.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Dismissed toasts now stay fully suppressed across reloads until the event's status actually changes.** The old implementation used a soft-reappear pattern (8-second auto-dismiss for previously-dismissed toasts on page load), which meant users who closed a toast still saw it flash briefly every time they returned. The new implementation tracks dismissals as `{eventId: statusAtDismissal}` — on catch-up, an event whose dismissed-status still matches its current status is skipped entirely. When the event transitions (e.g., `active` → `success`/`fail`), the catch-up effect detects the status mismatch and fires the corresponding `event_won` / `event_lost` toast automatically, so users don't silently miss terminal outcomes.
- **Fixed `event.id` → `event.event_id` in `eventToast` and `LiveToasts`** — the toast dedupe key was producing `event-undefined` for every toast (since the real field is `event_id`, not `id`), which meant Sonner collapsed all toasts to a single reusable slot. The `dismissedEvents` Set was similarly writing the literal string `"undefined"` and never actually suppressing anything on reload. Dismissal tracking now works.
- **Toasts now have a close button (desktop).** Enabled Sonner's built-in `closeButton` prop on `<Toaster>` — small X control for explicit dismissal. Works across mobile too (touch-swipe gestures still work).
- **Admin debug toast tester updated** — `randomEvent` now generates high-range random numeric `event_id` values (900M+ range) to avoid collisions with real HD1 event ids (1-100k range), and includes `status` derived from the toast kind. Previously the test events had no `event_id` and no `status`, which meant Sonner deduped them all to one visible toast and new dismissal logic couldn't classify them.

### Migration

- `dismissedEvents` localStorage record changed from `Array<string>` to `Record<string, status>`. Legacy array entries are migrated in-place on first read — each id is assumed to have been dismissed while `active`, which is the only status a user could plausibly have dismissed prior to this change.

</details>

## 0.37.4 - 2026-04-12

- **Better:** The event log says what happened, for example "Defended" or "Captured", with the name
  of the region.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Event log cards now show descriptive action verbs tied to the region** instead of generic `"Won defend Event"` / `"Failed attack Event"` status descriptors. New shared helper `getEventActionLabel` maps `(type, status)` → verb: `Attacking`/`Captured`/`Lost` for attack events, `Defending`/`Defended`/`Lost` for defend events. Applied to both live dashboard event log (`Event.jsx`) and archives event rail (`ArchiveEvent.jsx`). Dashboard card now reads e.g. `"DEFENDING SUPER EARTH"`; archive card reads e.g. `"CAPTURED"` with region on a separate line.

</details>

## 0.37.3 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Chores

- **`Dockerfile.migrate` slimmed from ~4.7 GB to ~670 MB (86% reduction).** Two changes: (1) read project versions from a temp-path copy of `package.json` and run `npm install` against a minimal one in `/app` so npm only installs the 4 declared packages instead of inheriting the full Next.js dependency tree (1.2 GB → 306 MB `node_modules`); (2) drop the standalone `RUN chown -R node:node /app` step that was creating a full duplicate of `/app` in a second image layer — the `node` user reads root-owned files fine since migrate + seed are read-only against `/app`. Also clean npm cache + `/tmp` in the same `RUN` layer.

</details>

## 0.37.2 - 2026-04-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **`DefeatedCard` label now uses underscores** — `ALL SECTORS CAPTURED` → `ALL_SECTORS_CAPTURED` to match the convention used by all other bar labels (`SECTOR_PROGRESS`, `CAPITAL_DEFENSE`, `HOMEWORLD_ASSAULT`, `SUPER_EARTH_DEFENSE`).

</details>

## 0.37.1 - 2026-04-12

- **Fixed:** An attack on Super Earth shows the correct name on the map, the cards and in
  notifications.

<details>
<summary>Technical notes</summary>

### Bug Fixes

- **Super Earth defend events now display correctly across map, cards, and notifications.** During an active SE defense (`defend_event.region === 0`), toasts/push/archives no longer show "Unknown Region under attack" — they now resolve to "Super Earth" via a new shared `getEventRegionLabel` helper (fixes 4 copy-pasted broken lookups against `map[event.enemy][event.region]` for SE events where Super Earth actually lives at `map[3][0]`).
- **Dashboard now shows a "Defending Super Earth" card in place of the attacker's frontier card** while an SE defense is active (closes #279). Mirrors the existing sector-defend takeover pattern.
- **Galaxy map hides the attacking faction's campaign progression during an SE defense.** `computeMapState` force-resets all sectors (1-11) of the attacker to `lost` state since in-game, no progression can occur for that faction while Super Earth is being defended. Super Earth itself continues to pulse red.

</details>

## 0.37.0 - 2026-04-10

The archives get a clearer set of numbers, and some interference.

- **New:** The archives show the closest battles and the worst series of lost sectors of each war.
- **New:** The archives of a lost war have a hidden message. You can turn the effect off.
- **New:** A legal page explains the terms, the privacy and the cookies.
- **Better:** The archives have fewer numbers, with clearer names.

<details>
<summary>Technical notes</summary>

### Features

- **Archives stats audit** — removed 8 redundant/confusing stats (DEFENSE_WON, ATTACK_WON, TOTAL_OVERKILL, LONGEST/SHORTEST_EVENT, PEAK_SURGE, raw MISSIONS, MOST_CONTESTED), renamed 6 to player-friendly labels (WIN_RATE, DURATION, K/D, TOTAL_DIVERS, BATTLES, HOTSPOT), added section headings (War Summary, Notable Moments, Combat Record).
- **Closest calls & cascade detection** — new `seasonAnalytics.mjs` utility with `findClosestCalls()` (narrowest win/loss events) and `findWorstCascade()` (longest cascade of consecutive failed defenses). Displayed as Notable Moments stat cards.
- **Cyberstan interference easter egg** — on defeat seasons, the archives header shows resistance text ("Leaked Campaign Records") with a 5-phase glitch cycle: idle → takeover (word-by-word scramble to propaganda) → hold → fight (chaotic noise) → restore. Two independent per-character effect layers: copy swap (propaganda leak-through) and Cyberstan font scramble.
- **7 randomized resistance messages** — server-side random selection per request across 3 tonal directions (sardonic, hacker-broadcast, fourth-wall). No hydration mismatch.
- **GlitchText component** — persistent looping text scramble with synced phase clock (`useGlitchCycle`), word-by-word settling in batches of 1-3, `prefers-reduced-motion` support, client-only rendering via `next/dynamic`.
- **Effects toggle** — localStorage-persisted disable switch for interference effects.
- **StatCard subtitle** — optional subtitle prop with clickable card support for linking Notable Moments to the event timeline.
- **Scroll-driven event selection** — `useScrollEvent` hook with IntersectionObserver for archives timeline-to-map sync.
- **Legal page** — in-lore terms of service, privacy policy, and cookies sections.

### Improvements

- Error pages use brandkit button styling and Big Brother copy ("This incident has been logged" + "Resume approved Super Earth broadcast").
- Background watermark ("THE RECORD IS FALSE") on defeat seasons with fade-in transition.
- Cyberstan font (Collective Consciousness) registered as `--font-cyberstan` theme token with `0.6em` sizing and `1ch` width containment to prevent reflow.
- Archives header body text capped at `max-w-screen-md` for readability.

### Bug Fixes

- Fixed GlitchText SSR hydration mismatch by deferring random state to `useEffect` and using `next/dynamic` with `ssr: false`.
- Fixed mismatched text/altText lengths causing truncated propaganda text during glitch takeover.
- Fixed `useCyberstanEffects` hydration mismatch by moving `Math.random()` dice rolls from `useState` initializer to `useEffect`.

### Chores

- Deleted `OutcomeReveal.jsx` (236 lines) — replaced by unified GlitchText component.
- Removed dead `statFlickers` code from hook and CSS.
- Extracted resistance messages to `resistanceMessages.mjs` shared constants.

</details>

## 0.36.0 - 2026-04-09

- **New:** The archives show more than ten numbers for each war, also for each enemy.
- **Fixed:** The map in the archives is more accurate for past events.

<details>
<summary>Technical notes</summary>

### Features

- **Phase A season analytics** — 10+ stat cards per season: outcome, duration, events won, defense/attack rates, overkill, longest/shortest events, most contested region, peak mobilization. Works for ALL seasons (derived from events + snapshots, not h1_live).
- **Per-faction analytics with FactionTabs** — Bugs/Cyborgs/Illuminate tab switcher on archives. Per-faction stats: defense rate, attack rate, event count, average duration, peak surge, most attacked region, overkill, conquest progress.
- **Unified ArchiveStats** — merged SeasonStats + CombatStats + EventStats into one component. Shows h1_live combat stats (kills, accuracy, FF) when available, event-derived stats always.
- **Shared EventCardLayout** — extracted card shell for dashboard/archive event card reuse.

### Improvements

- Archives sidebar restructured with H1 blurb ("Declassified Campaign Archives"), H2 section headings (Statistics, Faction Analysis, Event Log), season selector inline with Statistics heading.
- VICTORY/DEFEAT rendered as StatCard with colored text (green/red) instead of custom banner.
- Sticky map uses full viewport height, clips naturally from top at bottom of page.

### Bug Fixes

- Archive map: gap-event replay for accurate historical map reconstruction (fixes stale snapshot issues).
- Archive map: clamp sector points to defend frontier (fixes sectors beyond defend region showing as captured).
- Sticky map no longer overlaps footer.
- React hooks violation fixed in ArchiveEventRail.
- Composite event key (type+event_id) for correct event selection.

### Chores

- Codebase cleanup: deleted 7 dead files, extracted shared utilities (FACTION_COLORS, formatCompactDuration, eventKey), fixed convention violations (Umami env var, design tokens, try/catch).
- Moved SeasonSelector to archives feature directory.
- Dependencies updated (Prisma 7.7, better-auth 1.6, vitest 4.1.3, etc).

</details>

## 0.35.0 - 2026-04-09

- **New:** The archives have a new layout: the story on one side and the map on the other. Select an
  event to see the map at that moment.
- **New:** You can share a link to one event.

<details>
<summary>Technical notes</summary>

### Features

- **Archives page redesign** — two-column layout (narrative sidebar + sticky galaxy map) mirroring the dashboard pattern. New components: SeasonOverview (outcome banner), SeasonStats (aggregated stats grid), FactionSummary (per-faction win/loss), ArchiveEventRail (clickable event log controlling the map), ArchiveMap (map-state-at-event computation).
- **Shared EventCardLayout** — extracted card shell (accent bar + status styling) used by both dashboard LiveEvent and archive ArchiveEvent. Archive events show region name, final duration, and outcome.
- **Archive map gap-event replay** — reconstruct map state by replaying events that completed between the nearest snapshot and the selected event. Handles stale snapshots (8-24h gaps), failed defend cascades, and region 0 Super Earth defends.
- **Event selection URL sync** — selected event persisted as `?event=<type>-<event_id>` composite key for shareable deep-links. Back button navigates between selections.
- **Archive event hover states** — clickable event cards get cursor-pointer + brightness lift on hover.

### Bug Fixes

- **Archive map double-counting** — fixed completed events being passed to computeMapState, causing failed defend cascades to wipe sectors already reflected in snapshot points.
- **React hooks violation** — moved useRef/useEffect above early return in ArchiveEventRail.
- **Event ID field** — corrected event.id → event.event_id with composite key (type+event_id) since event_id is not unique across attack/defend.

</details>

## 0.34.0 - 2026-04-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Features

- **SEO & JSON-LD structured data** — add shared `JsonLd` component with CSP nonce support. Add `WebApplication` + `BreadcrumbList` schemas to homepage, `WebPage` + `BreadcrumbList` to docs layout. Refactor archives page to use shared component. Fix Event schema validation: add `location` (VirtualLocation), `eventAttendanceMode`, `eventStatus`, and `performer` fields. Flesh out attack event schemas with full structured data. Add `operatingSystem` to archives WebApplication.

### Chores

- Update author URL from `lavrenov.io` to `lav.ren` across all schemas, footer, and README.

</details>

## 0.33.0 - 2026-04-08

- **Better:** Notifications show the icon of the enemy and the name of the region.

<details>
<summary>Technical notes</summary>

### Features

- **Region-centric toasts** — replace plain-text toast labels with JSX content showing faction icons, region names as titles, and event type as subtitle. Switch animation from `toast-glow` box-shadow pulse to `action-flash` opacity flash for transition toasts; catch-up toasts are now static. Push notification payloads updated to match.

</details>

## 0.32.0 - 2026-04-08

- **New:** A defeated enemy keeps a card with "DEFEATED" and the length of its campaign.

<details>
<summary>Technical notes</summary>

### Features

- **Defeated faction cards** — show defeated factions in the Regions section with a muted gold "DEFEATED" label, faction name, full progress bar, and campaign duration instead of hiding them.

</details>

## 0.31.1 - 2026-04-08

- **Better:** The pace of an event is shorter, for example "1.2K ahead", and the time left counts
  down live.

<details>
<summary>Technical notes</summary>

### Features

- **Pace status shorthand** — move pace indicator (ahead/behind/on track) to the event type label row (e.g. `CAPITAL_DEFENSE · 1.2K ahead`), right-aligned via `space-between`. Shorten format from verbose "Ahead by 1234 points" to compact "1.2K ahead". Add live countdown timer to EventCountdown.

</details>

## 0.31.0 - 2026-04-08

- **Better:** The region cards say in one line what happens where, for example "Defending Sirius
  Region".

<details>
<summary>Technical notes</summary>

### Features

- **Region card redesign** — merge action label and region name into a single title line (`Capturing Wise Region`, `Defending Sirius Region`). Flashing red action word during events replaces the `⚠` alert icon. Defend events now show event defense progress instead of frontier progress. Always-visible meta line with points, countdown, and pace for consistent card height. Bar labels use stat-style snake case (`SECTOR_PROGRESS`, `CAPITAL_DEFENSE`, `HOMEWORLD_ASSAULT`).
- **Card accent width token** — extract `--card-accent-width: 6px` to `layout.css` theme. All card types (EventCard, StatGrid, timeline Event) now share a single accent bar width.

</details>

## 0.30.0 - 2026-04-08

- **New:** The timeline shows how long each event took.

<details>
<summary>Technical notes</summary>

### Features

- **Timeline duration blocks** — replace rail dots with proportional duration blocks that visualize event length. Cards show compact duration pills (`2d3h`, `14h22m`). Active events pulse with danger color scheme. Empty days fill gaps between event groups for proportional timeline spacing.

</details>

## 0.29.2 - 2026-04-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixes

- **Docs overview Mermaid diagram** — replace raw `mermaid` code block on `/docs` with the shared `MermaidDiagram` component so it actually renders as an interactive diagram with consistent styling, detail panels, and accessibility
- **Notification flow `db` node** — add missing details entry for the Database node in the notification-flow diagram so it's clickable like all other nodes

</details>

## 0.29.1 - 2026-04-08

- **Fixed:** The page no longer fails when you go to another page during an update.

<details>
<summary>Technical notes</summary>

### Fixes

- **Defer poll emissions to `requestIdleCallback`** — prevents `enqueueModel` crashes caused by `setState` firing during RSC Flight stream processing on navigation. Coalesces rapid-fire emissions to skip intermediate status flickers.

</details>

## 0.29.0 - 2026-04-08

- **Better:** The diagrams in the docs are interactive.
- **Better:** You can delete your account without a confirmation mail.

<details>
<summary>Technical notes</summary>

These notes were written after the release.

### Features

- **Progressive env vars** — only `POSTGRES_URL`, `UPDATE_KEY`, and `UPDATE_INTERVAL` are required at startup; auth (BetterAuth + OAuth) and analytics (Umami, Sentry/GlitchTip) degrade gracefully when absent. Partial auth config (secret present but provider vars missing) still throws. `withSentryConfig` skipped without `SENTRY_AUTH_TOKEN`. Umami script conditional on `UMAMI_SITE_ID`.
- **Admin notification debug buttons** — "Test Push" sends a test push notification to all subscribers via `web-push`; "Test Toast" fires a faction-colored Sonner toast. Standalone Debug section in admin area.
- **Mermaid diagram system** — replace hand-crafted SVG diagram components (~1650 LOC) with reusable `MermaidDiagram` component powered by Mermaid syntax. Diagrams are now config-driven (definition string + config object). Same color conventions as docs. Preserves flow filtering, clickable detail panels, and keyboard accessibility.
- Migrate wiki documentation to in-app `/docs` pages
- Merge admin dashboard into profile page — delete standalone admin route and ProfileNav (#259)

### Fixes

- Hide UserSection nav when offline — auth requires network
- Simplify account deletion — remove email confirmation, use confirm dialog
- Fix Mermaid diagram filtering, arrow styling, and responsive layout

### Chores

- Comprehensive docs update — add Mermaid diagrams, fix wiki refs, correct outdated content

</details>

## 0.28.0 - 2026-04-08

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

These notes were written after the release.

### Features

- **Umami analytics expansion** — comprehensive Level 2 feature engagement tracking with ad-blocker bypass via same-origin proxy (`/api/umami`), `useTrack` hook for dynamic interactions, `umami.identify()` for authenticated users, and `category-action` event naming convention across ~40 tracked elements
- **Serwist service worker** — migrate from hand-written `public/sw.js` to Serwist (`@serwist/next`) for automatic precache manifest with content hashes. No more manual `CACHE_NAME` version bumps. `skipWaiting` for immediate updates. Configurator mode for Turbopack compatibility

### Refactors

- Delete ServiceWorkerRegister.jsx — Serwist handles registration automatically via `register: true`

</details>

## 0.27.0 - 2026-04-08

- **New:** Each page receives the live data, not only the live page.
- **New:** A dot shows if the data is live, late or offline.
- **Better:** When a part of the page fails, the rest continues to work.

<details>
<summary>Technical notes</summary>

These notes were written after the release.

### Features

- **Global live data** — `LiveDataContext` wraps all pages so every route receives real-time campaign updates via polling
- **Replace SSE with polling** — remove entire SSE infrastructure (sseManager, pg LISTEN/NOTIFY, `/api/h1/stream`). New `GET /api/h1/live` endpoint polled every 10s via `setInterval` + `fetch`. Eliminates RSC Flight stream conflicts (`enqueueModel` crashes)
- **Tri-state status indicator** — StatusDot shows green (live), orange (polling), red (offline). Uses `navigator.onLine` to detect PWA offline state
- **Push notification improvements** — add `badge` (favicon PNG), per-event `tag` grouping, and `renotify` for status changes; fix icon fallback from SVG to raster; precache badge in service worker shell assets
- **GlitchTip error tracking** — migrate from BugSink to GlitchTip with client tunnel (`/api/glitchtip`) to bypass ad blockers, CSP violation reporting via `report-uri`, and `environment` tagging to split dev/prod issues
- **Error boundaries** — route-level (`error.jsx` at root + archives) and component-level (`ComponentErrorBoundary` wrapping Galaxy Map, Regions, Stats, Timeline) for graceful degradation
- **App version in footer** — shows package version, short commit SHA, and commit message in footer and dev console (auto-generated at build time by `next.config.mjs`)

### Fixes

- **Fix Sonner toast module duplication** — co-locate `<Toaster>` inside `LiveToasts` instead of root layout to share the same Sonner `ToastState` singleton across client components
- **Fix hydration mismatch in EventCard** — add `suppressHydrationWarning` to pace label (computed via `Date.now()`, differs between SSR and client)
- **Fix React Compiler swallowing catch-up effect** — add `'use no memo'` to `LiveToasts` to prevent the compiler from merging the two `useEffect` hooks
- **Fix hydration mismatch in StatusDot** — defer `navigator.onLine` check to `connect()` (client-side only) to prevent SSR/client status divergence

### Refactors

- **Sentry SDK with native navigation** — re-add Sentry SDK while keeping native `next/link` navigation (replaces Sentry's custom Link wrapper)
- **Design token cleanup** — add `--color-warning` (`#f97316`) and `--color-success` tokens; remove `--color-outline` and `--color-outline-variant` (replaced by `ghost` and `text-muted`); all raw Tailwind green/red/yellow colors replaced with theme tokens

### Chores

- Enable production source maps and upload to GlitchTip

</details>

## 0.26.0 - 2026-04-08

- **New:** Your profile page shows your sign-in providers and API keys. You can download your data
  or delete your account.
- **New:** A message shows the events that already run when you open the page.

<details>
<summary>Technical notes</summary>

These notes were written after the release.

### Features

- **Profile page** — view connected providers, manage API keys, GDPR data export and account deletion (#248)
- **Admin dashboard** — system overview, debug tools, user management (with provider/key columns), and all-keys table. Role-gated on `/profile` — no separate admin route. Each section loads independently via Suspense (#248)
- **Worker heartbeat monitoring** — cron worker writes heartbeat on each poll; `worker_heartbeat` table, `computeWorkerHealth` utility, health dot in admin dashboard
- **Sign-in polish** — provider branding (Discord/GitHub logos and colors), navigation link to sign-in page
- **Catch-up toasts for active events** — show an "in progress" toast on page load when defend/attack events are already active (#LiveToasts)

### Fixes

- **Fix profile page polish** — border separators, wider inputs, side-by-side layout, correct `.gutters` usage
- **Fix RSC cache invalidation** — use `revalidatePath` without `'page'` scope to avoid RSC cache corruption
- **Fix Zod ID validation** — replace `z.uuid()` with `z.string().min(1)` for Prisma CUID2 IDs
- **Fix session revocation** — revoke session on ban and account deletion, redirect after delete
- **Validate `BETTER_AUTH_URL` at startup** — remove unused email env vars

### Refactors

- **Brandkit overhaul** — grouped palette (Website/Status/Factions), nested surface demo, right accent line on rule card, equal-height swatches
- **Design system: fluid type scale** — add fluid type scale tokens to `@theme` with `--fs-small` floor
- **Design system: button restyle** — remove `--color-on-primary` token, restyle buttons to outline-first
- **Design system: font token rename** — rename `--fs-*` to `--text-*` and align all font sizes to 5-step scale
- **Profile redesign** — merge ProfileInfo into Your Data section, redesign pages to match site-wide visual style
- **Dashboard redirect** — redirect old dashboard routes to profile

### Chores

- Update Umami analytics URL to `umami.drunik.be`
- Apply Prettier formatting to source and test files
- npm update (dependency refresh)

</details>

## 0.25.1 - 2026-04-08

- **New:** The API has a new, faster documentation page.

<details>
<summary>Technical notes</summary>

These notes were written after the release.

### Features

- **Custom API docs** — replace SwaggerUI with lightweight server-rendered API documentation page
- **Zod validation for season seeding** — validate API responses with Zod schemas before database writes (#191)
- **SEO polish** — improved sitemap, JSON-LD `mainEntity`, and breadcrumbs (#123)
- Native app-like mobile header with solid background

### Fixes

- **Fix grid overflow** — replace bare `1fr` with `minmax(0, 1fr)` in grid layouts (#193)
- **Fix healthcheck timing** — add `roundedPerformanceTime` to healthcheck route (#197)
- Fix PWA manifest — move `site.webmanifest` to `public/`, update `short_name` to HD1 Bot

### Refactors

- **`tryCatch()` wrapper adoption** — convert raw try/catch blocks to `tryCatch()` in fetch utilities (#194)

### Chores

- Add logo originals and normalize formatting in compose and client
- Remove unused assets and fix footer links

</details>

## 0.25.0 - 2026-04-04

- **Better:** The site has a new sign-in page for Discord and GitHub. Accounts and API keys from
  before this version no longer exist.

<details>
<summary>Technical notes</summary>

### Phase 10: Auth Migration

#### Features

- **Migrate from NextAuth v5 to BetterAuth** — replace pre-release `next-auth@5.0.0-beta.30` with stable `better-auth` (#198)
- **New `/sign-in` page** — dedicated sign-in page with Discord and GitHub OAuth buttons
- **Client-side auth** — new `src/auth-client.js` with `signIn`, `signOut`, `useSession` exports via `better-auth/react`

#### Breaking Changes

- Auth tables dropped and recreated — all existing users, sessions, and API keys are lost
- `AUTH_SECRET` env var renamed to `BETTER_AUTH_SECRET`
- `AUTH_TRUST_HOST` env var removed
- New `BETTER_AUTH_URL` env var required

#### Architecture

- Server auth config (`src/auth.js`) uses `betterAuth()` with Prisma adapter and social providers
- Session retrieval: `auth()` → `auth.api.getSession({ headers: await headers() })`
- Sign-in/sign-out converted from server actions to client component using `better-auth/react`
- Route handler moved from `[...nextauth]` to `[...all]` with `toNextJsHandler`
- Prisma schema: Account uses `accessTokenExpiresAt`/`refreshTokenExpiresAt`, Session uses `token`/`expiresAt`, new Verification model

#### Chores

- Update CI workflow env vars (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`)
- Update env validation in `initialize.env.mjs`
- Update all test mocks for BetterAuth session pattern

</details>

## 0.24.1 - 2026-04-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Fixes

- Decouple Postgres SSL from `NODE_ENV` — new `POSTGRES_SSL` env var controls SSL independently of build mode
- Add `platform: linux/amd64` to `docker-compose.yml` for ARM Mac compatibility
- Fix README Docker build tags (`:local` → `:staging`)
- Move `themeColor` from `metadata` to `viewport` export (Next.js 16 requirement)

### Chores

- Remove unused `SKIP_MIGRATIONS` env var (never read by application)
- Remove Prettier formatting check from CI
- Normalize `docker-compose.yml` indentation, update host port

</details>

## 0.24.0 - 2026-04-04

The live page updates itself, and tells you when something happens.

- **New:** The live page updates without a reload.
- **New:** You get a notification when an event starts, is won or is lost, also when the browser is
  closed.
- **New:** The site shows the last known data when you are offline.

<details>
<summary>Technical notes</summary>

### Phase 8: Real-Time Updates

#### Features

- **SSE live data streaming** — dashboard updates automatically every 10-15 seconds without page reload (#41)
- **Sonner toast notifications** — persistent, faction-colored toasts with glow animation on campaign start/win/lose (#229)
- **Web Notifications** — native browser notifications when tab is backgrounded (BroadcastChannel leader election prevents duplicates)
- **Push notifications** — server-initiated notifications via Web Push API when browser is closed (#24)
- **PWA offline support** — service worker caches app shell, localStorage preserves last-known dashboard data for offline viewing
- **Connection status indicator** — live/reconnecting/offline pill replaces "Updated X ago" when connected

#### Architecture

- Server-Sent Events (SSE) transport via Next.js Route Handler (`/api/h1/stream`)
- Postgres LISTEN/NOTIFY for cross-process change broadcasting between worker and SSE manager
- SSE manager singleton with connection limits (5/IP, 500 total), heartbeat, exponential backoff reconnection, and graceful shutdown
- Client-side change detection (`detectChanges`) shared between toast and push notification paths
- Push subscription API with Zod validation and stale subscription cleanup (410/404)
- Server-side push notifier with concurrency-limited fan-out (max 50 concurrent)

#### UI Changes

- Remove `Alerts` banner component — persistent event status now shown in enhanced `EventCard` (progress bar, pace, countdown timer)
- Single "Enable notifications" button enables both web notifications and push subscription
- Shows "Notifications blocked" / "Notifications unavailable" when denied or unsupported
- Toasts use right-side accent line matching brandkit convention

#### Documentation

- Add `/docs/notifications` page with interactive flow diagram (clickable nodes, flow filtering)
- Add notification category styles to shared diagram CSS

#### Dependencies

- Add `sonner` (~5KB gzipped) for toast notifications
- Add `web-push` (~15KB, server only) for push notification delivery

#### Database

- Add `push_subscription` table (endpoint, keys, created_at)

#### Environment Variables (New)

- `VAPID_PUBLIC_KEY` — Web Push VAPID public key
- `VAPID_PRIVATE_KEY` — Web Push VAPID private key
- `VAPID_SUBJECT` — VAPID subject (mailto: email)
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` — client-side VAPID public key

</details>

## 0.23.0 - 2026-04-04

- **New:** The docs have one place for all information: about, questions, architecture and API.

<details>
<summary>Technical notes</summary>

### Security

- Replace `unsafe-inline` CSP with nonce-based policy via custom server proxy (`proxy.js`) (#226)
- Remove `unsafe-eval` from CSP in production; keep for dev only (#226)

### Infrastructure

- Run migration container as non-root user (#227)
- Standardize Docker user to built-in `node` user (#228)
- Rename Docker workflow display names for clarity
- Consolidate duplicated code and extract shared utilities
- Standardize quoting in CI workflows and reformat openapi.json

### Frontend

- Consolidate /about, /faq, /architecture, /brandkit, /discord into unified /docs section
- Add MDX authoring support via @next/mdx with remark-gfm
- Add docs layout with sidebar navigation (desktop persistent, mobile dropdown)
- Migrate ProgressExplainer from architecture to FAQ page
- Move API documentation (OpenAPI/Swagger) to /docs/api
- Remove standalone /discord page (absorbed into /docs/about)
- Update HeaderNav, BottomNav, Footer, and sitemap to reference /docs routes

</details>

## 0.22.3 - 2026-04-04

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### CI & Infrastructure

- Upgrade from Node 22 to Node 24 (ships npm 11 natively)
- Remove npm@11 pin from CI and Dockerfiles — no longer needed
- Pin GitHub Actions to commit SHAs and upgrade to latest versions
- Add CI, CodeQL, and dependency review workflows with branch protections
- Remove SonarCloud from CI — replaced by local vitest coverage
- Add Prisma generate step to CI before build
- Fix duplicate CodeQL trigger on pull_request
- Fix pagespeed workflow: push to orphan metrics branch, fix syntax errors
- Remove commented-out metrics steps referencing METRICS_TOKEN
- Add .prettierignore for auto-generated openapi.json

### Tests

- Raise unit test coverage from 66% to 85% (619 tests across 69 files)
- Add 9 new test files: Footer, Auth, Header, DocsClient, Navigation, Wings, formdata, initializeOpenapi, rebroadcast route
- Extend utils and umami tests with edge cases and error paths
- Fix vitest coverage exclusions (.js→.mjs glob mismatch)
- Suppress console noise in test output via global mocks
- Align smoke tests with new error schema, use TEST_SERVER_URL

### Code Quality

- Extract shared helpers to reduce duplication
- Remove debug console.log from initialize.worker.mjs
- Simplify Event card and improve timeline date handling
- Run Prettier

### Docs

- Explain why Production always builds migrate image (#217)
- Clarify Prettier pre-commit command and CI check; fix README indent

</details>

## 0.22.2 - 2026-04-03

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- Include Docker pull commands in GitHub Release notes

</details>

## 0.22.1 - 2026-04-03

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Release Workflow Fix

- Switch Production Docker auth from expired PAT to `GITHUB_TOKEN`
- Remove release-please (conflicted with manual tagging)
- Add GitHub Release job with changelog extraction to Production workflow
- Fix changelog extraction: use state-machine awk, add empty-body validation

</details>

## 0.22.0 - 2026-04-02

- **New:** The docs explain how the site calculates if an event is on track.
- **Better:** The timeline shows events in proportion to their time.
- **Better:** The map stays in view while you scroll on a computer.

<details>
<summary>Technical notes</summary>

### Phase 9: Dashboard & Timeline Polish

#### Features

- Proportional timeline rail: replace block segments with proportional dots, ghost day circles, and gap-aware separators
- Merge rail into single container with overlapping dots and tick marks
- Sticky galaxy map on desktop when sidebar overflows
- Sticky scroll hint with animated arrow on desktop hero layout
- Right-align timeline day header accent on mobile
- Show active faction label in Stats heading
- Rebrand footer to "Ministry of Truth" with full-width accent line
- Add ghost-border color to Tailwind theme
- Add ProgressExplainer component with heartbeat animation and recharts dependency
- Color-code evaluateProgress pace text by status (green/white/red)
- Event card hover highlights corresponding timeline rail dot (glow + scale)

#### Bug Fixes

- Top-align galaxy map by spanning it across alerts row
- Increase top-padding on timeline day headers for clearer separation
- Left-align timeline day header text on mobile
- Inline pace text with due-time on active event cards
- Rename `--color-ghost-border` to `--color-ghost` for Tailwind v4 compatibility
- Stretch EventCard to fill grid row height
- Remove left accent and right ghost-border from event cards
- Scope background overlay to main element only
- Migrate Event component to Tailwind with status-based accent colors
- Move pace indicator inline with event label in EventCard
- Map attack animation turns black — add glow and alert indicators
- Fix timeline rail dot ordering — invert vertical axis so top = most recent

#### Refactors

- Remove redundant galaxy map hover tooltip component

#### Chores

- Delete AI working docs (plans, specs, debates) — tracked in docs instead
- Consolidate CSS files and reintroduce responsive header scroll-hide
- Replace gutters wrapper with fragment on home page

</details>

## 0.21.0 - 2026-04-02

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

### Infrastructure & Code Quality

#### Security

- Add HSTS header to close Checkmarx security finding
- Update CSP to allow external analytics and error tracking scripts

#### Infrastructure

- Replace Playwright with Vitest smoke tests, update docker-compose for local dev (#202)
- Consolidate package.json scripts — remove 4 redundant commands (#201)
- Automate production releases with tag-triggered GitHub Releases
- Self-heal missing migrate image in staging CI

#### Code Quality (desloppify)

- Fix server action directives — remove from pipeline, standardize in queries
- Refactor rebroadcast queries and route validation order
- Standardize query return shapes across `db/queries/`
- Standardize auth/error handling in `api.mjs`
- Fix contract lies in utils — explicit returns, docstrings, error logging
- Restore module-level `'use server'` on `api.mjs` — required for client imports

#### Chores

- Disable link prefetching, reorganize README security section

</details>

## 0.20.0 - 2026-03-31

- **New:** The live page has a timeline with the events of each day.
- **New:** The live page shows how many events were won and lost.

<details>
<summary>Technical notes</summary>

### Phase 8: Timeline Visual Redesign

#### Features

- Add TimelineSection with vertical rail and date grouping below dashboard
- Add WarSummary component with win/loss counts (replaces timeline in sidebar)
- Add compact variant to Event card for resolved events
- Add `groupEventsByDay` utility with date labeling
- Add snap scroll container with TimelineSection below dashboard
- Refine timeline layout — unified scroll, smart map fit, season events in StatGrid
- Redesign timeline rail — per-segment mobile, circle+line desktop (#186)

#### Bug Fixes

- Match sidebar-map column gap to page gutters (6rem / 96px)
- Timeline rail polish — alignment, breakpoints, grid scaling

</details>

## 0.19.0 - 2026-03-30

- **Better:** The history page has a new name and address: `/archives`.
- **Better:** The site works better on tablets, on wide screens and on very small phones.

<details>
<summary>Technical notes</summary>

### Phase 7b: Responsive Polish & SEO

#### Features

- Rename `/war` to `/archives` with in-universe SEO copy
- Add permanent redirect `/war` → `/archives`
- Add canonical URLs and `og:url` to all pages
- Add in-universe Super Earth propaganda copy to error and placeholder pages
- Show FactionTabs icon + text together at sm:+
- Show FactionTabs icons in sidebar at lg: (#167)
- Desktop & wide responsive layout (#168)

#### Bug Fixes

- Small phone responsive — faction icons, grid overflow, viewport warning
- Map invisible on `/war` at md:, move nav switch to md: breakpoint
- CSS audit — delete global button styles, unify overlays, fix tokens
- Show header Status/GitHub icons above 250px instead of sm:
- Hide BottomNav at lg: via unlayered CSS media query
- Add horizontal and vertical padding to desktop dashboard grid
- Restore sr-only h1 lost during sidebar restructure (#167)

#### Security

- Fix timing attack vulnerability in password comparison

#### Refactoring

- Simplify responsive overrides after review
- Extract map callbacks to named functions

</details>

## 0.18.0 - 2026-03-30

- **Better:** On a computer, the information is beside the map and the menu is in the header.
- **Better:** The site works better with a screen reader.

<details>
<summary>Technical notes</summary>

### Phase 7a: Tablet Responsive & Accessibility

#### Features

- Dashboard sidebar layout at lg: breakpoint (#167)
- Add header page navigation links at lg: (#167)
- Galaxy map max-width at md:, reset at lg: (#167)
- StatGrid 4 columns at md: (#167)
- Alerts horizontal scroll at md: (#167)
- Hide BottomNav at lg: breakpoint (#167)
- Add md: gutter breakpoint and lg:pb-0 on main (#167)
- Restore SEO content on homepage, expand sitemap, fix noindex gaps (#123)

#### Bug Fixes

- Page-level WCAG accessibility fixes (#152)
- Semantic HTML improvements for screen readers (#150)
- Form accessibility — error linking, table headers, avatar alt (#151)
- Add missing h1 headings across all pages (#149)

#### Chores

- Delete redirect stubs for `/api` and `/docs` pages
- Delete unused Button component (#169)
- Clean up api-reference documentation

</details>

## 0.17.0 - 2026-03-29

- **New:** Event cards show if an event is ahead or behind.
- **New:** On a phone, you swipe through the events of a war.

<details>
<summary>Technical notes</summary>

### Phase 6b: Mobile Polish & Documentation

#### Features

- Add interactive data-flow architecture page
- Refactor `evaluateProgress()` to structured return, fix div-by-zero, surface pace in UI
- Mobile carousel for WarTimeline — swipeable cards replace range slider
- Apply brandkit design tokens to all pages
- Restyle BottomNav — horizontal layout, spacing, font sizes
- Migrate OG image from static PNG + API route to file convention

#### Bug Fixes

- Add CSP headers to `next.config.mjs` to unblock sign-in page
- Remove awkward "On track by 0 points" label

#### Refactoring

- Centralize event/status constants and remove prototype code

#### Chores

- Update doc references, fix Mermaid FK-UK syntax
- Move loadout builder spec + plan to GitHub issue #162
- Add grouping and schedule alignment to dependabot config

</details>

## 0.16.0 - 2026-03-28

- **Fixed:** The map shows all captured sectors. Before, a finished defend could hide some of them.

<details>
<summary>Technical notes</summary>

### Infrastructure

- Chain seed script after `prisma migrate deploy` in `Dockerfile.migrate` — historical season data is now automatically seeded on deployment

### Features

- On-demand season fetching: `/war` page derives season selector from current season number instead of querying DB. Missing seasons are fetched from the official Helldivers API and stored on first request via `fetchAndSeedSeason()`
- Deleted `getSeasonList.mjs` query — no longer needed

### Bug Fixes

- Fix map sector calculation: only pass active events to `computeMapState()` on live homepage and OG image. Completed defend events were overwriting campaign score-based sector ownership, causing fewer sectors to appear captured than the score warranted
- Affects: `src/app/page.jsx`, `src/app/api/og/route.js`

### Debugging Technique

- Used Chrome DevTools MCP to parse live DOM sector classes and extract RSC payload data, comparing `points` vs `points_taken` field values across all three factions to identify the root cause

</details>

## 0.15.0 - 2026-03-28

The site gets its own look, made for a phone first.

- **New:** A phone has a menu at the bottom of the screen.
- **New:** You can show the numbers for all enemies or for one enemy.
- **Better:** The colours of the enemies are the same as in the game.

<details>
<summary>Technical notes</summary>

### Phase 5: Design System

- Create design token system (`src/styles/tokens.css`) with colors, surfaces, fonts, spacing
- Integrate tokens into Tailwind v4 `@theme` block with 0px radius overrides
- Load Space Grotesk and Inter via `next/font/google`
- Create `/brandkit` visual reference page (palette, typography, spacing, components)
- Fix faction colors to match game icons: Bugs=orange, Cyborgs=dark red, Illuminate=cyan
- Standardize card component: right-side accent line, grid-based layout

### Phase 6: Mobile-First Dashboard

- Add BottomNav component (fixed bottom tab bar: Live/History/About)
- Add FactionTabs segmented control (Global/Bugs/Cyborgs/Illuminate)
- Add StatGrid 2×2 data card grid with faction filtering
- Rewrite Event cards with right-side accent, status-based background tinting
- Rewrite Alerts as full-width stacked banners (replacing carousel)
- Complete homepage rewrite with DashboardClient mobile-first layout
- Update war history page for mobile-first single column
- Slim header on mobile (hide nav links, BottomNav handles primary nav)
- Migrate `.card` class from Tailwind hardcoded to design tokens
- Update war outcome badge to use design tokens

</details>

## 0.14.0 - 2026-03-27

- **New:** You can share a link to one event in a war.
- **Better:** Pages load faster.

<details>
<summary>Technical notes</summary>

### Security

- Migrate update endpoint auth from query param to Bearer token header
- Upgrade API key hashing from MD5 to SHA-256
- Normalize auth patterns across all protected endpoints

### Code Quality (desloppify)

- Add 210 unit tests across 16 files (validators, queries, utilities)
- Migrate `api.mjs` and `post.mjs` to `tryCatch` pattern, fix `db.post` → `db.review`
- Rename all enum and validator files from `.js` to `.mjs` for consistency
- Standardize rebroadcast query structure, remove dead code
- Deduplicate logic, simplify utilities, remove unused exports
- Add `evaluateProgress` utility for live event progress tracking
- Add `'use server'` directives where missing

### Performance

- Fix React rendering waterfalls, reduce bundle size, improve caching (#146)

### Features

- Timeline deep-linking with URL hash navigation
- Lost sector visibility improvements on war page
- Season URL redirect (bare `/war` → current season)

### Chores

- Move OG image spec/plan to completed
- Remove deprecated `TODO.md`
- Run prettier formatting pass

</details>

## 0.13.0 - 2026-03-26

- **New:** A shared link shows a picture of the galaxy map with the current war.

<details>
<summary>Technical notes</summary>

- Dynamic OG image generation showing galaxy map with live war progress
- Extract SVG path geometry into shared `src/enums/mapPaths.mjs`
- Extract `getWarOutcome` into shared utility with unit tests
- Refactor `Map.jsx` to consume shared path data
- Add OG route smoke test

</details>

## 0.12.0 - 2026-03-26

- **Fixed:** The site gives the correct result for old wars.

<details>
<summary>Technical notes</summary>

- Add Vitest testing infrastructure with node environment, v8 coverage, and `@`/`@test-utils` path aliases
- Add global mocks for NextAuth v5 `auth()`, Prisma client (all models), and Next.js modules
- Add test utilities: `createMockRequest`, `createMockSession`, `createMockModel`
- Migrate Playwright smoke tests from `tests/` to `src/__tests__/e2e/` (aegis conventions)
- Configure Playwright screenshot-on-failure and trace-on-first-retry
- Add `docs/06-testing.md` — testing conventions, mock factories, API route testing patterns
- Add starter unit tests for `tryCatch` utility (100% coverage)
- Fix war outcome detection: data-derived algorithm replaces lookup table, verified against 137 wiki seasons (0 mismatches)

</details>

## 0.11.0 - 2026-03-26

- **New:** Each past war shows victory or defeat, and a slider moves the map through time.
- **Better:** API: `/api/h1/rebroadcast` needs an API key.

<details>
<summary>Technical notes</summary>

- Phase 3: Gate `/api/h1/rebroadcast` behind API key validation (Bearer token + MD5 hash lookup)
- Phase 4: War Outcome & Interactive Timeline on `/war?season=N`
    - Victory/Defeat banner derived from snapshot + event data
    - Interactive timeline scrubber (`<input type="range">`) with event markers
    - Extract `computeMapState` pure utility from Galaxy (no more shared mutable state)
    - Refactor Galaxy to accept `mapState` prop
    - Re-enable attack event visualization on the map
    - Native `<select>` season dropdown replaces 155-button grid
    - Exclude active season from history (homepage shows live war)
    - Sort snapshots by time ascending in campaign query
- Merge `/about`, `/docs`, `/api` pages into single `/about` page with Swagger UI
- Add blinking red "Live" nav item linking to homepage
- Restructure navigation: site links | external links (heartbeat + GitHub) | user section
- Dashboard link moved into user avatar (clickable) section
- Fix homepage Galaxy map visibility on desktop (fixed-position width regression)
- Sync OpenAPI spec with actual response format (`time`/`code`/`message` fields)
- Fix rebroadcast `after()` closure bug and analytics URL copy-paste error
- Fix documentation inaccuracies across all 5 doc files

</details>

## 0.10.0 - 2026-03-26

- **New:** The homepage is a live dashboard with the galaxy map, the numbers and the events.
- **New:** You can look at each past war. All 156 are there.

<details>
<summary>Technical notes</summary>

- Restructure homepage as live war dashboard (galaxy map, faction stats, event timeline)
- Repurpose `/war` as historical season browser with season selector
- Create `/about` page for relocated marketing content (about, discord, API)
- Update navigation: rename "War" to "History", add "About" link
- Add `getSeasonList` query for season selector
- Update sitemap with `/war` and `/about` entries
- Update layout metadata to reflect dashboard purpose
- Upgrade to Next.js 16 with Turbopack default bundler
- Upgrade to Prisma 7.5 with `@prisma/adapter-pg` driver adapter
- Phase 1 backend: restructure Prisma schema — unify events into `h1_event`, add `h1_live`, drop redundant tables (`h1_campaign`, `h1_defend_event`, `h1_attack_event`, `h1_statistic`)
- Phase 2 backend: add `h1_live_snapshot` and `h1_event_snapshot` tables for time-series data
- Add in-memory snapshot throttle system (15-min stats, 10-min events)
- Wire snapshot capture into the polling pipeline
- Add seed files for all 156 past seasons
- Add database migration for Phase 1 schema rewrite
- Implement fluid typography with CSS `clamp()` for responsive text scaling
- Add ESM `"type": "module"` to `package.json`
- Add Vitest smoke tests (`npm run test:smoke`)

</details>

## 0.8.0 - 2025-12-09

- **Better:** The site has a new layout, with a menu for phones.

<details>
<summary>Technical notes</summary>

- Completely rework the website layout and structure
    - Add Active component
    - Update Navigation with Github links and umami event tracking
    - Update HomePage to say more about the project (actual landing page)
        - Features
        - About
        - Roadmap
    - Update Footer to have a proper sitemap, legal and donate links.
    - Move the detailed map a new /campaign page
    - Move stats to the /stats page
- Add Mobile Navigation
- Add JSON LD to Event component
- Add robots.txt
- Add sitemap.js to generate sitemap.xml
- Update Umami tracking to only run in production.
- Remove NodeMailer and email/password login from auth.

</details>

## 0.7.4 - 2025-12-09

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- fix react2shell

</details>

## 0.7.3 - 2025-06-24

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- Add Github Action to generate PageSpeed Insights Metrics
- Update favicon.ico so there's less whitespace (more icon)
- Add loaderio verification file

</details>

## 0.7.2 - 2025-06-20

- **Fixed:** The Cyborg sectors are in the correct order on the map.

<details>
<summary>Technical notes</summary>

- Update Timeline to display nothing when no events are present.
- Fix Cyborg map order
- Update and reorganise README.md
- Add CodeQL and Dependabot badges to README.md

</details>

## 0.7.1 - 2025-06-17

- **Better:** Only sectors with an attack pulse red on the map.

<details>
<summary>Technical notes</summary>

- Update Umami tracking code(s)
- Update Tooltip to always show inside body
- Hidden campaigns now correctly display as 0 progress
- "in_progress" (contested region) doesn't pulse red. Only "active" (Defend & Attack Events) should pulse red.

</details>

## 0.7.0 - 2025-06-16

- **New:** The map shows running attacks and defends.
- **Better:** The page refreshes itself each 30 seconds.

<details>
<summary>Technical notes</summary>

- Add reload.js to reload the page in client every 30 seconds.
- Update Map
    - show attack events (flashing)
    - show defend events (flashing)
    - Homeworld Tooptips
- Update Header to hide and show on scroll
- Update Timeline to show human readable time
- Update umami to use environment variables
- Fix Timeline
    - fix text color in Firefox & Chrome light modes
- Fix Map
    - progress styling in Firefox & Chrome
    - active event keeps showing up after finishing
- Fix Lighthouse bugs
    - Image sizing
    - WebP Fixes
    - Caching

</details>

## 0.6.3 - 2025-06-11

- **New:** Events show their time, a progress bar and an icon.

<details>
<summary>Technical notes</summary>

- add human readable time to attack and defend events
- add progress bar with points and percentage
- add event type icons

</details>

## 0.6.2 - 2025-06-11

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- remove console.logs
- fix bug showing 0% Sol System
- rename layout2 to layout
- remove footer (temporarily)
- add season time
- track api calls as events instead of page visits.
- initialize.env.mjs - check if all .env variables are set.
- add proper favicons
- fix layout

</details>

## 0.6.1 - 2025-06-09

- **New:** The page shows the numbers of the war.

<details>
<summary>Technical notes</summary>

- Fixes to get Docker working (again).
- Responsive fixes
- code split Galaxy into:
    - Galaxy.jsx
        - Map.jsx & Map.css
        - Tooltip.jsx & Tooltip.css
- Adjust Tooltop
    - show percentage bar
    - show points earned/max
- Adjust Timeline
    - proper styling
- Create War Stats

</details>

## 0.6.0 - 2025-06-09

- **New:** The map shows captured and lost regions, with their names.
- **New:** A timeline lists all attacks and defends.

<details>
<summary>Technical notes</summary>

- Update Galaxy.jsx functionality
    - show captured regions (yellow border, yellow color)
    - show in_progress region (gold border, faction color)
    - show lost region (dark/transparent)
    - hover tooltip over regions to show region name

- Create Timeline.jsx component
    - show list of all defend/attack events, sorted by start_time

</details>

## 0.5.4 - 2025-06-08

- **New:** API: `/api/h1/campaign` gives the data of the current war or of a past war.

<details>
<summary>Technical notes</summary>

- rewrite update logic to avoid having to generate complete season list.
- update worker to use .env variables for key and interval
- update route.js & rebroadcast.mjs for new logic
    - working POST /api/h1/rebroadcast
- update route.js & getCampaigns().mjs for new logic
    - working GET /api/h1/campaign
    - working GET /api/h1/campaign?season=[season]

</details>

## 0.5.3 - 2025-05-31

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- rebroadcast now attempts to fetch data if it's not available locally before erroring out on season (get_snapshots) requests.
    - it will not fetch data for status (get_campaign_status) requests, because that data is continiously updated by the worker.
    - it will not longer check last_updated and trigger automatic updates in after().
        - current campaign's data is continiously updated by the worker.
        - old data will never change, and an update should thus only be triggered manually.
- GET /api/h1/campaign/ -> complete current/latest season data
- GET /api/h1/campaign?season=[season] -> complete specific season data

</details>

## 0.5.2 - 2025-05-30

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- add server-side umami tracking to api routes
- adjust instrumentation.js
    - to make use of the new update functions to initialize the database with the current campaign
    - to add a node.js worker that will continiously update the database every 20 seconds

</details>

## 0.5.1 - 2025-05-30

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- rework update functions
    - add `/api/h1/update` route to test update functionality
    - separate `update` directory
    - code split into:
        - fetch.mjs -> functions to fetch data from the API
        - status.mjs -> standalone function to update current status
        - season.mjs -> standalone function to update specified season
    - separate upsert queries for each data type
        - upsertAttackEvents.mjs
        - upsertCampaigns.mjs
        - upsertDefendEvent.mjs
        - upsertDefendEvents.mjs
        - upsertIntroductionOrder.mjs
        - upsertPointsMax.mjs
        - upsertSeason.mjs
        - upsertSnapshots.mjs
        - upsertStatistics.mjs

</details>

## 0.5.0 - 2025-05-28

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- status badges in README.md
- /docs works in SSR mode
- generate opengraph-image at /api/og
- moved openapi spec to /public/openapi.json and adjust /Docs page
- moved prisma to production dependencies (as to run migrations from the docker container)
- cleaned up github action workflows
    - deleted manual.docker.yml
    - disabled status.docker.yml
    - created staging.docker.yml
        - added NODE_ENV=staging to build-args
        - added manual dispatch option (replaces manual.docker.yml)
    - edited release.docker.yml, added NODE_ENV=production to build-args
    - adjusted Dockerfile to support build-arg "NODE_ENV"

</details>

## 0.4.2 - 2025-05-28

- **New:** The site is online for testing, with its first galaxy map.

<details>
<summary>Technical notes</summary>

- migrate openapi generation to instrumentation.js -> npm run build removes all comments from the code, so it cannot be generated live.
- add umami.js
- add Galactic Map
- add Stats
- Docker fixes
- Hosted and available at staging.helldivers.bot

</details>

## 0.4.1 - 2025-05-20

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- create `/api/openapi` route.js that uses swagger-jsdoc and the JSDoc comments in `/api/h1/\*\*/\*.js` to generate an OpenAPI spec.
- create `/docs` page.jsx that uses swagger-ui-dist to render the OpenAPI spec.

</details>

## 0.4.0 - 2025-05-20

- **New:** API: the first version gives the status of the war and its history.

<details>
<summary>Technical notes</summary>

- implement Prisma Models for helldivers1 data
- POST /api/h1/rebroadcast
    - get_campaign_status
    - get_snapshots
- updateStatus.mjs
- updateSnapshot.mjs
- validate works in docker

</details>

## 0.3.3 - 2025-05-19

- **New:** You can make and delete API keys.

<details>
<summary>Technical notes</summary>

- Flesh out the Dashboard
    - Show list of API keys
    - Create new API key
    - Delete existing API key
- zod for validation
- Validate works in docker

</details>

## 0.3.2 - 2025-05-15

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- Add nodemailer provider to auth
- Flesh out Frontend layout
- Add json-ld to Homepage
- Create Posts button ("use server")
- Show Posts

</details>

## 0.3.1 - 2025-05-12

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- Validate auth still works in docker

</details>

## 0.3.0 - 2025-05-12

- **New:** You can sign in.

<details>
<summary>Technical notes</summary>

- Add dependencies for next-auth
- Configure [Auth](https://authjs.dev/getting-started/installation?framework=Next.js)
- Adjust Prisma Schema to support authentication
- Add pages and components to handle authentication

</details>

## 0.2.0 - 2025-05-11

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- Change Github Actions to only build for amd64 -> this is so I can properly use the Labels in the Dockerfile, without requiring the use of annotations. [read more](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry#adding-a-description-to-multi-arch-images)
- Added and configured PrismaORM
- Added .example.env file
- Switched whole project to JavaScript (once again I am convinced typescript doesn't actually help, but only put spokes in your wheels).
- Working Docker build with PrismaORM

</details>

## 0.1.0 - 2025-05-10

No change that a visitor sees.

<details>
<summary>Technical notes</summary>

- initialize project with `npx create-next-app@latest`
- Configure next.config.js to use output: 'standalone', which will be used by the container
- Configure Dockerfile, docker-compose.yml and .dockerignore to build a working container
- Configure Prettier and make it sort Tailwind CSS classes
- Add Chokidar to watch for changes in the src folder and run linting and prettier
- Add README.md, CHANGELOG.md, LICENSE
- Add Github Action to manually build the container and push it to Github Container Registry
- Add labels to Dockerfile
- Add some folder structure to the project
    - src/app -> routable content
    - src/components -> reusable components
- Add Github Action to automatically build and push the container to Github Container Registry on every tagged commit, and create a new release on Github.

</details>
