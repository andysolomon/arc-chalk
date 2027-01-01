# The iPhone editor

On a screen under 668 px the editor draws the Paper kit's boards 11, 12, 16, 17, 44, 45 and 69. Chalk opens on the list of Plays, and a tap opens one (ADR 0096). The Play's bar holds "Back to plays", the Play's name with its save state, Undo, Redo and More. One sheet floats over the dimmed field with "All 11" or one man's rows (ADR 0110), and is off the screen the rest of the time (ADR 0112). A button in the field's bottom left corner opens "All 11". Playback is a round button in the field's bottom right corner that opens into a pill. The field runs edge to edge between the bar and the tools, and nothing sits in the insets the phone reports (ADR 0090).

## Sub-features

- `next-iphone-bar` draws the bar with "Back to plays", the Play's name, "Undo", "Redo" and "More", and no tabs (board 11).
- `next-iphone-details` opens "Play details" from More: the open Play's Formation, its ball and the rest of its settings, in a panel over the dimmed field.
- `next-iphone-plays` opens Chalk on every Play, with the search, the filter and "New play" of the [plays sidebar](./plays-sidebar.md), with "Playbooks" and "Game Plans" on its title's line (board 16, amended by ADR 0096 and ADR 0097). A tap opens a Play, and "Back to plays" returns. A row's "⋯" puts its Play in a Play group (ADR 0098), and `tests/e2e/phone-play-groups.spec.ts` drives that. A row swiped to the left shows "Archive" and "Delete", and a full swipe archives the Play (ADR 0117). `tests/e2e/phone-play-swipe.spec.ts` drives the swipe.
- `next-iphone-same-place` returns to the open Play after a reload, and starts a new tab on the list.
- `next-iphone-sheet-heights` moves the sheet between closed (boards 11 and 17, amended by ADR 0112), "All 11" (board 44) and one man's rows beside a rail of all the men (board 12, amended by ADR 0110). On a defense, "All 11" starts with the zones nobody is in.
- `next-iphone-sheet-man` is one man's rows: the same pictures as the desktop's panel, each call a finger's height tall (ADR 0108). A line's numbers stand under its picture, and its call opens the pictures in a sheet over it.
- `next-iphone-sheet-more` is the three dots beside "Done" in the head of one man's rows. They open a sheet with his letter and looks, the four actions that flip, mirror, reset and clear him, and "Duplicate", "Bring forward", "Send back" and "Delete" (ADR 0106 and ADR 0108).
- `next-iphone-sheet-scroll` scrolls the sheet's list under a drag. A drag that starts with the list at its top puts the sheet away.
- `next-iphone-tap-a-man` goes from a tap on a man to his rows, with no stop at "All 11". A drag moves him and opens nothing. A tapped line leaves the sheet closed.
- `next-iphone-field-buttons` shows the count and the call on the button that opens "All 11". While one line is picked, "Edit route" stands beside it, named for the line's kind, and opens the line's rows (ADR 0112). Neither shows while a line is drawn.
- `next-iphone-more` lists "Play details", "Share…", "Present", "Print & export", "Zoom to fit", "Zoom to selection" and "Account" in More (board 45).
- `next-iphone-share-sheet` opens the Share panel as a sheet from "Share…" in More, with "Done" to put it away (board 69).
- `next-iphone-playback` plays the Play from the round button in the field's bottom right corner. The button opens leftward into a pill with the phase, the speed and the clock. The pill folds 2.5 seconds after the Play ends. Paused part way, it stays open until a tap elsewhere.
- `next-iphone-whole-glass` starts the bar at the top of the page and ends the tools at its foot when the phone reports no insets, as in Safari.
- `next-iphone-safe-areas` keeps every control clear of the insets the phone does report.
- `phone-concept-cards` opens "Concepts" from the tool row, two pictures to a row, the passes and then the runs. "All 11" starts with a "Line call" row on offense, which opens "Line calls".
- `phone-protection-calls` opens "Protections" from the "Protection" row under it, and "Protection adjustments" under the calls.

## How to get to it (user POV)

- Open Chalk on an iPhone, or on any screen under 668 px wide.
- Tap a Play in the list. Tap the arrow at the left of its bar to go back.
- Tap "More", then "Play details". Tap its × or the dimmed field to close it, or pull its head down.
- Tap a man on the field or his row in "All 11" for his rows. The rail at their left goes to another man, and its first tile goes to "All 11". "Done", a tap on the dimmed field or a pull down puts the sheet away. The three dots beside "Done" open a sheet of their own, and a tap over it closes only that one.
- Tap the button in the field's bottom left corner, such as "5 of 11", for "All 11". Tap a line, then "Edit route", for the line's rows.
- Tap "More" at the right of the bar, then "Share…".
- Tap the round play button in the field's bottom right corner. Tap the speed in the open pill to change it.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?seed=starter` in the dark theme, at 390×844.

`tests/e2e/phone-man-jobs.spec.ts` drives the rows of a receiver, a lineman and the quarterback. `tests/e2e/phone-shell-editor.spec.ts` drives every sub-feature on `phone-chromium` and `phone-webkit`. Run it with `$V drive tests/e2e/phone-shell-editor.spec.ts --project all`.

- **The bar.** `getByRole("banner", { name: "Tab bar" })` holds the heading `Stick — Thunder` and the buttons "Back to plays", "Undo", "Redo" and "More", and no navigation.
- **The list.** `getByRole("main", { name: "Plays" })` holds a `[data-play]` row for each Play, and the one with `aria-current="page"` is titled `Stick — Thunder`. Sideways it draws only the rows near the screen, so read `aria-setsize`, which is 8. `tests/e2e/phone-plays-list.spec.ts` drives the list and "Play details" and saves `phone-plays.png`, `phone-play-details.png`, `phone-plays-offline.png` and `phone-plays-sideways.png`.
- **The sheet.** `getByRole("complementary", { name: "Play inspector" })` carries `data-height`: `closed`, `all` or `man`. Closed, it is inert, so find it with `includeHidden: true`. Tap Y on the field for `man`, then press "Draw route" under the route tree, which closes it. Press "Show all 11" on the field for `all`.
- **The scroll.** At `all`, drag up inside `getByRole("list", { name: "All 11" })`: its `scrollTop` grows and the grabber stays put. At 390×844 the whole list is in view, so do this at 844×390. Drag down 200 px from the list's top: `data-height` reads `closed`.
- **More and Share.** Tap "More". `getByRole("menu", { name: "More" })` lists "Play details" and the six rows under it. Tap "Share…": `getByRole("dialog", { name: "Share" })` is 390 px wide and holds the heading "Share Link".
- **Playback.** `getByRole("group", { name: "Playback" })` has `data-open="false"` and is 44 px wide. Tap its "Play": `data-open` reads `true`, the pill is 214 px wide, the status reads `Phase 1` or later, and `[data-scene-player="x"]` moves.
- **Proof.** The spec keeps the baselines `phone-shell-board-11.png`, `-12`, `-16`, `-17`, `-44`, `-45` and `-69` for each project, and saves `phone-plays.png`, `phone-man-rows.png`, `phone-list-scrolled.png`, `phone-sheet-lowered.png`, `phone-share-sheet.png`, `phone-play-rest.png`, `phone-playing.png`, `phone-whole-glass-<size>.png` and `phone-insets.png`, with every control's box in `insets.json`.
- **The route tree.** `tests/e2e/phone-chalkboard.spec.ts` checks that the whole tree is in view at 390×844, taps a route by its name and by its line, and sets a depth under the picture, where both numbers are in view. It saves `phone-tree.png`, `phone-dig-on-the-field.png`, `phone-route-nine-deep.png` and `phone-change-route.png`. `tests/e2e/phone-man-jobs.spec.ts` drives the tabs "Route", "Block" and "Motion", a lineman and the quarterback.
- **The three dots.** `tests/e2e/phone-sidebar-controls.spec.ts` drives `next-iphone-sheet-more`, a route's "Arrow", "Dot" and "Stop", and checks that every call's name is whole. It saves `phone-man.png`, `phone-three-dots.png`, `phone-route.png` and a picture of the calls for a receiver, a lineman and the quarterback.
- **Calls.** `tests/e2e/phone-concept-cards.spec.ts` drives `phone-concept-cards` and saves `phone-concepts.png` and `phone-line-call-row.png`.

## Gotchas

- The `page` fixture in `tests/e2e/fixtures.ts` starts a phone in a Play. A spec about the list sets `test.use({ phoneStartsInPlay: false })`.
- WebKit may lack system libraries on this machine. The `mcr.microsoft.com/playwright` image of the repo's Playwright version runs `phone-webkit`; the WebKit baselines were taken there.
- The sheet springs open and shut. Wait until `getAnimations()` on the sheet is empty before you measure it or drag it again.
- An open sheet takes every tap, and a tap on a man opens it. Press "Done" before the next tap on the field.
- "Cancel" in the drawing capsule puts down the man too. Tap him on the field to pick him again.
