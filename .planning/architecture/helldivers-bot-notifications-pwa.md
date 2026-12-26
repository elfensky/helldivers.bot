---
kind: component
title: Notifications and PWA
component: notifications-pwa
status: implemented
source_revision: 8f831f68b831926122aec0fefc515bd0def40bb1
source_evidence_date: 2026-11-09
---

# Notifications and PWA

[Architecture overview](helldivers-bot-architecture.md)

## What it does

Event-transition notifications (Sonner toasts + Web Notifications + web-push), war news in Discord
(channels and direct messages), the installable PWA (Serwist), offline fallback, and stale-version auto-reload.

### Moving parts

- `detectChanges` detects event transitions (started/won/lost) on both client (toasts + Web
  Notifications) and server (inside `detectWarChanges`). `LiveToasts` also shows catch-up
  toasts for active events on load.
- `detectWarChanges` (`src/update/warChanges.mjs`) is the one server-side detector. After each poll
  it compares the two newest wars with the lease-stored baselines and finds battle, war, faction and
  sector changes.
- The push notifier (`notifyPush`) filters that list. It drops sectors and war results that were
  sent before (`last_war_pushed`), sends web-push to each subscription's push service in batches of 50, and deletes subscriptions
  that answer 404 or 410. Without VAPID keys it does nothing.
- The channel sender (`notifyDiscord`) posts to the webhook of each connected channel in
  `discord_webhook`. The pass that finds the changes waits for it.
- The direct message sender (`notifyDirect`) is the third sender of the list. It messages each player in
  `discord_dm` with the bot token, at most 10 messages a second. It runs outside the pass, with one run at a time in
  each replica: a new list waits, and a list with only war results is dropped, because the next poll brings it again.
- A run of direct messages ends early at a `401`, at a `429` with a wait of more than 5 s, or when more than 5 and
  more than half of the last 30 messages fail. Then no player is deleted for a first refusal. A complete run deletes
  each player who refused.
- Both Discord senders share the toggle rules (`pickChanges`), and `last_war` in each row marks the newest war result
  that the channel or the player is done with.
- `/api/discord/connect` and its callback serve both kinds. The kind is the first part of `state` (`me` or
  `channel`), and it is read only after `state` matches the cookie. A player is stored only after Discord accepts a
  first message.
- Only endpoints of known push services are stored and contacted (`src/validators/isValidPushEndpoint.mjs`).
- Push subscriptions live in the `push_subscription` table, upserted on a unique `endpoint`; one
  "Enable notifications" button enables both web and push. A push carries the tag `event-<id>`, `war-<number>` or `faction-<id>`, and
  only the leader tab shows Web Notifications.
- PWA: `serwist build` generates `public/sw.js` (gitignored build artifact) from `src/sw.js` after
  `next build` (config: `serwist.config.js`, via `@serwist/next/config`), with a content-hash
  precache manifest; `skipWaiting: true`; custom push handlers in `src/sw.js`; last poll payload
  cached in localStorage for offline fallback.
- Stale-version reload, three layers. Next.js `deploymentId` mismatch on client-side routing
  (Next.js does the hard navigation itself). `appVersion` in `/api/h1/live` compared against the
  build-time version (~10 s detection). A `ChunkLoadError` handler in `src/instrumentation-client.js`
  (Sentry `beforeSend`, with an `unhandledrejection` fallback). The last two call `guardedReload()`
  (localStorage circuit breaker, 30 s TTL, max 3 attempts).

## Rules it keeps

- The `<Toaster>` is co-located inside `LiveToasts`, not the root layout, so `toast()` and
  `<Toaster>` share one Sonner module instance.
- Every app-initiated reload goes through `guardedReload()`; the only `location.reload()` is in
  `src/shared/utils/reloadGuard.mjs`.
- Only `src/shared/utils/discordApi.mjs` calls Discord. No log and no error report contains a webhook token or the
  Discord ID of a player.
- Without `AUTH_DISCORD_BOT_TOKEN`, no direct message is sent or offered, and no role can be selected for a ping.

## Code paths

- `src/shared/utils/game/detectChanges.mjs`: the event-transition detection.
- `src/features/notifications/LiveToasts.jsx`: the toasts and Web Notifications.
- `src/features/notifications/NotificationToggle.jsx`: the "Enable notifications" button.
- `src/app/api/notifications/subscribe/route.js`: the subscription store.
- `src/update/pushNotifier.mjs`: the server-side push, via `web-push`.
- `src/update/discordNotifier.mjs`: the sender for channels, and the shared toggle rules.
- `src/update/directNotifier.mjs`: the sender for direct messages.
- `src/shared/utils/discordApi.mjs`: all calls to Discord.
- `src/features/discord/`: the page section, its actions and the two connections.
- `src/app/api/discord/`: the OAuth routes for both connections.
- `src/sw.js`: the custom push handlers.
- `serwist.config.js`: the Serwist config.
- `public/site.webmanifest`: the installable PWA.
- `src/shared/utils/reloadGuard.mjs`: `guardedReload()`.
- `src/instrumentation-client.js`: the global `ChunkLoadError` handler.
- `src/shared/hooks/useLiveData.mjs`: the version layer and the offline cache (owned by the
  [Dashboard](helldivers-bot-dashboard.md)).

## Sources

- `AGENTS.md` § Architecture invariants checked against `src/update/pushNotifier.mjs`,
  `src/sw.js`, `serwist.config.js`, `src/shared/utils/reloadGuard.mjs` at `baedce55` on 2026-11-09.
- Each claim re-checked against the code at `8f831f68` on 2026-11-09.
- The claims about Discord checked against `src/update/`, `src/features/discord/`, `src/app/api/discord/` and
  `src/shared/utils/discordApi.mjs` at `efdc81ef` on 2026-12-26.
