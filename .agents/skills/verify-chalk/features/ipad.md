# The iPad editor

On an iPad the editor draws the Paper kit's boards 10, 14, 15 and 68. Upright, under 1024 px, a man's panel slides over the field's right side and the field keeps its width. The sidebar is a drawer, and the rail's first tile opens it. Sideways, at 1194 px, the sidebar, the rail and the panel stand side by side. Every target under a finger is 44 px.

## Sub-features

- `next-ipad-upright-idle` draws the editor with nothing picked: the tab bar, the rail and the field at the full width, with no panel and no sidebar (board 15).
- `next-ipad-panel-over-field` slides a man's panel, 320 px wide, over the field when he is tapped. The field's width does not change. A tap on the grass past the panel puts it away (board 10).
- `next-ipad-sidebar-drawer` opens the sidebar as a drawer the whole height of the screen, over the tab bar and the field, from "Show the sidebar" at the top of the rail. Its close mark or a tap on the scrim puts it away (board 68).
- `next-ipad-sideways` docks the 300 px sidebar, the 52 px rail and the 320 px panel beside the field (board 14).
- `next-ipad-touch-targets` gives the open tab's close mark, the avatar, the panels' buttons, the sidebar's tools, the eye toggles under "Show on field" and the colour swatches 44 px each way. Under a finger only the open Play's tab shows a close mark.

## How to get to it (user POV)

- Open Chalk on an iPad, held upright or sideways.
- Tap a man on the field to open his panel. Tap the grass to close it.
- Upright, tap the rail's first tile to open the sidebar. Tap its × or the dimmed field to close it.
- From the app menu, "Sidebar on / off" also opens and closes the drawer.
- Tap "Play details", "Playback bar" or "Inspector" at the tab bar's right end to show or hide that panel. "Playback bar" keeps the bar open. Under 820 px that button is not there, and the round play button on the field opens the bar.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?seed=starter` in the dark theme.
- `webkit-ipad` runs sideways at 1194×834. The upright tests set 834×1194.

`tests/e2e/shell-ipad.spec.ts` drives every sub-feature on `webkit-ipad`. Run it with `$V drive tests/e2e/shell-ipad.spec.ts --project webkit-ipad`.

- **Upright, nothing picked.** `getByRole("navigation", { name: "Sidebar" })` and `getByRole("complementary", { name: "Play inspector" })` have no match. The rail holds `getByRole("button", { name: "Show the sidebar" })`.
- **Upright, a man's panel.** Tap the screen point of `[data-scene-player="y"]`. The panel holds the heading "Tight end". `.field-wrap` is as wide as before the tap, and the panel's right edge is the screen's.
- **Upright, the drawer.** Tap "Show the sidebar". The Sidebar navigation starts at the screen's top-left corner, is 1194 px tall, and `document.elementFromPoint` 100 px into the field lands inside it. Tap its `getByRole("button", { name: "Close the sidebar" })` to close it.
- **Sideways.** Tap Y. The Sidebar is 300 px wide, the panel 320 px, and the panel starts past the field's right edge.
- **Targets.** Measure `getByRole("button", { name: "Close Stick — Thunder" })`, `getByRole("button", { name: "Account" })`, the `button[aria-pressed]` rows in the "Show on field" region of "Play details", and the buttons in the panel's "Color" group.
- **Proof.** The spec keeps the baselines `shell-ipad-board-10.png`, `-14`, `-15` and `-68`, and saves `ipad-upright-panel.png`, `ipad-upright-drawer.png` and `ipad-touch-targets.png`, with the measured sizes in `targets.json`.

## Gotchas

- WebKit may lack system libraries on this machine. The `mcr.microsoft.com/playwright` image of the repo's Playwright version runs `webkit-ipad`; the baselines were taken there.
- A pick in the panel, such as a quick route, puts the panel away. A drag across a well or the slider keeps it open.
- The scrim and the drawer's close mark are both named "Close the sidebar". Scope a locator to the Sidebar navigation for the close mark.
