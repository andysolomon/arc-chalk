import {
  canonicalSha256,
  type PlayDocument,
  type PlayDocumentV1,
} from "@chalk/domain";
import {
  createDexieLocalRepository,
  type ChalkLocalRepository,
} from "@chalk/local-db";
import {
  offensivePlaybookGolden,
  releasedPlayDocumentV1,
} from "@chalk/test-fixtures";
import { IDBKeyRange, indexedDB } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  readRawRecords,
  writeReleasedDatabase,
} from "./released-database-fixtures";

/**
 * Chalk checks every stored Play for an old layout once per layout, not on
 * every launch. These are the ways that can go wrong which a browser spec
 * cannot practically reach, because each needs a database or a second tab
 * from an earlier release:
 *
 * 1. A tab still on the earlier release writes an old Play after the check
 *    ran. Nothing upgrades it, its stored hash never matches the one the
 *    editor expects, and no edit to it can be saved.
 * 2. Storing that Play's upgrade when it opens replaces an edit another tab
 *    made in the meantime.
 * 3. One Play nobody can read stops the check, so Chalk does not open.
 * 4. The check is noted as done although a Play could not be read, so a
 *    release that learns to read it never tries.
 * 5. The note an earlier layout left counts for this one, so Plays from that
 *    layout are never upgraded.
 * 6. One damaged Play stops the search records being rebuilt, so Chalk does
 *    not open after a release that rebuilds them.
 */

const FIXED_TIME = 1_786_000_100_000;
const RELEASED_VERSION = 1;
const playbook = offensivePlaybookGolden.playbook;
const currentPlay = offensivePlaybookGolden.plays[0]!;

interface RawPlay {
  readonly id: string;
  readonly playbookId: string;
  readonly document: unknown;
  readonly documentHash: string;
  readonly updatedAtMs: number;
}

const oldPlay = (id: string): RawPlay => ({
  id,
  playbookId: playbook.id,
  document: { ...releasedPlayDocumentV1, id } satisfies PlayDocumentV1,
  documentHash: `hash-an-earlier-release-computed-for-${id}`,
  updatedAtMs: FIXED_TIME,
});

const unreadablePlay = (id: string): RawPlay => ({
  ...oldPlay(id),
  document: { ...currentPlay, id, players: "gone" },
});

/** Writes a Play the way a tab on another release does, past this code. */
async function putRaw(databaseName: string, play: RawPlay): Promise<void> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open(databaseName);
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(new Error("The database did not open."));
  });
  await new Promise<void>((resolve, reject) => {
    const writing = database.transaction("plays", "readwrite");
    writing.objectStore("plays").put(play);
    writing.oncomplete = () => resolve();
    writing.onerror = () => reject(new Error("The Play was not written."));
  });
  database.close();
}

describe("upgrading stored Plays once per layout", () => {
  const repositories: ChalkLocalRepository[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    await Promise.all(
      repositories.splice(0).map((repository) => repository.destroy()),
    );
  });

  async function deviceWith(
    plays: readonly RawPlay[],
    preferences: readonly unknown[] = [],
  ) {
    const databaseName = `chalk-stored-plays-${crypto.randomUUID()}`;
    await writeReleasedDatabase(indexedDB, {
      databaseName,
      version: RELEASED_VERSION,
      records: {
        playbooks: [playbook],
        concepts: [...offensivePlaybookGolden.concepts],
        formations: [...offensivePlaybookGolden.formations],
        plays: [...plays],
        preferences: [...preferences],
      },
    });
    const repository = createDexieLocalRepository({
      databaseName,
      indexedDB,
      IDBKeyRange,
      now: () => FIXED_TIME,
    });
    repositories.push(repository);
    const stored = async (id: string) =>
      (await readRawRecords<RawPlay>(indexedDB, databaseName, "plays")).find(
        (play) => play.id === id,
      );
    return { databaseName, repository, stored };
  }

  it("saves an edit to an old Play that arrived after the check", async () => {
    const { databaseName, repository } = await deviceWith([]);
    await repository.upgradeStoredPlays();
    await putRaw(databaseName, oldPlay("play_late"));

    const opened = (await repository.getPlay("play_late"))!;
    await repository.commitPlay({
      play: { ...opened.document, name: "Edited after it opened" },
      expectedDocumentHash: opened.documentHash,
    });

    expect((await repository.getPlay("play_late"))?.document.name).toBe(
      "Edited after it opened",
    );
  });

  it("keeps an edit another tab made while an old Play was opening", async () => {
    const { databaseName, repository, stored } = await deviceWith([]);
    await repository.upgradeStoredPlays();
    await putRaw(databaseName, oldPlay("play_late"));
    const edited: PlayDocument = {
      ...currentPlay,
      id: "play_late",
      name: "The other tab's edit",
    };
    const theirs: RawPlay = {
      ...oldPlay("play_late"),
      document: edited,
      documentHash: await canonicalSha256(edited),
    };
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    vi.spyOn(crypto.subtle, "digest").mockImplementationOnce(
      async (algorithm, data) => {
        await putRaw(databaseName, theirs);
        return digest(algorithm, data);
      },
    );

    await repository.getPlay("play_late");

    expect((await stored("play_late"))?.documentHash).toBe(theirs.documentHash);
  });

  it("upgrades the other Plays when one cannot be read", async () => {
    const broken = unreadablePlay("play_broken");
    const { repository, stored } = await deviceWith([
      broken,
      oldPlay("play_old"),
    ]);

    await expect(repository.upgradeStoredPlays()).resolves.toEqual([
      "play_old",
    ]);

    // What the Coach had is left as it was, for a release that can read it.
    expect(await stored("play_broken")).toEqual(broken);
  });

  it("checks again next time when a Play could not be read", async () => {
    const { databaseName, repository } = await deviceWith([
      unreadablePlay("play_broken"),
    ]);
    await repository.upgradeStoredPlays();
    await putRaw(databaseName, oldPlay("play_broken"));

    await expect(repository.upgradeStoredPlays()).resolves.toEqual([
      "play_broken",
    ]);
  });

  it("checks again when the layout has moved on since the last check", async () => {
    const { repository } = await deviceWith(
      [oldPlay("play_old")],
      [
        {
          key: "upgrade.playsCheckedForSchema",
          value: 2,
          updatedAtMs: FIXED_TIME,
        },
      ],
    );

    await expect(repository.upgradeStoredPlays()).resolves.toEqual([
      "play_old",
    ]);
  });

  it("rebuilds the search records around a damaged Play and still lists it", async () => {
    const sound: RawPlay = {
      ...oldPlay(currentPlay.id),
      document: currentPlay,
      documentHash: await canonicalSha256(currentPlay),
    };
    const { databaseName, repository } = await deviceWith([sound]);
    await repository.rebuildSearchProjections();
    await putRaw(databaseName, { ...sound, documentHash: "0".repeat(64) });
    await putRaw(databaseName, oldPlay("play_old"));

    await repository.rebuildSearchProjections();

    const listed = await repository.listPlaySummaries(playbook.id);
    expect(listed.map(({ playId }) => playId).sort()).toEqual(
      [currentPlay.id, "play_old"].sort(),
    );
  });
});
