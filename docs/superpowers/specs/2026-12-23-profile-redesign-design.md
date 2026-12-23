# Profile page redesign: design

Status: structure, look and phone header decided by Andrei, 2026-12-23.

## Intent

`/profile` was one long column: admin tools, account, API keys, then Discord. Most visitors sign in for Discord,
which was last. On a 390 px phone, the result of a new Discord connection was 1040 px below the top, and the page
was 4076 px high with three channels. The site header had no profile link below 640 px.

Success: a visitor finds each part without scrolling past the others, sees that a connection worked, and can open
and leave the profile on a phone.

## Approaches

| | A. One page | **B. Sub pages, Account first (selected)** | C. Sub pages, Discord first |
|---|---|---|---|
| `/profile` shows | Discord, API keys, account | Account, with cards that lead to Discord and API keys | Discord |
| Trade-off | About three times as long as C on a phone | One more tap to Discord | Account moves to another address |

C was recommended by GPT Astra and by the three role reviews, A by Claude Opus. Andrei selected "account first,
then discord, then api". Record: [council](files/2026-12-23-profile-redesign-design/2026-12-23-council.md). Clickable mockup
of all three with invented data: `files/2026-12-23-profile-redesign-design/mockup/index.html` (serve the folder; B is the
selected one, "recommended" on C is what Andrei saw).

## Decided by Andrei

- Link row in this order: Account `/profile`, Discord `/profile/discord`, API keys `/profile/api-keys`. Admins also
  get Admin `/profile/admin`.
- Look: dark cards with a title row, closed channel cards that open with `+`, one filled yellow button per page,
  orange only for a problem.
- The profile picture shows in the phone header on all pages, for signed-in visitors.

## Rules for the build

- **Each page checks the session itself** (`requireProfileUser`), because a Next.js layout does not run again when a
  visitor moves between sub pages. `/profile/admin` also checks the role, before it reads data. Each server action
  keeps its own check.
- The Discord callback returns to `/profile/discord?discord=<result>&channel=<id>`. The page compares the ID only
  with the channels of the user, shows that channel first and opens it. A reconnected channel keeps its settings, so the
  message does not say what it posts.
- The channels come from the database at once. The role names stream in later. Until then, the ping field is locked
  and keeps the saved value.
- All functions of the old page stay. Admin keeps its components, and only their titles change.
- Text for help is `text-text/75` (6.56:1). `text-text-muted` is 3.73:1, below the limit of 4.5:1.

## Non-goals

No client-side tabs, no overview tiles, no new notification settings, no change to web push or to the sign-in page.
