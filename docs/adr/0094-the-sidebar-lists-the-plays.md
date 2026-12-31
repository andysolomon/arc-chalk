---
status: accepted
amended_by: 0095-the-phone-lists-the-plays, 0097-a-play-is-a-row-of-two-lines
---

# The sidebar lists the Plays

The left sidebar held the open Play's settings on two pages, "Play" and "Field". A Coach who wanted another Play had to leave the editor for Playbooks, or open the Library row and then "Browse Playbook". Product request (2026-12-23): the sidebar should look and work like T3 Code's, with Plays where T3 Code has threads and Playbooks where it has projects. The drawing tools stay. The buttons T3 Code keeps at its top right should show and hide Chalk's panels.

## Decision

**A row for each Play.** The sidebar lists every Play of every Playbook that is not archived, the newest edit first. A row has the Playbook's badge and name and the time of the last edit, then the Play's name, then its type and Formation. The open Play's row carries a blue edge. (Since [ADR 0097](0097-a-play-is-a-row-of-two-lines.md), a row is two lines and the badge stands for the Playbook's name.) A Play of another Playbook opens that Playbook first (ADR 0060), and the tabs already open stay.

**One filter for the Playbook and the unit.** The filter narrows the list and nothing else. The open Play and its Playbook stay as they are, and the device remembers the choice. "New playbook" is in the same place. "New play" beside it starts a Play in the Playbook the list shows, or in the open one when it shows them all.

**The open Play's settings are a card.** "Play details" floats over the field's top right corner. It holds what the two pages held: the play type, the Library, the Formation or defensive call, the shadow, the ball, and what the field shows. It starts closed, because at 1280×720 and 1440×800 it covers the right receiver's route on "Stick — Thunder". The device remembers it once a Coach opens it.

**Three buttons at the tab bar's right end.** "Play details" (⌥4) and "Inspector" (⌥1) each show or hide one panel. "Playback bar" (⌥5) keeps the playback bar open. Without it, playback folds into a round play button on the field and opens while the Play runs (ADR 0090). A pressed button carries an edge. They show only in the editor, while a Play is open. They replace the "Inspector" stub at the field's right side.

**The rail keeps its tools.** Its button for the shadow, the letter O or D, shows while "Play details" is closed, where it used to show while the sidebar was folded. That keeps one control for the shadow on screen ([ADR 0053](0053-offense-or-defense-with-a-shadow.md)).

The iPhone does not change. Its drawer keeps the open Plays and the two pages. (Since [ADR 0095](0095-the-phone-lists-the-plays.md), the drawer lists the Plays too.)

## Considered Options

- List the open Playbook's Plays alone. Rejected: a Coach would have to leave the editor to change Playbooks, which is the trip this removes.
- Let the filter open the Playbook it picks. Rejected: a Coach looking through another Playbook would lose the Play in front of him.
- Keep the settings in the sidebar, under the list. Rejected: T3 Code gives its whole sidebar to the list, and that is what was asked for.
- Open "Play details" on every wide screen. Rejected: the card covered a drawn route at 1280×720, 1440×800 and 1920×960.

## Consequences

- The ball and the layers take one more press on a desktop until "Play details" is open. The Formation and the shadow do not: the rail has a button for each, and ⇧⌘F and ⇧⌘D open the browsers.
- Boards 02 to 06, 14, 24, 27, 50, 51 and 68 of the Paper kit draw the old sidebar. The sidebar follows this decision where they differ.
- On a touch screen from 668 to 819 px wide there is no "Playback bar" button, because the tab bar has no room for all three. Playback always folds there.
- On a touch screen under 960 px wide the save state is its mark without the word, because the buttons need the room. "save failed" keeps its words, and Zoom and the three buttons step out until the save lands.
- A row says how long ago a Play was edited, so a screenshot that shows the sidebar needs a fixed clock.

## Evidence

`tests/e2e/plays-sidebar.spec.ts` opens Plays from the list with a pointer and with the arrow keys, narrows it, starts a Play in a new Playbook, and shows and hides the three panels. It saves a picture of the list with two Playbooks in it, and one of the editor with every panel off and on.
