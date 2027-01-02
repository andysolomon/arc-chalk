---
status: accepted
amends: 0097-a-play-is-a-row-of-two-lines
amended_by: 0102-a-playbooks-record-follows-the-coach, 0117-a-row-copies-archives-and-deletes-its-play, 0118-two-kept-versions-share-a-group
---

# A Coach groups Plays in the list (amends ADR 0097)

The list of Plays had one order, the newest edit first, and a Coach could narrow it by Playbook and by unit. He could not keep his red zone Plays together, or the Plays he means to teach this week. A Concept ties a Play to its Variations, and a Section belongs to one Game Plan. Neither is a set of Plays he names himself. Product request (2026-12-24): group Plays the way T3 Code groups threads, under a heading the Coach names.

## Decision

**A Play group is Plays of one Playbook under a name.** The Playbook's record holds its groups, each with an id, a name and the ids of its Plays. A Play is in one group at most. Joining a group leaves the one it was in, and a group with no Play left is gone.

**The list draws groups at the top, each as a heading over its Plays.** Every group stays above ungrouped Plays, ordered among groups by its newest Play first. Ungrouped Plays follow below all groups, newest edit first. The heading has a fold mark, the name, the count and "⋯", and is 30 px tall under a mouse and 42 px under a finger. Under it each Play keeps the same two-line row as any Play in the list, with its Playbook badge, unit letter, type, Formation and edit time, indented beside a rail that runs down from the heading's fold mark.

**A row's "⋯" puts its Play in a group.** The menu is headed "Add to group". It lists the Playbook's groups and "New group…", which asks for a name, and "Remove from group" for a Play that is in one. Under a mouse "⋯" shows on the row in hand, and a right click opens the same menu. Under a finger it is always there, 44 px wide. A Play with nothing on it yet has no "⋯", because it is not stored.

**A press on the heading folds the group.** The device keeps which groups are folded. A folded group still shows the open Play's row, so the Coach can see where he is. The heading's "⋯" has "Rename group…" and "Ungroup plays", which ends the group and leaves its Plays in the list.

**A search lists what it finds out of the groups.** The rows are two lines each, in the order of the search.

**A group stays on the device it was made on.** Chalk does not send a Playbook's record to the cloud yet, so a Playbook's name and install order stay on one device too. Groups go where they go: into a backup, and into the copy when a Playbook is duplicated.

## Considered Options

- A group across Playbooks, as T3 Code's groups cross projects. Rejected for now: a group needs one record to live in, and the Playbook's is the one that exists. A Game Plan already gathers Plays from several Playbooks.
- Keep the group on the Play. Rejected: a change of group would be an edit of the Play, with a revision, a new time in the list and a possible conflict.
- A press held on a row to open its menu on a phone, as T3 Code does. Rejected: a web page cannot count on that press in Safari on an iPhone, and a button is there for every Coach to see.
- One line for a Play under a heading, dropping the badge and indicators. Rejected: a Coach still needs the Playbook badge, unit letter, type and Formation on grouped Plays, as T3 Code keeps project badges and status indicators inside its thread groups.
- Interleave groups with ungrouped Plays by edit time. Rejected: a group should stay pinned at the top of the list so a Coach finds his named sets in one place even after editing an ungrouped Play.
- Call it a "Package". Rejected: a Personnel Label names the package a Play uses, and coaches say "package" for personnel.

## Consequences

- "Group" already means players tied together on the field. The glossary calls this one a "Play group". The menus say "group", since a row of the list has no players to tie.
- A Play moved to another Playbook leaves its group. The group forgets it the next time the Coach changes a group in that Playbook.
- Groups will reach the Coach's other devices when Playbook records do. That is work on sync and its model, and it is not in this change.

## Evidence

`tests/e2e/play-groups.spec.ts` starts a group, adds a second Play, measures the heading and a Play under it, folds the group, reloads, renames it, takes Plays out, ends it, moves a Play between groups and searches. It saves `play-groups.png` and `play-groups-folded.png`. `tests/e2e/phone-play-groups.spec.ts` does the same on a phone and saves `phone-play-groups.png`.
