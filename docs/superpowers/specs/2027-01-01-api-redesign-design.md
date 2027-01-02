# API redesign: design

Status: approved by Andrei, revision 2, 2027-01-01. Steps 1 to 3 of the build order are built. Scope: the game data endpoints under `/api/h1/` and `/api/v1/h1/`.

## Verdict

One prefix, `/api/h1`, and no version number. Six read endpoints and rebroadcast. An API key is always necessary.
The live feed of the site becomes about 15 times smaller. No migration and no new index is necessary.

## Decided by Andrei, 2027-01-01

- No version numbers. Compatibility may break. All paths are under `/api/h1`.
- Rebroadcast stays as the cheap copy for old programs.
- A key is always necessary.
- The API gives live data, archive data by day, hour or range or complete, and calculated totals.

## Why there are two prefixes today

`/api/h1/*` came first, for the site and for rebroadcast. In June 2026 issue #434 added `/api/v1/h1/*` for the public API, so that a later
change could become `v2`. The old paths stayed. Nobody needed the version, so the second prefix goes.

## What is wrong today (measured)

| Finding | Evidence |
|---|---|
| The live page gets the whole war every 10 s | 497 KB JSON, 69 KB gzip on day 18 of war 163. It grows each day |
| Every page embeds the same data | The HTML of `/docs/api` is 960 KB, 96 KB on the wire |
| `status?mode=latest` and `map` read the whole war to answer with 3 rows | `getCampaign` reads 2 x 16,563 rows for war 160: about 330 ms in the local test. The 3 rows alone: 3 ms |
| One war of history costs 34 requests | 500 rows per page and 3 rows per time. 2.4 MB in total |
| Two endpoints for one series | `status` and `stats` have the same key (war, faction, time) |
| A war without statistics says 0 players | Statistics start on 2026-05-13, in war 157 |
| The running war can be cached for 1 h | `?season=163` counts as closed, only `current` counts as live |
| The order in which factions join is wrong for some wars | `introductionOrder` swaps two factions in 38 of 160 wars (known from the map work) |
| Rebroadcast is not a drop-in copy | It puts the answer in `{time, code, message, data}`. The docs page says that it does not. Four fields are absent |

Use, from the GlitchTip request counts (the server records 100 %):

| Endpoint | Requests | Not an error | Since |
|---|---|---|---|
| `POST /api/h1/rebroadcast` | 76 | 5 | 2026-10-04 |
| `GET /api/v1/h1/map` | 448 | 375 | 2026-06-21 |
| `GET /api/v1/h1/status` | 120 | 43 | 2026-06-21 |
| `GET /api/v1/h1/stats` | 118 | 44 | 2026-06-21 |
| `GET /api/v1/h1/season` | 102 | 10 | 2026-06-21 |
| `GET /api/h1/campaign` | 1,932 | 1,778 | 2026-04-09 |

The counts do not show who called. They can contain our own tests and staging.

## Data reach

| Data | Reach | Step |
|---|---|---|
| Campaign points and status | War 1 (2015-02-25) to now | 24 h to war 156, 15 min from war 158. War 157 is mixed |
| Events | War 1 to now, 6,270 events, all with players at start | Exact start and end |
| Statistics | 2026-05-13 (war 157) to now | 15 min |
| Event progress | The code dates from 2026-04-15. Not measured: no access to that table | 15 min |

## The endpoints

| Endpoint | Answers |
|---|---|
| `GET /api/h1/live` | The running war, all that the homepage shows |
| `GET /api/h1/wars` | The list of all wars |
| `GET /api/h1/wars/{war}` | All that is known about one war, without the time series |
| `GET /api/h1/history` | The time series: per day, hour or 15 minutes, for one war, a range or everything |
| `GET /api/h1/map?at=` | The map at any past moment |
| `GET /api/h1/stats` | Calculated totals over all wars |
| `POST /api/h1/rebroadcast` | The copy for programs of the official API. No change |

Andrei asked what is missing. Three things were not in his list and are in this design: the map at a past moment, the sector captures in order
(both from issue #541), and the progress of each battle. The homepage forecasts are part of `/live`.

### Rules for all GET endpoints

- **Success**: `{ "data": … }`. `/history` adds `"nextCursor"`. Nothing else is in the envelope.
- **Error**: `{ "error": { "code", "message", "parameter" } }`. Codes: `invalid_parameter`, `unauthorized`, `forbidden`, `not_found`,
  `method_not_allowed`, `rate_limited`, `unavailable`, `internal`. An unknown parameter is an error, so a typing error is visible.
- **Time**: ISO 8601 in UTC, in and out. Durations are in seconds and say so in the name.
- **Names**: `war` is the number. A faction is `bugs`, `cyborgs` or `illuminate`. `sector` is 1–10, 11 is the homeworld, 0 is Super Earth.
- **Unknown is `null`**, never 0.
- **Key**: `Authorization: Bearer <key>`. Limits per key, not per IP address: 120 requests per minute, and 30 for `/history`.
- **Cache**: `private, max-age=10` when the request can contain one of the two newest wars, else `max-age=3600`.
  The worker writes the last data of a war after the next one starts.
- **ETag** from the app version, the URL and `h1_season.last_updated`. A 304 then costs one small query.
- **No fetch from the official API.** A war that is not stored is a 404. The seed holds wars 1–162, and the poller stores the running one.

### GET /api/h1/live

```json
{ "data": {
  "war": 163, "startedAt": "2026-12-14T13:14:47Z", "updatedAt": "2027-01-01T22:01:35Z",
  "factions": [
    { "faction": "bugs", "status": "active", "joinedAt": "2026-12-16T13:29:53Z",
      "points": 83323, "pointsMax": 462840, "sectorsHeld": 1, "front": { "sector": 2, "percent": 80.03 },
      "players": 174, "missions": 86790, "missionsWon": 51439, "kills": 18101385, "deaths": 362003,
      "accidentals": 90657, "shots": 83271571, "hits": 38211547 } ],
  "map": { "…": "the same shape as /map" },
  "events": [ "… all events of this war, the active ones with their progress" ],
  "last24h": { "…": "average players and the trend of the kills" },
  "forecasts": { "…": "the forecasts that the homepage shows" } } }
```

### GET /api/h1/wars/160

```json
{ "data": {
  "war": 160, "status": "lost", "startedAt": "2026-07-21T23:00:47Z", "endedAt": "2026-09-17T11:08:01Z",
  "durationSeconds": 4968434, "decidedBy": "cyborgs",
  "counts": { "defendsWon": 20, "defendsLost": 72, "attacksWon": 0, "attacksLost": 5 },
  "snapshotSeconds": 900, "hasStatistics": true,
  "factions": [ "… the final state, in the shape of /live" ],
  "events": [
    { "id": "defend-5081", "type": "defend", "faction": "illuminate", "sector": 6, "sectorName": "Prometheus System",
      "status": "lost", "startedAt": "2026-07-23T10:07:01Z", "endsAt": "2026-07-23T12:37:01Z",
      "points": 427, "pointsMax": 539, "playersAtStart": 132,
      "progress": [ { "time": "…", "points": 0 } ] } ],
  "timeline": [
    { "time": "2026-07-21T23:00:47Z", "type": "war_started" },
    { "time": "2026-07-23T12:38:01Z", "type": "event_started", "faction": "illuminate", "sector": 5, "eventId": "defend-5082" },
    { "time": "2026-07-23T15:08:01Z", "type": "event_lost", "faction": "illuminate", "sector": 5, "eventId": "defend-5082" },
    { "time": "2026-07-23T15:08:01Z", "type": "sector_lost", "faction": "illuminate", "sector": 5, "accuracySeconds": 0, "eventId": "defend-5082" },
    { "time": "2026-07-24T08:59:53Z", "type": "sector_captured", "faction": "bugs", "sector": 7, "accuracySeconds": 902, "eventId": null } ] } }
```

- `GET /api/h1/wars` gives the first block of each war, up to `hasStatistics`.
- `progress` is `null` for a battle from before the recording.
- Timeline types: `war_started`, `war_won`, `war_lost`, `faction_joined`, `faction_defeated`, `event_started`, `event_won`, `event_lost`,
  `sector_captured`, `sector_lost`. They come from `src/update/warChanges.mjs`, which already makes the Discord and push messages.
- `accuracySeconds` says how long before `time` the change can have been: about 900 with 15-minute data, about 86,400 in the old wars.
- **Limit:** in wars 1–156 a sector that changes twice in one day is not visible. With only one snapshot per day, the timeline of wars 160 and 162
  found 52 of 62 and 51 of 57 captures, and 59 of 74 and 36 of 42 losses. The docs page must say this.

The timeline of war 160 has 333 entries: 41 KB JSON, 4 KB gzip. Its 97 events are 20 KB, 3 KB gzip, without `progress`.

### GET /api/h1/history

| Request | Answer |
|---|---|
| `/history?war=160` | One war per day |
| `/history?war=160&interval=15m` | One war, complete |
| `/history?from=2026-08-01&to=2026-09-01&interval=1h` | A range. It can cross wars |
| `/history` | All wars per day |

```json
{ "data": [
  { "time": "2026-08-15T00:00:00Z", "war": 160, "factions": {
      "bugs":       { "status": "active", "points": 229840, "pointsTaken": 441977, "players": 66, "kills": "…" },
      "cyborgs":    { "status": "active", "points": 199851, "pointsTaken": 303005, "players": 26, "kills": "…" },
      "illuminate": { "status": "active", "points": 79515,  "pointsTaken": 170125, "players": 49, "kills": "…" } } } ],
  "nextCursor": null }
```

- `interval`: `1d` (default), `1h` or `15m`. An entry holds the last state in its interval. `time` is the start of the interval.
- The statistics are counters that only grow in a war. `players` is the exception. Before 2026-05-13 they are all `null`.
- `limit` is at most 6,000 entries, which is also the default. The longest war so far has 5,521, so one war is always one answer today.
- `cursor` holds the time and the war, because two wars can share one day.
- An entry is in the range if its own `time` is: at or after `from`, and before `to`.

Sizes with points and players only. The other counters make them larger.

| Request | Entries | Requests | JSON | gzip |
|---|---|---|---|---|
| War 160 per day | 59 | 1 | 13 KB | 1.5 KB |
| War 160 per hour | 1,381 | 1 | 298 KB | 29 KB |
| War 160, 15 min | 5,521 | 1 (now 34) | 1,191 KB | 106 KB |
| All wars per day | 4,491 | 1 | 1,316 KB | 128 KB |
| All wars per hour | 10,001 | 2 | 2,900 KB | 289 KB |
| All wars, 15 min | 26,775 | 5 | 7,716 KB | 741 KB |

### GET /api/h1/map?at=2026-08-15T12:00:00Z

```json
{ "data": {
  "war": 160, "at": "2026-08-15T12:00:00Z",
  "basedOn": { "before": "2026-08-15T11:59:51Z", "after": "2026-08-15T12:14:57Z" },
  "fronts": {
    "bugs": { "status": "active", "sectorsHeld": 5, "sectors": [
      { "sector": 5, "name": "Xi Tauri Region", "capital": "New Haven", "status": "captured", "percent": 100, "eventId": null },
      { "sector": 6, "status": "in_progress", "percent": 67 } ] } },
  "superEarth": { "status": "captured", "eventId": null } } }
```

The example is shortened. `percent` is `null` for a past attack on a homeworld, because only its last points are stored. The time alone says which war it is. Without `at` it is the map now.
`basedOn` says how good the answer is: the two snapshots around the moment. I tested the reconstruction on wars 158–162.
With 15-minute data 99.8 % or more of the fronts are equal to the stored state.
With one snapshot per day, as in wars 1–156, 97.8–98.9 % are equal to the 15-minute reconstruction.

### GET /api/h1/stats

The numbers of the `/stats` page, from the same queries: wars won and lost, per faction the defends and attacks won and lost, the records
(longest war, longest chain of lost sectors), and the totals of kills, deaths, missions, shots, hits and accidentals.
`statisticsSince` is `2026-05-13`, because those totals do not cover the older wars. Each total uses the last counter of each war, never a sum of snapshots.

## Each current endpoint

| Endpoint | Decision |
|---|---|
| `/api/h1/live` | Becomes the public live endpoint with a key. The site moves to its own feed first |
| `/api/h1/rebroadcast` | Kept, no change in the code. The docs page gets the truth about the wrapper and the absent fields |
| `/api/h1/update` | Kept, no change. The poller does not change |
| `/api/v1/h1/status`, `stats`, `season`, `map` | Removed. `/live`, `/history`, `/wars` and `/map` replace them |
| `/api/h1/campaign` | Removed. First find the source of its `HEAD` requests (320 since 2026-09-28): it can be an uptime monitor |

## The live page

A browser cannot keep a key secret. So the site gets its own feed, `/api/h1/site/live`, without a key and not in the public docs.
It has the present shape, so the components do not change. It loses `playerTimeseries` and keeps the last 25 h of `snapshots`.
The event log gets one past map from `/api/h1/site/map` when a visitor selects an event.

| Live payload, day 18 | JSON | gzip |
|---|---|---|
| Now | 497 KB | 69 KB |
| New | 33 KB | 5.5 KB |

Each page embeds the same small object. The change needs two releases: an open tab of the old version polls `/api/h1/live` and must get
an answer there to reload itself. So the public `/live` starts one release later.
Push instead of polling (#298) is not built here. It can send the object of the site feed, so the design does not block it.

## Queries and indexes

Measured in a local Postgres 17 with the seed and wars 157–163 at 15-minute density. War 160 is the largest war. Production can differ.

| Need | Time |
|---|---|
| State of a war: newest row per faction | 3 ms (now about 330 ms) |
| Map at a time: two snapshots and the events of the war | 3 ms + 3 ms, and about 1 ms of calculation |
| Timeline: rows where the status or the number of sectors changes | 58 ms |
| History of war 160 per day / per hour | 14 ms / 42 ms |
| History of all wars per day / per hour / 15 min | 307 ms / 444 ms / 874 ms |
| List of wars | 21 ms |

Step 3, measured again on 2027-01-02 with its final query and all counters, wars 158–162 at 15-minute density, and a time limit of
5 seconds: war 160 takes 8, 20 and 48 ms per day, hour and 15 minutes. All wars take 48 ms per day. A page of 6,000 entries takes at most
78 ms in the query, and its answer is 3.8 MB without compression.

The indexes that exist are sufficient. `/history` has the lower rate limit because it is the most expensive endpoint.

## Build order

Each step is one pull request to `develop` with tests, the docs page, the OpenAPI description and a changelog note.

1. `/wars` and `/wars/{war}`, with the shared response, error, ETag and limit code.
2. `/map?at=`.
3. `/history`.
4. `/stats`.
5. The site feed: `/api/h1/site/live` and `/api/h1/site/map`. The site moves to them.
6. After the release of step 5: the public `/live`, and the removal of `/api/v1`, `/api/h1/campaign` and their code.

Steps 1–4 do not touch the live page. A comment on issue #541 after step 3 needs Andrei's approval.
Roadmap: a new milestone "Developers can read the full war history" between M8 and M9, before the loadout builder.

## Left out

Push (#298), loadout sync (#346), leaderboards (#233), cross-origin access from a browser page, CSV, webhooks.

## Council

Two rounds on 2027-01-01 with the seats that Andrei named. The brief and the answers: `.planning/research/2027-01-01-api-council.md`.

| Seat | Verdict | Round 1 | Round 2 |
|---|---|---|---|
| GPT Astra 6.3 | Adopt the six endpoints, with changes | 9/10 | 9/10 |
| Gemini 4 Neon | Adopt the six endpoints, with changes | 8/10 | 9/10 |

Both agree: six flat paths, a separate site feed in two releases, pages with a cursor of time and war, rebroadcast without a code change,
battle progress in the API, and totals from the last counter of each war. All of this is in the design.

| Difference | Astra | Neon | This design |
|---|---|---|---|
| Battle progress | In `/history` | `/wars/{war}?include=eventProgress` | In `/wars/{war}`, always. It belongs to a battle, and no parameter is necessary |
| Site feed | `/api/h1/site/live` | `/api/site/live` | `/api/h1/site/live`, because Andrei wants all paths under `/api/h1` |
| Default `limit` of `/history` | 1,000 | 1,000 | 6,000. Both seats prefer 1,000 for speed. With 6,000, a caller that asks for one war gets the complete war |

Open risk, named by Neon: many large `/history` requests can load the shared database. The limit of 30 per minute per key is the protection.
Step 3 measures the query plan with a time limit for each interval before the merge.
