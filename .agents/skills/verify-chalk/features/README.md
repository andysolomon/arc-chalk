# Chalk verification map

This folder is the maintained source for verifying what a Coach can do in Chalk. Read this index before you drive the app, then use the matching feature file as the recipe.

## Baseline

- Run every command from the repo root with `V="bun .agents/skills/verify-chalk/scripts/chalk-verify.ts"`.
- Run `$V launch`, then `$V doctor`. Every doctor line must read `ok`.
- Never drive an instance this checkout did not launch.
- Each test starts on a clean device. The fixture's `page.goto("/")` and `openSeededEditor(page)` open the starter Playbook on the play `Stick — Thunder`. `openBlankEditor(page)` opens an empty library on Untitled play.
- The app runs signed out with no cloud. Nothing needs a network.

## Driving conventions

- Drive with `$V drive <spec or journey>`. Each feature file names the specs that already drive it.
- Find controls by ARIA role and accessible name. Marks on the field have no role, so use their `data-scene-*` attributes.
- Run `$V look` to print the roles and names on a screen before you write a locator.
- Use the words in `CONTEXT.md` for what you see: Coach, Playbook, Play, Formation, Defensive call, Game Plan.
- A phone opens on the list of Plays. An open Play has a different header, and "Play details" in its More holds the settings. `playNameField`, `headerCommand` and `chooseWorkspaceView` in `tests/e2e/fixtures.ts` find a control on either layout.

## Proof and skip reporting

- Capture the action and the state it leaves. The last screen alone is not proof.
- Proof of something on screen is a screenshot and the ARIA tree from `capture`.
- Proof of something saved is a second look after `page.reload()`.
- Proof of something printed is the text of the `iframe[title="Preview"]` frame.
- Proof of an export is the file saved with `download.saveAs(testInfo.outputPath(...))`.
- Record the sub-feature ID and the entry point with each result.
- Report a path you could not reach with the command you tried and the reason.
- Do not report an entry point as verified because a different one passed.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph on what the Coach sees. It then has four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every entry point.
3. `Driving it with chalk-verify` starts with `Preconditions:` and pairs each Coach action with the exact locator and the result to expect.
4. `Gotchas` lists what can waste or invalidate a run.

Keep implementation details out of the map. Name Coach paths, stable locators, required state, commands and what proves the result.

## Features

- [Formations](./formations.md) covers the Formations browser, its filters, putting a set on the field, and the left-handed twin.
- [The plays sidebar](./plays-sidebar.md) covers the list of Plays, its search and filter, "New play", "Play details" and the three panel buttons.
- [Routes](./routes.md) covers drawing a route for a selected man, finishing it, and undoing it.
- [Defensive calls](./defensive-calls.md) covers the Defenses browser, putting a call on the field, and the coverage depth settings.
- [Playback](./playback.md) covers running, pausing, scrubbing and resetting a Play, the trails behind the men, the football, and the round play button that opens into the bar.
- [Save and sync state](./save-state.md) covers the tab bar saying "Saved", "save failed", "Synced", "Sync failed" and "Offline".
- [Share Links](./share-links.md) covers the page a Share Link opens and its states.
- [Conflict Inbox](./conflict-inbox.md) covers a Play changed on two devices, the inbox, and keeping one version.
- [Playbooks](./playbooks.md) covers the card grid, its search and filters, the library list, and deleting a Play from its card.
- [Playbooks pages](./playbooks-pages.md) covers Concepts, Formations, the list, moving several Plays in one step with one undo, and the first load.
- [Game Plans](./game-plans.md) covers the plan page, its packet, a plan behind its Prepared Revision, and the Game Day reader.
- [Game Plans pages](./game-plans-pages.md) covers "+ Add calls", moving Calls, editing Sections, a plan with no Calls, and the Game Day reader on a desk.
- [Menus, Share, Zoom and the command palette](./menus.md) covers the app, New Play, Zoom and Account menus, the Share panel, "Versions…", Focus mode and the palette.
- [The inspector](./inspector.md) covers the panels for a man, a line, two men and a defender, the drawing capsule, and undoing a panel edit.
- [Print & export](./print-export.md) covers the Field sheet and the five other formats, an empty selection, a Game Plan's Prepared Revision, and saving each format as a PDF.
- [The iPad editor](./ipad.md) covers the panel sliding over the field upright, the sidebar's drawer, the docked layout sideways, and 44 px targets.
- [The iPhone editor](./iphone.md) covers the list of Plays a phone opens on, the bar and More, "Play details", the sheet and its scroll, the buttons on the field, the Share sheet, playback on the field, and the safe areas.

## Not mapped yet

Present, Playbook pages, versions, appearance settings and the offline shell have specs in `tests/e2e` and no feature file. Add a file here when you first verify a change to one of them.
