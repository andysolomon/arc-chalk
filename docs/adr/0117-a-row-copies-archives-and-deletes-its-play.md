---
status: accepted
amends: 0098-a-coach-groups-plays-in-the-list
---

# A row copies, archives and deletes its Play (amends ADR 0098)

A row's "⋯" in the list of Plays only put its Play in a group. To copy a Play the Coach opened it and used the app menu. To delete one he went to the Playbooks page. He could archive a Playbook, but not a Play he was done with.

Product request (2027-01-01): add "Duplicate", "Archive" and "Delete" to the three dots, and let a swipe to the left archive or delete, as T3 Code does on its threads. Then let a Play be added to a Playbook, in a dialog like the one T3 Code has for its groups.

## Decision

**"⋯" has "Add to group…", "Add to playbook…", "Duplicate", "Archive" and "Delete…".** "Remove from group" joins them on a Play that is in one. The menu is the same on every screen size. All but the group rows say what they did in a toast with an Undo.

**"Duplicate" copies the Play beside itself.** The copy goes in the same Playbook and the same Play group, in no Concept, under a name such as "Four Verticals copy". The open Play stays open. "Duplicate this Play" in the app menu still opens its copy.

**"Add to group…" and "Add to playbook…" open one dialog.** It has a field for a new name over the groups or Playbooks there are, and "Create group" or "Create playbook" at its foot. Typing narrows the list. A name in use cannot be created again. The field takes the caret under a mouse. Under a finger it does so only when there is nothing to pick, because the keyboard would cover the list.

**"Add to playbook…" copies the Play.** The original stays where it is. The copy keeps its type, Concept and saved set, as "Copy to…" on the Playbooks page does. Undo takes back the copy and any Concept it brought along. A Playbook made in the dialog stays.

**"Archive" puts a Play under "Archived", at the end of the list.** The heading folds like a group's, starts folded, and shows how many Plays it holds. "Restore" takes the place of "Archive" on a Play under it. A search finds archived Plays too. An archived Play stays in its Playbook, on the Playbooks page, in its Game Plans and in print.

**The Playbook's record holds the ids of its archived Plays.** They reach the Coach's other devices with the record (ADR 0102), and go into a backup and into a duplicated Playbook. A Play that was in a group goes back to it when it is restored.

**"Delete…" asks first, in the words of the Playbooks page.** The Play goes to the Trash. A Play that names a Concept takes the Concept with it, and its toast has no Undo.

**A row swipes to the left under a finger.** A short swipe stops with "Archive" and "Delete" showing. Once the finger is half way across the row, "Archive" stretches and "Delete" goes, and lifting the finger archives the Play. Under "Archived" the first button is "Restore". A tap on the open row, or a press anywhere else, puts it back.

## Considered Options

- **Keep the archive mark on the Play.** Rejected for the reason ADR 0098 gives for groups: it would be an edit of the Play, with a revision, a new time in the list and a possible conflict.
- **Delete on a full swipe.** Rejected by the request. Archiving removes nothing, so it is the safer thing to do by accident.
- **Hide archived Plays from the Playbooks page and from Game Plans.** Nobody asked for it, and a Call whose Play was missing from the picker would be hard to explain.
- **A row in the menu for each group and each Playbook.** ADR 0098 listed the groups there. The menu grew with every group, and naming a new one needed a second panel.
- **Move the Play with "Add to playbook…".** Rejected: to add takes nothing away. "Move to…" is on the Playbooks page.
- **Let a mouse swipe.** Rejected: "⋯" and a right click are already on the row.

## Consequences

- Two devices that archive Plays of one Playbook while one is offline keep the record sent last, as with groups.
- The open Play can be archived. It stays open, and its row shows under "Archived" even while that is folded.

## Evidence

`tests/e2e/play-row-actions.spec.ts` drives the menu, its Undo, a reload, a search and "Add to playbook…". It saves `play-row-menu.png`, `play-archived.png` and `add-to-playbook.png`. `tests/e2e/play-groups.spec.ts` drives "Add to group…" and saves `add-to-group.png`. `tests/e2e/phone-play-swipe.spec.ts` swipes rows on a phone and saves `phone-play-swipe.png`, `phone-play-swipe-full.png` and `phone-play-archived.png`.
