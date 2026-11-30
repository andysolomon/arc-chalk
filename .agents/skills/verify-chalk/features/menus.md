# Menus, Share, Zoom and the command palette

With the new shell on (`?shell=next`), the tab bar holds four menus and one Share panel, drawn from board 25. The menu button opens the app menu, "+" opens New Play, the percentage opens Zoom, and the avatar opens the Account menu. Share opens one panel with the Share Link first, then Present, Print and the exports. ⌘. turns on Focus mode, and ⌘K opens the command palette over it, as board 26 draws it.

## Sub-features

- `menus-app` lists Undo, Redo, "Reset positions", "Versions…", "Command palette", "Focus mode", "Minimize UI to rail", Settings, Shortcuts and Demo.
- `menus-new-play` starts an "Offensive Play" or a "Defensive Play", or makes a Variation with "Duplicate this Play".
- `menus-zoom` zooms in, out, to fit and to the selection, turns snapping on and off, and centers the field on the ball.
- `menus-account` names who is signed in and opens the Account page, the Conflict Inbox and the backup.
- `menus-share` shows the Share Link, then Present, "Print…", "Export PNG" and "Export SVG".
- `menus-versions` takes a Snapshot, lists the Snapshots and restores one, from "Versions…" or ⌘S.
- `menus-focus` puts the tab bar, the sidebar and the tools away with ⌘., and brings them back with ⌘. or the note in the corner.
- `menus-palette` finds a command by typing and runs it with Enter, over the editor or over Focus mode.
- `menus-palette-empty` says "No command matches" when nothing holds what was typed.

## How to get to it (user POV)

- Open Chalk with `?shell=next` and a Play open. The device remembers the choice until `?shell=old`.
- The menu button is at the left of the tab bar. "+" follows the last tab. The percentage, Share and the avatar are at the right end.
- ⌘K or Ctrl+K opens the palette. ⌘. or Ctrl+. turns on Focus mode. ⌘S or Ctrl+S opens "Versions…". ⌘, or Ctrl+, opens Settings.
- The app menu's "Command palette" and "Focus mode" rows reach the same two.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open on `Stick — Thunder` with `/?shell=next&seed=starter`, in the dark theme.

The spec `tests/e2e/shell-menus.spec.ts` drives every sub-feature but `menus-zoom`'s actions and `menus-account`'s rows past their names. Run it with `$V drive tests/e2e/shell-menus.spec.ts`. It has 5 tests, and 2 of them skip on `webkit-ipad`.

- **A menu.** `page.getByRole("banner", { name: "Tab bar" }).getByRole("button", { name: "Menu", exact: true })`, then `getByRole("menu", { name: "Menu" })`. The other three are `"New play"`, `/^Zoom, \d+%$/` and `"Account"`. Each row is 28 px and each menu is 240 px wide.
- **Share.** The tab bar's `getByRole("button", { name: "Share", exact: true })` opens `getByRole("dialog", { name: "Share" })`. Its region "Share Link" sits above `getByRole("menu", { name: "Present, print and export" })`.
- **Versions.** The app menu's `getByRole("menuitem", { name: "Versions…" })` opens `getByRole("dialog", { name: "Versions" })`. "Snapshot" asks for a name, and Enter lists it under `getByRole("list", { name: "Snapshots" })`.
- **Focus mode.** `Control+Period`. The tab bar and `getByRole("navigation", { name: "Sidebar" })` leave the page, and `getByRole("button", { name: "Focus mode. Show both panels" })` appears.
- **Palette.** `Control+k` opens `getByRole("dialog", { name: "Command palette" })`. Typing "tri" puts "Gun Trips Right" first under "Formations". Typing "both panels" and Enter in Focus mode brings the tab bar and the sidebar back.
- **No match.** Typing "zzqx" leaves one row, `getByRole("status")`, with the text `No command matches "zzqx"`.
- **Proof.** The spec ends on the baselines `shell-menus-board-25.png` at 1440×820 and `shell-palette-board-26.png` at 1440×960, and saves `versions.png` and `palette-no-match.png`.

## Gotchas

- `$V launch` runs signed out, so the Account menu has no "Sign out" row and the Share panel says "Sharing needs an account."
- The Account menu's conflict row shows only while a Play differs between two devices. `tests/e2e/two-devices.ts` makes one.
- Keys typed into a menu or the palette never reach the field. A journey that presses "t" there and expects the Text tool is wrong.
- WebKit may lack system libraries on this machine. The `webkit-ipad` tests then fail at launch.
