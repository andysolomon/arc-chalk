# Print & export

A Coach prints from one screen. Source and Format sit at the left, the paper sits where the field sits, and each format's own Options sit at the right. "Field sheet", "Coordinator call sheet", "Wristband", "Binder playbook", "Handout" and "Install page" each print through the browser and save a PDF. A Game Plan prints from its Prepared Revision unless the Coach picks its current plays.

## Sub-features

- `next-print-open` opens the screen from the command palette's "Print preview".
- `next-print-field` draws the Field sheet on the paper and saves it as a one-page PDF.
- `next-print-empty` refuses to print an empty "Selected plays" and says "Pick at least one play."
- `next-print-plan` picks a Game plan, its section and its copy: "Prepared" or "Current plays".
- `next-print-call-sheet` lays out the coordinator call sheet: template, sections, columns, density, sides.
- `next-print-wristband` builds the wristband from the packet's calls, at a chosen size and cell layout.
- `next-print-binder` prints the binder with its measured page numbers, from a plan or the full playbook in a chosen order.
- `next-print-handout` lays the handout out by paper, orientation, plays to a sheet and assignments.
- `next-print-wrong-source` says why a format that takes one Play cannot print a Game plan, and keeps the plan as the source.
- `next-print-pdf` saves each format as a PDF file with every page drawn.
- `next-print-install` prints the open Play's "Install page": its diagram, a row for each man and the call in its footer.
- `next-print-recent` lists each output printed under Recent in the Share panel, and a press opens Print & export on it again.

## How to get to it (user POV)

- Press ⌘K or Ctrl+K, type `print preview` and choose "Print preview".
- Or press "Share" in the tab bar and choose "Print…". Recent sits at the foot of the same panel once something has printed.
- On an iPhone, the same command opens the screen with Source and Format as rows under the paper.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- For a Game plan source, a plan named "Week 5" holds "Stick — Thunder" as call 12 and "Four Verticals" as call 7, is prepared, and "Stick — Thunder" has since been renamed "Stick — Lightning". The spec builds this first.

The spec `tests/e2e/print-formats.spec.ts` drives every sub-feature but five. `tests/e2e/book-print.spec.ts` drives `next-print-field`. `install-assignments.spec.ts`, `route-labels.spec.ts`, `football-metadata.spec.ts` and `defensive-hash.spec.ts` drive `next-print-install`. `output-workflow.spec.ts` drives `next-print-empty`, `next-print-wrong-source` and `next-print-recent`. `tests/e2e/output-screen.ts` opens the screen and picks a source or a format. Run `$V drive tests/e2e/print-formats.spec.ts` and `$V drive tests/e2e/book-print.spec.ts`.

- **Open.** Go to `/`, press `ControlOrMeta+k`, fill the palette's search with `print preview`, click the button `Print preview`. A region named `Print & export` appears.
- **Empty selection.** In the radiogroup `Source`, click the text `Selected plays`. In the group `Plays to pick`, click the text `Stick — Thunder` to uncheck it. An alert reads `Pick at least one play.` and the button `Print…` is disabled.
- **Game plan.** In `screen.getByRole("radiogroup", { name: "Source" })`, click the text `Game plan`. In the radiogroup `Format`, click the text `Coordinator call sheet`. The region `What prints` reads `Week 5 · Offense · 2 plays` and `prepared 13 Sep 2026`.
- **Prepared Revision.** `page.frameLocator('iframe[title="Preview"]').locator("body")` contains `Stick — Thunder` and not `Stick — Lightning`. In the radiogroup `Which copy`, click `Current plays`. The preview contains `Stick — Lightning`.
- **Call sheet layout.** In the group `Call sheet layout`, click the radio `Two sides`. The preview contains `Side 1 of 2`. Fill `Title for Openers` with `Script`. The preview contains `Script`.
- **Wristband.** Click the format `Wristband`. In the group `Wristband inserts`, the list `Calls on the band` has 2 items, and the preview has 2 `.wc` cells.
- **Wrong source.** With `Game plan` as the source, click the format `Install page`. An alert reads `Install page is built from the current play or selected plays, not a game plan.` The region `What prints` still names the plan.
- **Binder.** Click the format `Binder playbook`. Wait for `[data-contents-for] .tp` in the preview to hold a number. The region `What prints` reads the same page count as the preview's `[data-book-page]` elements.
- **Handout.** Click the format `Handout`. The group `Handout layout` appears and the preview has one `.hs.up2` sheet.
- **PDF.** Click `Save as PDF…` and save the download with `download.saveAs(testInfo.outputPath(...))`. The status `Outcome` reads `Saved to your downloads.` The file is named `Week 5 — Coordinator call sheet.pdf`, and so on for each format.
- **Print.** Click the button starting `Print…`. The status `Outcome` reads `Sent to print.`
- **Proof.** The spec saves `call-sheet.pdf`, `wristband.pdf`, `handout.pdf`, `binder.pdf` and `print-formats.png`, and checks boards 52 to 56 against baselines.

## Gotchas

- The radio inputs are hidden. Click a source's or a format's text inside its radiogroup, not the radio itself.
- The wristband's default cell is a code over a diagram, so its preview names no Play. Check its cells and the `Week 5 · Prepared` line instead.
- The call sheet's foot prints the Prepared Revision's id, which is new on every run. A screenshot masks it.
- The PDF is drawn in the browser through an SVG `foreignObject`. Chromium allows it; WebKit is not verified on this machine.
- The preview is an iframe. An init script runs in it too, so a script that clears storage must return early when `window !== window.top`.
- A cold dev server under six parallel workers can fail to load the page ("Failed to fetch dynamically imported module"). The test passes when rerun.
