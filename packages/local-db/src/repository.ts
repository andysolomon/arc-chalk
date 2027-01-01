import {
  backupPayloadSchema,
  calledConceptKey,
  canonicalSha256,
  canonicalStringify,
  createStableId,
  currentFormation,
  defensiveCallName,
  drawLetterOnlyDefendersAsTriangles,
  readBackupPayload,
  conceptSchema,
  formationSchema,
  gamePlanRevisionSchema,
  gamePlanRevisionSummary,
  gamePlanSchema,
  isUntouchedPlaybook,
  migrateStoredPlayDocument,
  playDocumentSchema,
  playRevisionSchema,
  playbookEnvelopeSchema,
  playbookSchema,
  searchPlays,
  stockFormations,
  undoHistorySchema,
  withoutMissingLinks,
  type BackupPayload,
  type Concept,
  type Formation,
  type GamePlan,
  type GamePlanRevision,
  type GamePlanRevisionSummary,
  type PlayDocument,
  type PlayRevision,
  type PlaySearchQuery,
  type BookContents,
  type Playbook,
  type PlaybookEnvelope,
} from "@chalk/domain";

import { unlessBrowserRefusesAsync } from "./browser-refusal";
import { CHALK_LOCAL_DATABASE_VERSION, ChalkDexieDatabase } from "./database";
import { TRASH_RETENTION_MS } from "./types";
import type {
  BackupImportOptions,
  BackupImportResult,
  ChalkLocalRepository,
  CommitPlayInput,
  CommitPlayResult,
  CreateNamedVersionInput,
  LocalConflict,
  LocalImageBlob,
  LocalPreference,
  LocalRepositoryOptions,
  JsonValue,
  LocalStoreCounts,
  PlayListPage,
  PlaySearchProjection,
  PlayVersionSummary,
  PlaybookSummary,
  SessionRecovery,
  StorageHealth,
  StorageManagerLike,
  StoragePressure,
  StoredPlay,
  TrashedPlaySummary,
  SyncMutation,
  ThumbnailDerivative,
  UndoHistory,
} from "./types";

export class StaleLocalPlayError extends Error {
  constructor(readonly playId: string) {
    super(`Play ${playId} changed before this local commit.`);
    this.name = "StaleLocalPlayError";
  }
}

export class CorruptLocalDataError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "CorruptLocalDataError";
  }
}

/**
 * The set a Play is in, for the book's filters: the Formation it was put on
 * the field from while its men still stand in it, and otherwise the shipped
 * set they are recognizably standing in — which is what the editor's own
 * formation row says of the same Play. A Play whose offense is nobody's set
 * carries none.
 */
function projectedFormationId(play: PlayDocument): string | undefined {
  // A defensive Play's offense is a shadow, not its set: the set it remembers
  // is the look it is drawn against (ADR 0072), and the book does not file
  // the Play under that look.
  if (play.unit === "defense") return undefined;
  // A set the Coach saved himself is not in the shipped book to be checked
  // against.
  const declared = play.formationSource?.formationId;
  if (declared && !stockFormations.some(({ id }) => id === declared)) {
    return declared;
  }
  return currentFormation(play, stockFormations)?.id;
}

/** What the lists and the search read of a Play stored as `documentHash`. */
export function projectionFor(
  play: PlayDocument,
  documentHash: string,
  updatedAtMs: number,
): PlaySearchProjection {
  const formationId = projectedFormationId(play);
  const routeConceptKey =
    play.unit === "offense" ? calledConceptKey(play) : undefined;
  // A defensive Play is filed under no set, so its call is what names it.
  const defenseCallName =
    play.unit === "defense" &&
    play.players.some(({ unit }) => unit === "defense")
      ? defensiveCallName(play)
      : undefined;
  return {
    playId: play.id,
    playbookId: play.playbookId,
    name: play.name,
    unit: play.unit,
    ...(play.playType === undefined
      ? {}
      : {
          playTypeId: play.playType.id,
          playTypeName: play.playType.name,
        }),
    ...(play.conceptSource === undefined
      ? {}
      : { conceptId: play.conceptSource.conceptId }),
    ...(routeConceptKey === undefined ? {} : { routeConceptKey }),
    ...(formationId === undefined ? {} : { formationId }),
    ...(defenseCallName === undefined ? {} : { defenseCallName }),
    ...(play.personnelLabel === undefined
      ? {}
      : { personnelLabel: play.personnelLabel }),
    tags: [...play.tags],
    lineKinds: [...new Set(play.paths.map(({ kind }) => kind))],
    playerRoles: play.players.flatMap(({ role }) => (role ? [role] : [])),
    assignmentText: play.assignments.flatMap(({ text }) =>
      text.trim() ? [text] : [],
    ),
    notes: play.notes,
    documentHash,
    fieldProfileRevision: play.fieldProfile.revision,
    updatedAtMs,
  };
}

/** Rebuilds a Play record without its Trash mark. */
function withoutTrashMark(play: StoredPlay): StoredPlay {
  return {
    id: play.id,
    playbookId: play.playbookId,
    document: play.document,
    documentHash: play.documentHash,
    ...(play.currentRevisionId === undefined
      ? {}
      : { currentRevisionId: play.currentRevisionId }),
    updatedAtMs: play.updatedAtMs,
  };
}

function positiveLimit(limit: number): number {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError(
      "A sync mutation batch limit must be between 1 and 100.",
    );
  }
  return limit;
}

const OPEN_SESSION_PREFERENCE = "session.open";

/**
 * A note about the device that wrote a backup, not the one that reads it:
 * its open session, and sync's Coach, device id and place in that Coach's
 * list of changes. A device that took over another's place would skip every
 * change before it.
 */
const belongsToDevice = (key: string) =>
  key === OPEN_SESSION_PREFERENCE || key.startsWith("sync.");

/** The order changes were made in, oldest first. */
const byQueueOrder = (left: SyncMutation, right: SyncMutation) =>
  left.createdAtMs - right.createdAtMs || left.id.localeCompare(right.id);

const sameRecord = (left: unknown, right: unknown) =>
  canonicalStringify(left) === canonicalStringify(right);

const hashedRecords = <Value>(records: readonly Value[]) =>
  Promise.all(
    records.map(async (record) => ({
      record,
      hash: await canonicalSha256(record),
    })),
  );

/** The Play schema this device last checked every stored Play against. */
const PLAYS_CHECKED_PREFERENCE = "upgrade.playsCheckedForSchema";
/** Typed by the schema, so a new version does not compile until this moves. */
const PLAY_SCHEMA_VERSION: PlayDocument["schemaVersion"] = 3;
/** Set once this device has drawn its letter-only defenders as triangles. */
const DEFENDERS_AS_TRIANGLES_PREFERENCE = "upgrade.defendersAsTriangles";
const STORAGE_WATCH_FRACTION = 0.8;
const STORAGE_CRITICAL_FRACTION = 0.95;

function pressureFor(usedFraction: number | undefined): StoragePressure {
  if (usedFraction === undefined) return "unknown";
  if (usedFraction >= STORAGE_CRITICAL_FRACTION) return "critical";
  if (usedFraction >= STORAGE_WATCH_FRACTION) return "watch";
  return "healthy";
}

class DexieLocalRepository implements ChalkLocalRepository {
  readonly #database: ChalkDexieDatabase;
  readonly #now: () => number;
  readonly #storage: StorageManagerLike | undefined;

  constructor(options: LocalRepositoryOptions) {
    this.#database = new ChalkDexieDatabase(options.databaseName, {
      indexedDB: options.indexedDB,
      IDBKeyRange: options.IDBKeyRange,
    });
    this.#now = options.now ?? Date.now;
    this.#storage =
      options.storage ??
      (typeof navigator === "undefined" ? undefined : navigator.storage);
  }

  async open(): Promise<void> {
    await this.#database.open();
  }

  close(): void {
    this.#database.close();
  }

  async destroy(): Promise<void> {
    this.#database.close();
    await this.#database.delete();
  }

  async savePlaybook(input: PlaybookEnvelope): Promise<void> {
    const envelope = playbookEnvelopeSchema.parse(input);
    const storedPlays = await Promise.all(
      envelope.plays.map(async (document): Promise<StoredPlay> => {
        const documentHash = await canonicalSha256(document);
        return {
          id: document.id,
          playbookId: document.playbookId,
          document,
          documentHash,
          updatedAtMs: envelope.playbook.updatedAtMs,
        };
      }),
    );
    const projections = storedPlays.map(({ document, documentHash }) =>
      projectionFor(document, documentHash, envelope.playbook.updatedAtMs),
    );

    await this.#database.transaction(
      "rw",
      this.#database.playbooks,
      this.#database.concepts,
      this.#database.formations,
      this.#database.plays,
      this.#database.searchProjections,
      async () => {
        await this.#database.playbooks.put(envelope.playbook);
        await this.#database.concepts.bulkPut(envelope.concepts);
        await this.#database.formations.bulkPut(envelope.formations);
        await this.#database.plays.bulkPut(storedPlays);
        await this.#database.searchProjections.bulkPut(projections);
      },
    );
  }

  async getPlaybook(playbookId: string): Promise<Playbook | undefined> {
    const record = await this.#database.playbooks.get(playbookId);
    return record ? playbookSchema.parse(record) : undefined;
  }

  async loadPlaybookContents(
    playbookId: string,
  ): Promise<BookContents | undefined> {
    const playbook = await this.getPlaybook(playbookId);
    if (!playbook) return undefined;
    const [concepts, formations] = await Promise.all([
      this.#database.concepts.where("playbookId").equals(playbookId).toArray(),
      this.#database.formations
        .where("playbookId")
        .equals(playbookId)
        .toArray(),
    ]);
    return {
      playbook,
      concepts: concepts.map((value) => conceptSchema.parse(value)),
      formations: formations.map((value) => formationSchema.parse(value)),
    };
  }

  async loadPlaybook(
    playbookId: string,
  ): Promise<PlaybookEnvelope | undefined> {
    const contents = await this.loadPlaybookContents(playbookId);
    if (!contents) return undefined;
    const storedPlays = await this.#database.plays
      .where("playbookId")
      .equals(playbookId)
      .toArray();
    const plays = await Promise.all(
      storedPlays
        .filter(({ deletedAtMs }) => deletedAtMs === undefined)
        .map((record) => this.#validatedPlay(record)),
    );

    return playbookEnvelopeSchema.parse({
      schemaVersion: 1,
      kind: "chalk-playbook",
      exportedAtMs: contents.playbook.updatedAtMs,
      ...contents,
      plays: plays.map(({ document }) =>
        withoutMissingLinks(document, contents),
      ),
    });
  }

  async listPlaybooks(): Promise<readonly PlaybookSummary[]> {
    const records = await this.#database.playbooks.toArray();
    const summaries = await Promise.all(
      records.map(async (record) => {
        const playbook = playbookSchema.parse(record);
        // Counted from the search records, which hold one for each live Play.
        const live = await this.#listedProjections(playbook.id);
        return {
          id: playbook.id,
          name: playbook.name,
          playCount: live.length,
          offenseCount: live.filter(({ unit }) => unit !== "defense").length,
          defenseCount: live.filter(({ unit }) => unit === "defense").length,
          updatedAtMs: playbook.updatedAtMs,
          defaultFieldProfileId: playbook.defaultFieldProfileId,
          ...(playbook.archivedAtMs === undefined
            ? {}
            : { archivedAtMs: playbook.archivedAtMs }),
          ...(playbook.playGroups ? { playGroups: playbook.playGroups } : {}),
          ...(playbook.archivedPlayIds
            ? { archivedPlayIds: playbook.archivedPlayIds }
            : {}),
        };
      }),
    );
    return summaries.sort(
      (left, right) =>
        right.updatedAtMs - left.updatedAtMs ||
        left.name.localeCompare(right.name),
    );
  }

  async savePlaybookRecord(playbook: Playbook): Promise<void> {
    await this.#database.playbooks.put(playbookSchema.parse(playbook));
  }

  async commitPlaybookRecord(
    playbook: Playbook,
    mutationId: string,
  ): Promise<void> {
    const record = playbookSchema.parse(playbook);
    // Hashed before the transaction: IndexedDB ends one that waits on
    // anything but its own requests.
    const payloadHash = await canonicalSha256(record);
    await this.#database.transaction(
      "rw",
      this.#database.playbooks,
      this.#database.syncMutations,
      async () => {
        await this.#database.playbooks.put(record);
        await this.#queueRecord("playbook", record, payloadHash, mutationId);
      },
    );
  }

  /**
   * Queues a record that is sent whole, in place of any older change to it
   * still waiting, which has nothing this one lacks. Two changes saved in one
   * millisecond have no order in the queue, and the older could be sent last.
   * Runs inside the caller's transaction.
   */
  async #queueRecord(
    entityKind: "playbook" | "concept",
    record: Playbook | Concept,
    payloadHash: string,
    mutationId: string,
  ): Promise<void> {
    const now = this.#now();
    const waiting = await this.#waiting(entityKind, record.id);
    await this.#database.syncMutations.bulkDelete(waiting.map(({ id }) => id));
    await this.#database.syncMutations.put({
      id: mutationId,
      entityKind,
      entityId: record.id,
      operation: "put",
      payloadHash,
      payload: record,
      status: "pending",
      attempts: 0,
      createdAtMs: now,
      nextAttemptAtMs: now,
    });
  }

  async deletePlaybook(playbookId: string): Promise<void> {
    const deletedAtMs = this.#now();
    await this.#database.transaction(
      "rw",
      [
        this.#database.playbooks,
        this.#database.concepts,
        this.#database.formations,
        this.#database.plays,
        this.#database.searchProjections,
        this.#database.thumbnails,
        this.#database.gamePlans,
        this.#database.gamePlanRevisions,
      ],
      async () => {
        const plays = await this.#database.plays
          .where("playbookId")
          .equals(playbookId)
          .toArray();
        for (const play of plays) {
          if (play.deletedAtMs !== undefined) continue;
          await this.#database.plays.put({ ...play, deletedAtMs });
          await this.#database.searchProjections.delete(play.id);
          await this.#database.thumbnails
            .where("playId")
            .equals(play.id)
            .delete();
        }
        const plans = await this.#database.gamePlans
          .where("playbookId")
          .equals(playbookId)
          .primaryKeys();
        for (const planId of plans) {
          await this.#database.gamePlanRevisions
            .where("planId")
            .equals(planId)
            .delete();
        }
        await this.#database.gamePlans.bulkDelete(plans);
        await this.#database.concepts
          .where("playbookId")
          .equals(playbookId)
          .delete();
        await this.#database.formations
          .where("playbookId")
          .equals(playbookId)
          .delete();
        await this.#database.playbooks.delete(playbookId);
      },
    );
  }

  async getPlay(playId: string): Promise<StoredPlay | undefined> {
    const record = await this.#database.plays.get(playId);
    if (!record) return undefined;
    const play = await this.#validatedPlay(record);
    if (play.documentHash !== record.documentHash) {
      // An old Play that arrived after this device's check, from a tab still
      // on an earlier release. Saving compares the stored hash with the one
      // returned here, so the upgrade is stored before the Play is edited.
      await this.#storeUpgraded([{ play, previousHash: record.documentHash }]);
    }
    return play;
  }

  async listPlaySummaries(
    playbookId: string,
    page?: { readonly offset: number; readonly limit: number },
  ): Promise<readonly PlaySearchProjection[]> {
    const values = await this.#listedProjections(playbookId);
    if (!page) return values;
    return values.slice(page.offset, page.offset + page.limit);
  }

  async listPlaySummaryPage(
    playbookId: string,
    page: { readonly offset: number; readonly limit: number },
  ): Promise<PlayListPage> {
    const values = await this.#listedProjections(playbookId);
    return {
      offset: page.offset,
      limit: page.limit,
      total: values.length,
      items: values.slice(page.offset, page.offset + page.limit),
    };
  }

  async searchPlays(
    query: PlaySearchQuery,
  ): Promise<readonly PlaySearchProjection[]> {
    const playbookId = query.filters?.playbookId;
    const values = playbookId
      ? await this.#listedProjections(playbookId)
      : await this.#allLiveProjections();
    const hits = searchPlays(values, query);
    const byId = new Map(values.map((value) => [value.playId, value]));
    return hits.flatMap((hit) => {
      const projection = byId.get(hit.playId);
      return projection ? [projection] : [];
    });
  }

  async rebuildSearchProjections(): Promise<number> {
    const stored = await this.#database.plays.toArray();
    const live = stored.filter(({ deletedAtMs }) => deletedAtMs === undefined);
    const projections = (
      await Promise.all(
        live.map(async (record): Promise<readonly PlaySearchProjection[]> => {
          const play = await this.#readablePlay(record);
          if (play) {
            return [
              projectionFor(play.document, play.documentHash, play.updatedAtMs),
            ];
          }
          // A damaged Play stays in the list as it was last described, and
          // opening it is what reports the damage.
          const kept = await this.#database.searchProjections.get(record.id);
          return kept ? [kept] : [];
        }),
      )
    ).flat();
    await this.#database.searchProjections.clear();
    await this.#database.searchProjections.bulkPut(projections);
    return projections.length;
  }

  async commitPlay(input: CommitPlayInput): Promise<CommitPlayResult> {
    const play = playDocumentSchema.parse(input.play);
    const documentHash = await canonicalSha256(play);
    const committedAtMs = this.#now();
    const undoHistory = input.undoHistory
      ? undoHistorySchema.parse(input.undoHistory)
      : undefined;
    if (undoHistory && undoHistory.playId !== play.id) {
      throw new CorruptLocalDataError(
        `Undo history for Play ${undoHistory.playId} cannot be committed with Play ${play.id}.`,
      );
    }

    return this.#database.transaction(
      "rw",
      [
        this.#database.playbooks,
        this.#database.concepts,
        this.#database.formations,
        this.#database.plays,
        this.#database.revisions,
        this.#database.syncMutations,
        this.#database.searchProjections,
        this.#database.undoHistories,
      ],
      async () => {
        const [playbook, concepts, formations, existing] = await Promise.all([
          this.#database.playbooks.get(play.playbookId),
          this.#database.concepts
            .where("playbookId")
            .equals(play.playbookId)
            .toArray(),
          this.#database.formations
            .where("playbookId")
            .equals(play.playbookId)
            .toArray(),
          this.#database.plays.get(play.id),
        ]);
        if (!playbook) {
          throw new CorruptLocalDataError(
            `Cannot commit Play ${play.id} without Playbook ${play.playbookId}.`,
          );
        }
        // A Concept or a set the Play names may be gone from this device, or
        // not here yet. That never stops the Coach's change from being saved.
        playbookEnvelopeSchema.parse({
          schemaVersion: 1,
          kind: "chalk-playbook",
          exportedAtMs: committedAtMs,
          playbook,
          concepts,
          formations,
          plays: [
            withoutMissingLinks(play, { playbook, concepts, formations }),
          ],
        });
        if (
          input.expectedDocumentHash !== undefined &&
          existing?.documentHash !== input.expectedDocumentHash
        ) {
          throw new StaleLocalPlayError(play.id);
        }
        if (existing?.deletedAtMs !== undefined) {
          throw new CorruptLocalDataError(
            `Play ${play.id} is in the Trash and must be restored before editing.`,
          );
        }

        let revision: PlayRevision | undefined;
        if (input.revision) {
          revision = playRevisionSchema.parse({
            schemaVersion: 1,
            id: input.revision.id,
            playId: play.id,
            ...(existing?.currentRevisionId
              ? { parentRevisionId: existing.currentRevisionId }
              : {}),
            createdAtMs: committedAtMs,
            ...(input.revision.label === undefined
              ? {}
              : { label: input.revision.label }),
            documentHash,
            document: play,
          });
        }

        const baseRevisionId =
          input.mutation?.baseRevisionId ?? existing?.cloudRevisionId;
        let mutation: SyncMutation | undefined;
        if (input.mutation) {
          mutation = {
            id: input.mutation.id,
            entityKind: "play",
            entityId: play.id,
            operation: "put",
            ...(baseRevisionId === undefined ? {} : { baseRevisionId }),
            payloadHash: documentHash,
            payload: play,
            status: "pending",
            attempts: 0,
            createdAtMs: await this.#queuedAfterOthers(
              "play",
              play.id,
              committedAtMs,
            ),
            nextAttemptAtMs: committedAtMs,
          };
        }

        const stored: StoredPlay = {
          id: play.id,
          playbookId: play.playbookId,
          document: play,
          documentHash,
          ...(revision
            ? { currentRevisionId: revision.id }
            : existing?.currentRevisionId
              ? { currentRevisionId: existing.currentRevisionId }
              : {}),
          ...(existing?.cloudRevisionId
            ? { cloudRevisionId: existing.cloudRevisionId }
            : {}),
          updatedAtMs: committedAtMs,
        };
        await this.#database.plays.put(stored);
        if (revision) await this.#database.revisions.add(revision);
        if (mutation) await this.#database.syncMutations.add(mutation);
        await this.#database.searchProjections.put(
          projectionFor(play, documentHash, committedAtMs),
        );
        if (undoHistory) {
          await this.#database.undoHistories.put(structuredClone(undoHistory));
        }

        return {
          playId: play.id,
          documentHash,
          committedAtMs,
          ...(revision ? { revisionId: revision.id } : {}),
          ...(mutation ? { mutationId: mutation.id } : {}),
          ...(undoHistory ? { undoEntryCount: undoHistory.undo.length } : {}),
        };
      },
    );
  }

  async getRevision(revisionId: string): Promise<PlayRevision | undefined> {
    const value = await this.#database.revisions.get(revisionId);
    if (!value) return undefined;
    const revision = playRevisionSchema.parse(value);
    const documentHash = await canonicalSha256(revision.document);
    if (documentHash !== revision.documentHash) {
      throw new CorruptLocalDataError(
        `Stored revision ${revision.id} does not match its document hash.`,
      );
    }
    return revision;
  }

  /**
   * Marks the Play as it stands now with a Coach-chosen label. The document is
   * untouched, and an existing version can never be renamed or overwritten
   * because revision IDs are added, never put.
   */
  async createNamedVersion(
    input: CreateNamedVersionInput,
  ): Promise<PlayRevision> {
    const label = input.label.trim();
    if (!label) {
      throw new RangeError("A named version needs a label the Coach chose.");
    }
    // Hashing cannot happen inside a Dexie transaction, so the Play is read and
    // verified first and the write re-checks that it did not move underneath.
    const stored = await this.getPlay(input.playId);
    if (!stored) {
      throw new CorruptLocalDataError(
        `Cannot version Play ${input.playId} because it is not stored.`,
      );
    }
    const revision = playRevisionSchema.parse({
      schemaVersion: 1,
      id: input.revisionId,
      playId: stored.id,
      ...(stored.currentRevisionId
        ? { parentRevisionId: stored.currentRevisionId }
        : {}),
      createdAtMs: this.#now(),
      label,
      documentHash: stored.documentHash,
      document: stored.document,
    });

    return this.#database.transaction(
      "rw",
      [this.#database.plays, this.#database.revisions],
      async () => {
        const current = await this.#database.plays.get(input.playId);
        if (
          !current ||
          current.documentHash !== stored.documentHash ||
          current.currentRevisionId !== stored.currentRevisionId
        ) {
          throw new StaleLocalPlayError(input.playId);
        }
        await this.#database.revisions.add(revision);
        await this.#database.plays.put({
          ...current,
          currentRevisionId: revision.id,
        });
        return revision;
      },
    );
  }

  /** Metadata only: a Playbook's history must not load every whole document. */
  async listPlayVersions(
    playId: string,
  ): Promise<readonly PlayVersionSummary[]> {
    const revisions = await this.#database.revisions
      .where("playId")
      .equals(playId)
      .toArray();
    return revisions
      .map(
        ({
          id,
          playId: owner,
          label,
          createdAtMs,
          documentHash,
          parentRevisionId,
        }) => ({
          id,
          playId: owner,
          ...(label === undefined ? {} : { label }),
          createdAtMs,
          documentHash,
          ...(parentRevisionId === undefined ? {} : { parentRevisionId }),
        }),
      )
      .sort(
        (left, right) =>
          right.createdAtMs - left.createdAtMs ||
          right.id.localeCompare(left.id),
      );
  }

  /**
   * A backup carries the Coach's authoritative work and its immutable history.
   * Device-local queues, conflicts, undo history, and derived previews stay
   * behind: they belong to one device, not to the season.
   */
  async exportBackup(): Promise<BackupPayload> {
    const [
      playbooks,
      concepts,
      formations,
      storedPlays,
      revisions,
      preferences,
      gamePlans,
      gamePlanRevisions,
    ] = await Promise.all([
      this.#database.playbooks.toArray(),
      this.#database.concepts.toArray(),
      this.#database.formations.toArray(),
      this.#database.plays.toArray(),
      this.#database.revisions.toArray(),
      this.#database.preferences.toArray(),
      this.#database.gamePlans.toArray(),
      this.#database.gamePlanRevisions.toArray(),
    ]);

    const plays = await Promise.all(
      storedPlays.map(async (record) => {
        // Validating here means a backup always holds current, coherent Plays
        // even when the device still stores an older shape.
        const play = await this.#validatedPlay(record);
        return {
          playId: play.id,
          playbookId: play.playbookId,
          document: play.document,
          updatedAtMs: play.updatedAtMs,
          ...(play.currentRevisionId === undefined
            ? {}
            : { currentRevisionId: play.currentRevisionId }),
          ...(play.deletedAtMs === undefined
            ? {}
            : { deletedAtMs: play.deletedAtMs }),
        };
      }),
    );

    return backupPayloadSchema.parse({
      schemaVersion: 1,
      kind: "chalk-backup",
      createdAtMs: this.#now(),
      databaseVersion: CHALK_LOCAL_DATABASE_VERSION,
      playbooks,
      concepts,
      formations,
      plays,
      revisions,
      preferences: preferences.filter(({ key }) => !belongsToDevice(key)),
      gamePlans,
      gamePlanRevisions,
    });
  }

  /**
   * Restores a backup in one transaction, so a Coach is never left with half
   * of a season. Merging never overwrites a newer local Play or Playbook, or
   * an immutable version already stored; replacing is the explicit way to
   * discard. What the restore changed is queued for the Coach's other devices
   * in the same transaction (ADR 0107).
   */
  async importBackup(
    payload: BackupPayload,
    { mode = "merge" }: BackupImportOptions = {},
  ): Promise<BackupImportResult> {
    // Written strictly, read leniently: a file an earlier release wrote has its
    // Plays upgraded here rather than being refused.
    const backup = readBackupPayload(payload);
    // Hashing every record before opening the transaction keeps the write
    // atomic.
    const [playbooks, concepts, formations] = await Promise.all([
      hashedRecords(backup.playbooks),
      hashedRecords(backup.concepts),
      hashedRecords(backup.formations),
    ]);
    const plays = await Promise.all(
      backup.plays.map(async (play) => {
        const documentHash = await canonicalSha256(play.document);
        const stored: StoredPlay = {
          id: play.playId,
          playbookId: play.playbookId,
          document: play.document,
          documentHash,
          ...(play.currentRevisionId === undefined
            ? {}
            : { currentRevisionId: play.currentRevisionId }),
          updatedAtMs: play.updatedAtMs,
          ...(play.deletedAtMs === undefined
            ? {}
            : { deletedAtMs: play.deletedAtMs }),
        };
        return {
          stored,
          projection: projectionFor(
            play.document,
            documentHash,
            play.updatedAtMs,
          ),
        };
      }),
    );

    return this.#database.transaction(
      "rw",
      [
        this.#database.playbooks,
        this.#database.concepts,
        this.#database.formations,
        this.#database.plays,
        this.#database.revisions,
        this.#database.preferences,
        this.#database.searchProjections,
        this.#database.gamePlans,
        this.#database.gamePlanRevisions,
        this.#database.syncMutations,
      ],
      async () => {
        const queuedAtMs = this.#now();
        const queue = async (
          entityKind: SyncMutation["entityKind"],
          payload: PlayDocument | Playbook | Concept | Formation,
          payloadHash: string,
          baseRevisionId?: string,
        ) => {
          // A Play goes last. A device that has one without the Concept or the
          // Playbook record it names cannot open its Playbook.
          const now = queuedAtMs + (entityKind === "play" ? 1 : 0);
          await this.#database.syncMutations.add({
            id: createStableId("mutation"),
            entityKind,
            entityId: payload.id,
            operation: "put",
            ...(baseRevisionId === undefined ? {} : { baseRevisionId }),
            payloadHash,
            payload,
            status: "pending",
            attempts: 0,
            createdAtMs: await this.#queuedAfterOthers(
              entityKind,
              payload.id,
              now,
            ),
            nextAttemptAtMs: queuedAtMs,
          });
        };

        if (mode === "replace") {
          await Promise.all([
            this.#database.playbooks.clear(),
            this.#database.concepts.clear(),
            this.#database.formations.clear(),
            this.#database.plays.clear(),
            this.#database.revisions.clear(),
            this.#database.searchProjections.clear(),
            this.#database.gamePlans.clear(),
            this.#database.gamePlanRevisions.clear(),
          ]);
        }

        const skippedPlays: string[] = [];
        // Playbooks with a Play that was on this device already and that the
        // cloud was never sent. An earlier release restored files that way.
        const neverSent = new Set<string>();
        let importedPlays = 0;
        for (const { stored, projection } of plays) {
          const existing = await this.#database.plays.get(stored.id);
          if (existing && existing.updatedAtMs > stored.updatedAtMs) {
            // The Coach edited this Play after the backup was written.
            skippedPlays.push(stored.id);
            continue;
          }
          await this.#database.plays.put({
            ...stored,
            ...(existing?.cloudRevisionId === undefined
              ? {}
              : { cloudRevisionId: existing.cloudRevisionId }),
          });
          if (stored.deletedAtMs === undefined) {
            await this.#database.searchProjections.put(projection);
            const same = existing?.documentHash === stored.documentHash;
            const sent =
              existing?.cloudRevisionId !== undefined ||
              (await this.hasQueuedSyncMutation("play", stored.id));
            if (!same || !sent) {
              await queue(
                "play",
                stored.document,
                stored.documentHash,
                existing?.cloudRevisionId,
              );
              if (same) neverSent.add(stored.playbookId);
            }
          } else {
            // The Trash is not synced, so a deleted Play stays here.
            await this.#database.searchProjections.delete(stored.id);
          }
          importedPlays += 1;
        }

        for (const { record, hash } of playbooks) {
          const existing = await this.#database.playbooks.get(record.id);
          const same = existing !== undefined && sameRecord(existing, record);
          if (
            existing !== undefined &&
            !same &&
            existing.updatedAtMs >= record.updatedAtMs &&
            !isUntouchedPlaybook(existing)
          ) {
            // The Coach changed this Playbook after the backup was written.
            continue;
          }
          await this.#database.playbooks.put(record);
          // Sending a Playbook the Coach never changed would replace the one
          // he did change on another device.
          if (isUntouchedPlaybook(record)) continue;
          if (!same || neverSent.has(record.id)) {
            await queue("playbook", record, hash);
          }
        }
        for (const { record, hash } of concepts) {
          const existing = await this.#database.concepts.get(record.id);
          // The Coach changed this Concept after the backup was written.
          if (existing && existing.revision > record.revision) continue;
          const same = existing !== undefined && sameRecord(existing, record);
          await this.#database.concepts.put(record);
          if (!same || neverSent.has(record.playbookId)) {
            await queue("concept", record, hash);
          }
        }
        for (const { record, hash } of formations) {
          const existing = await this.#database.formations.get(record.id);
          const same = existing !== undefined && sameRecord(existing, record);
          await this.#database.formations.put(record);
          if (!same || neverSent.has(record.playbookId)) {
            await queue("formation", record, hash);
          }
        }

        const skippedRevisions: string[] = [];
        let importedRevisions = 0;
        for (const revision of backup.revisions) {
          // A named version is immutable: an import may add one, never rewrite.
          if (await this.#database.revisions.get(revision.id)) {
            skippedRevisions.push(revision.id);
            continue;
          }
          await this.#database.revisions.add(revision);
          importedRevisions += 1;
        }

        // A file an earlier release wrote can hold the other device's notes.
        const kept = backup.preferences.filter(
          ({ key }) => !belongsToDevice(key),
        );
        for (const preference of kept) {
          await this.#database.preferences.put({
            key: preference.key,
            value: preference.value as LocalPreference["value"],
            updatedAtMs: preference.updatedAtMs,
          });
        }

        // A plan is the Coach's current work, so a newer local one is kept;
        // a prepared revision is immutable, so one already stored stays.
        let importedGamePlans = 0;
        for (const plan of backup.gamePlans ?? []) {
          const existing = await this.#database.gamePlans.get(plan.id);
          if (existing && existing.updatedAtMs > plan.updatedAtMs) continue;
          await this.#database.gamePlans.put(plan);
          importedGamePlans += 1;
        }
        let importedGamePlanRevisions = 0;
        for (const revision of backup.gamePlanRevisions ?? []) {
          if (await this.#database.gamePlanRevisions.get(revision.id)) continue;
          await this.#database.gamePlanRevisions.add(revision);
          importedGamePlanRevisions += 1;
        }

        return {
          playbooks: backup.playbooks.length,
          concepts: backup.concepts.length,
          formations: backup.formations.length,
          plays: importedPlays,
          revisions: importedRevisions,
          preferences: kept.length,
          gamePlans: importedGamePlans,
          gamePlanRevisions: importedGamePlanRevisions,
          skippedPlays: skippedPlays.sort(),
          skippedRevisions: skippedRevisions.sort(),
        };
      },
    );
  }

  /**
   * Rewrites every Play an earlier release left behind. It reads every Play,
   * so it runs once for each Play schema version and not on every launch. An
   * old Play that arrives later is upgraded when it opens, in `getPlay`.
   */
  async upgradeStoredPlays(): Promise<readonly string[]> {
    const checked = await this.#database.preferences.get(
      PLAYS_CHECKED_PREFERENCE,
    );
    if (checked?.value === PLAY_SCHEMA_VERSION) return [];

    const stored = await this.#database.plays.toArray();
    const legacy = stored.filter(
      (record) => !playDocumentSchema.safeParse(record.document).success,
    );
    // Migrating and hashing cannot happen inside a Dexie transaction.
    const upgraded = (
      await Promise.all(
        legacy.map(async (record) => {
          const play = await this.#readablePlay(record);
          return play ? [{ play, previousHash: record.documentHash }] : [];
        }),
      )
    ).flat();
    const rewritten = await this.#storeUpgraded(upgraded);

    // A Play this release cannot read is tried again on the next launch.
    if (upgraded.length === legacy.length) {
      await this.setPreference({
        key: PLAYS_CHECKED_PREFERENCE,
        value: PLAY_SCHEMA_VERSION,
        updatedAtMs: this.#now(),
      });
    }
    return rewritten;
  }

  async #storeUpgraded(
    upgraded: readonly {
      readonly play: StoredPlay;
      readonly previousHash: string;
    }[],
  ): Promise<readonly string[]> {
    if (upgraded.length === 0) return [];
    return this.#database.transaction(
      "rw",
      [this.#database.plays, this.#database.searchProjections],
      async () => {
        const rewritten: string[] = [];
        for (const { play, previousHash } of upgraded) {
          const existing = await this.#database.plays.get(play.id);
          // Another tab may have upgraded or edited it first.
          if (!existing || existing.documentHash !== previousHash) continue;
          await this.#database.plays.put(play);
          if (play.deletedAtMs === undefined) {
            await this.#database.searchProjections.put(
              projectionFor(play.document, play.documentHash, play.updatedAtMs),
            );
          }
          rewritten.push(play.id);
        }
        return rewritten.sort();
      },
    );
  }

  /**
   * Draws the letter-only defenders an earlier release saved as triangles,
   * once per device (ADR 0061). Once it has run, a defender the Coach sets to
   * Letter only stays that way. Named versions keep what they froze, the
   * cloud copy follows the Coach's next edit, and a Play that no longer
   * matches its hash is left for `getPlay` to report.
   */
  async upgradeLetterOnlyDefenders(): Promise<readonly string[]> {
    if (
      await this.#database.preferences.get(DEFENDERS_AS_TRIANGLES_PREFERENCE)
    ) {
      return [];
    }
    // Only a Play with a letter-only defender is validated and rehashed, so a
    // large library does not pay for hashing every Play on this launch.
    const stored = (await this.#database.plays.toArray()).filter(
      (record) =>
        drawLetterOnlyDefendersAsTriangles(record.document) !== record.document,
    );

    // Migrating and hashing cannot happen inside a Dexie transaction.
    const upgraded = (
      await Promise.all(
        stored.map(async (record) => {
          const play = await this.#readablePlay(record);
          if (!play) return [];
          const document = drawLetterOnlyDefendersAsTriangles(play.document);
          if (document === play.document) return [];
          const documentHash = await canonicalSha256(document);
          return [
            {
              play: { ...play, document, documentHash },
              previousHash: record.documentHash,
            },
          ];
        }),
      )
    ).flat();

    return this.#database.transaction(
      "rw",
      [
        this.#database.plays,
        this.#database.searchProjections,
        this.#database.preferences,
      ],
      async () => {
        const rewritten: string[] = [];
        for (const { play, previousHash } of upgraded) {
          const existing = await this.#database.plays.get(play.id);
          // Another tab may have upgraded or edited it first.
          if (!existing || existing.documentHash !== previousHash) continue;
          await this.#database.plays.put(play);
          if (play.deletedAtMs === undefined) {
            await this.#database.searchProjections.put(
              projectionFor(play.document, play.documentHash, play.updatedAtMs),
            );
          }
          rewritten.push(play.id);
        }
        const completedAtMs = this.#now();
        await this.#database.preferences.put({
          key: DEFENDERS_AS_TRIANGLES_PREFERENCE,
          value: { completedAtMs },
          updatedAtMs: completedAtMs,
        });
        return rewritten.sort();
      },
    );
  }

  /**
   * Records that a session is open and reports whether the previous one ever
   * closed. Committed work is already durable either way; this only decides
   * whether Chalk owes the Coach an explanation.
   */
  async beginSession(sessionId: string): Promise<SessionRecovery> {
    const previous = await this.#database.preferences.get(
      OPEN_SESSION_PREFERENCE,
    );
    const startedAtMs = this.#now();
    await this.#database.preferences.put({
      key: OPEN_SESSION_PREFERENCE,
      value: { sessionId, startedAtMs },
      updatedAtMs: startedAtMs,
    });

    const value = previous?.value;
    const marker =
      value !== null && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, JsonValue>)
        : undefined;
    const previousSessionId = marker?.sessionId;
    const previousStartedAtMs = marker?.startedAtMs;
    if (typeof previousSessionId !== "string") {
      return { interrupted: previous !== undefined };
    }
    return {
      interrupted: true,
      previousSessionId,
      ...(typeof previousStartedAtMs === "number"
        ? { previousStartedAtMs }
        : {}),
    };
  }

  async endSession(): Promise<void> {
    await this.#database.preferences.delete(OPEN_SESSION_PREFERENCE);
  }

  /** Without persistent storage a browser may evict a Coach's whole season. */
  async requestPersistentStorage(): Promise<boolean> {
    return unlessBrowserRefusesAsync(async () => {
      if (await this.#storage?.persisted?.()) return true;
      return (await this.#storage?.persist?.()) ?? false;
    }, false);
  }

  async storageHealth(): Promise<StorageHealth> {
    const persisted = await unlessBrowserRefusesAsync(
      async () => (await this.#storage?.persisted?.()) ?? false,
      false,
    );
    const estimate = await unlessBrowserRefusesAsync(
      async () => this.#storage?.estimate?.(),
      undefined,
    );
    const usageBytes = estimate?.usage;
    const quotaBytes = estimate?.quota;
    const usedFraction =
      usageBytes !== undefined && quotaBytes !== undefined && quotaBytes > 0
        ? usageBytes / quotaBytes
        : undefined;

    return {
      persisted,
      pressure: pressureFor(usedFraction),
      ...(usageBytes === undefined ? {} : { usageBytes }),
      ...(quotaBytes === undefined ? {} : { quotaBytes }),
      ...(usedFraction === undefined ? {} : { usedFraction }),
    };
  }

  /**
   * Deleting a Play hides it from the Playbook and its derived data but keeps
   * the document, its versions, and its history recoverable for thirty days.
   */
  async movePlayToTrash(playId: string): Promise<void> {
    const deletedAtMs = this.#now();
    await this.#database.transaction(
      "rw",
      [
        this.#database.plays,
        this.#database.searchProjections,
        this.#database.thumbnails,
      ],
      async () => {
        const existing = await this.#database.plays.get(playId);
        if (!existing) {
          throw new CorruptLocalDataError(
            `Cannot delete Play ${playId} because it is not stored.`,
          );
        }
        if (existing.deletedAtMs !== undefined) return;
        await this.#database.plays.put({ ...existing, deletedAtMs });
        await this.#database.searchProjections.delete(playId);
        await this.#database.thumbnails.where("playId").equals(playId).delete();
      },
    );
  }

  async restorePlayFromTrash(playId: string): Promise<StoredPlay> {
    // Rebuilding the projection needs the document hash, which cannot be
    // computed inside a Dexie transaction.
    const trashed = await this.getPlay(playId);
    if (!trashed) {
      throw new CorruptLocalDataError(
        `Cannot restore Play ${playId} because it is not stored.`,
      );
    }
    const projection = projectionFor(
      trashed.document,
      trashed.documentHash,
      trashed.updatedAtMs,
    );

    await this.#database.transaction(
      "rw",
      [this.#database.plays, this.#database.searchProjections],
      async () => {
        const existing = await this.#database.plays.get(playId);
        if (!existing || existing.documentHash !== trashed.documentHash) {
          throw new StaleLocalPlayError(playId);
        }
        await this.#database.plays.put(withoutTrashMark(existing));
        await this.#database.searchProjections.put(projection);
      },
    );

    return withoutTrashMark(trashed);
  }

  async listTrash(): Promise<readonly TrashedPlaySummary[]> {
    const trashed = await this.#database.plays
      .filter(({ deletedAtMs }) => deletedAtMs !== undefined)
      .toArray();
    return trashed
      .map(({ id, playbookId, document, deletedAtMs }) => ({
        playId: id,
        playbookId,
        name: document.name,
        deletedAtMs: deletedAtMs!,
        purgeAfterMs: deletedAtMs! + TRASH_RETENTION_MS,
      }))
      .sort(
        (left, right) =>
          right.deletedAtMs - left.deletedAtMs ||
          left.playId.localeCompare(right.playId),
      );
  }

  /**
   * Purging is the only path that discards a Coach's Play, its versions, and
   * its history, and it runs only after the retention window has passed.
   */
  async purgeExpiredTrash(): Promise<readonly string[]> {
    const now = this.#now();
    return this.#database.transaction(
      "rw",
      [
        this.#database.plays,
        this.#database.revisions,
        this.#database.undoHistories,
        this.#database.searchProjections,
        this.#database.thumbnails,
      ],
      async () => {
        // The index holds only Plays in the Trash.
        const expired = await this.#database.plays
          .where("deletedAtMs")
          .belowOrEqual(now - TRASH_RETENTION_MS)
          .primaryKeys();
        const playIds = [...expired].sort();
        for (const playId of playIds) {
          await this.#database.revisions
            .where("playId")
            .equals(playId)
            .delete();
          await this.#database.thumbnails
            .where("playId")
            .equals(playId)
            .delete();
          await this.#database.undoHistories.delete(playId);
          await this.#database.searchProjections.delete(playId);
        }
        await this.#database.plays.bulkDelete(playIds);
        return playIds;
      },
    );
  }

  async readSyncMutationBatch(limit: number): Promise<readonly SyncMutation[]> {
    const batchLimit = positiveLimit(limit);
    const now = this.#now();
    const values = await this.#database.syncMutations.toArray();
    // Each change carries the whole record, so the newest one has everything
    // an older one has.
    const newest = new Map<string, SyncMutation>();
    for (const value of values
      .filter(({ nextAttemptAtMs }) => nextAttemptAtMs <= now)
      .sort(byQueueOrder)) {
      newest.set(`${value.entityKind} ${value.entityId}`, value);
    }
    // A Play goes behind every other record. A device that has one without
    // the Concept or the Playbook record it names shows it without them.
    const behind = ({ entityKind }: SyncMutation) =>
      Number(entityKind === "play");
    return [...newest.values()]
      .sort(
        (left, right) =>
          behind(left) - behind(right) || byQueueOrder(left, right),
      )
      .slice(0, batchLimit);
  }

  async settleSyncMutation(
    id: string,
    cloudRevisionId?: string,
  ): Promise<void> {
    await this.#database.transaction(
      "rw",
      [this.#database.syncMutations, this.#database.plays],
      async () => {
        const sent = await this.#database.syncMutations.get(id);
        if (!sent) return;
        await this.#settleUpTo(sent, cloudRevisionId);
      },
    );
  }

  async matchCloudRecord(record: {
    readonly entityKind: SyncMutation["entityKind"];
    readonly entityId: string;
    readonly documentHash?: string;
    readonly cloudRevisionId?: string;
  }): Promise<"nothing-waits" | "waits" | "matched"> {
    return this.#database.transaction(
      "rw",
      [this.#database.syncMutations, this.#database.plays],
      async () => {
        const waiting = await this.#waiting(record.entityKind, record.entityId);
        if (waiting.length === 0) return "nothing-waits";
        const match = waiting
          .filter(({ payloadHash }) => payloadHash === record.documentHash)
          .at(-1);
        if (!match) return "waits";
        await this.#settleUpTo(match, record.cloudRevisionId);
        return "matched";
      },
    );
  }

  /** The changes to one record still waiting to be sent, oldest first. */
  async #waiting(
    entityKind: SyncMutation["entityKind"],
    entityId: string,
  ): Promise<SyncMutation[]> {
    const values = await this.#database.syncMutations
      .where("entityId")
      .equals(entityId)
      .toArray();
    return values
      .filter((mutation) => mutation.entityKind === entityKind)
      .sort(byQueueOrder);
  }

  /**
   * When a change queued now is dated: after every change to that record
   * already waiting. The newest is the one that is sent, and two saved in the
   * same millisecond would have no order.
   */
  async #queuedAfterOthers(
    entityKind: SyncMutation["entityKind"],
    entityId: string,
    now: number,
  ): Promise<number> {
    const last = (await this.#waiting(entityKind, entityId)).at(-1);
    return last === undefined ? now : Math.max(now, last.createdAtMs + 1);
  }

  /**
   * The cloud has this change, so it and every older one to the same record
   * stop waiting. A newer one was made on top of it, so it now starts from the
   * version the cloud holds. Runs inside the caller's transaction.
   */
  async #settleUpTo(
    sent: SyncMutation,
    cloudRevisionId: string | undefined,
  ): Promise<void> {
    const waiting = await this.#waiting(sent.entityKind, sent.entityId);
    await this.#database.syncMutations.bulkDelete(
      waiting
        .filter((mutation) => byQueueOrder(mutation, sent) <= 0)
        .map(({ id }) => id),
    );
    if (sent.entityKind === "play" && cloudRevisionId !== undefined) {
      await this.#startFrom(sent.entityId, cloudRevisionId);
    }
  }

  /** Makes a cloud version the one a Play and its waiting changes start from. */
  async #startFrom(playId: string, cloudRevisionId: string): Promise<void> {
    const existing = await this.#database.plays.get(playId);
    if (existing) {
      await this.#database.plays.put({ ...existing, cloudRevisionId });
    }
    for (const mutation of await this.#waiting("play", playId)) {
      await this.#database.syncMutations.put({
        ...mutation,
        baseRevisionId: cloudRevisionId,
      });
    }
  }

  async scheduleSyncMutationRetry(
    id: string,
    update: {
      readonly attempts: number;
      readonly nextAttemptAtMs: number;
      readonly status: "pending" | "retry";
    },
  ): Promise<void> {
    const existing = await this.#database.syncMutations.get(id);
    if (!existing) return;
    await this.#database.syncMutations.put({
      ...existing,
      attempts: update.attempts,
      nextAttemptAtMs: update.nextAttemptAtMs,
      status: update.status,
    });
  }

  async enqueueSyncMutation(mutation: SyncMutation): Promise<void> {
    await this.#database.syncMutations.put(structuredClone(mutation));
  }

  async hasQueuedSyncMutation(
    entityKind: SyncMutation["entityKind"],
    entityId: string,
  ): Promise<boolean> {
    return (await this.#waiting(entityKind, entityId)).length > 0;
  }

  async setPlayCloudHead(
    playId: string,
    cloudRevisionId: string,
  ): Promise<void> {
    await this.#database.transaction(
      "rw",
      [this.#database.syncMutations, this.#database.plays],
      () => this.#startFrom(playId, cloudRevisionId),
    );
  }

  async applyRemotePlay(input: {
    readonly play: PlayDocument;
    readonly cloudRevisionId: string;
    readonly revision?: {
      readonly id: string;
      readonly documentHash: string;
      readonly createdAtMs: number;
      readonly parentRevisionId?: string;
    };
  }): Promise<void> {
    const play = playDocumentSchema.parse(input.play);
    const documentHash = await canonicalSha256(play);
    const committedAtMs = this.#now();
    await this.#database.transaction(
      "rw",
      [
        this.#database.plays,
        this.#database.revisions,
        this.#database.searchProjections,
      ],
      async () => {
        const existing = await this.#database.plays.get(play.id);
        const stored: StoredPlay = {
          id: play.id,
          playbookId: play.playbookId,
          document: play,
          documentHash,
          cloudRevisionId: input.cloudRevisionId,
          updatedAtMs: committedAtMs,
          ...(existing?.currentRevisionId
            ? { currentRevisionId: existing.currentRevisionId }
            : {}),
          ...(existing?.deletedAtMs === undefined
            ? {}
            : { deletedAtMs: existing.deletedAtMs }),
        };
        await this.#database.plays.put(stored);
        if (input.revision) {
          await this.#database.revisions.put(
            playRevisionSchema.parse({
              schemaVersion: 1,
              id: input.revision.id,
              playId: play.id,
              createdAtMs: input.revision.createdAtMs,
              documentHash: input.revision.documentHash,
              document: play,
              ...(input.revision.parentRevisionId === undefined
                ? {}
                : { parentRevisionId: input.revision.parentRevisionId }),
            }),
          );
        }
        await this.#database.searchProjections.put(
          projectionFor(play, documentHash, committedAtMs),
        );
      },
    );
  }

  async forkPlay(
    document: PlayDocument,
    newPlayId: string,
  ): Promise<StoredPlay> {
    const forked = playDocumentSchema.parse({
      ...structuredClone(document),
      id: newPlayId,
      name: `${document.name} (branch)`,
    });
    const documentHash = await canonicalSha256(forked);
    const committedAtMs = this.#now();
    const stored: StoredPlay = {
      id: forked.id,
      playbookId: forked.playbookId,
      document: forked,
      documentHash,
      updatedAtMs: committedAtMs,
    };
    await this.#database.transaction(
      "rw",
      [
        this.#database.plays,
        this.#database.syncMutations,
        this.#database.searchProjections,
      ],
      async () => {
        await this.#database.plays.put(stored);
        await this.#database.searchProjections.put(
          projectionFor(forked, documentHash, committedAtMs),
        );
        await this.#database.syncMutations.add({
          id: `mutation_fork_${newPlayId}`,
          entityKind: "play",
          entityId: forked.id,
          operation: "put",
          payloadHash: documentHash,
          payload: forked,
          status: "pending",
          attempts: 0,
          createdAtMs: committedAtMs,
          nextAttemptAtMs: committedAtMs,
        });
      },
    );
    return stored;
  }

  async savePlaybookFromRemote(playbook: Playbook): Promise<void> {
    await this.#database.playbooks.put(
      playbookSchema.parse(structuredClone(playbook)),
    );
  }

  async putConflict(conflict: LocalConflict): Promise<void> {
    await this.#database.conflicts.put(structuredClone(conflict));
  }

  async listUnresolvedConflicts(): Promise<readonly LocalConflict[]> {
    const values = await this.#database.conflicts
      .where("status")
      .equals("unresolved")
      .toArray();
    return values.sort(
      (left, right) =>
        left.createdAtMs - right.createdAtMs || left.id.localeCompare(right.id),
    );
  }

  async saveFormation(formation: Formation): Promise<void> {
    await this.#database.formations.put(
      formationSchema.parse(structuredClone(formation)),
    );
  }

  async listFormations(playbookId: string): Promise<readonly Formation[]> {
    const records = await this.#database.formations
      .where("playbookId")
      .equals(playbookId)
      .toArray();
    return records
      .map((value) => formationSchema.parse(value))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async deleteFormation(formationId: string): Promise<void> {
    await this.#database.formations.delete(formationId);
  }

  async commitConcept(concept: Concept, mutationId: string): Promise<void> {
    const record = conceptSchema.parse(structuredClone(concept));
    const payloadHash = await canonicalSha256(record);
    await this.#database.transaction(
      "rw",
      this.#database.concepts,
      this.#database.syncMutations,
      async () => {
        await this.#database.concepts.put(record);
        await this.#queueRecord("concept", record, payloadHash, mutationId);
      },
    );
  }

  async applyRemoteConcept(concept: Concept): Promise<boolean> {
    const record = conceptSchema.parse(structuredClone(concept));
    const held = await this.#database.concepts.get(record.id);
    const [remoteHash, heldHash] = await Promise.all([
      canonicalSha256(record),
      held === undefined ? undefined : canonicalSha256(held),
    ]);
    return this.#database.transaction(
      "rw",
      this.#database.concepts,
      this.#database.syncMutations,
      async () => {
        const waiting = await this.#waiting("concept", record.id);
        const local = await this.#database.concepts.get(record.id);
        const ours = (waiting.at(-1)?.payload as Concept | undefined) ?? local;
        if (ours !== undefined && ours.revision > record.revision) {
          // The cloud took an older copy after this one. An edit made since
          // `held` was read has queued itself.
          if (
            waiting.length === 0 &&
            held !== undefined &&
            heldHash !== undefined &&
            sameRecord(held, local)
          ) {
            await this.#queueRecord(
              "concept",
              held,
              heldHash,
              createStableId("mutation"),
            );
          }
          return false;
        }
        const newer = ours === undefined || record.revision > ours.revision;
        if (!newer && waiting.length > 0) {
          // Both changed the same revision. This device's change is sent next
          // and is the one every device keeps, as with a Playbook's record.
          const same = waiting.find(
            ({ payloadHash }) => payloadHash === remoteHash,
          );
          if (same) await this.#settleUpTo(same, undefined);
          return false;
        }
        await this.#database.syncMutations.bulkDelete(
          waiting.map(({ id }) => id),
        );
        await this.#database.concepts.put(record);
        return true;
      },
    );
  }

  async listConcepts(playbookId: string): Promise<readonly Concept[]> {
    const records = await this.#database.concepts
      .where("playbookId")
      .equals(playbookId)
      .toArray();
    return records
      .map((value) => conceptSchema.parse(value))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async deleteConcept(conceptId: string): Promise<void> {
    await this.#database.concepts.delete(conceptId);
  }

  async listGamePlans(playbookId: string): Promise<readonly GamePlan[]> {
    const records = await this.#database.gamePlans
      .where("playbookId")
      .equals(playbookId)
      .toArray();
    return records
      .map((value) => gamePlanSchema.parse(value))
      .sort(
        (left, right) =>
          right.updatedAtMs - left.updatedAtMs ||
          left.name.localeCompare(right.name),
      );
  }

  async getGamePlan(planId: string): Promise<GamePlan | undefined> {
    const record = await this.#database.gamePlans.get(planId);
    return record === undefined ? undefined : gamePlanSchema.parse(record);
  }

  async saveGamePlan(plan: GamePlan): Promise<void> {
    await this.#database.gamePlans.put(
      gamePlanSchema.parse(structuredClone(plan)),
    );
  }

  async deleteGamePlan(planId: string): Promise<void> {
    await this.#database.transaction(
      "rw",
      this.#database.gamePlans,
      this.#database.gamePlanRevisions,
      async () => {
        await this.#database.gamePlanRevisions
          .where("planId")
          .equals(planId)
          .delete();
        await this.#database.gamePlans.delete(planId);
      },
    );
  }

  async saveGamePlanRevision(revision: GamePlanRevision): Promise<void> {
    const validated = gamePlanRevisionSchema.parse(structuredClone(revision));
    await this.#database.transaction(
      "rw",
      this.#database.gamePlanRevisions,
      async () => {
        if (await this.#database.gamePlanRevisions.get(validated.id)) return;
        await this.#database.gamePlanRevisions.add(validated);
      },
    );
  }

  async getGamePlanRevision(
    revisionId: string,
  ): Promise<GamePlanRevision | undefined> {
    const record = await this.#database.gamePlanRevisions.get(revisionId);
    return record === undefined
      ? undefined
      : gamePlanRevisionSchema.parse(record);
  }

  async listGamePlanRevisions(
    planId: string,
  ): Promise<readonly GamePlanRevisionSummary[]> {
    const records = await this.#database.gamePlanRevisions
      .where("planId")
      .equals(planId)
      .toArray();
    return records
      .map((value) =>
        gamePlanRevisionSummary(gamePlanRevisionSchema.parse(value)),
      )
      .sort(
        (left, right) =>
          right.createdAtMs - left.createdAtMs ||
          left.id.localeCompare(right.id),
      );
  }

  async setPreference(preference: LocalPreference): Promise<void> {
    await this.#database.preferences.put(structuredClone(preference));
  }

  async getPreference(key: string): Promise<LocalPreference | undefined> {
    return this.#database.preferences.get(key);
  }

  async putImage(image: LocalImageBlob): Promise<void> {
    await this.#database.imageBlobs.put(image);
  }

  async getImage(hash: string): Promise<LocalImageBlob | undefined> {
    return this.#database.imageBlobs.get(hash);
  }

  async listImages(): Promise<readonly LocalImageBlob[]> {
    return this.#database.imageBlobs.toArray();
  }

  async markImageUploaded(hash: string, uploadedAtMs: number): Promise<void> {
    const image = await this.#database.imageBlobs.get(hash);
    if (!image) {
      throw new Error(`Cannot mark missing image uploaded: ${hash}`);
    }
    await this.#database.imageBlobs.put({ ...image, uploadedAtMs });
  }

  async putUndoHistory(history: UndoHistory): Promise<void> {
    await this.#database.undoHistories.put(
      structuredClone(undoHistorySchema.parse(history)),
    );
  }

  /**
   * Undo history is disposable: a record that no longer parses is dropped so a
   * migration can cost local history without endangering the Play itself.
   */
  async getUndoHistory(playId: string): Promise<UndoHistory | undefined> {
    const record = await this.#database.undoHistories.get(playId);
    if (!record) return undefined;
    const parsed = undoHistorySchema.safeParse(record);
    if (!parsed.success) {
      await this.#database.undoHistories.delete(playId);
      return undefined;
    }
    return parsed.data;
  }

  async putThumbnail(thumbnail: ThumbnailDerivative): Promise<void> {
    await this.#database.thumbnails.put(thumbnail);
  }

  async getThumbnail(key: string): Promise<ThumbnailDerivative | undefined> {
    return this.#database.thumbnails.get(key);
  }

  async listThumbnailsForPlay(
    playId: string,
  ): Promise<readonly ThumbnailDerivative[]> {
    return this.#database.thumbnails.where("playId").equals(playId).toArray();
  }

  async deleteThumbnailsForPlay(playId: string): Promise<void> {
    await this.#database.thumbnails.where("playId").equals(playId).delete();
  }

  async clearDerivedData(): Promise<void> {
    await this.#database.transaction(
      "rw",
      this.#database.searchProjections,
      this.#database.thumbnails,
      async () => {
        await this.#database.searchProjections.clear();
        await this.#database.thumbnails.clear();
      },
    );
  }

  async counts(): Promise<LocalStoreCounts> {
    const [
      playbooks,
      concepts,
      formations,
      plays,
      revisions,
      syncMutations,
      conflicts,
      preferences,
      imageBlobs,
      undoHistories,
      searchProjections,
      thumbnails,
      gamePlans,
      gamePlanRevisions,
    ] = await Promise.all([
      this.#database.playbooks.count(),
      this.#database.concepts.count(),
      this.#database.formations.count(),
      this.#database.plays.count(),
      this.#database.revisions.count(),
      this.#database.syncMutations.count(),
      this.#database.conflicts.count(),
      this.#database.preferences.count(),
      this.#database.imageBlobs.count(),
      this.#database.undoHistories.count(),
      this.#database.searchProjections.count(),
      this.#database.thumbnails.count(),
      this.#database.gamePlans.count(),
      this.#database.gamePlanRevisions.count(),
    ]);
    return {
      playbooks,
      concepts,
      formations,
      plays,
      revisions,
      syncMutations,
      conflicts,
      preferences,
      imageBlobs,
      undoHistories,
      searchProjections,
      thumbnails,
      gamePlans,
      gamePlanRevisions,
    };
  }

  /**
   * A Play written by an earlier release is upgraded rather than refused: the
   * Coach's work must survive every schema Chalk has shipped. Its stored hash
   * was computed for the older shape, so the upgraded Play is rehashed instead
   * of being reported as corrupt.
   */
  /** The Play, or nothing when the stored record is damaged. */
  async #readablePlay(record: StoredPlay): Promise<StoredPlay | undefined> {
    try {
      return await this.#validatedPlay(record);
    } catch (error) {
      if (error instanceof CorruptLocalDataError) return undefined;
      throw error;
    }
  }

  async #validatedPlay(record: StoredPlay): Promise<StoredPlay> {
    const current = playDocumentSchema.safeParse(record.document);
    if (!current.success) {
      let document: PlayDocument;
      try {
        document = migrateStoredPlayDocument(
          record.document,
          record.playbookId,
        );
      } catch (error) {
        throw new CorruptLocalDataError(
          `Stored Play ${record.id} cannot be read.`,
          { cause: error },
        );
      }
      return {
        ...record,
        document,
        documentHash: await canonicalSha256(document),
      };
    }

    const documentHash = await canonicalSha256(current.data);
    if (documentHash !== record.documentHash) {
      throw new CorruptLocalDataError(
        `Stored Play ${record.id} does not match its document hash.`,
      );
    }
    return {
      ...record,
      document: current.data,
      documentHash,
    };
  }

  async #listedProjections(
    playbookId: string,
  ): Promise<readonly PlaySearchProjection[]> {
    let values = await this.#database.searchProjections
      .where("playbookId")
      .equals(playbookId)
      .toArray();
    if (values.length === 0) {
      const stored = await this.#database.plays
        .where("playbookId")
        .equals(playbookId)
        .toArray();
      if (stored.some(({ deletedAtMs }) => deletedAtMs === undefined)) {
        await this.rebuildSearchProjections();
        values = await this.#database.searchProjections
          .where("playbookId")
          .equals(playbookId)
          .toArray();
      }
    }
    return values.sort(
      (left, right) =>
        left.name.localeCompare(right.name) ||
        left.playId.localeCompare(right.playId),
    );
  }

  async #allLiveProjections(): Promise<readonly PlaySearchProjection[]> {
    const values = await this.#database.searchProjections.toArray();
    if (values.length === 0) {
      const live = (await this.#database.plays.toArray()).some(
        ({ deletedAtMs }) => deletedAtMs === undefined,
      );
      if (live) {
        await this.rebuildSearchProjections();
        return (await this.#database.searchProjections.toArray()).sort(
          (left, right) =>
            left.name.localeCompare(right.name) ||
            left.playId.localeCompare(right.playId),
        );
      }
    }
    return values.sort(
      (left, right) =>
        left.name.localeCompare(right.name) ||
        left.playId.localeCompare(right.playId),
    );
  }
}

export function createDexieLocalRepository(
  options: LocalRepositoryOptions,
): ChalkLocalRepository {
  return new DexieLocalRepository(options);
}
