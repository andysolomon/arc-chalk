---
status: accepted
amends: 0094-the-sidebar-lists-the-plays
amended_by: 0096-a-phone-opens-on-the-list-of-plays
---

# The phone lists the Plays, and Playbooks leaves the tab bar (amends ADR 0094)

ADR 0094 put every Play in the left sidebar and left the iPhone's drawer alone. A Coach on a phone still went through Playbooks to reach a Play that was not open. On a desktop the tab bar's "Playbooks" led to a page for finding a Play, and the sidebar now does that. Product request (2026-12-24): list every Play in the phone's drawer too, and take the "Playbooks" tab off the top.

## Decision

**The drawer has two pages.** "Plays" is the sidebar's list, with its search, its filter and its "New play". "Play details" holds what the card of that name holds on a wider screen. The drawer opens on "Plays" first, and after that on the page it was closed on. Opening or starting a Play puts the drawer away. (Since [ADR 0096](0096-a-phone-opens-on-the-list-of-plays.md), the list is a screen of its own and "Play details" is in More.)

**"Open Plays" leaves the drawer.** Every open Play is in the list, and the current one is marked. A wider screen still has a tab with a close mark for each.

**"Playbooks" is in the app menu.** It has no tab. The page stays, because a Coach moves, archives, deletes and sorts Plays there. "Playbooks" is also in the command palette, as before. A phone's editor has no app menu, so its drawer keeps "Playbooks" beside "Game Plans". "Game Plans" keeps its tab, because nothing in the sidebar leads to it.

## Considered Options

- Keep "Play" and "Field" as pages and add "Plays". Rejected: "Plays" beside "Play" is hard to tell apart, and a wider screen already calls the two together "Play details".
- Keep "Open Plays" above the list. Rejected: it repeats rows of the list and takes the height the list needs.
- Remove every way to the Playbooks page. Rejected: archiving a Playbook and moving several Plays at once are done nowhere else.

## Consequences

- A phone takes one more tap to start a Play, because "New play" asks for offense or defense. It could not start a defensive Play from the drawer before.
- A phone takes one more tap to reach the Formation or the ball the first time the drawer opens.
- Board 16 of the Paper kit draws the old drawer, and boards 02 and 13 draw the "Playbooks" tab. The shell follows this decision where they differ.

## Evidence

`tests/e2e/phone-plays-list.spec.ts` opens a Play from the drawer, narrows the list, starts a Play in a new Playbook, turns to "Play details", and does the same with the phone sideways. It saves a picture of each page. `tests/e2e/one-home-per-control.spec.ts` finds "Playbooks" in the app menu and no tab for it.
