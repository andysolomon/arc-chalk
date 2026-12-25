---
status: accepted
amends: 0094-the-sidebar-lists-the-plays, 0096-a-phone-opens-on-the-list-of-plays
amended_by: 0098-a-coach-groups-plays-in-the-list
---

# A Play is a row of two lines (amends ADR 0094 and ADR 0096)

ADR 0094 gave each Play three lines in the sidebar, and the first was its Playbook's name. With one Playbook that line said the same thing on every row. The sidebar was 244 px wide, so a Variation's name was cut: "Stick — Thu…— Gun Doubles Left". Two Playbooks could draw the same colour for their badge. On a phone three rows of controls stood over the first Play. Product request (2026-12-24): make the list read like a clean, modern inbox.

## Decision

**Two lines.** The first is the Playbook's badge and the Play's name. The second is the unit's letter, the type and the Formation, then the time of the last edit at the right. The badge stands for the Playbook's name. A pointer held on it says the name, and a screen reader still hears it in the row's name. A row is 46 px tall under a mouse and 54 px under a finger.

**The name has its line to itself.** The time is on the second line, so nothing but the badge takes room from the name.

**The sidebar is 300 px wide, and a mouse can drag its edge.** At 300 px no name in the starter Playbook is cut. A drag on the right edge sets the width between 220 and 480 px. The arrow keys move the edge 16 px, and a double click or Home goes back to 300 px. The device keeps the width. An iPad's sidebar was 300 px already, and it has no edge to drag.

**Each Playbook has its own colour.** A badge takes one of eight hues, starting from the Playbook's id. When two Playbooks start on the same hue, the second moves three places round. Past eight Playbooks the hues come round again.

**A phone's title line holds "Playbooks" and "Game Plans".** They were a row of their own under the title. The first Play now starts a row higher.

## Considered Options

- Put the time beside the name, as a mail inbox does. Rejected: it cut the names more than before.
- Drop the badge while the list shows one Playbook. Rejected: the names would start on a different edge when a second Playbook is made.
- Icons for "Playbooks" and "Game Plans" on a phone. Rejected: the words fit, and an icon for Game Plans says little.

## Consequences

- The field is 56 px narrower at the sidebar's own width.
- A Playbook's colour can change when another Playbook is made, if the two start on the same hue and the new one's id sorts first.
- The Paper kit's `--dim-sidebar` stays 244 px, because other pages use it. The editor's sidebar no longer follows it.

## Evidence

`tests/e2e/plays-sidebar.spec.ts` measures a row's two lines, finds no cut name, makes five Playbooks and finds five colours, and drags the edge, reloads, steps it with the keys and resets it. It saves `plays-sidebar-wide.png`. `tests/e2e/phone-plays-list.spec.ts` finds "Playbooks" and "Game Plans" on the title's line.
