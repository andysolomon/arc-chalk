# Game Plans pages in the new shell

With the new shell on (`?shell=next`), Game Plans on a desk lets a Coach build the whole plan. "+ Add calls" says which Plays the plan already calls. Each Call has a grip and a "More" menu that move it, and each Section has a "More" menu that renames, moves, sorts or removes it. "+ New Section" adds one at the end. Removing a Section keeps its Calls in the plan, under "Unsectioned". At 1280 px and wider the Game Day reader adds "Up next" beside the field. The Paper kit's boards 63 to 67 draw these screens.

## Sub-features

- `next-game-plans-add-calls` says "In the plan as N" under each Play the plan already calls, and what Add will do before it does it.
- `next-game-plans-move-call` moves a Call up or down, to another Section, out of its Section, or out of the plan from its "More" menu. Its grip drags it to the row it lands on. Alt with an arrow moves the Call whose field has the focus.
- `next-game-plans-sections` renames, moves, sorts by call number and removes a Section from its "More" menu, and adds one from "+ New Section".
- `next-game-plans-undo` offers "Undo" after "Remove from plan" or "Remove Section", until the plan changes again.
- `next-game-plans-empty` shows a new plan's Sections empty, "Prepare for game" off and the packet not prepared.
- `next-game-day-reader-desk` shows the next Call drawn small with its note, and the two after it, at 1280 px and wider. An iPad held sideways at 1194 px keeps board 21's two columns.

## How to get to it (user POV)

- Open Game Plans as `next-game-plans.md` says. The menus, the grip and "+ New Section" show at 1024 px and wider. Under 1024 px a Call opens its Play.
- The grip shows in the gutter left of a Call while the pointer is over it or a field in it has the focus.
- "Up next" shows in the reader at 1280 px and wider.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?shell=next&seed=starter`. `seedGamePlans` in `tests/e2e/next-game-plans.ts` writes "Week 4 vs Central" before Game Plans opens.

`tests/e2e/game-plans.spec.ts` drives every sub-feature under "Game Plans in the new shell, boards 63 to 67" on Chromium at 1440×960.

- **Add calls.** `getByRole("dialog", { name: "Add calls" })`. Each option is named by its Play, and its description reads "Offense · In the plan as 102" for a Play the plan calls. The footer's `[data-preview]` reads "1 new call · 1 already in the plan, placed in 3rd & Medium (4–7)".
- **A Call's menu.** `getByRole("button", { name: "More for Outside Zone — Pull" }).first()` opens `getByRole("menu", { name: "More for Outside Zone — Pull" })`.
- **Drag.** `.gp-call-grip` in a row, dragged with `dragTo` onto another `.gp-call`.
- **A Section's menu.** `getByRole("button", { name: "More for 3rd & Medium (4–7)" })`. "Rename" opens `getByRole("textbox", { name: "Section name" })` with the caret in it.
- **Remove a Section.** Its Calls show under `getByRole("region", { name: "Unsectioned" })`, and the title still counts them. The main's `getByRole("status")` reads "Removed 3rd & Long. Its calls stay in the plan." with "Undo".
- **New Section.** `getByRole("button", { name: "+ New Section" })`, then `getByRole("textbox", { name: "New Section name" })`.
- **Up next.** `getByRole("complementary", { name: "Up next" })` inside the reader. Its buttons jump to the Calls after the next one.
- **Proof.** The spec keeps the baselines `game-plans-add-calls-1440x960.png`, `game-plans-move-call-1440x960.png`, `game-plans-sections-1440x960.png`, `game-plans-empty-1440x960.png` and `game-day-reader-desktop-1440x960.png`, and saves `game-plans-calls-added.png`, `game-plans-calls-moved.png`, `game-plans-section-removed.png`, `game-plans-empty-plan.png` and `game-day-reader-desktop.png`.

## Gotchas

- "Rename" opens its field two frames after the menu closes, because the menu gives the focus back to its "More" button first.
- A Call dropped on a row takes that row's place. A Call dropped on a Section's empty space goes to its end.
- Undo puts back the plan as it was before the removal. Any later change to the plan takes "Undo" away.
- WebKit may lack system libraries on this machine. The baselines are taken on Chromium only.
