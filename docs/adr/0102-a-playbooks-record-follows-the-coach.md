---
status: accepted
amends: 0098-a-coach-groups-plays-in-the-list
amended_by: 0107-a-restored-backup-syncs
---

# A Playbook's record follows the Coach to his other devices (amends ADR 0098)

ADR 0098 kept a Play group on the device it was made on, because Chalk did not send a Playbook's record to the cloud. The same was true of a Playbook's name, its install order, its Play Types and its Field Profiles. A Coach who signed in on a second device found his Plays there under a Playbook named "Playbook", with no groups. Product request (2026-12-24): make groups sync across devices.

## Decision

**Every change a Coach makes to a Playbook is queued for the cloud with the change.** The record is stored and its mutation is queued in one transaction. The sync engine already took a Playbook's record and handed it to other devices. Nothing queued one until now.

**The record is sent whole, and the last one sent is the one every device keeps.** A Playbook's record has no versions and no conflict to settle, unlike a Play. Two devices that each change one Playbook before either syncs end with one device's record on both.

**A newer change takes the place of an older one still waiting.** A device holds at most one waiting change for each Playbook. Two changes saved in the same millisecond had no order in the queue, and the older could be sent last.

**A device does not store another device's record over a change of its own that is waiting.** Its own change is sent next and becomes the record. Storing the older one first would leave the device showing a record the cloud no longer holds, since a device does not pull back what it pushed.

**A Playbook changed before this shipped is queued once.** The first start after the update queues every Playbook the Coach has changed. It leaves out a record that is still what Chalk made: the starter Playbook, and the blank Playbook a device makes for a Play that arrives before its Playbook. Every device has those, and one that sent its own would replace the Playbook the Coach grouped Plays in elsewhere.

**The list reads the Playbooks again when another device's record is stored.** That holds on every screen size.

## Considered Options

- **A record of its own for each Play group.** Two devices could then change two groups of one Playbook with neither losing. It needs a new kind of record in the engine, the cloud's stores and the sync model. A Coach rarely changes groups on two devices at once, and the Playbook's record already travels.
- **Join two devices' records field by field.** The engine would need each side's starting point, as it has for a Play. That is the Conflict Inbox for Playbooks, and nobody has asked for it.
- **Keep every waiting change and order the queue by a counter.** It fixes the order. It also sends every step of a Playbook the Coach changed ten times on a plane.
- **Send every Playbook on the first start.** A new device would send its untouched starter and replace the real one.

## Consequences

- A Play group, a Playbook's name, its install order, its Play Types, its Field Profiles and its archive mark reach the Coach's other devices.
- A Coach who changes one Playbook on two devices while one is offline keeps the record sent last. Nothing tells him the other was replaced.
- Deleting a Playbook is still not sent. Its Plays go to the Trash on every device, and its record stays on the others.
- The sync model in `models/sync` carries Plays only. It does not check a Playbook's record. `tests/sync/playbook-records.test.ts` lists the ways this could fail and tests each one.
- Production Chalk has no sign-in yet (ADR 0101), so a Coach sees this once it does. Until then the changes wait in the queue on his device, as his Plays do.

## Evidence

`tests/e2e/play-groups-sync.spec.ts` signs two devices in as one Coach. The first starts a group of two Plays and the second shows it. The second names it again and the first shows the new name. It saves `play-groups-synced.png`.
