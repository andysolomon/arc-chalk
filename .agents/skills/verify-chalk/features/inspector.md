# The inspector

On a desktop window the right panel draws what the Coach has picked (ADR 0108): the Play with nobody picked, one man, one of his lines, two men or more, a defender or a note. While a route is in hand the man's panel draws that route alone, and a capsule over the field holds the count of breaks, "Free draw" as a check box, "Done" and "Cancel".

## Sub-features

- `next-inspector-idle` shows the Play with nobody picked. Under the unit's calls is a count, such as "6 of 11 need a job". On offense the men with no job come next and the rest fold under a row such as "5 have one". On defense each man stands where his job is, in "Deep", "Under", "Man" and "Rush".
- `next-inspector-player` shows the panel of a man on offense: his "Tag", then the tabs "Route", "Block" and "Motion" over a picture of his calls, with the button that draws one by hand. The quarterback has "Call" in place of "Route". A lineman has "Just him" and "All five" in place of the tabs. The call he has is blue. His lines are listed under it.
- `next-inspector-tree` gives a receiver or a back a route from the route tree, by the route's name or by its line. The tree turns to his side of the ball.
- `next-inspector-defender` shows a defender's panel: his zones and gaps in the places they have on the field, then "Covers" when he has a man, his depth, his shade or "Show blitz", and his lines. "Technique" and "Reads" fold, and start folded for each defender picked. "Reads" holds the keys, whom he watches and his plaster.
- `next-inspector-route` shows a line's panel. The call is at the top and opens the picture of calls. The line is drawn to scale with its depth and width as numbers on it. Under it are "Arrow", "Dot" and "Stop" for a route's ending, the read, "Call", "Cue" and "Note". "Timing" and "Line" fold and say what is set.
- `next-inspector-next-man` is the foot of a man's or a line's panel. It names the men on either side and goes to them.
- `next-inspector-more` is the three dots at the panel's head, named "More for Y". A man's hold his letter, shape, fill and color, the four actions that flip, mirror, reset and clear him, and the field's right-click menu. A defender's hold his tag too. A line's hold "Flip", "Straighten", "Remove this choice" for a choice, and the row that takes the line off.
- `next-inspector-group` shows two men or more picked: the yards between them drawn for up to six men, Split and Depth wells, "Same depth" and "Even splits" with the reason each is off, "Mirror selection", Group, Trips, Double team, and six swatches under "Route color" for all their lines. Trips are named for the side they stand on, and a scheme or a double team only while the men still play it. With defenders picked it has the "Defensive adjustments" row, which changes only them.
- `next-inspector-note` shows a note picked on the field: its text, what it means, and "Size, box and color" in a row that folds. "Belongs to" and "Delete" are behind the three dots.
- `open-zones` counts the zones nobody is in at the top of a defense's panel, such as "1 zone is open". Each one is an empty place with its name among the men who drop.
- `defensive-adjustments` is the "Defensive adjustments" row (ADR 0092) under the men with nobody picked. It shifts and spaces the front, shows blitz, presses or backs off, sets depths and widths, and shades the zones for the whole defense. No dialog opens.
- `next-inspector-drawing` puts the capsule over the field while a line is in hand. ⌥F ticks "Free draw", and Escape puts the line down and leaves the Play as it was.
- `next-inspector-undo` makes every panel edit one step back with Ctrl+Z, and a drag across a well or the slider one step for the whole drag.
- `run-concepts` draws the ten runs under "Run" in "Concepts" from every stock set. A run the set has no men for is off.
- `concept-cards` opens "Concepts" from the "Concept" row and "Line calls" from the "Line call" row. Each call is a picture drawn on the men on the field, with its name under it. The call that is on is ringed and reads "Take off".
- `protection-calls` opens "Protections" from the "Protection" row, and adjusts one in the "Protection adjustments" row under the calls: "Mike", "Double team", "Leave free" and "Reset protection". It also sends a protection to the other variations.
- `unit-call-cards` opens "Coverages", "Front calls" and "Linebacker calls" from a defensive Play's "Coverage", "Front" and "Linebackers" rows, as the same cards.

## How to get to it (user POV)

- Click a man on the field, or press Tab through "Everything on the field" and Enter on him.
- Click one of his lines on the field, or press the line's row in his panel.
- Shift-click a second man, or drag a box around two or more.
- Press a name at the foot of his panel to go to the man beside him.
- With a man picked, press R, M, B or Z, or press "Draw route", "Draw block" or "Draw motion" under its tab in his panel, to put a line in hand.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?seed=starter` in the dark theme, at 1440×960.

`tests/e2e/shell-editor.spec.ts` drives every sub-feature in the tests after the W-000015 comment. `tests/e2e/shell-save-state.spec.ts` drives the drawing capsule against the offline notice and a toast. `tests/e2e/panel-highlights.spec.ts` changes what a man, a line or a group is doing and checks that the panel, the bar and the field's tags follow.

- **Nobody picked.** `getByRole("complementary", { name: "Play inspector" })` holds the region "Assignments". Its heading reads "6 of 11 need a job", and the rows `[data-unit-call="concept"]` and `[data-unit-call="line"]` read "None yet". Press "5 have one" for the men with a job. Each man is a `[data-roster-player]` button, named `Y: Over — Tight end`.
- **Pick a man.** Click the screen point of `[data-scene-player="y"]`. The panel is the region "Y panel" with the heading "Tight end". In the radio group "Give him", "Route" is checked. The group "Quick routes" has 11 buttons, and the region "Assignment" has the button "Edit Over".
- **Press a route.** In "Quick routes", press "Dig", or click its `.next-tree-press` path. The button has `aria-pressed="true"` and the saved route has the preset `dig`. `tests/e2e/chalkboard.spec.ts` drives the tree, the numbers on the picture, a lineman's "All five", the yards between men, the foot, a line in hand, a route's three dots and the row "5 have one" after a reload. It saves `dig-on-the-tree.png`, `dig-set-by-its-numbers.png`, `one-lineman-down.png`, `all-five-reach.png`, `six-yards-apart.png`, `the-tenth-man.png`, `line-in-hand.png`, `wheel-flipped-and-straight.png` and `men-with-a-job.png`.
- **Pick his route.** In the panel, press `getByRole("button", { name: "Edit Over", exact: true })`. The panel is the region "Y · Route panel". `.next-line-call-picker` is named "Route: Drawn by hand" and opens the dialog "Change route".
- **Speed and depth.** Open the "Timing" row and drag `.kit-slider-thumb` past the track's right end. The value reads "2.0×". Drag the `.kit-scrub-unit` of the Depth number on the picture 16 px right for two yards deeper. The saved Play in IndexedDB has the route `ry` at speed 2 and its depth two yards more.
- **Two men.** Press Shift+Period to fold the sidebar, then click Y and Shift-click Z. The panel's heading reads "Y and Z", with `getByRole("spinbutton", { name: "Split" })` and `{ name: "Depth" }`. `.next-group-gap` reads the yards between them. With more than four men picked the heading counts them, such as "5 players".
- **A defender.** Press "New play" in the tab bar, then "Defensive Play", then "4-3 Cover 3" in the Defenses dialog. Click `[data-scene-player][aria-label="M defense player"]`. The heading reads "Mike", and the group "Quick assignments" holds every call he can be given. A button's text is short and its name is whole: "1/3" is named "Deep 1/3" and "A" is named "A gap". `tests/e2e/defender-call-order.spec.ts` checks where they stand.
- **Drawing.** With Y picked press R and click two points on the field. `getByRole("group", { name: "Route in hand" })` reads "2 breaks" and holds `getByRole("checkbox", { name: "Free draw" })`. The field's chip reads "Drawing a route for Y", and the panel draws the route up to the pointer. Escape hides the capsule and the saved route count is unchanged.
- **Undo.** Press `getByRole("button", { name: "More for Y" })`. In the dialog of that name, fill the Letter well with "K" and press Enter. The dialog closes and `[data-scene-player="y"]` is named "K offense player". One ControlOrMeta+Z puts "Y" back in the saved Play.
- **What comes first.** `tests/e2e/sidebar-controls.spec.ts` drives `open-zones`, `next-inspector-more`, a route's ending and its "Timing" row, and checks that no call's name is cut off for any man under any tab. It saves `open-zone-first.png`, `tag-first.png`, `three-dots.png`, `ending-and-timing.png` and `ipad-three-dots.png`. `tests/e2e/text-inspector.spec.ts` drives `next-inspector-note`.
- **How a route ends.** Click a route with a break in it, wait 600 ms and click its last leg, so the head reads "Segment 2". Open the "Line" row and press "Land". The button has `aria-pressed="true"` and the field draws a filled square at the end of the route. `tests/e2e/route-ending-marks.spec.ts` presses all nine endings on a route that is still picked and checks that no two look alike. It also gives an earlier leg a mark of its own. It saves `picked-land.png` and one like it for each ending, `first-leg-read.png` and `ending-marks.png`. `tests/e2e/route-endings.spec.ts` saves `go-over-land.png` and `last-leg-arrow.png`.
- **Proof.** The spec keeps the baselines `shell-editor-board-03.png`, `-04`, `-06`, `-24`, `-27`, `-50` and `-51`, and saves `route-cancelled.png`, `letter-undone.png` and `speed-and-depth.png`.
- **Runs.** `tests/e2e/run-concepts.spec.ts` drives `run-concepts` and saves `00-concepts.png` and a picture of the field for each run.
- **Calls.** `tests/e2e/concept-cards.spec.ts` drives `concept-cards` and saves `concepts.png`, `line-calls.png` and `blank-field.png`. `tests/e2e/unit-call-cards.spec.ts` drives `unit-call-cards` and saves `coverage-calls.png`, `front-calls.png` and `linebackers-calls.png`.
- **Adjust the defense.** On a defensive Play with nobody picked, open the "Defensive adjustments" row and press "Shift left". The four men on the front move 1.5 yards and the "Front" row keeps its call. `tests/e2e/defensive-adjustments.spec.ts` drives `defensive-adjustments` and saves `defensive-adjustments.png`, `zones-shaded-under.png` and `reads-and-plaster.png`.

## Gotchas

- While the three dots are open, the rest of the page is out of reach of a role query. Read the panel under them with a CSS locator, or close them first.
- The panels show on a desktop and an iPad. [The iPad editor](./ipad.md) covers the panel sliding over the field under 1024 px, and [the iPhone editor](./iphone.md) covers the sheet that holds a man's rows on a phone.
- A defender's Shade reads "Off the ball" when no man on offense stands within a yard and a half of him, as on a new defensive Play with the offense hidden.
- The checkbox input is hidden behind its label. Click the label text "Free draw", not the input.
- A toast after a defensive call covers the field's foot for a few seconds. Wait for `.toast` to hide before a picture.
