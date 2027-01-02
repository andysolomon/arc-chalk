---
status: accepted
amends: 0014-non-blocking-conflict-inbox, 0098-a-coach-groups-plays-in-the-list
---

# Two kept versions of a Play share a group (amends ADR 0014 and ADR 0098)

"Keep both as separate Plays" in the Conflict Inbox makes a second Play out of this device's version. The list of Plays put it on a row of its own, and nothing tied it to the Play it came from. Product request (2027-01-02): when the inbox makes a duplicate, create a group and name it.

## Decision

**Keeping both versions puts both Plays in one Play group.** Chalk starts the group and names it after the Play. The Coach can rename it or end it as he can any group.

**A Play already in a group keeps that group.** The new Play joins it, as a copy from "Duplicate" does (ADR 0117), and the group keeps the name the Coach gave it.

**The group is made once the conflict is settled.** A group that cannot be written leaves both Plays in the list and the conflict closed.

## Considered Options

- Start a new group every time. Rejected: a Play is in one group at most, so this would take it out of the one the Coach chose.
- Group the copies "Duplicate" makes too. Left out: the request names the inbox, and those copies join a group only when their original is in one.

## Consequences

- The group is in the Playbook's record, so it reaches the Coach's other devices with the record (ADR 0102).
- Renaming the Play later does not rename the group.

## Evidence

`tests/e2e/phone-shell-conflicts.spec.ts` keeps both versions of a Play in no group and finds the new group on both devices. It saves `conflict-settled-list-phone.png`. `tests/e2e/shell-conflicts.spec.ts` does it for a Play already in a group and saves `conflict-keep-both-grouped.png`.
