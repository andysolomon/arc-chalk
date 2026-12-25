---
status: accepted
amends: 0102-a-playbooks-record-follows-the-coach
amended_by: 0109-a-playbook-opens-whatever-its-plays-name
---

# A restored backup syncs (amends ADR 0102)

A backup file carries a Coach's Plays to a new device or a new address. Restoring one wrote them to that device and queued nothing, so none reached his other devices until he edited it. If the cloud held another version of a restored Play, the next sync wrote that version over it and said nothing. The "Backup" card was also unusable with a mouse. Since Settings was redrawn, its fields lay under the list of pages. Found on 2026-12-25, while planning how Plays leave the old address.

## Decision

**Restoring queues what it changed.** The Plays, Playbook records, Concepts and Formations are written and queued in one transaction. A Play already on the device that the cloud was never sent is queued too, so restoring a file again repairs a restore an earlier release made. A Play in the file's Trash stays on that device, because the Trash does not sync.

**What a Play needs goes first.** A Play that reaches a device before its Concept or its Playbook record leaves that Playbook unable to open there.

**A waiting change the cloud already has stops waiting.** When a device reads the cloud's list, it compares each record with what it is about to send. If they are the same, the device takes that cloud version as its own and sends nothing. The same file restored on two devices opens no conflicts. A Play the Coach changed after the backup keeps the change, because the file's version is found in the cloud's past.

**A Play the cloud never had goes to the Conflict Inbox.** If the file and the cloud hold different versions and neither came from the other, the Coach chooses.

**A device sends only the newest change to a Play.** Each change carries the whole Play. Sent one by one, the second of two changes made before a sync was found in conflict with the first. A restored Play the Coach then edits is such a pair.

**A newer Playbook record on the device is kept.** Restoring used to replace it. Now that records are sent, an old file would have undone the Coach's Play groups on every device.

## Considered Options

- **Queue every record and let the cloud sort it out.** Each Play the cloud already had would open a conflict, one for each Play in the file.
- **Wait for the first pull, then queue what the cloud lacks.** The pull would write the cloud's version over a restored Play that has changes only the file holds.
- **Send every change in order, one at a time.** It keeps each step as a cloud version. A Coach who drew signed out for a week would wait through every save at his first sign-in.

## Consequences

- The cloud no longer gets a version for each save made between two syncs. Named versions are kept on the device and are not affected.
- A Playbook record or a Formation in the file replaces the cloud's when the cloud's past does not hold the same record. Those have no conflicts to settle (ADR 0102).
- Game Plans, named versions and settings in the file stay on the device that restores it. They do not sync.
- A Concept the Coach makes in the app is still not sent. A Play that uses one leaves its Playbook unable to open on his other device. That is a separate bug and is not fixed here.
- The sync model covers the new matching and settling. Two findings on main are gone, and two others now happen in fewer orders.

## Evidence

`tests/e2e/restored-backup-sync.spec.ts` saves a backup on a device that never signs in, restores it on a second, and finds the Plays on a third. It then restores the file there too, edits a Play and stays synced. It saves `backup-saved.png`, `restored-elsewhere.png` and `chalk-backup.json`. `tests/sync/restored-backup.test.ts` lists twelve ways this could fail and tests each.
