# War triggers 1/3: shared detector and web push

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One detector finds all war changes once per poll, and web push sends from its list.

**Architecture:** `src/update/warChanges.mjs` is pure: state in, list of changes out. `src/update/warState.mjs` loads that state and repeats the closing pass when a war result is missing. The `after()` block of `/api/h1/update` saves the new baselines first and then calls the senders. Plan 2 adds Discord as the second sender, plan 3 the settings page.

**Tech Stack:** Next.js 16 route handler, Prisma 7 / Postgres, Vitest 5, plain JavaScript with JSDoc. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-23-discord-announcements-design.md`

## Global Constraints

- Plain JavaScript with JSDoc, `checkJs` strict. No bare try/catch: use `tryCatch` (`src/shared/utils/tryCatch.mjs`).
- `getWarOutcome` is always called with `{ isCurrent: true }`, so an unclear war gives `running` and no message.
- The closing pass repeats only while the new war is younger than 15 minutes (900 s).
- Web push never sends sector changes.
- Tests sit beside their module. Commit as `andrei@lav.ren`. End commit messages with `Co-Authored-By: Claude Code <noreply@anthropic.com>`.
- Before the last commit of the plan: `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`. Without a local `.env`, prefix Prisma commands with `POSTGRES_URL=postgresql://x:x@localhost:5432/x`.

## Review Focus

- First run after the deploy (`prev_fronts` and `last_war_pushed` empty): only baselines are saved, nothing is sent. (Task 2, Task 3)
- The baseline is taken in the middle of a defence: a won defence must not read as "captured". (Task 2)
- A defeated faction shows as `active` once more after the war is won (war 162, 13:15:31 UTC): no "sector lost". (Task 2)
- HD1 fails during the repeated closing pass: the other changes of that poll are still sent. (Task 3)
- `last_war_pushed` is higher than the database's newest war (restored backup): nothing is sent, nothing throws. (Task 3)

---

### Task 1: Columns, table and lease state

**Files:**

- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261223120000_discord_announcements/migration.sql`
- Modify: `src/update/lease.mjs`
- Test: `src/update/lease.test.mjs`
- Modify: `vitest.setup.mjs` (add `discord_webhook: createModelMock()`)
- Docs: `src/app/docs/database/page.mdx` (new table, two new columns)

**Interfaces:**

- Produces: `claimLease(...)` → `{ prevEvents: object[]|null, lastSeasonObserved: number|null, prevFronts: Fronts|null, lastWarPushed: number|null } | null`
- Produces: `persistPollerState(holderId, { prevEvents?, lastSeasonObserved?, prevFronts?, lastWarPushed? })`
- Produces: Prisma model `discord_webhook`

- [ ] **Step 1: Write the failing tests** in `lease.test.mjs`

```js
test('returns the fronts and the push marker of the row', async () => {
    const fronts = { season: 163, factions: [{ status: 'active', held: 4 }] };
    vi.mocked(db.$queryRaw).mockResolvedValue([
        { holder_id: 'h1', prev_fronts: fronts, last_war_pushed: 162 },
    ]);
    expect(await claimLease('h1')).toMatchObject({
        prevFronts: fronts,
        lastWarPushed: 162,
    });
});

test('persists only the fields it gets', async () => {
    await persistPollerState('h1', { lastWarPushed: 162 });
    expect(db.worker_heartbeat.updateMany).toHaveBeenCalledWith({
        where: { worker_type: WORKER_TYPE, holder_id: 'h1' },
        data: { last_war_pushed: 162 },
    });
});
```

Existing `toEqual` tests of `claimLease` get `prevFronts: null, lastWarPushed: null`.

- [ ] **Step 2:** Run `npx vitest run src/update/lease.test.mjs`. Expected: the two new tests FAIL.

- [ ] **Step 3: Change the schema.** Add to `worker_heartbeat`: `prev_fronts Json?`, `last_war_pushed Int?`. Add to `User`: `discordWebhooks discord_webhook[]`. Add:

```prisma
// #region DISCORD ANNOUNCEMENTS
// One row per connected channel. `id` and `token` are Discord's webhook credentials:
// the token never goes to the browser, a log or an error report.
model discord_webhook {
    id          String   @id
    token       String
    user_id     String
    guild_id    String
    channel_id  String   @unique
    label       String
    ping_type   String?  // 'role' | 'user'
    ping_id     String?
    war_won     Boolean  @default(true)
    war_lost    Boolean  @default(false)
    war_started Boolean  @default(false)
    factions    Boolean  @default(false)
    battles     Boolean  @default(false)
    sectors     Boolean  @default(false)
    last_war    Int      // newest war result this channel handled
    created_at  DateTime @default(now())
    user        User     @relation(fields: [user_id], references: [id], onDelete: Cascade)

    @@index([user_id])
}
// #endregion
```

- [ ] **Step 4: Generate the SQL**, never write it by hand: `git show HEAD:prisma/schema.prisma > <scratch>/old.prisma`, then `npx prisma migrate diff --from-schema <scratch>/old.prisma --to-schema prisma/schema.prisma --script`. The output must only add: one `CREATE TABLE`, two `ADD COLUMN`, two indexes, one foreign key. Run `npx prisma generate`.

- [ ] **Step 5: Implement** the two fields in `claimLease` (`RETURNING` list and return value) and in `persistPollerState`.

- [ ] **Step 6:** Run `npx vitest run src/update/lease.test.mjs`. Expected: PASS.

- [ ] **Step 7:** Update the database docs page. Commit: `feat(db): add discord_webhook and the war trigger baselines`.

---

### Task 2: The detector

**Files:**

- Create: `src/update/warChanges.mjs`
- Test: `src/update/warChanges.test.mjs`

**Interfaces:**

- Consumes: `detectChanges`, `getWarOutcome`, `campaignFront`, `getEventRegionLabel`, `factions`, `SECTOR_COUNT`, `map` (`src/shared/enums/map.mjs`)
- Produces:

```js
/** @typedef {{ status: string, held: number }} Front */
/** @typedef {{ season: number, factions: Front[] }} Fronts  factions is indexed by enemy id */
/** @typedef {{ season: number, status: Array<{ enemy: number, status: string, points: number, points_max: number }>, events: object[] }} WarState */
/**
 * @typedef {{ kind: 'event_started'|'event_won'|'event_lost', event: object }
 *   | { kind: 'war_won'|'war_lost'|'war_started', season: number, enemy?: number|null }
 *   | { kind: 'faction_joined'|'faction_defeated', enemy: number }
 *   | { kind: 'sector_captured'|'sector_lost', enemy: number, region: number }} WarChange
 */
export function detectWarChanges({ prevEvents, prevFronts, wars }) // → { changes: WarChange[], events: object[], fronts: Fronts }
export function startMarker(wars) // → number: first value of a "last war" marker. Newest season with a clear result, else newest season - 1, else 0
export function withoutRepeats(changes) // → WarChange[]
export function changeText(change) // → { title: string, body: string }
```

`wars` is `WarState[]`, newest season first, at most two. `war_won` and `war_lost` are in the list on **each** poll while the war is one of the two newest. A sender compares `season` with its own marker. All other kinds appear once.

- [ ] **Step 1: Write the failing tests.** Read wars 1 and 161 from `prisma/seed/seasons/season-001.json` and `season-161.json` (add `type`; attacks get `region: 11`). War 162 is not in the seed, so its three captures are inline:

```js
const WAR_162 = [
    {
        type: 'attack',
        event_id: 938,
        enemy: 1,
        region: 11,
        status: 'success',
        points: 51151,
        points_max: 51151,
        start_time: 1795287061,
        end_time: 1795458601,
        season: 162,
    },
    {
        type: 'attack',
        event_id: 943,
        enemy: 0,
        region: 11,
        status: 'success',
        points: 15403,
        points_max: 15403,
        start_time: 1796916481,
        end_time: 1797022921,
        season: 162,
    },
    {
        type: 'attack',
        event_id: 944,
        enemy: 2,
        region: 11,
        status: 'success',
        points: 17632,
        points_max: 17632,
        start_time: 1797168422,
        end_time: 1797254041,
        season: 162,
    },
];
```

| Test                                                          | Assertion                                                                                                                                                                                  |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `war 162 is won`                                              | wars `[163 without events, 162]` → `changes` contains `{ kind: 'war_won', season: 162, enemy: 2 }`                                                                                         |
| `war 161 is lost`                                             | contains `{ kind: 'war_lost', season: 161, enemy: 0 }`                                                                                                                                     |
| `war 1 has no clear result`                                   | no `war_won` and no `war_lost`                                                                                                                                                             |
| `a running war gives no result`                               | newest war with two captures → no `war_won`, no `war_lost`                                                                                                                                 |
| `a higher season starts a war`                                | `prevFronts.season` 162, newest 163 → exactly one `{ kind: 'war_started', season: 163 }`, no faction or sector change                                                                      |
| `empty baselines give no change`                              | `prevEvents: null, prevFronts: null` → only war results; `fronts.season` is 163                                                                                                            |
| `a faction joins`                                             | `hidden` → `active` gives `faction_joined` and no sector change                                                                                                                            |
| `a faction falls`                                             | `active` → `defeated` gives `faction_defeated` and no sector change; its front is `{ status: 'defeated', held: 10 }`                                                                       |
| `a defeated faction stays defeated`                           | baseline `defeated`, row `active` with 0 points, same season → no change, front stays `defeated`                                                                                           |
| `sectors move one by one`                                     | held 3 → 5 gives `sector_captured` for regions 4 and 5; 5 → 3 gives `sector_lost` for 5 and 4                                                                                              |
| `a won defence gives no sector change`                        | held 5; defend on region 5 active with points under the border → no change; then `success` with points at the border → no sector change                                                    |
| `a baseline taken during a defence counts the sector as held` | `prevFronts: null`, active defend on region 5, points in sector 5 → `held` is 5                                                                                                            |
| `a lost defence loses the sector`                             | same start, then `fail` with points under the border → `event_lost` and `sector_lost` for region 5                                                                                         |
| `withoutRepeats`                                              | `faction_defeated` for enemy 2 removes `event_won` of an attack on enemy 2; `event_lost` of a defend on enemy 1 region 5 removes `sector_lost` for enemy 1 region 5; everything else stays |
| `startMarker`                                                 | `[163, 162 won]` → 162; `[163 running, 162 unclear]` → 162; `[162 won, 161]` → 162; `[]` → 0                                                                                               |

- [ ] **Step 2:** Run `npx vitest run src/update/warChanges.test.mjs`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement.** Rules that the tests do not fix alone:
    - `held` is `campaignFront(points, points_max).held`, at most 10. While an active defend event runs against the faction, `held` is the baseline's value. Without a baseline of the same season it is the attacked region, or for region 0 the calculated value.
    - `events` holds the newest war's events with only `type, event_id, status, enemy, region, season`: the shape that is stored in `prev_events` today.
    - Order of `changes`: war results (old war first), war started, factions, battles, sectors.

- [ ] **Step 4: Write the failing tests for `changeText`.** The three battle kinds keep the exact texts of `buildPayload` in `src/update/pushNotifier.mjs`; an unknown kind gives `Campaign Update`. New texts:

| Change                  | title                         | body                                                     |
| ----------------------- | ----------------------------- | -------------------------------------------------------- |
| `war_won`, 162          | `War 162 is won`              | `All enemy factions are defeated. Super Earth prevails.` |
| `war_lost`, 161         | `War 161 is lost`             | `Super Earth has fallen.`                                |
| `war_started`, 163      | `War 163 has begun`           | `Report for duty, Helldiver.`                            |
| `faction_joined`, 1     | `Cyborgs join the war`        | `A new front is open.`                                   |
| `faction_defeated`, 2   | `The Illuminate are defeated` | `Their homeworld is captured.`                           |
| `sector_captured`, 1, 3 | `Pictor Sector captured`      | `Cyborgs lose ground.`                                   |
| `sector_lost`, 1, 3     | `Pictor Sector lost`          | `Cyborgs gain ground.`                                   |

- [ ] **Step 5:** Implement `changeText`. Run the test file. Expected: PASS.

- [ ] **Step 6:** Commit: `feat(update): detect all war changes in one place`.

---

### Task 3: Load the state, send web push, connect the poll

**Files:**

- Create: `src/update/warState.mjs`
- Test: `src/update/warState.test.mjs`
- Modify: `src/update/pushNotifier.mjs` and `src/update/pushNotifier.test.mjs`
- Modify: `src/app/api/h1/update/route.js:205-217` and `route.test.mjs`
- Docs: `src/app/docs/notifications/` (page and flow configs), `data-flow/page.mdx`, `architecture/page.mdx`, `CHANGELOG.md`

**Interfaces:**

- Consumes: everything Task 2 produces; `updateSeason(season)`
- Produces: `loadWars(nowSec?: number): Promise<WarState[]>` in `warState.mjs`
- Produces: `notifyPush(changes: WarChange[], lastWar: number): Promise<void>` in `pushNotifier.mjs`. `checkAndNotify` is removed. `buildPayload(change)` stays exported (the admin test uses it) and takes its texts from `changeText`.

- [ ] **Step 1: Write the failing tests for `loadWars`**

| Test                                                 | Assertion                                                                                                                                                        |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `returns the two newest imported wars, newest first` | `h1_season.findMany` is called with `where: { last_updated: { not: null } }`, `orderBy: { season: 'desc' }`, `take: 2`; each status row carries its `points_max` |
| `repeats the closing pass for a young war`           | old war unclear, new war 60 s old → `updateSeason` called once with the old season, and the wars are read again                                                  |
| `stops after 15 minutes`                             | new war 901 s old → `updateSeason` not called                                                                                                                    |
| `does not repeat it when the result is clear`        | old war won → `updateSeason` not called                                                                                                                          |
| `a failed closing pass still returns the wars`       | `updateSeason` rejects → both wars returned                                                                                                                      |

The age of a war is `nowSec` minus the lowest `h1_status.time` of its season.

- [ ] **Step 2:** Run `npx vitest run src/update/warState.test.mjs`. Expected: FAIL. Implement. Expected: PASS. The latest status per faction needs `DISTINCT ON (season, enemy)`, as in `src/db/queries/getCrossSeasonStats.mjs:106`.

- [ ] **Step 3: Write the failing tests for `notifyPush`** (they replace the `checkAndNotify` tests)

| Test                                                      | Assertion                                                                           |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `sends one push per change`                               | one battle and one `faction_joined` → `sendNotification` twice for one subscription |
| `never sends sectors`                                     | only `sector_lost` → `push_subscription.findMany` not called                        |
| `sends a war result newer than the marker`                | `war_won` 162, marker 161 → sent, tag `war-162`                                     |
| `does not send an old war result`                         | marker 162, and marker 200 → not sent                                               |
| `without VAPID keys it does nothing`                      | no database call                                                                    |
| `a failed subscription read is logged and does not throw` | as today                                                                            |

Icons: `faction_*` use the faction icon; war changes use `/icons/superearth.webp`. Tags: `war-<season>`, `faction-<enemy>`.

- [ ] **Step 4:** Implement `notifyPush`, with `withoutRepeats` after the filter. Run `npx vitest run src/update/pushNotifier.test.mjs src/features/admin`. Expected: PASS.

- [ ] **Step 5: Write the failing route tests**
    - The state is saved **before** `notifyPush` runs, in one `persistPollerState` call with `prevEvents`, `prevFronts` and `lastWarPushed`.
    - Lease marker `null`: `notifyPush` gets `startMarker(wars)`, and that value is saved.
    - Lease marker 161 and `war_won` 162 in the list: `notifyPush` gets 161, and 162 is saved.
    - Lease marker 161 and war 162 still unclear: 161 is saved. `startMarker` is for the empty marker only; here it would hide the result that comes later.
    - The marker never goes down: lease 200, `war_won` 162 → 200 is saved.
    - `loadWars` returns `[]` → nothing is saved or sent.
    - `notifyPush` rejects → the response is still 200 and `reportError` gets `stage: 'push-notify'`.

- [ ] **Step 6:** Implement the `after()` block: load, detect, save, send. The senders run with `Promise.allSettled`, so plan 2 adds Discord as one more entry. Run `npx vitest run src/app/api/h1/update`. Expected: PASS.

- [ ] **Step 7:** Update the docs pages: one detector, two baselines, push also sends war and faction changes. Under `## Unreleased` in `CHANGELOG.md`: `- **New:** Push notifications also tell you when a war starts, is won or is lost, and when a faction joins or falls.` plus the technical note.

- [ ] **Step 8:** Run the four gate commands. Commit: `feat(push): send war and faction changes from the shared detector`.
