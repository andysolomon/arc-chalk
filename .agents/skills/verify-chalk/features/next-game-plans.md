# Game Plans and the Game Day reader in the new shell

With the new shell on (`?shell=next`), Game Plans is drawn from the Paper kit's boards 08 and 22, and the Game Day reader from boards 21 and 20. The page lists the open plan's Sections and Calls, each Call with its number, its Play, its Formation and its note. The "Prepared packet" says whether the plan is prepared, prepared and behind, or not prepared, and offers the three prints and "Open Game Day reader". The reader shows the plan's Prepared Revision, or the live plan with a notice when the plan was never prepared.

## Sub-features

- `next-game-plans-page` lays out the plan list, the Calls and the packet panel at 1024 px and wider.
- `next-game-plans-folded` folds the packet into the page as a card above the Calls under 1024 px, and puts the plan list in a drawer.
- `next-game-plans-new` starts a plan from "+" or "+ New Game Plan", and adds Calls from "+ Add calls".
- `next-game-plans-codes` takes a call number and a note on a desk, and refuses a number another Call holds.
- `next-game-plans-phone-calls` gives each Call on a phone its number, its note across the row and its "More" menu, which moves it; a Section's "More" menu moves, renames, sorts or removes it. `phone-plan-notes.spec.ts` and `phone-plans.spec.ts` drive it with `CHALK_E2E_SHELL=next`.
- `next-game-plans-plan-menu` renames, duplicates or deletes a plan from its "More" menu on the list of plans. `game-plans.spec.ts` drives it on a desk and `phone-plans.spec.ts` on a phone.
- `next-game-plans-behind` says "The plan is behind Revision N" once a Play the plan calls changes after "Prepare for game".
- `next-game-day-reader` shows one Call large with its field and note, steps with the previous and next buttons or the arrow keys, and reads the Prepared Revision.
- `next-game-day-reader-live` opens a plan never prepared on its live version, with a notice that it is not prepared.
- `next-game-day-reader-phone` puts the Sections across the top and the previous and next Calls at the bottom on a phone.

## How to get to it (user POV)

- From the editor in the new shell, press "Game Plans" in the tab bar. Under 668 px the tab bar hides it.
- From the editor, open the command palette with Control+K and run "Game plans".
- Open Chalk with `?shell=next&page=game-plans`.
- The reader opens from "Open Game Day reader" in the packet, or with G on the page at 1024 px and wider.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?shell=next&seed=starter`. A clean device has no plans, so the page shows "No Game Plans yet".

`tests/e2e/game-plans.spec.ts` drives the desktop, iPad and reader sub-features under "Game Plans in the new shell". `tests/e2e/phone-game-day-reader.spec.ts` drives the phone reader. `seedGamePlans` in `tests/e2e/next-game-plans.ts` writes the board's plan, "Week 4 vs Central", into the starter book for the baselines.

- **Page.** `page.getByRole("main", { name: "Game Plans" })` holds the plan's heading and its `.gp-call` rows. The plan list is `getByRole("navigation", { name: "Plans" })`.
- **Prepare.** `getByRole("button", { name: "Prepare for game" })`. The packet's `role="status"` line then reads "Revision 1 is frozen for print and the Game Day reader."
- **Behind.** Press "Edit Four Verticals" on its Call, double-click the Play's tab, type a new name, then go back to "Game Plans". The status line reads "The plan is behind Revision 1. … changed since. Prepare for game again before you print." and the pill reads "Behind".
- **Reader.** `getByRole("button", { name: "Open Game Day reader" })` opens `getByRole("region", { name: "Game Day reader" })`. Its bar reads "Call 1 of 9 · Revision 1". The list is `getByRole("navigation", { name: "Calls" })`, and the step buttons are named "Previous call, …" and "Next call, …".
- **Live.** On a plan never prepared the reader's `role="status"` reads "This plan is not prepared, so you are reading its live version. Prepare for game to freeze it for the sideline."
- **Proof.** The specs keep the baselines `game-plans-board-08-1440x960.png`, `game-plans-board-22-834x1194.png`, `game-day-reader-board-21.png` (webkit-ipad) and `game-day-reader-board-20.png` (phone-webkit), and save `game-plans-behind.png`, `game-day-reader-prepared.png`, `game-day-reader-not-prepared.png` and `game-plans-new-plan.png`.

## Gotchas

- A plan's "prepared just now" reads the clock. A baseline taken more than 45 seconds after "Prepare for game" reads "1 min ago".
- WebKit may lack system libraries on this machine. The two WebKit baselines were taken in the `mcr.microsoft.com/playwright` image of the repo's Playwright version.
- Rows of the "+ Add calls" list are options named by the Play alone. The unit, the book and "In the plan as N" are each option's description.
- Today's Game Plans workspace still runs without the flag, and `tests/e2e/game-plans.spec.ts`'s first test drives it.
