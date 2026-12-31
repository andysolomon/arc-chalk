---
status: accepted
amends: 0095-the-phone-lists-the-plays
amended_by: 0097-a-play-is-a-row-of-two-lines, 0110-a-phones-panel-floats-over-the-field
---

# A phone opens on the list of Plays (amends ADR 0095)

ADR 0095 put every Play in the phone's drawer. A Coach who opened Chalk on a phone still landed in one Play, and had to open the drawer to see the others. T3 Code opens on its threads on a phone, and a tap opens one. Product request (2026-12-24): the list should be the main view on the phone, like an inbox. A tap on a Play opens that Play.

## Decision

**The list is the first screen.** Under 668 px Chalk opens on every Play, the newest edit first. It has the search, the filter and "New play" of the sidebar. On the title's line are "Playbooks" and "Game Plans" ([ADR 0097](0097-a-play-is-a-row-of-two-lines.md)), and at the foot are "Settings", "Shortcuts" and "Demo".

**A tap opens a Play over the whole screen.** The Play's bar starts with "Back to plays" in place of "Menu". Playbooks and Game Plans have the same arrow. The way back stops playback.

**"Play details" is the first row of More.** It opens a drawer from the right with the settings the card of that name holds on a wider screen. The left drawer is gone.

**The tab remembers where the Coach was.** Safari drops a tab in the background and loads it again. That load returns to the Play that was open, or to the list. A new tab, or the installed app opened again, starts on the list.

**The editor stays mounted under the list.** It takes no press, no key and no focus there. The notices that stand over the field, such as the one for no connection, stand on the list too.

**The list keeps up with the cloud.** It is read again when it comes up and after each sync, so a Play drawn on another device shows without a reload. The cloud that opens the Conflict Inbox stands at the top of the list as well as in a Play's bar.

## Considered Options

- Open on the last Play and keep the list one tap away. Rejected: that is what ADR 0095 did, and the request is for the list to come first.
- Keep "Play details" beside the list. Rejected: the settings belong to one Play, and the list belongs to none.
- Give the list its own address, so the browser's back button returns to it. Not done here. The editor keeps no address for a Play, so this needs its own decision.

## Consequences

- A Coach who wants the Play he edited last taps its row first. It is at the top of the list.
- The browser's back button and the edge swipe leave Chalk. They do not go back to the list.
- Board 16 of the Paper kit draws a drawer, and boards 11, 12, 17, 44, 45 and 69 draw a menu at the left of the bar. The shell follows this decision where they differ.

## Evidence

`tests/e2e/phone-plays-list.spec.ts` opens a Play from the list and goes back, reloads in a Play, opens a new tab, starts a Play in a filtered Playbook, opens "Play details", and does the list with no connection and with the phone sideways. It runs in Chromium and WebKit and saves a picture of each screen. `tests/e2e/phone-shell-conflicts.spec.ts` settles a conflict from the list on one phone and finds the new Play in the list of another.
