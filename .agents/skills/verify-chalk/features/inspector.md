# The inspector

On a desktop window the right panel draws the Paper kit's boards 03, 04, 06, 24, 27, 50 and 51 for what the Coach has picked: one man, one of his lines, two men or more, or a defender. While a route is in hand, a capsule over the field holds the count of breaks, "Free draw" as a check box, "Done" and "Cancel", and the man's panel stays open beside it.

## Sub-features

- `next-inspector-player` shows a man's panel (ADR 0091): "Assignment" lists his lines, then a "+" row for each thing he can be given. A receiver or back has "Route", "Motion" and "Block", a lineman has "Block", and the quarterback has "Call", "Motion" and "Block". Each row holds its quick calls and its Draw button. They are folded when he has an assignment. "Appearance" holds his letter and tag, and "Flip, move or clear" holds the four actions.
- `next-inspector-defender` shows a defender's panel: Assign rows with the job he has now lit and none lit while he has none, quick assignments, "Picking his man", "Alignment and depth" with a Depth well, his shade and "Show blitz", then "Technique" and "Reads". "Reads" holds the keys, whom he watches and his plaster.
- `next-inspector-route` shows a line's panel: Depth and Delay in scrub wells, Speed on the kit's slider, "Add choice branch", Flip and Straighten, then the read, the note, the line style and the hold under "+" rows.
- `next-inspector-route-tabs` gives a receiver's or back's route a Route, Motion and Block tab. Motion gives him a motion, says whether he moves at the snap and takes it off. Block draws or picks a block beside his route.
- `next-inspector-group` shows two men or more picked: Split and Depth wells, a strip that lines them up, Group, Trips, Double team, Mirror selection, and one colour for all their lines. Trips are named for the side they stand on, and a scheme or a double team only while the men still play it. With defenders picked it has the "Defensive adjustments" row, which changes only them.
- `defensive-adjustments` is the "Defensive adjustments" row (ADR 0092) under "Coverage", "Front" and "Linebackers" with nobody picked. It shifts and spaces the front, shows blitz, presses or backs off, sets depths and widths, and shades the zones for the whole defense. No dialog opens.
- `next-inspector-drawing` puts the capsule over the field while a line is in hand. ⌥F ticks "Free draw", and Escape puts the line down and leaves the Play as it was.
- `next-inspector-undo` makes every panel edit one step back with Ctrl+Z, and a drag across a well or the slider one step for the whole drag.
- `concept-cards` opens "Concepts" from the "Concept" row and "Line calls" from the "Line call" row. Each call is a picture drawn on the men on the field, with its name under it. The call that is on is ringed and reads "Take off".
- `unit-call-cards` opens "Coverages", "Front calls" and "Linebacker calls" from a defensive Play's "Coverage", "Front" and "Linebackers" rows, as the same cards.

## How to get to it (user POV)

- Click a man on the field, or press Tab through "Everything on the field" and Enter on him.
- Click one of his lines on the field, or press the line's row under "Assignment" in his panel.
- Shift-click a second man, or drag a box around two or more.
- With a man picked, press R, M, B or Z, or open a "+" row in his panel and press its Draw button, to put a line in hand.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?seed=starter` in the dark theme, at 1440×960.

`tests/e2e/shell-editor.spec.ts` drives every sub-feature in the tests after the W-000015 comment. `tests/e2e/shell-save-state.spec.ts` drives the drawing capsule against the offline notice and a toast. `tests/e2e/panel-highlights.spec.ts` changes what a man, a line or a group is doing and checks that the panel, the bar and the field's tags follow.

- **Pick a man.** Click the screen point of `[data-scene-player="y"]`. `getByRole("complementary", { name: "Play inspector" })` holds the heading "Tight end" and the region "Assignment" with the button "Edit Route". The rows "Route", "Motion" and "Block" have `aria-expanded="false"`.
- **Pick his route.** In the panel, press `getByRole("button", { name: "Edit Route", exact: true })`. The heading reads "Y · Route" and `getByRole("radio", { name: "Route" })` is checked.
- **Speed and depth.** Drag `.kit-slider-thumb` past the track's right end. The value reads "2.0×". Drag the D well's `.kit-scrub-prefix` 16 px right for two yards deeper. The saved Play in IndexedDB has the route `ry` at speed 2 and its depth two yards more.
- **Two men.** Press Shift+Period to fold the sidebar, then click Y and Shift-click Z. The panel's heading reads "2 players selected", with `getByRole("spinbutton", { name: "Split" })` and `{ name: "Depth" }`.
- **A defender.** Press "New play" in the tab bar, then "Defensive Play", then "4-3 Cover 3" in the Defenses dialog. Click `[data-scene-player][aria-label="M defense player"]`. The heading reads "Mike".
- **Drawing.** With Y picked press R and click two points on the field. `getByRole("group", { name: "Route in hand" })` reads "2 breaks" and holds `getByRole("checkbox", { name: "Free draw" })`. The field's chip reads "Drawing a route for Y". Escape hides the capsule and the saved route count is unchanged.
- **Undo.** Open the "Appearance" row. Fill the Letter well with "K" and press Enter. `[data-scene-player="y"]` is named "K offense player". One ControlOrMeta+Z puts "Y" back in the well and in the saved Play.
- **Proof.** The spec keeps the baselines `shell-editor-board-03.png`, `-04`, `-06`, `-24`, `-27`, `-50` and `-51`, and saves `route-cancelled.png`, `letter-undone.png` and `speed-and-depth.png`.
- **Calls.** `tests/e2e/concept-cards.spec.ts` drives `concept-cards` and saves `concepts.png`, `line-calls.png` and `concepts-blank-field.png`. `tests/e2e/unit-call-cards.spec.ts` drives `unit-call-cards` and saves `coverage-calls.png`, `front-calls.png` and `linebackers-calls.png`.
- **Adjust the defense.** On a defensive Play with nobody picked, open the "Defensive adjustments" row and press "Shift left". The four men on the front move 1.5 yards and the "Front" row keeps its call. `tests/e2e/defensive-adjustments.spec.ts` drives `defensive-adjustments` and saves `defensive-adjustments.png`, `zones-shaded-under.png` and `reads-and-plaster.png`.

## Gotchas

- The panels show on a desktop and an iPad. [The iPad editor](./ipad.md) covers the panel sliding over the field under 1024 px, and [the iPhone editor](./iphone.md) covers the sheet that holds a man's rows on a phone.
- A defender's Shade reads "Off the ball" when no man on offense stands within a yard and a half of him, as on a new defensive Play with the offense hidden.
- The checkbox input is hidden behind its label. Click the label text "Free draw", not the input.
- A toast after a defensive call covers the field's foot for a few seconds. Wait for `.toast` to hide before a picture.
