import { createStableId, isUntouchedPlaybook } from "@chalk/domain";
import type { ChalkLocalRepository } from "@chalk/local-db";

/** Set once a device has queued the Playbooks it held before records were sent. */
export const PLAYBOOK_RECORDS_QUEUED_KEY = "sync.playbookRecordsQueued";

/**
 * Queues the record of every Playbook the Coach changed before Chalk sent
 * Playbook records, so its name, install order and Play groups reach his
 * other devices without his changing it again. It runs once on a device.
 *
 * A Playbook he never changed is left out. Every device holds the same
 * starter, and one that sent its own would replace the starter he grouped
 * Plays in on another device.
 */
export async function queuePlaybookRecordsOnce(
  repository: ChalkLocalRepository,
  createId: (prefix: string) => string = createStableId,
): Promise<void> {
  if (await repository.getPreference(PLAYBOOK_RECORDS_QUEUED_KEY)) return;
  for (const { id } of await repository.listPlaybooks()) {
    const playbook = (await repository.loadPlaybook(id))?.playbook;
    if (playbook === undefined || isUntouchedPlaybook(playbook)) continue;
    if (await repository.hasQueuedSyncMutation("playbook", id)) continue;
    await repository.commitPlaybookRecord(playbook, createId("mutation"));
  }
  await repository.setPreference({
    key: PLAYBOOK_RECORDS_QUEUED_KEY,
    value: true,
    updatedAtMs: Date.now(),
  });
}
