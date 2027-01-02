# helldivers.bot

[![CI](https://github.com/elfensky/helldivers.bot/actions/workflows/check-ci.yml/badge.svg?branch=develop)](https://github.com/elfensky/helldivers.bot/actions/workflows/check-ci.yml)
[![CodeQL](https://github.com/elfensky/helldivers.bot/actions/workflows/check-codeql.yml/badge.svg)](https://github.com/elfensky/helldivers.bot/actions/workflows/check-codeql.yml)
[![Staging](https://github.com/elfensky/helldivers.bot/actions/workflows/build-staging.yml/badge.svg)](https://github.com/elfensky/helldivers.bot/actions/workflows/build-staging.yml)
[![Release](https://github.com/elfensky/helldivers.bot/actions/workflows/build-release.yml/badge.svg)](https://github.com/elfensky/helldivers.bot/actions/workflows/build-release.yml)
[![Dependabot Updates](https://github.com/elfensky/helldivers.bot/actions/workflows/dependabot/dependabot-updates/badge.svg)](https://github.com/elfensky/helldivers.bot/actions/workflows/dependabot/dependabot-updates)
[![Time](https://wakapi.lav.ren/api/badge/elfensky/interval:any/project:helldivers.bot)](https://wakapi.lav.ren/leaderboard)
[![Metrics](https://raw.githubusercontent.com/elfensky/helldivers.bot/metrics/metrics.plugin.pagespeed.svg)](https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fhelldivers.bot%2F)

helldivers.bot caches the official Helldivers 1 API and stores the full history of every galactic war in PostgreSQL. It serves a live campaign dashboard, war archives, browser and Discord notifications, and a public API.

Full technical documentation lives in-app at [`/docs`](https://helldivers.bot/docs) (`src/app/docs/`).

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19 (+ React Compiler) on Node.js 26 |
| Styling | Tailwind CSS v4 (`@theme` tokens in `src/app/layout.css`) |
| Database | PostgreSQL + Prisma 7 (`@prisma/adapter-pg`) |
| Auth | BetterAuth — Discord, GitHub, and Google OAuth (optional) |
| Live and alerts | 10 s polling, Sonner toasts, Web Push (`web-push`), Discord webhooks and DMs |
| PWA | Serwist (`@serwist/next`) service worker + `localStorage` offline fallback |
| Observability | Sentry SDK → self-hosted GlitchTip, Umami v3 analytics (optional) |
| Testing | Vitest 5 (unit, HTTP smoke, Dockerized Playwright visual regression) |
| Deployment | Multi-arch Docker images on GHCR, Docker Swarm stacks via Arcane Git Sync |

## How it works

On startup, `src/instrumentation.js` validates required environment variables and runs pending Prisma migrations under a Postgres advisory lock. It then spawns a background worker thread (`public/workers/cron.js`).

Every replica runs the worker thread and calls `GET /api/h1/update` every `UPDATE_INTERVAL` seconds. Only the replica holding the `worker_heartbeat` lease polls the official API, validates with Zod, and writes to five normalized `h1_*` tables using 15-minute time buckets.

- **Frontend.** Includes an interactive SVG galaxy map, a scrollytelling event log, and a pinned mobile map synced to the scroll-hiding header (see `/docs/frontend-layout`). Open tabs poll every 10 seconds and work offline as an installable PWA.
- **Public API.** Keyed war archive endpoints (`/api/h1/wars`, `/api/h1/wars/{war}`, `/api/h1/map`, `/api/h1/history`) and `POST /api/h1/rebroadcast` are documented at `/docs/api` and `/api/openapi.json`. Legacy `/api/v1/h1/*` and `/api/h1/campaign` remain available during transition.
- **Internal routes.** `/api/h1/update` (`UPDATE_KEY`), `/api/h1/live`, `/api/healthcheck`, `/api/auth/[...all]`, `/api/notifications/subscribe`, `/api/discord/{connect,callback}`, `/api/umami`, and `/api/glitchtip`.
- **Optional user features.** Setting `BETTER_AUTH_SECRET` enables OAuth sign-in, Discord announcements and DMs, API keys, opt-in Gravatar, GDPR export and deletion, and `/profile/admin`. Without it, the public dashboard, archives, and stats still run normally.

## Local development

Local runs require Node.js 26 (`mise.toml`) and an existing PostgreSQL database.

1. Copy `.example.env` to `.env.development` and set `POSTGRES_URL`, `UPDATE_KEY`, and `UPDATE_INTERVAL`.
2. Install dependencies and generate the Prisma client:
   ```sh
   npm ci
   npx prisma generate
   ```
3. Start the dev server (applies pending migrations and seeds automatically before serving on `:3000`):
   ```sh
   npm run dev
   ```

### Common commands

| Command | Purpose |
| --- | --- |
| `npm run lint` / `npm run lint:fix` | ESLint 10 + Prettier |
| `npm run typecheck` | `tsc -p jsconfig.json --noEmit` |
| `npm run test:unit` | Vitest unit tests |
| `npm run test:smoke` | HTTP smoke tests against `:3000` (or `TEST_SERVER_URL`) |
| `npm run test:visual` | Visual regression tests inside the Playwright Docker container |
| `npm run build` | `next build && serwist build` |
| `npx prisma migrate dev --name <name>` | Create and apply a new migration |
| `npx prisma migrate reset` | Reset the local database |

## Docker

The target PostgreSQL database must already exist before starting a container.

```sh
docker build -f ./Dockerfile.app -t ghcr.io/elfensky/helldiversbot:staging .
docker build -f ./Dockerfile.migrate -t ghcr.io/elfensky/helldiversbot-migrate:staging .
docker compose up
```

To cross-compile for x86_64, use `docker buildx build --platform linux/amd64` in place of `docker build`.

CI builds and publishes multi-arch (`amd64` and `arm64`) images automatically. Merges to `develop` publish `:staging` and pin `deploy/staging` once `Check: CI` is green. Pushing a `v*.*.*` tag on `main` publishes `:production` and `:latest`, creates a GitHub Release from `CHANGELOG.md`, and pins `deploy/production`.

## Security scans

Run Checkmarx scans locally with these commands:

```sh
cx scan create --project-name "helldivers.bot" --branch "develop" --scan-types "sast, sca, iac-security" -s . --debug
cx scan create --project-name "helldivers.bot" --branch "develop" --scan-types "container-security" --containers-local-resolution --container-images "ghcr.io/elfensky/helldiversbot:local" -s . --debug
```

## Licence

**[AGPL-3.0-only](LICENSE)** — relicensed from MIT on 2026-08-12.

This project is served over a network, which is the case AGPL exists for. Plain GPL's copyleft triggers on *distribution*: anyone who runs a fork as a hosted API never distributes a copy, so they would owe nothing. AGPL §13 closes that — if you run a modified version and let people interact with it over a network, you have to offer them the source.

Everything released up to and including `v0.91.0` remains available under MIT; the change binds what comes after. MIT grants the right to sublicense, so contributions made under it can be carried forward — thanks to everyone who has contributed.

Fonts, images and icons carry their own licences; the credits are in [docs/website-standard.md](docs/website-standard.md#credits-and-licences-leg-08).
