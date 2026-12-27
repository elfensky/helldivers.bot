# Mobile and screen reader test before 0.105.0

**Date:** 2026-12-26
**Question:** Does helldivers.bot work on a simulated iPhone and a simulated Android phone, also with a screen reader? Does anything block the release of 0.105.0?
**Tested:** `develop` at `5fa7e7b3`, production build, on a local server with an invented account and invented channels
**State:** tested. No application code changed. Each fix below is a proposal.
**Spec of the new part:** [Discord direct messages: design](../specs/2026-12-24-discord-direct-messages-design.md)

## Verdict

**Nothing found blocks the release of 0.105.0.** The direct messages work on both phones: switch on, change,
save, test, stop, Back and Forward, and the app on the home screen.

The main problems concern people who use a screen reader. Most of them are older than 0.105.0, but the new card
has the same ones, because it uses the same component as the channel cards.

## Devices

| | iPhone | Android |
|---|---|---|
| Device | iPhone 17, Simulator | Pixel 9, emulator |
| System | iOS 27.3 | Android 17 (API 37.2) |
| Browser | Safari | Chrome 149.0.7827.5 |
| Screen reader | VoiceOver of iOS 27.3 | TalkBack 17.0.0 |

**How real the screen reader tests are.** Both are the real screen readers, not an accessibility tree. The
Simulator of iOS 27.3 contains VoiceOver (Settings, Accessibility). Swipes and double taps were real touch
events. The speech was read from the caption panel (VoiceOver) and from the TalkBack log. Limits:

- On Android, a script sometimes set the start position, because exploring with one finger did not work in the emulator.
- On the iPhone, a tap on the element set the start position.
- Nobody listened to the sound.

**How Discord was replaced.** The server answered each request to Discord itself and refused all other hosts. No
message went to Discord. The answers "sent", "refused" (403), "webhook deleted" (404) and "no answer" are therefore
imitations. The Discord page for the permission was a local copy with the buttons Authorize and Cancel in the
test of the whole path. The signed-in session was also set by the test server.

## Findings

"New" means: visible in the direct messages card of 0.105.0. "Old" means: already in an earlier release.

| # | Severity | Device | Age | What happens | Proposed fix |
|---|---|---|---|---|---|
| 1 | Medium | both, screen reader | old (2026-04-07), all pages | "Connection: polling" and "Connection: live" are spoken about every 10 seconds. They interrupt the reading. | Remove `role="status"` from `StatusDot`. Announce at most the change to and from "offline". |
| 2 | Medium | iPhone, VoiceOver | old and new card | After each change of a checkbox, the VoiceOver cursor jumps to "Skip to content" at the top of the page. 4 of 5 changes in the messages card, 1 of 1 in a channel card. Plain test pages with the same form structure do not do it. **The cause is not known.** | First repeat it on a real iPhone. Then find the cause. |
| 3 | Medium | both, screen reader | old and new card | After Save and after "Send a test", the result is spoken, but the cursor goes to the top of the page. The person must swipe back through the whole page. Cause: `NewsCard` disables the whole `fieldset` during the request, and a disabled button loses the focus. | Do not disable the `fieldset`. Block a second submit in the handler and use `aria-disabled` on the buttons. |
| 4 | Medium | both | old, channels only | "Stop news in this channel" gives no confirmation. The card disappears, the view jumps, and the cursor goes to the top of the page. | Show "Stopped" with the focus on it, as the messages card does. |
| 5 | Medium | both | old, channels only | A deleted channel shows as connected again after Back, until a reload. This happens after a stop that Discord did not answer (both phones), and after a test that finds a deleted webhook (tested on Android). | Call `revalidatePath('/profile', 'layout')` in both cases, and keep the message visible. |
| 6 | Medium | both | old and new card | Unsaved changes are lost without a question at Back inside the site. On the iPhone also at a reload and at Back out of the site, because Safari does not show that question. | Keep a draft in `sessionStorage`, or save each checkbox at once. |
| 7 | Low to medium | both | old | `/sign-in` depends on the session, but its header allows a cache of 30 seconds plus 60 seconds. Right after a sign-in or a sign-out, the old page can show. | Exclude `/sign-in` from the `s-maxage` rule in `next.config.mjs`. |
| 8 | Low to medium | iPhone, home screen app | old | The labels of the bottom bar are in the zone of the home indicator. Taps worked in the Simulator. | `viewport-fit=cover`, and `padding-bottom: env(safe-area-inset-bottom)` on the bar. |
| 9 | Low to medium | iPhone | old | Safari zooms in when a field gets the focus and stays zoomed. The field text is 14.24 px, and Safari zooms below 16 px. | 16 px text in fields on touch devices. |
| 10 | Low | Android, TalkBack | new | After "Stop messages to me", "Stopped" is spoken in full, but the TalkBack cursor lands on the Home button of Chrome (2 of 2). VoiceOver is correct. | Set the focus again a moment after the browser dialog closes. Check it on a real phone first. |
| 11 | Low | both, screen reader | old | Bottom bar: no name for the navigation and no "current page". TalkBack also reads the symbols ("◈ ARCHIVES"). | `aria-label`, `aria-current="page"`, `aria-hidden` on the symbols. |
| 12 | Low | Android, zoom 200 % | old | The name and e-mail on the profile break into one letter per line. "DOCS" is cut off. `/`, `/sign-in` and `/docs/notifications` are wider than the screen. | Let the head of the profile wrap. Remove the fixed widths. |
| 13 | Low | both | old | Targets below 44 px: status and GitHub icons (24 px), home link (31 px), profile name (15 px), "Enable notifications" (18 px), buttons on `/` and `/archives` (40 px), "Show" (24 px), buttons on `/docs/notifications` (33 px) and `/legal` (32 to 36 px). The Discord cards are correct (44 px or more), except one link inside a sentence. | More padding, or a larger invisible touch area. |
| 14 | Low | iPhone, VoiceOver | old and new card | After Save, VoiceOver first says "The test goes only to you." and then "Saved." | Set `unsaved` and the result in the same update. |
| 15 | Low | Android, TalkBack | old | Texts are read in pieces ("2", "of", "10", "channels"). Each checkbox needs three swipes. The avatar is two stops and does not say that it opens the account. The chart on `/stats` has no name. `/archives` has two main headings. An empty notification region is a stop. | One text per sentence, `aria-label` on the avatar link and the chart, one `h1`. |
| 16 | Low | Android, TalkBack | old | The focused element can be under the bottom bar. | `scroll-padding-bottom` with the height of the bar. |
| 17 | Low | both | old and new card | An open card is closed again after Back. The scroll position is correct. | Optional: keep the open card in the address (`#…`). |
| 18 | Low | iPhone, landscape | old | The header and the bottom bar leave about half of the height. | Hide the bottom bar at a small height. |
| 19 | Low | both | old | The label "Scroll →" covers "FRONTEND" in the diagram on `/docs`. | Move the label out of the diagram. |

A side finding for developers: `scripts/start-standalone.sh` copies `public` into `public/public` if the folder
exists from an earlier run. Production is not affected.

## Test 1: Back and Forward

The gesture and the button gave the same result on both phones, where both could be tested.

| Steps on `/profile/discord` | Expected | Android | iPhone |
|---|---|---|---|
| Open a card, go to API keys, Back | same place, card open | place correct, card closed (17) | the same |
| Stop messages to me, Account, Back | messages are off | pass | pass |
| Change a checkbox, tap a tab | the page asks | pass | pass |
| Change a checkbox, Back inside the site | the page asks | **fail** (6) | **fail** (6) |
| Change a checkbox, reload | the page asks | pass | **fail** (6) |
| Change a checkbox, Back out of the site | the page asks | pass | **fail** (6) |
| Change a checkbox, close the tab | the page asks | no question, Chrome offers "Undo" | not tested |
| Send me war news, Discord, Back, and again | the page works | pass | pass |
| `/sign-in?to=discord` signed in and signed out, Back | no loop | pass | pass |
| Stop a channel, Discord answers, Account, Back | channel is gone | pass | pass |
| Stop a channel, Discord does not answer, Account, Back | channel is gone | **fail** (5) | **fail** (5) |
| Test a channel with a deleted webhook, Account, Back | channel is gone | **fail** (5) | not tested |

A swipe from the edge does not conflict with the map, the tables or the diagram. No page is wider than the
screen at 100 % zoom.

## Test 2: app on the home screen

| Steps | Android | iPhone |
|---|---|---|
| Add to the home screen, start | pass, opens without the browser bar | pass |
| Move between pages, Back | pass, Back closes the app only from the first page | pass, with the swipe |
| Send me war news, Discord, return | pass, X or Back returns to the page | pass, opens in a sheet with X |
| Whole path with the local Discord copy | not tested in the app | pass: Authorize, the sheet closes, "Direct messages are on" |
| Session | shared with Chrome | **not shared with Safari**: the person must sign in again in the app (behaviour of iOS) |

## Test 3: touch and layout

| Check | Result |
|---|---|
| Bottom bar and system bar | Android pass. iPhone: finding 8, only in the home screen app |
| Targets of 44 px | finding 13 |
| Landscape | Android pass. iPhone: finding 18 |
| Largest system text | neither browser applies it to a page, so nothing changes |
| Zoom | 150 % pass. 200 %: finding 12 |
| Keyboard over a field | Android pass. iPhone: the field stays visible, finding 9 |
| Reduced motion | pass, no animation runs |

## Test 4: screen readers

| Steps | Expected | TalkBack | VoiceOver |
|---|---|---|---|
| Read `/profile/discord` from the top | logical order, headings, regions | pass | pass |
| Card, closed and open | name, role, state | pass, "collapsed", "expanded" | pass, "Button, Heading, Collapsed", "Expanded" |
| Profile tabs | current page is spoken | pass | pass |
| Do nothing for 40 seconds | silence | **fail** (1) | **fail** (1) |
| Change a checkbox | state is spoken, cursor stays | pass | **fail** (2) |
| Save | "Saved" is spoken, cursor stays | spoken, **cursor lost** (3) | spoken, **cursor lost** (3) |
| Send a test | "Test sent" is spoken, cursor stays | spoken, **cursor lost** (3) | spoken, **cursor lost** (3) |
| Test, Discord does not answer | the error is spoken, cursor stays | spoken, **cursor lost** (3) | not tested |
| Test, Discord refuses | message with the cursor on it, then "Send me war news" | pass | pass |
| Stop messages to me | question, then "Stopped" with the cursor on it | spoken, cursor on the browser bar (10) | pass |
| Stop news in this channel | question, then a confirmation | **fail** (4) | **fail** (4) |
| Create an API key without a name | error with the cursor on the field | pass | not tested |
| Skip link | goes to the content | pass | not tested |
| Swipe past the bottom bar | browser bar, no trap | pass | pass |
| Tables on `/docs/notifications` | column headings are spoken | pass | not tested |

## Not tested

- **A real phone.** Sound, vibration, exploring with a moving finger, speed and the real home indicator.
- **The real Discord.** The real permission page after a sign-in, a real message, and the change to the Discord app.
- **Sign-in with Discord, Google or Apple.** No account was used.
- **The Forward swipe from the right edge on the iPhone.** The tool cannot do it. The Forward button works.
- **An installed Android app package (WebAPK).** Chrome made a shortcut, because the test site is on `localhost`.
- **VoiceOver on other pages than `/profile/discord`**, and other browsers, older systems and tablets.
- **Contrast.** Some grey texts look weak. Nobody measured them.

## Check on a real phone

1. iPhone, VoiceOver on, `/profile/discord`: open the card and double-tap a checkbox. Does the cursor stay on the
   checkbox (finding 2)?
2. iPhone and Android: wait 30 seconds without a touch. Is "Connection" spoken (finding 1)?
3. Android, TalkBack on: stop the messages. Is the cursor on "Stopped" or on the browser bar (finding 10)?
4. iPhone, app on the home screen: tap each entry of the bottom bar. Does the home indicator get in the way (finding 8)?
5. Both: "Send me war news" with the Discord app installed. Does Back return to the page?

## Suggested order

1. Findings 1 and 3: small changes in one component each, with an effect on every screen reader user.
2. Finding 2, after the check on a real iPhone.
3. Findings 4 and 5 together: both are in the end of a channel.
4. The rest with other work on the same component.
