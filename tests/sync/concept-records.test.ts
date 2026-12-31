import {
  attachPlayToConcept,
  canonicalSha256,
  conceptFromPlay,
  type Concept,
  type PlayDocument,
} from "@chalk/domain";
import {
  createDexieLocalRepository,
  type ChalkLocalRepository,
} from "@chalk/local-db";
import {
  createSyncOrchestrator,
  EngineCloudReplica,
  MemoryIdentity,
  MemoryReplicaStore,
  queueConceptsOnce,
} from "@chalk/sync";
import { offensivePlaybookGolden } from "@chalk/test-fixtures";
import { IDBKeyRange, indexedDB } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

/**
 * Ways a Concept could fail to follow a Coach to his other devices, or a
 * record a device lacks could shut him out of a Playbook, written down before
 * the code (ADR 0109). A spec in a browser cannot put devices in most of these
 * orders, so each test below sets one up with repositories on one cloud in
 * memory.
 *
 *  1. A Concept the Coach made or changed never leaves the device.
 *  2. A Concept made before Chalk sent them never reaches the cloud, or every
 *     start sends it again.
 *  3. A Play goes to the cloud ahead of the Concept it names, because the
 *     Coach changed the Concept again while the Play waited.
 *  4. One Play names a Concept, a set or a Play Type this device lacks, and
 *     the whole Playbook refuses to open. No Play in it can be saved either.
 *  5. The Play loses its link for good because it was read while the Concept
 *     was missing.
 *  6. A device that held an old copy of a Concept sends it after the update
 *     and replaces the newer one everywhere.
 *  7. A backup's older copy of a Concept replaces the newer one.
 *  8. A Play names a newer revision of a Concept than the device holds, and
 *     the Playbook refuses to open.
 *  9. A Concept that fails its checks is queued, or stored without being
 *     queued.
 * 10. The app is not told a Concept arrived, so the list shows it only after a
 *     reload.
 * 11. Two devices hand the same Concept back and forth and sync never settles.
 */

const COACH = "coach_concept_records";
const BOOK = offensivePlaybookGolden.playbook.id;
const GOLDEN = offensivePlaybookGolden.plays[0]!;
const SHARED = offensivePlaybookGolden.concepts[0]!;

const opened: ChalkLocalRepository[] = [];
afterEach(async () => {
  await Promise.all(opened.splice(0).map((repository) => repository.destroy()));
});

let clock = 1_786_000_500_000;
const now = () => (clock += 1_000);
const mutationId = () => `mutation_${crypto.randomUUID()}`;

async function openDevice(store: MemoryReplicaStore) {
  const repository = createDexieLocalRepository({
    databaseName: `chalk-concepts-${crypto.randomUUID()}`,
    indexedDB,
    IDBKeyRange,
    now,
  });
  opened.push(repository);
  await repository.open();
  await repository.savePlaybook(offensivePlaybookGolden);
  const changedBooks: string[] = [];
  const replica = new EngineCloudReplica({ store, coachId: () => COACH });
  const orchestrator = await createSyncOrchestrator({
    repository,
    replica,
    identity: new MemoryIdentity({
      status: "signed_in",
      identity: { coachId: COACH, email: "coach@example.com" },
    }),
    debounceMs: 0,
    now,
    onPlaybookChanged: (playbookId) => changedBooks.push(playbookId),
  });
  const concept = async (id: string) =>
    (await repository.loadPlaybook(BOOK))?.concepts.find(
      (entry) => entry.id === id,
    );
  /** Syncs until nothing waits, as the app does while it is open. */
  const settle = async () => {
    for (let turn = 0; turn < 12; turn += 1) {
      if ((await orchestrator.syncNow()).pendingCount === 0) break;
    }
    return orchestrator.getSnapshot();
  };
  /** A Concept stored without being queued, as earlier releases did. */
  const held = (entry: Concept) =>
    repository.savePlaybook({
      ...offensivePlaybookGolden,
      concepts: [entry],
      plays: [],
    });
  const commit = (play: PlayDocument) =>
    repository.commitPlay({ play, mutation: { id: mutationId() } });
  return { repository, replica, concept, settle, held, commit, changedBooks };
}

const MESH: Concept = {
  ...conceptFromPlay(GOLDEN, "concept_mesh"),
  name: "Mesh",
};
const meshPlay = (concept: Concept = MESH): PlayDocument => ({
  ...attachPlayToConcept(GOLDEN, concept, "Trips Lt"),
  id: "play_mesh_trips",
});

describe("a Concept across the Coach's devices", () => {
  it("sends a Concept with the Play that uses it, and later changes to it", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);

    await first.repository.commitConcept(MESH, mutationId());
    await first.commit(meshPlay());
    await first.settle();
    await second.settle();
    expect(await second.concept(MESH.id)).toEqual(MESH);
    expect(second.changedBooks).toContain(BOOK);

    const noted = { ...MESH, notes: "Rub the Mike", revision: 2 };
    await first.repository.commitConcept(noted, mutationId());
    await first.settle();
    await second.settle();
    expect(await second.concept(MESH.id)).toEqual(noted);
  });

  it("queues the Concepts made before Chalk sent them, once", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    await first.held(MESH);
    await first.commit(meshPlay());

    await queueConceptsOnce(first.repository);
    await first.settle();
    await second.settle();
    expect(await second.concept(MESH.id)).toEqual(MESH);

    await queueConceptsOnce(first.repository);
    expect(await first.repository.readSyncMutationBatch(50)).toEqual([]);
  });

  it("sends a Concept ahead of a Play that has waited longer", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    await first.repository.commitConcept(MESH, mutationId());
    await first.commit(meshPlay());
    await first.repository.commitConcept(
      { ...MESH, notes: "Rub the Mike", revision: 2 },
      mutationId(),
    );
    await first.settle();

    const { changes } = await first.replica.pullAfter(null, 50);
    const at = (id: string) =>
      changes.findIndex(({ entityId }) => entityId === id);
    expect(at(MESH.id)).toBeGreaterThanOrEqual(0);
    expect(at(MESH.id)).toBeLessThan(at("play_mesh_trips"));
  });

  it("tells the devices apart by revision when one held an old copy", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const newer = { ...SHARED, notes: "Newer", revision: SHARED.revision + 2 };
    await first.held(newer);

    // Both took the update. The second one's copy is the older, and it is the
    // last to be sent.
    await queueConceptsOnce(first.repository);
    await queueConceptsOnce(second.repository);
    await first.settle();
    await second.settle();
    await first.settle();

    expect(await second.concept(SHARED.id)).toEqual(newer);
    expect(await first.concept(SHARED.id)).toEqual(newer);
  });

  it("puts the newer copy back when an older one reached the cloud after it", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const third = await openDevice(store);
    const newer = { ...SHARED, notes: "Newer", revision: SHARED.revision + 1 };
    await first.repository.commitConcept(newer, mutationId());
    await first.settle();
    // The second device's old copy was already on its way.
    await second.replica.pushBatch({
      deviceId: "device_second",
      mutations: [
        {
          idempotencyKey: "mutation_old_copy",
          entityKind: "concept",
          entityId: SHARED.id,
          operation: "put",
          payloadJson: JSON.stringify(SHARED),
          payloadHash: await canonicalSha256(SHARED),
          clientCreatedAtMs: now(),
          schemaVersion: 1,
        },
      ],
    });

    expect((await first.settle()).status).toBe("synced");
    await second.settle();
    await third.settle();
    expect(await first.concept(SHARED.id)).toEqual(newer);
    expect(await second.concept(SHARED.id)).toEqual(newer);
    expect(await third.concept(SHARED.id)).toEqual(newer);

    // Nobody has anything left to say about it.
    const head = await first.replica.readHead();
    for (const device of [first, second, third]) await device.settle();
    expect(await first.replica.readHead()).toEqual(head);
  });

  it("keeps a newer Concept when an older backup is restored", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const backup = await first.repository.exportBackup();
    const newer = { ...SHARED, notes: "Newer", revision: SHARED.revision + 1 };
    await first.repository.commitConcept(newer, mutationId());

    await first.repository.importBackup(backup);
    expect(await first.concept(SHARED.id)).toEqual(newer);
  });

  it("stores and queues nothing when a Concept fails its checks", async () => {
    const first = await openDevice(new MemoryReplicaStore());
    await expect(
      first.repository.commitConcept({ ...MESH, revision: 0 }, mutationId()),
    ).rejects.toThrow();
    expect(await first.concept(MESH.id)).toBeUndefined();
    expect(await first.repository.readSyncMutationBatch(50)).toEqual([]);
  });
});

describe("a Play that names a record this device lacks", () => {
  it.each([
    [
      "Concept",
      (repository: ChalkLocalRepository) => repository.deleteConcept(SHARED.id),
    ],
    [
      "newer revision of a Concept",
      (repository: ChalkLocalRepository) =>
        repository.savePlaybook({
          ...offensivePlaybookGolden,
          concepts: [{ ...SHARED, revision: 1 }],
          plays: [],
        }),
    ],
    [
      "saved set",
      (repository: ChalkLocalRepository) =>
        repository.deleteFormation(GOLDEN.formationSource!.formationId),
    ],
    [
      "Play Type",
      (repository: ChalkLocalRepository) =>
        repository.savePlaybookRecord({
          ...offensivePlaybookGolden.playbook,
          playTypes: offensivePlaybookGolden.playbook.playTypes.filter(
            ({ id }) => id !== GOLDEN.playType!.id,
          ),
        }),
    ],
  ])(
    "leaves the Playbook open and saving without its %s",
    async (_name, lose) => {
      const { repository, commit } = await openDevice(new MemoryReplicaStore());
      await lose(repository);

      const book = await repository.loadPlaybook(BOOK);
      expect(book?.plays.map(({ id }) => id)).toEqual(
        offensivePlaybookGolden.plays.map(({ id }) => id),
      );
      const edited = { ...GOLDEN, notes: "Changed since" };
      await commit(edited);
      await commit({ ...edited, id: "play_copy" });
      // Reading the Playbook and saving took nothing off the Play. The link is there again
      // when the record arrives.
      expect((await repository.getPlay(GOLDEN.id))?.document).toEqual(edited);
      await repository.savePlaybook({ ...offensivePlaybookGolden, plays: [] });
      expect(
        (await repository.loadPlaybook(BOOK))?.plays.find(
          ({ id }) => id === GOLDEN.id,
        ),
      ).toEqual(edited);
    },
  );
});
