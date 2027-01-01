# Council: API redesign, 2027-01-01

Design: `docs/superpowers/specs/2027-01-01-api-redesign-design.md`, which holds the synthesis. Seats: GPT Astra 6.3 and Gemini 4 Neon, high effort.
The answers of round 1 are shortened. Round 2 is summarised.

# 1. Intent
Redesign the game data API of helldivers.bot (Next.js 16, Postgres, Prisma, one maintainer, hobby site for the game Helldivers 1). Decide if the proposal below is the simplest complete design, and what is missing.

# 2. What the owner decided (fixed, do not reopen)
- No version numbers in the path. Breaking the old API is fine: almost nobody uses it.
- All paths live under /api/h1. Simplify the paths. Today there are two prefixes (/api/h1 and /api/v1/h1) for no good reason.
- He wants: (a) current live data, "any data from the homepage basically"; (b) war archive data: any season, what is known, player counts, and so on, "ideally the api could even request its data by the day/hour/... + ask for ranges + ask for everything"; (c) stats data: calculated total stats. His question: "Anything I'm missing?"
- POST /api/h1/rebroadcast stays. It is "the cheap backwards compatibility copy" of the official game API.
- An API key is always necessary for users of the API. It is free.
- No stored war data may be lost. Exactly one process polls the official API, and no design may add load there.

# 3. Facts (measured 2027-01-01)
- 163 wars ("seasons"), war 1 began 2015-02-25. War 163 is running. A war lasts about 3 to 9 weeks.
- Campaign points and status per faction: one snapshot per 24 h for wars 1-156, every 15 min from war 158, mixed in war 157.
- Events (defend/attack battles with exact start, end, result, points, players at start): all wars, 6,270 in total, at most 119 per war.
- Statistics (players, missions, kills, deaths, shots, hits, accidentals, completed planets; cumulative counters per faction except players): only since 2026-05-13 (war 157), every 15 min.
- Event progress (points of a battle every 15 min): recording code dates from 2026-04-15.
- Three factions: bugs, cyborgs, illuminate. Each has 10 sectors, then a homeworld (11). Sector 0 is Super Earth.
- Largest war (160, 57 days, 5,521 snapshot times): whole history with points and players, grouped per time: 1,191 KB JSON / 106 KB gzip at 15 min; 298 KB / 29 KB per hour; 13 KB / 1.5 KB per day. All wars per day: about 4,600 entries, estimated 1 MB. All wars at 15 min: about 27,000 entries, estimated 6 MB, and it grows about 35,000 entries per year.
- Sector captures and losses are not stored. They can be derived from the points with the detector that already makes the Discord and push messages. War 160: 333 timeline entries, 41 KB / 4 KB gzip, 58 ms query. In the wars with one snapshot per day about 15 to 20 % of the sector changes stay invisible.
- The map at any past moment can be rebuilt: 99.8 % or more of fronts correct with 15 min data, 98 % or more with daily data. Two index lookups, about 7 ms.
- The website polls its own feed GET /api/h1/live every 10 s per open page, without a key. It is 497 KB JSON / 69 KB gzip on day 18 of a war and grows, because it ships the whole war history. The page needs only the last 24 h for its forecasts: 33 KB / 5.5 KB gzip. The same object is embedded in every page of the site.
- The feed has an internal shape (database field names, a map object keyed by numeric id) that about 15 React components read. It also carries appVersion: an open tab reloads itself when a poll shows another app version for 60 s. If the feed answers an error, an old tab shows "offline" and does not reload.
- A browser cannot hold a secret API key, so the site itself cannot use a key.
- Later, server push (SSE) may replace the polling. The design must not block that.
- Rebroadcast today: it wraps the official body in {time, code, message, data} and omits four counters (defend_events, successful_defend_events, attack_events, successful_attack_events), which can be counted from the events. The docs page wrongly says that it returns the raw body. 76 POST requests in 3 months, 5 of them not an error.
- Rate limiting exists: one atomic Postgres upsert per request. ETag support exists.

# 4. Proposal
Public, GET, all with Authorization: Bearer <key>:
| Path | Answer |
|---|---|
| /api/h1/live | The running war, all that the homepage shows: factions with points, sectors held, front, players, kills and so on; the map; active events; all events of this war; 24 h baselines; forecasts |
| /api/h1/wars | List of all wars: start, end, duration, result, event counts, whether statistics exist, snapshot step |
| /api/h1/wars/{war} | All that is known about one war, except the time series: final state per faction, totals, all events, and a timeline in order (faction joined, event started/won/lost, sector captured/lost, faction defeated, war won/lost) with accuracySeconds for derived entries. {war} is a number or "current" |
| /api/h1/history?interval=1d or 1h or 15m&war=&from=&to= | Time series of points, status, players and statistics. One entry per time, with the three factions in it. Give a war, or a range that can cross wars, or nothing for everything |
| /api/h1/map?at= | The map now or at any past moment. The time alone identifies the war. basedOn names the two snapshots around it |
| /api/h1/stats | Calculated totals over all wars: wars won and lost, per faction: defends and attacks won and lost; kills, deaths, accuracy, friendly fire since statistics exist; records (longest war, longest chain of lost sectors) |
Kept: POST /api/h1/rebroadcast. Internal: GET /api/h1/update (worker only). Removed: /api/h1/campaign, /api/v1/h1/{status,stats,season,map}.
Shape: success {"data": ...}; error {"error": {"code","message","parameter"}}. ISO 8601 UTC times. Names, never numeric faction ids. Unknown is null, never 0. An unknown query parameter is a 400. ETag on each answer. 120 requests per minute per key.

# 5. Open points. Choose one option for each, or give a better one
1. Is anything missing for (a), (b), (c), or is any endpoint unnecessary? Are path names as simple as they can be? Is /history and /map beside /wars better than /wars/{war}/history and /wars/{war}/map?
2. The site's own feed has no key, but the public /live needs one.
   A: two routes. Public /api/h1/live with a clean shape and a key; the site polls an internal route, for example /api/site/live, in its internal shape. Deployed in two releases, so that old tabs still find the old route and reload.
   B: one route /api/h1/live that accepts a key OR a same-origin browser request (Sec-Fetch-Site). One shape for both, so the 15 components must change. The check can be forged.
   C: the site keeps /api/h1/live as internal; the public live data gets another name, for example /api/h1/wars/current.
3. "Ask for everything" in /history.
   A: no pages at all. An answer that would exceed 10,000 entries is a 400 which says what interval or range fits.
   B: pages with limit and cursor, as today.
   C: stream everything without a limit.
4. Rebroadcast.
   A: leave the code as it is and correct the docs page.
   B: make it exact: raw body and the four counters. This breaks the (about 5) successful callers.


# New facts, measured after round 1
- /history over all wars, query only, local Postgres 17, all 163 wars at production density: 1d: 4,491 entries, 1,316 KB / 128 KB gzip, 307 ms. 1h: 10,001 entries, 2,900 KB / 289 KB gzip, 444 ms. 15m: 26,775 entries, 7,716 KB / 741 KB gzip, 874 ms. A 15m page of 1,000 times with a lower time bound: 29 ms.
- Two wars can share one day or hour (one ends and the next starts), so (time, war) is the key of an entry, not time alone.
- Rebroadcast differs from the official format in more than the wrapper and the four counters. Official items also have: season in each campaign_status and statistics item, and max_event_id in each attack event. max_event_id is not stored. Our event items have extra fields (id, type). So option B cannot become byte-exact; it can become "raw body, counters and season added".

# Round 1 answers
## GPT Astra
Verdict: Adopt the proposal with changes. Separate the website feed, paginate history, and include recorded battle progress in the archive.
1. Keep the six public endpoints. A time range can cross wars, and a timestamp identifies the map. Include battle progress in /history and report actual data coverage per war.
2. A, two routes. Share the data retrieval code and keep separate response formats. Move the website feed to /api/h1/site/live before requiring a key on /live.
3. B, cursor pagination. A 10,000-entry limit already excludes the complete 15-minute archive. Default to daily intervals and let callers retrieve every available observation through successive pages.
4. A, preserve rebroadcast. Correct the documentation and list the four missing counters. The measured demand does not justify another compatibility change.
Strongest reasons: the six endpoints cover the requested uses without duplicate paths; separate feeds preserve the existing website and enforce keys consistently; pagination preserves complete archive access as the database grows.
Main risk: calculated totals can silently misrepresent incomplete records. Cumulative counters work like car odometers; adding every reading counts the same distance repeatedly. Use each faction's last valid counters per war, report coverage, calculate accuracy from total hits divided by total shots, test against wars with missing observations and counter resets.
Missing fact: do any consumers require the complete archive in a single request? Then a streamed export.
Score 9/10.

## Gemini Neon
Verdict: Adopt the flat /api/h1 API with three changes: cursor pagination for /history, expose event progress and coverage timestamps, and make rebroadcast an exact raw mirror. Keep the website's feed at /api/site/live via a two-release cutover.
1. Keep all 6 flat paths. Embed progress on active events in /live and expose it in the archive via /api/h1/wars/{war}?include=eventProgress (no new route). Include statisticsSince in /stats and hasStatistics / snapshotStep in /wars/{war}.
2. A, two routes, two releases. B's check is spoofed with curl; C leaves database-shaped JSON on /api/h1/live. The site can move /api/site/live to SSE later without a change to the public contract.
3. B, pages. All wars at 15m already exceed the cap and all wars at 1h will cross it within weeks. Default and maximum limit 6,000 entries with an ISO timestamp cursor: any single war at 15m (max 5,521) and all wars at 1d still return in one request with nextCursor null.
4. B, exact raw body and the four counters. The only reason for rebroadcast is drop-in compatibility, the docs promise the raw body, the counters are cheap, and breaking at most 5 successful requests is acceptable.
Main risk: repeated uncached history rollups or timeline derivations at 120 requests per minute saturate the shared Postgres. Detect with p95 latency, database CPU and the 304 rate.
Missing fact: measured query time of /history over all wars. If it takes seconds, rollup tables or stricter limits.
Score 8/10.

# Round 2 answers
## GPT Astra, 9/10
Rebroadcast A, document every difference. Battle progress in `/history`, because it is a time series. Site feed at `/api/h1/site/live`, under the
prefix that the owner chose. Page size 1,000 by default, 6,000 at most. The cursor must hold the time bucket and the war, because a timestamp alone
can skip entries. Main risk: incomplete statistics give misleading totals. Missing fact: 95th-percentile latency of concurrent 6,000-entry requests in production.

## Gemini Neon, 9/10
Rebroadcast A: changed from B, because `max_event_id` is not stored and an exact copy is thus impossible. Battle progress in
`/wars/{war}?include=eventProgress`. Site feed at `/api/site/live`, so that all of `/api/h1` needs a key. Page size 1,000 by default, 6,000 at most.
Main risk: aggregate queries at 120 requests per minute load the shared Postgres. Missing fact: latency and plan of a 1,000-entry page per day and per hour with a lower time limit.
