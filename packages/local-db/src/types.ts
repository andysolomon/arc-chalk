import type {
  BackupPayload,
  BookContents,
  Concept,
  Formation,
  GamePlan,
  GamePlanRevision,
  GamePlanRevisionSummary,
  MovementPath,
  PlayDocument,
  PlayGroup,
  PlayRevision,
  PlayUnit,
  Playbook,
  PlaybookEnvelope,
  UndoHistory,
} from "@chalk/domain";
import type { PlaySearchQuery } from "@chalk/domain";

export type { UndoEntry, UndoHistory } from "@chalk/domain";

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

export interface StoredPlay {
  readonly id: string;
  readonly playbookId: string;
  readonly document: PlayDocument;
  readonly documentHash: string;
  readonly currentRevisionId?: string;
  /** Last cloud revision this device knows is the Play's replica head. */
  readonly cloudRevisionId?: string;
  readonly updatedAtMs: number;
  readonly deletedAtMs?: number;
}

export interface SyncMutation {
  readonly id: string;
  readonly entityKind: "play" | "playbook" | "concept" | "formation";
  readonly entityId: string;
  readonly operation: "put" | "delete";
  readonly baseRevisionId?: string;
  readonly payloadHash: string;
  readonly payload: PlayDocument | Playbook | Concept | Formation;
  readonly status: "pending" | "retry";
  readonly attempts: number;
  readonly createdAtMs: number;
  readonly nextAttemptAtMs: number;
}

export interface LocalConflict {
  readonly id: string;
  readonly playId: string;
  readonly localRevisionId: string;
  readonly remoteRevisionId: string;
  readonly status: "unresolved" | "resolved";
  readonly createdAtMs: number;
  readonly resolvedAtMs?: number;
  readonly resolution?: "local" | "remote" | "keep-both" | "combine";
  readonly playName?: string;
  readonly localDocument?: PlayDocument;
  readonly remoteDocument?: PlayDocument;
  readonly localDeviceLabel?: string;
  readonly remoteDeviceLabel?: string;
  readonly localUpdatedAtMs?: number;
  readonly remoteUpdatedAtMs?: number;
}

/** Metadata for one point in a Play's history, without its whole document. */
export interface PlayVersionSummary {
  readonly id: string;
  readonly playId: string;
  readonly label?: string;
  readonly createdAtMs: number;
  readonly documentHash: string;
  readonly parentRevisionId?: string;
}

/** A Play stays recoverable in the Trash for thirty days before it is purged. */
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export interface TrashedPlaySummary {
  readonly playId: string;
  readonly playbookId: string;
  readonly name: string;
  readonly deletedAtMs: number;
  readonly purgeAfterMs: number;
}

export type BackupImportMode = "merge" | "replace";

export interface BackupImportOptions {
  /**
   * "merge" keeps a newer local Play and any version already stored;
   * "replace" discards the Coach's current authoritative records first.
   */
  readonly mode?: BackupImportMode;
}

export interface BackupImportResult {
  readonly playbooks: number;
  readonly concepts: number;
  readonly formations: number;
  readonly plays: number;
  readonly revisions: number;
  readonly preferences: number;
  readonly gamePlans: number;
  readonly gamePlanRevisions: number;
  /** Plays a newer local edit kept, and versions already stored. */
  readonly skippedPlays: readonly string[];
  readonly skippedRevisions: readonly string[];
}

export interface CreateNamedVersionInput {
  readonly playId: string;
  readonly revisionId: string;
  readonly label: string;
}

export interface LocalPreference {
  readonly key: string;
  readonly value: JsonValue;
  readonly updatedAtMs: number;
}

export interface LocalImageBlob {
  readonly hash: string;
  readonly mimeType: "image/jpeg" | "image/png" | "image/webp";
  readonly width: number;
  readonly height: number;
  readonly byteLength: number;
  readonly blob: Blob;
  readonly thumbnail: Blob;
  readonly createdAtMs: number;
  /** Set once the content-addressed object is confirmed in private R2. */
  readonly uploadedAtMs?: number;
}

export interface PlaySearchProjection {
  readonly playId: string;
  readonly playbookId: string;
  readonly name: string;
  readonly unit: PlayUnit;
  readonly playTypeId?: string;
  readonly playTypeName?: string;
  readonly conceptId?: string;
  readonly routeConceptKey?: string;
  readonly formationId?: string;
  /** What a defensive Play's defense is called, such as "4-3 Cover 3". */
  readonly defenseCallName?: string;
  readonly personnelLabel?: string;
  readonly tags: readonly string[];
  readonly playerRoles: readonly string[];
  readonly assignmentText: readonly string[];
  readonly notes: string;
  readonly lineKinds?: readonly MovementPath["kind"][];
  readonly documentHash: string;
  readonly fieldProfileRevision?: number;
  readonly updatedAtMs: number;
}

/**
 * What a search projection says about a Play. Bumped when `projectionFor`
 * learns to say more, so a device whose projections were built by an
 * earlier release rebuilds them once rather than searching a partial record.
 */
export const SEARCH_PROJECTION_VERSION = 3;

export interface PlaybookSummary {
  readonly id: string;
  readonly name: string;
  readonly playCount: number;
  /** Its Plays by unit, so every card on the shelf says which side it is for. */
  readonly offenseCount: number;
  readonly defenseCount: number;
  readonly updatedAtMs: number;
  readonly defaultFieldProfileId: string;
  /** Set when the Coach put the book away on the shelf (issue #166). */
  readonly archivedAtMs?: number;
  /** The book's Play groups, when it has any (ADR 0098). */
  readonly playGroups?: readonly PlayGroup[];
  /** The Plays the Coach put away, when there are any (ADR 0117). */
  readonly archivedPlayIds?: readonly string[];
}

export interface PlayListPage {
  readonly offset: number;
  readonly limit: number;
  readonly total: number;
  readonly items: readonly PlaySearchProjection[];
}

export interface ThumbnailDerivative {
  readonly key: string;
  readonly playId: string;
  readonly revisionHash: string;
  readonly rendererVersion: number;
  readonly fieldProfileRevision: number;
  readonly theme: "light" | "dark" | "high-contrast";
  readonly blob: Blob;
  readonly createdAtMs: number;
}

export interface LocalStoreCounts {
  readonly playbooks: number;
  readonly concepts: number;
  readonly formations: number;
  readonly plays: number;
  readonly revisions: number;
  readonly syncMutations: number;
  readonly conflicts: number;
  readonly preferences: number;
  readonly imageBlobs: number;
  readonly undoHistories: number;
  readonly searchProjections: number;
  readonly thumbnails: number;
  readonly gamePlans: number;
  readonly gamePlanRevisions: number;
}

export interface CommitPlayInput {
  readonly play: PlayDocument;
  readonly expectedDocumentHash?: string;
  readonly revision?: {
    readonly id: string;
    readonly label?: string;
  };
  readonly mutation?: {
    readonly id: string;
    readonly baseRevisionId?: string;
  };
  /** Written in the commit transaction so history never outruns the Play. */
  readonly undoHistory?: UndoHistory;
}

export interface CommitPlayResult {
  readonly playId: string;
  readonly documentHash: string;
  readonly committedAtMs: number;
  readonly revisionId?: string;
  readonly mutationId?: string;
  readonly undoEntryCount?: number;
}

/**
 * What Chalk knows at startup about how the previous session ended. An
 * interrupted session never means work was lost: every committed transaction
 * is already durable, and this only decides whether to tell the Coach.
 */
export interface SessionRecovery {
  readonly interrupted: boolean;
  readonly previousSessionId?: string;
  readonly previousStartedAtMs?: number;
}

export type StoragePressure = "healthy" | "watch" | "critical" | "unknown";

export interface StorageHealth {
  readonly persisted: boolean;
  readonly pressure: StoragePressure;
  readonly usageBytes?: number;
  readonly quotaBytes?: number;
  readonly usedFraction?: number;
}

/** The subset of the browser storage API Chalk depends on. */
export interface StorageManagerLike {
  persist?: () => Promise<boolean>;
  persisted?: () => Promise<boolean>;
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
}

export interface LocalRepositoryOptions {
  readonly databaseName: string;
  readonly indexedDB?: IDBFactory;
  readonly IDBKeyRange?: typeof globalThis.IDBKeyRange;
  readonly now?: () => number;
  readonly storage?: StorageManagerLike;
}

export interface ChalkLocalRepository {
  open(): Promise<void>;
  close(): void;
  destroy(): Promise<void>;

  savePlaybook(envelope: PlaybookEnvelope): Promise<void>;
  /** A Playbook's own record: its name, settings, order and groups. */
  getPlaybook(playbookId: string): Promise<Playbook | undefined>;
  /** A Playbook with its Concepts and sets, and none of its Plays read. */
  loadPlaybookContents(playbookId: string): Promise<BookContents | undefined>;
  /**
   * A Playbook with everything in it. A Play that names a Concept, a set or a
   * Play Type this device lacks comes without that link (ADR 0109). It reads
   * and hashes every Play, and one damaged Play refuses the whole book, so it
   * is for printing and copying a book, not for asking about one.
   */
  loadPlaybook(playbookId: string): Promise<PlaybookEnvelope | undefined>;
  listPlaybooks(): Promise<readonly PlaybookSummary[]>;
  savePlaybookRecord(playbook: Playbook): Promise<void>;
  /**
   * Stores a Playbook's record and queues it for the Coach's other devices,
   * in one transaction. It takes the place of any change to that Playbook
   * still waiting to be sent. Every change the Coach makes to a Playbook
   * goes through here. `savePlaybookRecord` stores without sending, for a record
   * the Coach did not change.
   */
  commitPlaybookRecord(playbook: Playbook, mutationId: string): Promise<void>;
  /**
   * Removes a book from the device: its Plays go to the Trash, and its
   * Concepts, saved sets, Game plans and their packets go with the record.
   */
  deletePlaybook(playbookId: string): Promise<void>;
  getPlay(playId: string): Promise<StoredPlay | undefined>;
  listPlaySummaries(
    playbookId: string,
    page?: { readonly offset: number; readonly limit: number },
  ): Promise<readonly PlaySearchProjection[]>;
  listPlaySummaryPage(
    playbookId: string,
    page: { readonly offset: number; readonly limit: number },
  ): Promise<PlayListPage>;
  searchPlays(query: PlaySearchQuery): Promise<readonly PlaySearchProjection[]>;
  rebuildSearchProjections(): Promise<number>;
  commitPlay(input: CommitPlayInput): Promise<CommitPlayResult>;
  getRevision(revisionId: string): Promise<PlayRevision | undefined>;
  createNamedVersion(input: CreateNamedVersionInput): Promise<PlayRevision>;
  listPlayVersions(playId: string): Promise<readonly PlayVersionSummary[]>;

  upgradeStoredPlays(): Promise<readonly string[]>;
  upgradeLetterOnlyDefenders(): Promise<readonly string[]>;
  exportBackup(): Promise<BackupPayload>;
  importBackup(
    payload: BackupPayload,
    options?: BackupImportOptions,
  ): Promise<BackupImportResult>;
  beginSession(sessionId: string): Promise<SessionRecovery>;
  endSession(): Promise<void>;
  requestPersistentStorage(): Promise<boolean>;
  storageHealth(): Promise<StorageHealth>;

  movePlayToTrash(playId: string): Promise<void>;
  restorePlayFromTrash(playId: string): Promise<StoredPlay>;
  listTrash(): Promise<readonly TrashedPlaySummary[]>;
  purgeExpiredTrash(): Promise<readonly string[]>;

  /**
   * The next changes to send, with only the newest of the ones waiting for
   * each record. Plays go last, behind the records they name. Within that, the
   * oldest goes first.
   */
  readSyncMutationBatch(limit: number): Promise<readonly SyncMutation[]>;
  /**
   * Ends the wait of a change the cloud has answered, and of every older change
   * to the same record. A Play then starts from the version the cloud gave it.
   */
  settleSyncMutation(id: string, cloudRevisionId?: string): Promise<void>;
  /**
   * Compares a record in the cloud's list with what waits here. A waiting
   * change that holds the same record is "matched": the cloud has it, so it
   * no longer waits.
   */
  matchCloudRecord(record: {
    readonly entityKind: SyncMutation["entityKind"];
    readonly entityId: string;
    readonly documentHash?: string;
    readonly cloudRevisionId?: string;
  }): Promise<"nothing-waits" | "waits" | "matched">;
  scheduleSyncMutationRetry(
    id: string,
    update: {
      readonly attempts: number;
      readonly nextAttemptAtMs: number;
      readonly status: "pending" | "retry";
    },
  ): Promise<void>;
  enqueueSyncMutation(mutation: SyncMutation): Promise<void>;
  /** Whether a change to this record is still waiting to be sent. */
  hasQueuedSyncMutation(
    entityKind: SyncMutation["entityKind"],
    entityId: string,
  ): Promise<boolean>;
  setPlayCloudHead(playId: string, cloudRevisionId: string): Promise<void>;
  applyRemotePlay(input: {
    readonly play: PlayDocument;
    readonly cloudRevisionId: string;
    readonly revision?: {
      readonly id: string;
      readonly documentHash: string;
      readonly createdAtMs: number;
      readonly parentRevisionId?: string;
    };
  }): Promise<void>;
  forkPlay(document: PlayDocument, newPlayId: string): Promise<StoredPlay>;
  savePlaybookFromRemote(playbook: Playbook): Promise<void>;
  /**
   * Stores another device's copy of a Concept and says whether it did. The
   * higher revision is the one every device keeps. When this device holds it,
   * it is queued again instead.
   */
  applyRemoteConcept(concept: Concept): Promise<boolean>;
  putConflict(conflict: LocalConflict): Promise<void>;
  listUnresolvedConflicts(): Promise<readonly LocalConflict[]>;

  /** The sets a Coach saved himself, beside the ones Chalk ships. */
  saveFormation(formation: Formation): Promise<void>;
  listFormations(playbookId: string): Promise<readonly Formation[]>;
  deleteFormation(formationId: string): Promise<void>;

  /** Stores a Concept and queues it for the Coach's other devices at once. */
  commitConcept(concept: Concept, mutationId: string): Promise<void>;
  listConcepts(playbookId: string): Promise<readonly Concept[]>;
  deleteConcept(conceptId: string): Promise<void>;

  /** Game Plans: curated, numbered views of a Playbook's Plays (ADR 0042). */
  listGamePlans(playbookId: string): Promise<readonly GamePlan[]>;
  getGamePlan(planId: string): Promise<GamePlan | undefined>;
  saveGamePlan(plan: GamePlan): Promise<void>;
  /** Removes the plan and every revision prepared from it. */
  deleteGamePlan(planId: string): Promise<void>;
  /** A prepared revision is immutable; saving an id again changes nothing. */
  saveGamePlanRevision(revision: GamePlanRevision): Promise<void>;
  getGamePlanRevision(
    revisionId: string,
  ): Promise<GamePlanRevision | undefined>;
  listGamePlanRevisions(
    planId: string,
  ): Promise<readonly GamePlanRevisionSummary[]>;

  setPreference(preference: LocalPreference): Promise<void>;
  getPreference(key: string): Promise<LocalPreference | undefined>;
  putImage(image: LocalImageBlob): Promise<void>;
  getImage(hash: string): Promise<LocalImageBlob | undefined>;
  listImages(): Promise<readonly LocalImageBlob[]>;
  markImageUploaded(hash: string, uploadedAtMs: number): Promise<void>;
  putUndoHistory(history: UndoHistory): Promise<void>;
  getUndoHistory(playId: string): Promise<UndoHistory | undefined>;

  putThumbnail(thumbnail: ThumbnailDerivative): Promise<void>;
  getThumbnail(key: string): Promise<ThumbnailDerivative | undefined>;
  listThumbnailsForPlay(
    playId: string,
  ): Promise<readonly ThumbnailDerivative[]>;
  deleteThumbnailsForPlay(playId: string): Promise<void>;
  clearDerivedData(): Promise<void>;
  counts(): Promise<LocalStoreCounts>;
}
