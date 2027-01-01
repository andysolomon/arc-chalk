# Defensive calls

A Coach picks a Defensive call from the Defenses browser and Chalk stands its eleven defenders on the field with the lines they run. On an offensive Play the defense is the Shadow. Settings can hold the corners and deep safeties at depths the Coach chooses.

## Sub-features

- `defense-open` opens the Defenses browser from each entry point.
- `defense-apply` puts a call's eleven defenders on the field with their assignments.
- `defense-depths` stands corners and deep safeties at the depths set in Settings.
- `defense-as-drawn` returns the men to the call's own depths.
- `defense-shadow-calls` gives a shadow defense its Coverage, Front and Linebackers calls on an offensive Play.

## How to get to it (user POV)

- Press `Ctrl+Shift+D` in the editor.
- Press "Play details" at the tab bar's right end, or ⌥4. Choose the `Shadow defense` row, then the call row in the popover it opens.
- With "Play details" closed, choose the D on the tool rail, `Add a shadow defense — ⇧⌘D`. An iPad and a phone have the same button.
- Press "New play" in the tab bar, then "Defensive Play". The new play opens on the Defenses browser.
- For the depths, choose `Settings` at the foot of the sidebar, then the `Playbook` tab.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open on `Stick — Thunder` with `openSeededEditor(page)`.

The spec `tests/e2e/coverage-defaults.spec.ts` drives all four sub-features from the keyboard entry. Run `$V drive tests/e2e/coverage-defaults.spec.ts`.

- **Keyboard entry.** Run `page.keyboard.press("Control+Shift+d")`. A dialog named `Defenses` appears.
- **Play details entry.** Open the card with `openPlayDetails(page)` from `tests/e2e/next-chrome.ts`. Run `page.getByRole("complementary", { name: "Play details" }).getByRole("button", { name: /^Shadow defense/ }).click()`, then `page.getByRole("group", { name: "Shadow defense" }).getByRole("button", { name: /^No defense yet/ }).click()`. The same dialog appears.
- **With assignments.** The toggle `browser.getByRole("button", { name: "With assignments" })` must have `aria-pressed="true"`. Click it if it does not.
- **Apply.** Run `browser.getByRole("textbox", { name: "Search defenses" }).fill("4-3 Cover 3")`, then `browser.getByText("4-3 Cover 3", { exact: true }).click()`. The dialog closes and `page.locator("[data-scene-player]")` counts 22.
- **Set depths.** Open Settings with `openSettings(page)`, then run `settings.getByRole("tab", { name: "Playbook" }).click()`. In `settings.getByRole("group", { name: "Coverage defaults" })`, set the comboboxes `Corners off the ball` and `Deep safeties off the ball` with `selectOption({ label: "Press — 1 yard" })` and `selectOption({ label: "14 yards" })`. Close with `settings.getByRole("button", { name: "Close" }).click()`.
- **Read a depth.** A defender is `page.locator('[aria-label="C defense player"]')`. The spec's `yardsOff` helper turns his `transform` into yards off the ball. After the depths above and a new call, each corner is 1 yard off and the free safety is 14.
- **As drawn.** Set both comboboxes to `As the call draws it` and put the call on again. The corners return to the call's own depth.
- **Status.** Press `Escape` to clear the selection. `page.locator("[data-defense-status]")` reads `4-3 COVER 3 · 4-3-4`, under the offense's line. `H` hides the shadow and takes it away. `tests/e2e/defense-status.spec.ts` drives it.
- **Shadow calls.** On an offensive Play with a defense on, the `Play inspector` has a group named `Shadow defense` under the offense's men. Its rows are `[data-unit-call="coverage"]`, `[data-unit-call="front"]` and `[data-unit-call="linebackers"]`. A phone has them in "All 11". `H` takes them away with the shadow. `tests/e2e/shadow-unit-calls.spec.ts` and `tests/e2e/phone-shadow-unit-calls.spec.ts` drive them.
- **Rail entry.** Leave "Play details" closed. On an offensive play the rail's button is `Add a shadow defense — ⇧⌘D`, then `Shadow defense — H` once the defense is on. On a defensive play the names are `Add a shadow offense — ⇧⌘F` and `Shadow offense — H`. `aria-pressed` says whether the shadow is shown. `tests/e2e/toolbar.spec.ts` drives the defensive play.
- **Proof.** The spec writes `1-cover-3-press-and-14.png`, `2-bear-cover-0-pressed.png` and `3-cover-3-as-drawn.png`, each a screenshot of the field alone.

## Gotchas

- A depth setting applies when a call is put on. Put the call on again after you change a setting.
- A call with help deep leaves men in man coverage at the call's own spot. Only Cover 0 lines pressed corners up on their receivers.
- The row's name includes the current call. On a play with no defense it is `Shadow defense, No defense yet`.
- The row opens a popover, not the browser. The browser is one more click.
- The card covers the field's top right corner. Put it away with `closePlayDetails(page)` before you click a man under it.
- A play with a defense has 22 men. Count `[data-scene-player]` to confirm both sides are on the field.
- On a phone or an iPad each filter is one line that scrolls sideways. `getByRole("group", { name: "Coverage" })` is the row, and its "All" chip does not scroll. On a phone the save row shows only on the "Mine" tab. `tests/e2e/phone-book-filters.spec.ts` drives both.
