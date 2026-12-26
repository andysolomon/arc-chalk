# Chalk: Paper chrome overhaul, design kit

83 boards that draw Chalk in Paper's chrome on a desktop, an iPad and an iPhone. Each board is plain HTML with inline styles, so it pastes into Paper Desktop as editable layers.

The plan that turned these boards into a build, as written on 2026-11-29, is [`../redesign-plan.html`](../redesign-plan.html).

## Pasting into Paper

From the repo root, copy every board to the clipboard as `text/html`:

```sh
bun docs/design/paper-chrome-overhaul/copy-to-paper.ts all
```

In Paper, press Ctrl+V on the canvas, then Ctrl+Shift+G. The paste arrives as one wrapper with the boards laid out in rows by device. Ungrouping it leaves each board as its own frame, named with its number and title.

Paper drops everything pasted together onto the same spot, which is why the boards travel in a wrapper. A single board pastes into the middle of the view:

```sh
bun docs/design/paper-chrome-overhaul/copy-to-paper.ts list
bun docs/design/paper-chrome-overhaul/copy-to-paper.ts 02
bun docs/design/paper-chrome-overhaul/copy-to-paper.ts 32-43
bun docs/design/paper-chrome-overhaul/copy-to-paper.ts tokens
```

A range such as `32-43` copies those boards in a wrapper, the same way `all` does.

Or build the gallery, serve it, and use the button on each card:

```sh
bun docs/design/paper-chrome-overhaul/build-kit.ts
bunx serve docs/design/paper-chrome-overhaul
```

Each card has "Copy for Paper" and "Open 1:1". The clipboard write needs `localhost` or `https`.

## Using canvas-mcp

[canvas-mcp](https://github.com/andysolomon/canvas-mcp) is a self-hosted MCP server whose designs are plain `.html` files. It has no call cap, so an agent can read, render and preview the boards through it when Paper's own MCP server is at its weekly limit. It does not write into Paper.

The repo's `.mcp.json` registers it as `canvas`, with `artboards/` as its workspace. It expects canvas-mcp checked out at `~/canvas-mcp`, and an agent started at the repo root. Each board in `artboards/` is one design. The build also writes `artboards/all.html`, every board on one canvas.

An agent then has:

- `list_designs` and `get_design` to read the boards
- `render_design` to see one. For a board, pass the selector `[data-artboard]`. For `all`, pass a width of 3300.
- `preview_design` for a page in the browser that reloads each time the build runs
- `update_style` to change a rule in a design's `<style>` block. On `all`, the selector `.canvas` with `zoom: 0.5;` changes how close the canvas is.

The boards keep their styles inline, so `update_style` reaches only the few rules in each design's `<style>` block. A change to a board belongs in the builders here. The build overwrites every file in `artboards/`.

To look at the boards without an agent:

```sh
CANVAS_WORKSPACE=$PWD/docs/design/paper-chrome-overhaul/artboards bun run --cwd ~/canvas-mcp preview
```

## The scale

`tokens.ts` holds every size a board may use.

| Scale | Values |
| --- | --- |
| Text | 11, 12, 13, 15 px |
| Corner radius | 6 px (controls), 8 px (panels), pill |
| Control height | 28 px under a mouse, 44 px under a finger |
| Bars and rows | Tab bar 38 px (52 touch). Panel header and "+" row 40 px (52 touch). |
| Widths | Sidebar 244 px (300 touch). Inspector 276 px (320 touch). Tool rail 40 px (52 touch). |
| Safe areas | Every iPhone board keeps 47 px clear for the status bar and 34 px for the home indicator. |
| Layout changes | Under 668 px the tabs fold into the drawer. Under 1024 px the right panel slides over the field and leaves the field's width alone. On a page with no field, such as Game Plans, the panel folds into the page instead. |

Every control takes `POINTER` or `TOUCH`, so one definition draws the desktop, iPad and iPhone versions of a screen. Under a finger every target is 44 px, even where the mark inside it is smaller: a tab's close mark, the avatar, an eye toggle, a swatch, a chip in a floating capsule, the timeline's handle.

## Where the chrome lives

- The tab bar's right end holds the save state, Zoom, Share, the panels' buttons and the avatar, so they stay put when the right panel closes, on Playbooks and Game Plans, and on the iPad. Zoom, Share and the panels' buttons show only while a Play is open.
- The sidebar lists the Plays, and "Play details" holds the open Play's settings (ADR 0094). An iPhone opens on the list of Plays, and "Play details" is a panel that More opens (ADR 0096, ADR 0110). The boards still draw the sidebar's old "Play" and "Field" pages.
- The editor's sidebar is 300 px wide under a mouse, and a drag on its edge changes that (ADR 0097). The boards draw it 244 px wide.
- The list of Plays can hold Play groups, each a heading over its Plays (ADR 0098). No board draws one.
- On an iPhone the bar of an open Play starts with "Back to plays" (ADR 0096). The boards still draw a menu there.
- "Playbooks" is in the app menu, and on a phone's list of Plays (ADR 0095, ADR 0096). The boards still draw it as a tab.
- The save state has six words: "Saving…", "Saved", "save failed", "Synced", "Sync failed" and "Offline". "Saved" means stored on this device. "Synced" means it reached the cloud. Under 1024 px "Saved" is a check, and the other five keep their words. On a touch screen under 960 px, and in a window under 744 px, each state is its mark alone and "Saving…" is three dots, because the panels' buttons need the room. "save failed" always keeps its words, and Zoom and the panels' buttons step out for it and its "Retry" (ADR 0094). On an iPhone the state sits after the Play's name. Boards 46 to 48 draw each one.
- While a Play differs between two devices, "Conflict Inbox (2)" sits before the save state, in amber with the cloud. Under 1024 px it is the cloud alone, and on a touch screen under 900 px it takes Zoom's place. It opens the Conflict Inbox: a dialog on a desktop and a full sheet on an iPhone, with both copies of the Play and a button under each that keeps it. Board 49 draws it.
- The offline notice, a toast, and the playback pill or the drawing capsule stack at the bottom of the field, in that order from the top, and none covers another.
- The right panel holds only what belongs to the selection.
- Upright on an iPad the sidebar is a drawer. The rail's first tile opens it, and its close mark or the scrim puts it away. Board 68 draws it open.
- On an iPhone the bar keeps the menu, the Play's name, Undo, Redo and More. More holds Share, Present, Print & export, Zoom and Account.
- Share opens one panel: the Share Link first, then Present, Print and the exports. "Versions…" is in the app menu. On an iPhone, Share in More opens the same panel as a sheet; board 69 draws it.
- The iPhone has one sheet. It floats over the dimmed field with "All 11" (44) or one man's rows (12) (ADR 0110), and is off the screen until a man or a button on the field opens it (ADR 0112). Boards 11 and 17 still draw its older row, and boards 12 and 44 its older heights.
- Each setting has one control. Theme and field ground are set in Settings, under Appearance; "Show on field" links there. Free draw is a check box in the drawing capsule.

Colour: one blue, `#2563eb`, sits under white labels in both themes. On dark grounds blue text and blue lines use `#60a5fa`. `muted` is for secondary text. `faint` is for separators only.

No state rests on fill alone. The active tab, segment, tile or row carries a 1 px `edge` that reaches 3 : 1 on every ground, and a selected row carries a blue edge. Keyboard focus is a 2 px blue ring outside a 2 px gap; boards 01 and 09 draw it.

`tokens.css` carries the dark theme in `@theme` and the light theme under `[data-theme="light"]` with the same names.

## The build checks itself

```sh
bun docs/design/paper-chrome-overhaul/build-kit.ts
```

It writes the 83 boards into `artboards/`, plus two pages git ignores because they repeat every board: the gallery, `index.html`, and the overview, `artboards/all.html`.

The build stops, and writes nothing, when:

- a board uses a text size or radius that is not on the scale
- a board has a height from 25 to 47 px other than 28, 38, 40 or 44
- a `style` attribute ends early (a double quote inside it)
- a run of text falls under 4.5 : 1 against the ground it sits on. The check reads each board's markup, finds the nearest background, blends see-through fills and text over what is under them, and treats a filled circle or rectangle in a drawing as the ground of a letter drawn inside it
- the `edge` or the focus ring falls under 3 : 1 on a ground an active item sits on

`check.ts` holds these rules.

## Boards

| # | Size | Board |
| --- | --- | --- |
| 01 | 1440×820 | Tokens and controls: both palettes, the type scale, radii, controls at 28 and 44 px |
| 02 | 1440×960 | Editor, nothing selected |
| 03 | 1440×960 | Editor, player Y selected |
| 04 | 1440×960 | Editor, route selected, with break handles |
| 05 | 1440×960 | Editor, sidebar on the Field tab, light |
| 06 | 1440×960 | Editor, sidebar folded to the rail (⇧.), two players selected |
| 07 | 1440×960 | Playbooks: nine cards, each with its own diagram |
| 08 | 1440×960 | Game plans, with a "More" button on each Call and Section and "+ New Section" at the end |
| 09 | 1440×960 | Settings dialog over the editor |
| 10 | 834×1194 | iPad upright, player selected, inspector slid over the field |
| 11 | 390×844 | iPhone editor, Assignments sheet peeking |
| 12 | 390×844 | iPhone, player Y sheet |
| 13 | 1496×480 | The tab bar at 1440, 1194, 834 and 390 px |
| 14 | 1194×834 | iPad sideways, player selected |
| 15 | 834×1194 | iPad upright, nothing selected, inspector closed |
| 16 | 390×844 | iPhone, drawer open. The shell shows the list of Plays in its place (ADR 0096) |
| 17 | 390×844 | iPhone, drawing a route |
| 18 | 390×844 | Playbooks on iPhone, with the library button before search |
| 19 | 834×1194 | Playbooks on iPad |
| 20 | 390×844 | Game Day reader on iPhone |
| 21 | 1194×834 | Game Day reader on iPad |
| 22 | 834×1194 | Game plans on iPad, the packet folded into the page |
| 23 | 390×844 | Settings on iPhone |
| 24 | 1440×960 | Editor, drawing a route |
| 25 | 1440×820 | Menus: app menu, new Play, Zoom, account, and the Share panel |
| 26 | 1440×960 | Command palette over focus mode |
| 27 | 1440×960 | Editor, defender selected |
| 28 | 1440×820 | Warnings and empty states |
| 29 | 1440×960 | Playbooks, light |
| 30 | 390×844 | iPhone editor, light |
| 31 | 834×1194 | iPad upright, player selected, light |
| 32 | 1440×960 | Present: the field and one bar |
| 33 | 1194×834 | Present on iPad |
| 34 | 390×844 | Present on iPhone |
| 35 | 1440×960 | Print & export: Source and Format, the paper, Options |
| 36 | 834×1194 | Print & export on iPad |
| 37 | 390×844 | Print & export on iPhone |
| 38 | 1440×960 | The page a Share Link opens |
| 39 | 390×844 | A Share Link on iPhone |
| 40 | 1440×960 | Share Link states, and the Share panel that makes the link |
| 41 | 1440×960 | Sign-in: Settings, Account |
| 42 | 390×844 | Sign-in on iPhone, entering the code |
| 43 | 1440×820 | Account states |
| 44 | 390×844 | iPhone, the sheet open: "All 11", drawn at the older half height |
| 45 | 390×844 | iPhone, More open |
| 46 | 1496×840 | Save and sync at 1440: "Saving…", "Saved", "save failed", "Synced", "Sync failed" and "Offline" in the tab bar, and the field's bottom edge while offline |
| 47 | 834×1194 | Save and sync at 834: the same states, with "Saved" drawn as a check |
| 48 | 390×1220 | Save and sync at 390: each state after the Play's name, and the bottom edge while offline |
| 49 | 1914×1070 | Conflict Inbox: the dialog over the editor at 1440, the full sheet on an iPhone, and the iPhone tab bar while two copies differ |
| 50 | 1440×960 | Editor, route selected, on its Motion tab: the same man's motion, moving or set at the snap, and its type |
| 51 | 1440×960 | Editor, route selected, on its Block tab: a block drawn or picked beside his route |
| 52 | 1440×960 | Print & export, "Coordinator call sheet": a Game plan's prepared copy, its template, sections, columns, density and sides |
| 53 | 1440×960 | Print & export, "Wristband": the insert's size and cell layout, and the calls on the band in order |
| 54 | 1440×960 | Print & export, "Binder playbook": the full playbook in its order, paper, the punch-side gutter, dividers, contents and page numbers |
| 55 | 1440×960 | Print & export, "Handout": paper, orientation, plays to a sheet, assignments and notes |
| 56 | 390×844 | Print & export on iPhone, "Handout": its Options under the paper |
| 57 | 1440×960 | Playbooks, Concepts: each Concept drawn with the Play it is named for, its count of Plays and its Playbook |
| 58 | 1440×960 | Playbooks, Formations: each set as its men stand, its personnel and how many Plays use it, most used first |
| 59 | 1440×960 | Playbooks, list: one row a Play, with its Type, Playbook and when it changed |
| 60 | 1440×960 | Playbooks, three Plays picked: a ring on every card, a blue edge on the picked, and "Move to" over the capsule |
| 61 | 1440×960 | Playbooks, first load: bars where the counts, books and cards will be |
| 62 | 390×844 | Playbooks on iPhone, two Plays picked, the capsule over the home indicator |
| 63 | 1440×960 | Game plans, "+ Add calls": the Plays the plan already calls, the Section they go to, and what Add will do |
| 64 | 1440×960 | Game plans, moving a Call: its grip in the gutter and its menu |
| 65 | 1440×960 | Game plans, editing a Section: its menu, and "+ New Section" |
| 66 | 1440×960 | Game plans, a new plan with no Calls |
| 67 | 1440×960 | Game Day reader on a desktop, with "Up next" beside the field at 1280 px and wider |
| 68 | 834×1194 | iPad upright, the sidebar open as a drawer over the tab bar and the field |
| 69 | 390×844 | iPhone, Share from More: the Share panel as a sheet from the foot of the screen |
| 70 | 1440×960 | Present, light: board 32 on the light palette |
| 71 | 1194×834 | Present on iPad, light: board 33 |
| 72 | 390×844 | Present on iPhone, light: board 34 |
| 73 | 1440×960 | Print & export, light: board 35 |
| 74 | 834×1194 | Print & export on iPad, light: board 36 |
| 75 | 390×844 | Print & export on iPhone, light: board 37 |
| 76 | 1440×960 | The page a Share Link opens, light: board 38 |
| 77 | 390×844 | A Share Link on iPhone, light: board 39 |
| 78 | 1440×960 | Share Link states, light: board 40 |
| 79 | 1440×960 | Sign-in, light: board 41 |
| 80 | 390×844 | Sign-in on iPhone, light: board 42 |
| 81 | 1440×820 | Account states, light: board 43 |
| 82 | 390×844 | iPhone, the sheet open, light: board 44 |
| 83 | 390×844 | iPhone, More open, light: board 45 |

## Files

| File | Holds |
| --- | --- |
| `tokens.ts` | Palettes, the scales, `POINTER` and `TOUCH`, `tokens.css` |
| `primitives.ts` | Controls, tab bar, tool rail, sidebar, field stage, inspector shell, menus |
| `panels.ts` | Inspector bodies: nothing selected, player, route and its Motion and Block tabs, two players, defender |
| `field.ts` | The field renderer and nine Plays |
| `screens.ts` | Present, Print & export and its five formats, the Share Link page, sign-in, the Conflict Inbox |
| `board.ts` | What a board is, the four device sizes, and the iPhone's safe areas |
| `artboards.ts` | The 83 boards. `PLAYBOOK_PAGES_FROM` numbers boards 57 to 62, `GAME_PLAN_PAGES_FROM` numbers boards 63 to 67, and `LIGHT_SCREENS_FROM` numbers boards 70 to 83. |
| `playbook-pages.ts` | Concepts, Formations, the list, picking several Plays, and the first load |
| `game-plan-pages.ts` | "+ Add calls", a Call's menu, a Section's menu, a plan with no Calls, and the Game Day reader on a desktop |
| `check.ts` | Scale checks, and contrast measured where each colour sits |
| `build-kit.ts` | Writes `artboards/`, `tokens.css` and `index.html` |
| `artboards/` | The built boards, one `.html` each. Also the canvas-mcp workspace. |
| `canvas.ts` | Lays boards out in rows, for one paste and for `artboards/all.html` |
| `copy-to-paper.ts` | Copies one board, a range or all of them to the Wayland clipboard |

## How the four last screens were drawn

Each keeps the editor's shape. Present is the field with one bar. Print & export puts the paper where the field sits and its Options where the inspector sits. The page a Share Link opens is Present without the way back. Sign-in is the Account page of Settings, because Chalk opens straight into the editor and has no sign-in page.

Their labels are the ones the app shows today.

Boards 52 to 56 add the other four print formats to Print & export. Each keeps the Field sheet's screen: the paper on the desk, Source and Format at the left, and its own Options where the Field sheet's are. Under the chosen source sits what it needs: the plan, its section and which copy prints for a Game plan, and the print order for the full playbook. `PRINT_FORMATS_FROM` in `artboards.ts` numbers them, so a story that adds boards before them changes one constant.

Boards 70 to 83 draw boards 32 to 45 on the light palette, in the same order. Present and the page a Share Link opens take the device's theme, as the editor does. `LIGHT_SCREENS_FROM` in `artboards.ts` numbers them.

## Not drawn yet

- Light versions of boards 46 to 67.
- Boards 57 to 61 on an iPad. The app lays them out as board 19 lays out the grid.
- Boards 64 and 65 on an iPad. On an iPad a Call opens its Play, and Calls and Sections do not move yet.
- The Share panel on an iPhone, as a sheet from More.
- The text tool's panel and the formation picker in the new editor.
