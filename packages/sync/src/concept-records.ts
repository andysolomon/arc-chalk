import { createStableId } from "@chalk/domain";
import type { ChalkLocalRepository } from "@chalk/local-db";

/** Set once a device has queued the Concepts it held before Chalk sent them. */
export const CONCEPTS_QUEUED_KEY = "sync.conceptsQueued";

/**
 * Queues every Concept a device made before Chalk sent them (ADR 0109), so a
 * Play that uses one shows under it on the Coach's other devices. It runs once
 * on a device. An older copy than the cloud's does no harm, because the higher
 * revision is the one kept.
 */
export async function queueConceptsOnce(
  repository: ChalkLocalRepository,
  createId: (prefix: string) => string = createStableId,
): Promise<void> {
  if (await repository.getPreference(CONCEPTS_QUEUED_KEY)) return;
  for (const { id } of await repository.listPlaybooks()) {
    for (const concept of await repository.listConcepts(id)) {
      if (await repository.hasQueuedSyncMutation("concept", concept.id)) {
        continue;
      }
      await repository.commitConcept(concept, createId("mutation"));
    }
  }
  await repository.setPreference({
    key: CONCEPTS_QUEUED_KEY,
    value: true,
    updatedAtMs: Date.now(),
  });
}
