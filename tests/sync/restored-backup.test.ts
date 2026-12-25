import type { PlayDocument } from "@chalk/domain";
import { startPlayGroup } from "@chalk/domain";
import {
  createDexieLocalRepository,
  type ChalkLocalRepository,
} from "@chalk/local-db";
import {
  createSyncOrchestrator,
  EngineCloudReplica,
  MemoryIdentity,
  MemoryReplicaStore,
  type CloudReplica,
} from "@chalk/sync";
import { offensivePlaybookGolden } from "@chalk/test-fixtures";
import { IDBKeyRange, indexedDB } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

/**
 * Ways a restored backup could fail to reach a Coach's other devices, or do
 * harm on the way, written down before the code (ADR 0107). A spec in a
 * browser cannot put devices in most of these orders, so each test below sets
 * one up with repositories on one cloud in memory.
 *
 *  1. A restored Play, Formation or Playbook record never leaves the device.
 *  2. The same file restored on two devices opens a conflict for every Play.
 *  3. The cloud holds a newer version of a restored Play. The restored one
 *     replaces it, or the Coach is asked to choose between a Play and its own
 *     past.
 *  4. The file's older Play groups replace newer ones, in the cloud or on
 *     this device, and from there everywhere.
 *  5. More Plays wait than one batch holds. A pull writes the cloud's version
 *     over a waiting Play that is not in the first batch, and its change is
 *     gone with nothing said.
 *  6. A Play saved twice before its first sync conflicts with itself. A
 *     restored Play the Coach then edits is one.
 *  7. Restoring forgets which cloud version a Play came from, so the next
 *     save conflicts with it.
 *  8. A Play the cloud already holds is sent again.
 *  9. A Play in the file's Trash is sent and comes back to life elsewhere.
 * 10. A Play an earlier release restored without queuing it can never be
 *     sent, even when the Coach restores the file again.
 * 11. The cloud takes a change and its answer is lost. The other device's
 *     next change is then skipped for good.
 * 12. A restored Play reaches a device before the Concept or the Playbook
 *     record it needs. That device cannot open the Playbook at all.
 */

const COACH = "coach_restored_backup";
const START = 1_786_000_400_000;
const BOOK = offensivePlaybookGolden.playbook.id;
const GOLDEN = offensivePlaybookGolden.plays[0]!;

const opened: ChalkLocalRepository[] = [];
afterEach(async () => {
  await Promise.all(opened.splice(0).map((repository) => repository.destroy()));
});

let clock = START;
const now = () => (clock += 1_000);

async function openDevice(
  store: MemoryReplicaStore,
  wrap: (replica: CloudReplica) => CloudReplica = (replica) => replica,
) {
  const repository = createDexieLocalRepository({
    databaseName: `chalk-restored-${crypto.randomUUID()}`,
    indexedDB,
    IDBKeyRange,
    now,
  });
  opened.push(repository);
  await repository.open();
  const orchestrator = await createSyncOrchestrator({
    repository,
    replica: wrap(new EngineCloudReplica({ store, coachId: () => COACH })),
    identity: new MemoryIdentity({
      status: "signed_in",
      identity: { coachId: COACH, email: "coach@example.com" },
    }),
    debounceMs: 0,
    now,
  });
  const name = async (id = GOLDEN.id) =>
    (await repository.getPlay(id))?.document.name;
  const rename = async (title: string, id = GOLDEN.id) => {
    const stored = await repository.getPlay(id);
    await repository.commitPlay({
      play: { ...stored!.document, name: title },
      mutation: { id: `mutation_${crypto.randomUUID()}` },
    });
  };
  /** Syncs until nothing waits, as the app does while it is open. */
  const settle = async () => {
    for (let turn = 0; turn < 12; turn += 1) {
      const { pendingCount } = await orchestrator.syncNow();
      if (pendingCount === 0) break;
    }
    return orchestrator.getSnapshot();
  };
  return { repository, orchestrator, name, rename, settle };
}

const copies = (count: number): PlayDocument[] =>
  Array.from({ length: count }, (_, index) => ({
    ...structuredClone(GOLDEN),
    id: `play_copy_${String(index).padStart(3, "0")}`,
    name: `Copy ${index}`,
  }));

/** A file from a device that never signed in, as at the old address. */
async function fileFrom(
  change?: (repository: ChalkLocalRepository) => Promise<void>,
  plays: readonly PlayDocument[] = [GOLDEN],
) {
  const { repository } = await openDevice(new MemoryReplicaStore());
  await repository.savePlaybook({
    ...offensivePlaybookGolden,
    playbook: {
      ...startPlayGroup(
        offensivePlaybookGolden.playbook,
        { id: "group_file", name: "From the file" },
        plays[0]!.id,
      ),
      updatedAtMs: now(),
    },
    plays: [...plays],
  });
  await change?.(repository);
  return repository.exportBackup();
}

const groups = async (repository: ChalkLocalRepository) =>
  (await repository.loadPlaybook(BOOK))?.playbook.playGroups?.map(
    ({ name }) => name,
  );

const revisionsInCloud = async (store: MemoryReplicaStore) => {
  const cloud = new EngineCloudReplica({ store, coachId: () => COACH });
  const { changes } = await cloud.pullAfter(null, 50);
  return changes.filter(({ kind }) => kind === "revision");
};

describe("a restored backup and the Coach's other devices", () => {
  it("sends the Plays, Formations and Play groups it restored", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);

    await first.repository.importBackup(await fileFrom());
    expect((await first.settle()).status).toBe("synced");
    expect((await second.settle()).status).toBe("synced");

    expect(await second.name()).toBe(GOLDEN.name);
    expect(await groups(second.repository)).toEqual(["From the file"]);
    expect(await second.repository.listFormations(BOOK)).toEqual(
      await first.repository.listFormations(BOOK),
    );
  });

  it("sends what a Play needs before the Play", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    await first.repository.importBackup(await fileFrom(undefined, copies(40)));
    await first.settle();

    const cloud = new EngineCloudReplica({ store, coachId: () => COACH });
    const { changes } = await cloud.pullAfter(null, 50);
    const kinds = changes.map(({ entityKind }) => entityKind);
    const firstPlay = kinds.indexOf("play");
    expect(kinds.slice(0, firstPlay).sort()).toEqual([
      ...offensivePlaybookGolden.concepts.map(() => "concept"),
      ...offensivePlaybookGolden.formations.map(() => "formation"),
      "playbook",
    ]);
    // A device that stops after the first page can still open the Playbook.
    const second = await openDevice(store, (replica) => ({
      pushBatch: (request) => replica.pushBatch(request),
      pullAfter: (cursor, limit) =>
        cursor === null
          ? replica.pullAfter(cursor, limit)
          : Promise.reject(new Error("The connection dropped.")),
      getRevision: (id) => replica.getRevision(id),
      resolveConflict: (request) => replica.resolveConflict(request),
      readHead: () => replica.readHead(),
    }));
    expect((await second.orchestrator.syncNow()).status).toBe("offline");
    expect(await groups(second.repository)).toEqual(["From the file"]);
  });

  it("restores one file on two devices without a conflict", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const file = await fileFrom(undefined, copies(3));

    await first.repository.importBackup(file);
    await second.repository.importBackup(file);
    await first.settle();

    expect((await second.settle()).status).toBe("synced");
    expect(await second.orchestrator.listConflicts()).toEqual([]);
    expect(await revisionsInCloud(store)).toHaveLength(3);
  });

  it("keeps the cloud's newer version of a Play the file holds", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const file = await fileFrom();
    await first.repository.importBackup(file);
    await first.settle();
    await first.rename("Changed since the backup");
    await first.settle();

    await second.repository.importBackup(file);

    expect((await second.settle()).status).toBe("synced");
    expect(await second.name()).toBe("Changed since the backup");
    await first.settle();
    expect(await first.name()).toBe("Changed since the backup");
  });

  it("asks the Coach when the file holds a Play the cloud never had", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const file = await fileFrom();
    await first.repository.importBackup(file);
    await first.settle();
    await first.rename("In the cloud");
    await first.settle();
    const other = await fileFrom(async (repository) => {
      await repository.commitPlay({
        play: { ...GOLDEN, name: "Only in the file" },
      });
    });

    await second.repository.importBackup(other);

    expect((await second.settle()).status).toBe("conflict");
    const [conflict, ...rest] = await second.orchestrator.listConflicts();
    expect(rest).toEqual([]);
    expect(conflict?.localDocument?.name).toBe("Only in the file");
    expect(conflict?.remoteDocument?.name).toBe("In the cloud");
  });

  it("keeps Play groups made after the backup", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const file = await fileFrom();
    await first.repository.importBackup(file);
    await first.settle();
    const { playbook } = (await first.repository.loadPlaybook(BOOK))!;
    await first.repository.commitPlaybookRecord(
      {
        ...playbook,
        playGroups: [{ ...playbook.playGroups![0]!, name: "Named since" }],
        updatedAtMs: now(),
      },
      "mutation_named_since",
    );
    await first.settle();

    // On a device that has not heard of the new name, then on the one that
    // gave it.
    await second.repository.importBackup(file);
    await second.settle();
    await first.repository.importBackup(file);
    await first.settle();
    await second.settle();

    expect(await groups(first.repository)).toEqual(["Named since"]);
    expect(await groups(second.repository)).toEqual(["Named since"]);
  });

  it("loses no Play when more wait than one batch holds", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const plays = copies(40);
    const last = plays.at(-1)!;
    await first.repository.importBackup(await fileFrom(undefined, plays));
    expect((await first.settle()).status).toBe("synced");
    await first.rename("In the cloud", last.id);
    await first.settle();

    const file = await fileFrom(
      undefined,
      plays.map((play) =>
        play.id === last.id ? { ...play, name: "Only in the file" } : play,
      ),
    );
    await second.repository.importBackup(file);
    await second.settle();

    expect(await second.name(last.id)).toBe("Only in the file");
    expect(
      (await second.orchestrator.listConflicts()).map(({ playId }) => playId),
    ).toEqual([last.id]);
    expect((await second.repository.counts()).plays).toBe(40);
  });

  it("sends a Play saved several times before its first sync as one change", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    await first.repository.importBackup(await fileFrom());
    await first.rename("Edited once");
    await first.rename("Edited twice");

    expect((await first.settle()).status).toBe("synced");
    expect(await first.orchestrator.listConflicts()).toEqual([]);
    await second.settle();

    expect(await second.name()).toBe("Edited twice");
    expect(await revisionsInCloud(store)).toHaveLength(1);
  });

  it("sends an edit made while an earlier one is on its way", async () => {
    const store = new MemoryReplicaStore();
    let during: (() => Promise<void>) | undefined;
    const first = await openDevice(store, (replica) => ({
      pushBatch: async (request) => {
        const answer = await replica.pushBatch(request);
        await during?.();
        during = undefined;
        return answer;
      },
      pullAfter: (cursor, limit) => replica.pullAfter(cursor, limit),
      getRevision: (id) => replica.getRevision(id),
      resolveConflict: (request) => replica.resolveConflict(request),
      readHead: () => replica.readHead(),
    }));
    const second = await openDevice(store);
    await first.repository.importBackup(await fileFrom());
    during = () => first.rename("Edited meanwhile");

    expect((await first.settle()).status).toBe("synced");
    await second.settle();

    expect(await first.name()).toBe("Edited meanwhile");
    expect(await second.name()).toBe("Edited meanwhile");
  });

  it("remembers the cloud version of a Play it restores over", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    await first.repository.importBackup(await fileFrom());
    await first.settle();
    const older = await fileFrom(async (repository) => {
      await repository.commitPlay({ play: { ...GOLDEN, name: "Restored" } });
    });

    await first.repository.importBackup(older);
    expect((await first.settle()).status).toBe("synced");
    await first.rename("Edited after");

    expect((await first.settle()).status).toBe("synced");
    expect(await first.orchestrator.listConflicts()).toEqual([]);
  });

  it("does not send again what the cloud already holds", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    await first.repository.importBackup(await fileFrom());
    await first.settle();
    const own = await first.repository.exportBackup();

    await first.repository.importBackup(own);

    expect((await first.repository.counts()).syncMutations).toBe(0);
  });

  it("leaves the file's Trash on the device that restored it", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    await first.repository.importBackup(
      await fileFrom((repository) => repository.movePlayToTrash(GOLDEN.id)),
    );
    await first.settle();
    await second.settle();

    expect(await first.repository.listTrash()).toHaveLength(1);
    expect(await second.repository.getPlay(GOLDEN.id)).toBeUndefined();
  });

  it("sends Plays an earlier release restored once the file is restored again", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice(store);
    const second = await openDevice(store);
    const file = await fileFrom();
    await first.repository.importBackup(file);
    // What an earlier release left: the Plays, and nothing queued.
    for (const { id } of await first.repository.readSyncMutationBatch(50)) {
      await first.repository.settleSyncMutation(id);
    }

    await first.repository.importBackup(file);
    await first.settle();
    await second.settle();

    expect(await second.name()).toBe(GOLDEN.name);
    expect(await groups(second.repository)).toEqual(["From the file"]);
  });

  it("takes the other device's next change after an answer is lost", async () => {
    const store = new MemoryReplicaStore();
    let lose = true;
    const first = await openDevice(store, (replica) => ({
      pushBatch: async (request) => {
        const answer = await replica.pushBatch(request);
        if (!lose) return answer;
        lose = false;
        throw new Error("The answer was lost.");
      },
      pullAfter: (cursor, limit) => replica.pullAfter(cursor, limit),
      getRevision: (id) => replica.getRevision(id),
      resolveConflict: (request) => replica.resolveConflict(request),
      readHead: () => replica.readHead(),
    }));
    const second = await openDevice(store);
    await first.repository.importBackup(await fileFrom());
    expect((await first.orchestrator.syncNow()).status).toBe("offline");
    await second.settle();
    await second.rename("From the other device");
    await second.settle();

    expect((await first.settle()).status).toBe("synced");
    expect(await first.name()).toBe("From the other device");
  });
});
