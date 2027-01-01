# The plays sidebar

The left sidebar lists every Play on the device, the newest edit first, on two lines, with its Playbook's badge beside its name (ADR 0097). A mouse can drag the sidebar's edge to set its width. A search and a filter narrow the list, and "New play" starts a Play in the Playbook it shows. Three buttons at the tab bar's right end show and hide "Play details" and the inspector, and keep the playback bar open (ADR 0094).

## Sub-features

- `plays-list` shows a row of two lines for each Play and marks the open one.
- `plays-badge` gives each Playbook a badge of its own colour.
- `plays-width` sets the sidebar's width from a drag on its edge, and keeps it over a reload.
- `plays-groups` keeps Plays of one Playbook together under a heading the Coach names (ADR 0098).
- `plays-row-actions` copies, archives, restores and deletes a Play from its row's "⋯" (ADR 0117).
- `plays-open` opens a Play from any Playbook beside the tabs already open.
- `plays-search` narrows the list by what a Play is called and what is on it.
- `plays-filter` narrows the list to one Playbook, one unit, or both, and is there after a reload.
- `plays-new` starts a Play in the Playbook the list shows.
- `plays-details` shows the open Play's type, Library, Formation or call, shadow, ball, and "Show on field".
- `plays-panels` shows and hides each panel, and the device remembers which were out.

## How to get to it (user POV)

- Open Chalk on a desktop, or on an iPad held sideways. The sidebar is at the left.
- Upright on an iPad, tap the first tile of the rail.
- ⌥3 and ⇧. fold the sidebar. The first tile of the rail brings it back.
- ⌥4 and ⌥1 show and hide "Play details" and the inspector. ⌥5 keeps the playback bar open, or lets it fold.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open on `Stick — Thunder` with `/?seed=starter`. It holds 8 Plays.

`tests/e2e/plays-sidebar.spec.ts` drives every sub-feature. Run it with `$V drive tests/e2e/plays-sidebar.spec.ts`.

- **A row.** `getByRole("navigation", { name: "Sidebar" }).locator("[data-play]")` counts 8. The open one has `aria-current="page"`. A row's name reads `Four Verticals, Chalk Starter Playbook, edited 14 days ago`.
- **Width.** `getByRole("separator", { name: "Sidebar width" })` is the edge. The sidebar starts 300 px wide. ArrowRight and ArrowLeft move it 16 px between 220 and 480 px, and a double click goes back to 300 px. An iPad has no edge.
- **Groups.** `tests/e2e/play-groups.spec.ts` drives these. Hover a row, then `getByRole("button", { name: "More for Four Verticals" })` opens a menu with "Add to group…". `getByRole("dialog", { name: "Add to group" })` takes a new name, or a press on a group it lists. The heading is `.next-group-head`, and its name reads `Red zone, group of 2 plays`. A press folds it, and `aria-expanded` says which way it is. A Play under it has `data-member="true"`. `getByRole("button", { name: "More for the group Red zone" })` has "Rename group…" and "Ungroup plays". The spec saves `play-groups.png` and `play-groups-folded.png`.
- **Row actions.** `tests/e2e/play-row-actions.spec.ts` drives these. The same "⋯" menu has "Add to playbook…", "Duplicate", "Archive" and "Delete…". `getByRole("dialog", { name: "Add to playbook" })` takes a new name, or a press on a Playbook it lists. `getByRole("button", { name: /^Archived, / })` is the heading over the archived Plays. It starts folded, and a Play under it has `data-archived="true"` and "Restore" in its menu. "Delete…" opens `getByRole("alertdialog", { name: 'Delete "Four Verticals"?' })`. The spec saves `play-row-menu.png` and `play-archived.png`.
- **Open.** Click a row. `getByRole("img", { name: "Four Verticals football play" })` appears, and the tab bar keeps the first Play's tab.
- **Keys.** With a row focused, ArrowDown and ArrowUp move along the list and Enter opens a Play.
- **Search.** Fill `getByRole("searchbox", { name: "Search plays" })`. "zzqx" leaves `No play matches "zzqx"`.
- **Filter.** `getByRole("button", { name: "Filter plays" })` opens `getByRole("dialog", { name: "Filter plays" })`. It lists "New playbook", "All playbooks" and each Playbook, over the choice All, Offense or Defense.
- **New play.** The Sidebar's `getByRole("button", { name: "New play" })` opens a menu headed `New in <Playbook>`.
- **Panels.** `panelButton(page, "Play details")` in `tests/e2e/next-chrome.ts` finds a button. `aria-pressed` says whether its panel shows.
- **Proof.** The spec saves `plays-sidebar.png`, `plays-sidebar-wide.png`, `panels-hidden.png` and `panels-shown.png`.

## Gotchas

- A row no longer shows its Playbook's name. Read it from the row's accessible name, or from the badge's `title`.
- The tab bar has a "New play" button too. Scope a locator to the Sidebar or to the "Tab bar" banner.
- The list says how long ago each Play was edited. Call `pinClock(page)` before you take a picture to compare.
- The starter Plays' names are in the list, so `getByText("Gun Doubles Left")` matches several places. Scope it.
- "Playback bar" is disabled on a Play with no lines, because there is nothing to run.
- A row's "⋯" has no opacity under a mouse until the row is hovered. Hover the row first.
- The device writes a folded group a moment after the press. Wait for it in the `chrome.v1` preference before a reload, as the spec's `storedFolds` does.
- A phone opens on the same list, on a screen of its own (ADR 0096). `tests/e2e/phone-plays-list.spec.ts` drives it.
