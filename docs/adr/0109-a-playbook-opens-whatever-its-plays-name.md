---
status: accepted
amends: 0107-a-restored-backup-syncs
---

# A Playbook opens whatever its Plays name (amends ADR 0107)

A Play names the Concept, the saved set and the Play Type it was made with. Chalk refused to read a Playbook when one Play in it named something the device lacked, and it reads the Playbook on every save. So one missing record stopped every Play in that Playbook from being saved.

Two everyday things caused it. Chalk never sent a Concept to the cloud. A Coach who saved a variation got a Play on his other device that named a Concept the device did not have. And removing a saved set while a Play stood in it broke the Playbook on the same device, with no sync involved. Found on 2026-12-25.

## Decision

**A Play that names something missing is read without that link.** The Playbook opens and saves. The stored Play keeps the link, so the Play is back under its Concept when the Concept arrives. A Play that names a newer revision than the device holds is read at the one it holds.

**A save is never refused for a missing link.** Since #57 Chalk refused one, to catch code that put a bad link on a Play. The Coach paid for it with his change.

**Every Concept a Coach makes or changes is queued for the cloud with the change.** The record and its mutation are stored in one transaction, as a Playbook's record is (ADR 0102). Copying a Play to another Playbook and duplicating a Playbook queue the Concepts they copy.

**A Concept made before this shipped is queued once.** The first start after the update queues every Concept on the device.

**The higher revision of a Concept is the one every device keeps.** Every edit raises the revision by one. A device that held an old copy cannot replace the newer one by sending its own later. A device that finds an older copy in the cloud sends its own again. When two devices hold the same revision with different notes, the last one sent wins, as with a Playbook's record. A backup's older copy does not replace a newer one either.

**Plays go to the cloud behind every other record.** A Concept the Coach changed after a Play started waiting would otherwise arrive after it.

## Considered Options

- **Only send the Concepts.** The other device would still refuse the Playbook when a record came late, and removing a saved set would still break it.
- **Stop a Coach from removing a set his Plays stand in.** A Play holds its own players and does not need the set to be drawn. The refusal would have to explain a link he never sees.
- **Refuse only a link the stored Play did not have.** Undoing back to a removed set, restoring an old snapshot and saving a variation each put such a link on, and each save would be lost.
- **Take the link off the stored Play.** The Play would never return to its Concept, and the change would sync to every device.
- **Keep the last Concept sent, whatever its revision.** Every device sends its Concepts once after the update. The last one to start would win with the oldest notes.

## Consequences

- A Concept's name, notes and tags reach the Coach's other devices.
- Two devices that edit one Concept while one is offline keep the one with more edits. Nothing tells the Coach the other was replaced.
- Deleting a Concept is not sent, as deleting a Playbook is not. The Trash does not sync either, so the other device still has the Plays that use it.
- Removing a saved set is not sent.

## Evidence

`tests/e2e/concept-sync.spec.ts` saves a variation on one device, finds it under its Concept on another and renames it there. Its second test removes a saved set a Play stands in and goes on saving. Both fail on the code before this change. They save `concept-on-the-other-device.png` and `set-removed.png`. `tests/sync/concept-records.test.ts` lists eleven ways this could fail and tests them.
