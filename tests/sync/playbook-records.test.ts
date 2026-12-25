import {
  blankPlaybook,
  starterPlaybookEnvelope,
  startPlayGroup,
  STARTER_PLAYBOOK_ID,
} from "@chalk/domain";
import {
  createSyncOrchestrator,
  EngineCloudReplica,
  MemoryIdentity,
  MemoryReplicaStore,
  queuePlaybookRecordsOnce,
} from "@chalk/sync";
import { createDexieLocalRepository } from "@chalk/local-db";
import { offensivePlaybookGolden } from "@chalk/test-fixtures";
import { IDBKeyRange, indexedDB } from "fake-indexeddb";
import { describe, expect, it } from "vitest";

/**
 * Ways a Playbook's record could fail to follow a Coach to his other
 * device, written down before the code. The record holds the Playbook's
 * name, its install order and its Play groups (ADR 0102). A spec in a
 * browser cannot put two devices in these orders, so each test below sets
 * one up with two repositories and one cloud in memory.
 *
 *  1. A change the Coach made to a Playbook never leaves the device.
 *  2. Another device's record replaces a change still waiting to be sent.
 *     The change is then sent, and this device shows a record the cloud
 *     does not hold.
 *  3. A record that fails its checks is queued, or is stored without being
 *     queued.
 *  4. A Playbook changed before records were sent never reaches the cloud.
 *  5. A Playbook the Coach never changed is sent and replaces his real one:
 *     the starter every device begins with, or the blank one a device makes
 *     for a Play it pulled.
 *  6. The first send runs on every start and sends every record again.
 *  7. Two changes to one Playbook saved in the same millisecond are sent
 *     newest first, so the older record is the one every device keeps. A
 *     spec with the clock pinned met this one run in five.
 */

const COACH = "coach_playbook_records";
const FIXED = 1_786_000_300_000;
const BOOK = offensivePlaybookGolden.playbook.id;
const PLAY = offensivePlaybookGolden.plays[0]!.id;

async function openDevice(
  name: string,
  store: MemoryReplicaStore,
  seed = offensivePlaybookGolden,
) {
  const repository = createDexieLocalRepository({
    databaseName: `chalk-playbook-records-${name}-${crypto.randomUUID()}`,
    indexedDB,
    IDBKeyRange,
    now: () => FIXED,
  });
  await repository.open();
  await repository.savePlaybook(seed);
  const orchestrator = await createSyncOrchestrator({
    repository,
    replica: new EngineCloudReplica({ store, coachId: () => COACH }),
    identity: new MemoryIdentity({
      status: "signed_in",
      identity: { coachId: COACH, email: "coach@example.com" },
    }),
    debounceMs: 0,
    now: () => FIXED,
    createId: (prefix) => `${prefix}_${name}_${crypto.randomUUID()}`,
  });
  const book = async (id = BOOK) => {
    const envelope = await repository.loadPlaybook(id);
    if (!envelope) throw new Error(`Device ${name} has no Playbook ${id}.`);
    return envelope.playbook;
  };
  return { repository, orchestrator, book };
}

const queuedBooks = async (
  repository: Awaited<ReturnType<typeof openDevice>>["repository"],
) =>
  (await repository.readSyncMutationBatch(50))
    .filter(({ entityKind }) => entityKind === "playbook")
    .map(({ entityId }) => entityId);

describe("a Playbook's record across two devices", () => {
  it("sends a Play group to the Coach's other device", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice("first", store);
    const second = await openDevice("second", store);
    const grouped = startPlayGroup(
      await first.book(),
      { id: "group_red_zone", name: "Red zone" },
      PLAY,
    );

    await first.repository.commitPlaybookRecord(grouped, "mutation_group");
    await first.orchestrator.syncNow();
    await second.orchestrator.syncNow();

    expect((await second.book()).playGroups).toEqual([
      { id: "group_red_zone", name: "Red zone", playIds: [PLAY] },
    ]);
    expect(await queuedBooks(first.repository)).toEqual([]);
    await first.repository.destroy();
    await second.repository.destroy();
  });

  it("keeps a change that is waiting to be sent when another device's record arrives", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice("first", store);
    const second = await openDevice("second", store);
    await first.repository.commitPlaybookRecord(
      startPlayGroup(
        await first.book(),
        { id: "group_red_zone", name: "Red zone" },
        PLAY,
      ),
      "mutation_first",
    );
    await first.orchestrator.syncNow();

    // The second device renamed the Playbook before it heard of the group.
    const renamed = { ...(await second.book()), name: "Friday night" };
    await second.repository.commitPlaybookRecord(renamed, "mutation_second");
    await second.orchestrator.syncNow();
    await first.orchestrator.syncNow();

    // The later send wins on both devices, and neither shows a record the
    // cloud does not hold.
    expect((await second.book()).name).toBe("Friday night");
    expect(await first.book()).toEqual(await second.book());
    await first.repository.destroy();
    await second.repository.destroy();
  });

  it("sends only the newest of two changes saved in the same millisecond", async () => {
    const store = new MemoryReplicaStore();
    const first = await openDevice("first", store);
    const second = await openDevice("second", store);
    const one = startPlayGroup(
      await first.book(),
      { id: "group_red_zone", name: "Red zone" },
      PLAY,
    );
    const two = { ...one, name: "Friday night" };

    // The clock is fixed, so both are queued at one time. The ids put the
    // newer change first in the order the queue is read.
    await first.repository.commitPlaybookRecord(one, "mutation_z_older");
    await first.repository.commitPlaybookRecord(two, "mutation_a_newer");
    expect(await queuedBooks(first.repository)).toEqual([BOOK]);
    await first.orchestrator.syncNow();
    await second.orchestrator.syncNow();

    expect((await second.book()).name).toBe("Friday night");
    expect(await second.book()).toEqual(await first.book());
    await first.repository.destroy();
    await second.repository.destroy();
  });

  it("stores and queues a record together, or neither", async () => {
    const store = new MemoryReplicaStore();
    const device = await openDevice("alone", store);
    const before = await device.book();

    await expect(
      device.repository.commitPlaybookRecord(
        { ...before, name: "" },
        "mutation_bad",
      ),
    ).rejects.toThrow();
    expect(await device.book()).toEqual(before);
    expect(await queuedBooks(device.repository)).toEqual([]);

    await device.repository.commitPlaybookRecord(
      { ...before, name: "Fall install" },
      "mutation_good",
    );
    expect((await device.book()).name).toBe("Fall install");
    expect(await queuedBooks(device.repository)).toEqual([BOOK]);
    await device.repository.destroy();
  });
});

describe("the first send of the Playbooks a device already holds", () => {
  it("queues a Playbook the Coach changed, once", async () => {
    const store = new MemoryReplicaStore();
    const starter = starterPlaybookEnvelope();
    const device = await openDevice("changed", store, starter);
    await device.repository.savePlaybookRecord(
      startPlayGroup(
        starter.playbook,
        { id: "group_red_zone", name: "Red zone" },
        starter.plays[0]!.id,
      ),
    );

    await queuePlaybookRecordsOnce(device.repository);
    expect(await queuedBooks(device.repository)).toEqual([STARTER_PLAYBOOK_ID]);

    await queuePlaybookRecordsOnce(device.repository);
    expect(await queuedBooks(device.repository)).toEqual([STARTER_PLAYBOOK_ID]);
    await device.repository.destroy();
  });

  it("leaves the starter and a blank Playbook the Coach never changed unsent", async () => {
    const store = new MemoryReplicaStore();
    const device = await openDevice("fresh", store, starterPlaybookEnvelope());
    await device.repository.savePlaybookRecord(
      blankPlaybook("playbook_made_for_a_pulled_play", FIXED),
    );

    await queuePlaybookRecordsOnce(device.repository);
    expect(await queuedBooks(device.repository)).toEqual([]);
    await device.repository.destroy();
  });
});
