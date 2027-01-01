import {
  applyPlayCommand,
  applyPlayCommandWithInverse,
  canonicalSha256,
  canonicalStringify,
  createStableId,
  createUndoHistory,
  describePlayCommand,
  diffPlayDocuments,
  playCommandCoalesceKey,
  playDocumentSchema,
  settleManCoverage,
  settleProtection,
  settleDefensiveCoaching,
  settleRefills,
  settleZoneShell,
  type PlayCommand,
  type PlayDocument,
  type UndoEntry,
  type UndoHistory,
} from "@chalk/domain";
import { createStore } from "zustand/vanilla";

import { describeFailure } from "./describe-failure";
import {
  joinLastUndoEntry,
  recordUndoEntry,
  redoStep,
  restoreUndoHistory,
  sealUndoCoalescing,
  undoAvailability,
  undoStep,
  type UndoAvailability,
} from "./undo-history";

export const LOCAL_SAVE_BUDGET_MS = 50;

export interface EditorPersistenceCommit {
  readonly play: PlayDocument;
  /** Absent on the first write of a Play that has no prior identity. */
  readonly expectedDocumentHash?: string;
  readonly mutation: { readonly id: string };
  readonly undoHistory?: UndoHistory;
}

export interface EditorPersistenceReceipt {
  readonly playId: string;
  readonly documentHash: string;
  readonly committedAtMs: number;
  readonly mutationId?: string;
}

/** Metadata for one point in this Play's history. */
export interface EditorVersionSummary {
  readonly id: string;
  readonly label?: string;
  readonly createdAtMs: number;
  readonly documentHash: string;
}

export interface EditorPersistence {
  commitPlay(input: EditorPersistenceCommit): Promise<EditorPersistenceReceipt>;
  createNamedVersion?(input: {
    readonly playId: string;
    readonly revisionId: string;
    readonly label: string;
  }): Promise<EditorVersionSummary>;
  listPlayVersions?(playId: string): Promise<readonly EditorVersionSummary[]>;
  loadVersionDocument?(revisionId: string): Promise<PlayDocument | undefined>;
}

export type LocalSaveState =
  | {
      readonly phase: "saving";
      readonly documentHash: string;
      readonly budgetMs: number;
    }
  | {
      readonly phase: "saved";
      readonly documentHash: string;
      readonly budgetMs: number;
      readonly savedAtMs?: number;
      readonly durationMs?: number;
      readonly withinBudget?: boolean;
    }
  | {
      readonly phase: "error";
      readonly documentHash: string;
      readonly budgetMs: number;
      readonly durationMs: number;
      /** What the repository said, so a failed write is never a mystery. */
      readonly reason: string;
    };

/** A save the Coach asked for, waiting in the queue for its turn. */
interface PendingSave {
  /** Which request this is. Only the newest one's outcome reaches the status. */
  readonly sequence: number;
  readonly requestedAtMs: number;
}

export interface EditorUndoState extends UndoAvailability {
  readonly quarantineReason?: string;
}

export interface EditorSnapshot {
  readonly document: PlayDocument;
  readonly draftPlayName: string;
  readonly localSave: LocalSaveState;
  readonly undo: EditorUndoState;
  readonly versions: readonly EditorVersionSummary[];
}

export type EditorCommitOutcome =
  | {
      readonly ok: true;
      readonly documentHash: string;
      readonly committedAtMs: number;
      readonly durationMs: number;
      readonly withinBudget: boolean;
    }
  | {
      readonly ok: false;
      readonly durationMs: number;
    };

export type EditorUndoOutcome =
  | {
      readonly status: "applied";
      readonly entry: UndoEntry;
      readonly commit: EditorCommitOutcome;
    }
  | { readonly status: "empty" }
  | { readonly status: "quarantined"; readonly reason: string };

export type EditorVersionOutcome =
  | { readonly status: "created"; readonly version: EditorVersionSummary }
  | { readonly status: "restored"; readonly commit: EditorCommitOutcome }
  | { readonly status: "unchanged" }
  | { readonly status: "unavailable" }
  | { readonly status: "failed"; readonly reason: string };

/**
 * A change to one of the Play's own fields, set to a value the Coach gave.
 * It carries no entity read from the Play, so it cannot put back what an
 * edit still in the queue changed, and it may be built before it is queued.
 * Every other command is built inside {@link EditorStore.applyEdit}.
 */
export type PlayFieldCommand = Extract<
  PlayCommand,
  {
    readonly kind:
      | "set-play-name"
      | "set-notes"
      | "set-tags"
      | "set-personnel-label"
      | "set-play-type"
      | "set-unit"
      | "set-field-profile"
      | "set-concept-source"
      | "set-formation-source"
      | "set-defensive-call-source";
  }
>;

export interface ApplyCommandOptions {
  /** Merge into the entry on top when the Coach is still in the same field. */
  readonly coalesce?: boolean;
  readonly label?: string;
}

export interface EditorStore {
  getSnapshot(this: void): EditorSnapshot;
  subscribe(this: void, listener: () => void): () => void;
  setPlayNameDraft(this: void, name: string): void;
  resetPlayNameDraft(this: void): void;
  commitPlayName(this: void): Promise<EditorCommitOutcome | undefined>;
  applyCommand(
    this: void,
    command: PlayFieldCommand,
    options?: ApplyCommandOptions,
  ): Promise<EditorCommitOutcome>;
  /**
   * Applies an edit built against the Play as it will be when the edit runs,
   * not as it was when the Coach's keystroke or gesture was handled. Saves
   * run one at a time, so a command built in the shell can be a save or two
   * out of date. A command carries whole entities, so an out-of-date one
   * puts back the field the edit before it had just changed. Every command
   * built from the Play comes through here, typed or gestured
   * (FindingGestureDuringSave); `build` gets the Play as it stands when its
   * turn runs.
   */
  applyEdit(
    this: void,
    build: (document: PlayDocument) => PlayCommand | undefined,
    options?: ApplyCommandOptions,
  ): Promise<EditorCommitOutcome | undefined>;
  /**
   * Gives the open Play a name Chalk chose, once the edit it is about has
   * landed (ADR 0105). The name joins that edit's undo step. `build` gets the
   * Play as it stands when the turn runs, and names nothing by returning
   * undefined. Nothing is named while the Coach is typing a name, has a Redo
   * to take, or has a save that failed.
   */
  nameByChalk(
    this: void,
    build: (document: PlayDocument) => string | undefined,
  ): Promise<EditorCommitOutcome | undefined>;
  commitDocument(
    this: void,
    document: PlayDocument,
  ): Promise<EditorCommitOutcome>;
  /**
   * Replaces the working document with a new identity. The Play that was
   * open is left where it is; the next save writes a new record. Demo
   * handoff uses this so opening a tour cannot rewrite the Coach's work
   * (parity-matrix B1).
   */
  adoptPlay(this: void, document: PlayDocument): Promise<EditorCommitOutcome>;
  /**
   * Shows a blank Play that is not written until the Coach puts something on
   * it — an empty book's first Play, so opening a book never leaves an
   * untitled Play behind in it (issue #166). Its first commit writes it.
   */
  showUnsavedPlay(this: void, document: PlayDocument): Promise<void>;
  /**
   * Switches to a Play already stored on this device. History and versions
   * come with it; the open Play is not rewritten.
   */
  openStoredPlay(
    this: void,
    input: {
      readonly document: PlayDocument;
      readonly documentHash: string;
      readonly undoHistory?: unknown;
      readonly versions?: readonly EditorVersionSummary[];
    },
  ): Promise<void>;
  /**
   * Shows a Play that sync already wrote, without another local mutation.
   * Used when the Coach takes the other device's branch of the open Play.
   * It waits its turn like every other change to the open Play. Shown under
   * a turn waiting on its hash, it would hand that turn the other device's
   * hash to expect, and the turn would write the Coach's old branch over
   * the Play he chose. If he has opened another Play by its turn, it shows
   * nothing: the Play sync wrote is stored, and opening it shows it.
   */
  revealPersistedPlay(
    this: void,
    document: PlayDocument,
    persistedHash: string,
  ): Promise<void>;
  retryLocalSave(this: void): Promise<EditorCommitOutcome | undefined>;
  undo(this: void): Promise<EditorUndoOutcome>;
  redo(this: void): Promise<EditorUndoOutcome>;
  createVersion(this: void, label: string): Promise<EditorVersionOutcome>;
  restoreVersion(this: void, revisionId: string): Promise<EditorVersionOutcome>;
  refreshVersions(this: void): Promise<readonly EditorVersionSummary[]>;
  endCoalescing(this: void): void;
  getUndoHistory(this: void): UndoHistory;
}

export interface CreateEditorStoreOptions {
  readonly initialDocument: PlayDocument;
  readonly initialDocumentHash: string;
  /**
   * Whether the initial document already sits in the repository. A blank
   * boot edits a Play that was never written, so its first commit must not
   * expect to find that hash on disk (issue #97).
   */
  readonly initialDocumentPersisted?: boolean;
  readonly persistence: EditorPersistence;
  /** A stored history that no longer parses is replaced with an empty one. */
  readonly initialUndoHistory?: unknown;
  readonly initialVersions?: readonly EditorVersionSummary[];
  readonly createMutationId?: () => string;
  readonly createUndoEntryId?: () => string;
  readonly createVersionId?: () => string;
  readonly monotonicNow?: () => number;
  readonly wallClockNow?: () => number;
  readonly saveBudgetMs?: number;
  readonly coalesceWindowMs?: number;
  /**
   * The name Chalk reads off the Play after an edit, or undefined to leave
   * the name as it is (ADR 0105). It is put on in the same save as the edit.
   */
  readonly nameAfterEdit?: (
    before: PlayDocument,
    after: PlayDocument,
  ) => string | undefined;
}

/**
 * Every edit settles the defense in the same step. When a unit call changes,
 * a zone left by a man it sends is refilled, and a man who filled one goes
 * back once it is his no longer (ADR 0075); the zone shell makes room for
 * what that moved. A man the Coach adjusts himself moves nobody else (ADR
 * 0093). Then man coverage (ADR 0060): a man call given, a receiver picked, a
 * set changed or a man dragged — whatever the edit, the defenders in man are
 * matched against the offense it leaves, and in Cover 0 lined up on their men
 * (ADR 0061). One undo takes the edit and what it moved back together. An
 * edit that changes no unit call and touches neither the offense nor a man
 * call comes back as it was. The offense's protection is settled last, against
 * the front where all of that left it (ADR 0115). A Play nobody has named takes
 * the name Chalk reads off it here too (ADR 0105).
 */
function withManCoverageSettled(
  before: PlayDocument,
  asked: PlayCommand,
  nameAfterEdit?: CreateEditorStoreOptions["nameAfterEdit"],
): { readonly command: PlayCommand; readonly settled: boolean } {
  const edited = applyPlayCommand(before, asked);
  const refilled = settleZoneShell(edited, settleRefills(before, edited));
  const covered = settleProtection(
    before,
    settleDefensiveCoaching(settleManCoverage(before, refilled)),
  );
  const name = nameAfterEdit?.(before, covered);
  const settling = diffPlayDocuments(
    edited,
    name === undefined ? covered : { ...covered, name, autoName: name },
  );
  if (settling.commands.length === 0) return { command: asked, settled: false };
  return {
    settled: true,
    command: {
      kind: "batch",
      label: describePlayCommand(asked),
      commands: [
        ...(asked.kind === "batch" ? asked.commands : [asked]),
        ...settling.commands,
      ],
    },
  };
}

function defaultMutationId(): string {
  return `mutation_${globalThis.crypto.randomUUID()}`;
}

/** The terse form the original shows at the end of its status bar. */
export function localSaveStatus(localSave: LocalSaveState): string {
  switch (localSave.phase) {
    case "saving":
      return "saving";
    case "saved":
      return "saved";
    case "error":
      return "save failed";
  }
}

export function localSaveMessage(localSave: LocalSaveState): string {
  switch (localSave.phase) {
    case "saving":
      return "Saving on this device…";
    case "saved":
      return "Saved on this device";
    case "error":
      return "Local save failed — retry";
  }
}

/**
 * The whole of a failed write, for the Coach who asks: what it means for
 * the play in front of him, what to do about it, and what the device said.
 * Nothing while the save is fine — the status already says so.
 */
export function localSaveDetail(localSave: LocalSaveState): string | undefined {
  if (localSave.phase !== "error") return undefined;
  return (
    "Chalk could not save this play on this device, so your latest edits " +
    "are only on this screen. Retry, and stay on the page until it says " +
    `Saved — a reload or a closed tab would lose them. ${localSave.reason}`
  );
}

export function createEditorStore({
  initialDocument,
  initialDocumentHash,
  initialDocumentPersisted = true,
  persistence,
  initialUndoHistory,
  initialVersions = [],
  createMutationId = defaultMutationId,
  createUndoEntryId = () => createStableId("undo"),
  createVersionId = () => createStableId("revision"),
  monotonicNow = performance.now.bind(performance),
  wallClockNow = Date.now,
  saveBudgetMs = LOCAL_SAVE_BUDGET_MS,
  coalesceWindowMs,
  nameAfterEdit,
}: CreateEditorStoreOptions): EditorStore {
  const document = playDocumentSchema.parse(initialDocument);
  if (!Number.isFinite(saveBudgetMs) || saveBudgetMs <= 0) {
    throw new RangeError("The local-save budget must be a positive number.");
  }

  /** The hash of the document the Coach is looking at, and the history head. */
  let documentHash = initialDocumentHash;
  let history = restoreUndoHistory(
    document.id,
    initialUndoHistory,
    wallClockNow(),
  );
  let persistedDocumentHash: string | undefined = initialDocumentPersisted
    ? initialDocumentHash
    : undefined;
  let latestSequence = 0;
  let saveTail: Promise<void> = Promise.resolve();
  /**
   * How the last save to finish ended, whether or not the status showed it.
   * A turn that turns out to write nothing shows it, since that save is
   * then the newest one that wrote.
   */
  let settledSave: LocalSaveState = {
    phase: "saved",
    documentHash: initialDocumentHash,
    budgetMs: saveBudgetMs,
  };

  const state = createStore<EditorSnapshot>(() => ({
    document,
    draftPlayName: document.name,
    localSave: settledSave,
    undo: undoAvailability(history, initialDocumentHash),
    versions: [...initialVersions],
  }));

  const publishUndo = (quarantineReason?: string): void => {
    state.setState((current) => ({
      ...current,
      undo: {
        ...undoAvailability(history, documentHash),
        ...(quarantineReason === undefined ? {} : { quarantineReason }),
      },
    }));
  };

  /**
   * Records how a save ended, and shows it unless the Coach asked for a
   * newer save since. Saves run in the order he asked for them, so the
   * newest one asked for is the last to finish.
   */
  const settleSave = (outcome: LocalSaveState, sequence: number): void => {
    settledSave = outcome;
    if (sequence !== latestSequence) return;
    state.setState((current) => ({ ...current, localSave: outcome }));
  };

  /** A Play shown as already stored: saved, whatever was showing before. */
  const showSettled = (outcome: LocalSaveState): void => {
    settledSave = outcome;
    state.setState((current) => ({ ...current, localSave: outcome }));
  };

  const persist = async (
    committedDocument: PlayDocument,
    { sequence, requestedAtMs }: PendingSave,
    committedHistory: UndoHistory | undefined,
  ): Promise<EditorCommitOutcome> => {
    try {
      const receipt = await persistence.commitPlay({
        play: committedDocument,
        ...(persistedDocumentHash === undefined
          ? {}
          : { expectedDocumentHash: persistedDocumentHash }),
        mutation: { id: createMutationId() },
        ...(committedHistory === undefined
          ? {}
          : { undoHistory: committedHistory }),
      });
      const durationMs = Math.max(0, monotonicNow() - requestedAtMs);
      const withinBudget = durationMs < saveBudgetMs;
      persistedDocumentHash = receipt.documentHash;
      settleSave(
        {
          phase: "saved",
          documentHash: receipt.documentHash,
          budgetMs: saveBudgetMs,
          savedAtMs: receipt.committedAtMs,
          durationMs,
          withinBudget,
        },
        sequence,
      );
      return {
        ok: true,
        documentHash: receipt.documentHash,
        committedAtMs: receipt.committedAtMs,
        durationMs,
        withinBudget,
      };
    } catch (error) {
      const durationMs = Math.max(0, monotonicNow() - requestedAtMs);
      const reason = describeFailure(error);
      // The status bar shows two words; the console keeps the whole story.
      console.error("Chalk could not save the Play on this device.", error);
      settleSave(
        {
          phase: "error",
          documentHash: persistedDocumentHash ?? documentHash,
          budgetMs: saveBudgetMs,
          durationMs,
          reason,
        },
        sequence,
      );
      return { ok: false, durationMs };
    }
  };

  /**
   * Every document change runs through one queue, so undo entries chain from
   * the hash of the document the previous entry produced.
   */
  const enqueue = <Result>(task: () => Promise<Result>): Promise<Result> => {
    const outcome = saveTail.then(task);
    saveTail = outcome.then(
      () => undefined,
      () => undefined,
    );
    return outcome;
  };

  /**
   * Queues a turn that may write the Play. It takes its save sequence now,
   * when the Coach asks, not when the turn runs: a sequence taken later
   * would outrank an edit he asked for after it, and that edit's failed
   * write would never reach the status.
   */
  const enqueueSave = <Result>(
    task: (save: PendingSave) => Promise<Result>,
  ): Promise<Result> => {
    const save: PendingSave = {
      sequence: ++latestSequence,
      requestedAtMs: monotonicNow(),
    };
    state.setState((current) => ({
      ...current,
      localSave: {
        phase: "saving",
        documentHash: current.localSave.documentHash,
        budgetMs: saveBudgetMs,
      },
    }));
    return enqueue(() => task(save));
  };

  const showDocument = (next: PlayDocument): void => {
    state.setState((current) => ({
      ...current,
      document: next,
      draftPlayName: next.name,
    }));
  };

  /**
   * Commands are built from the document as it stands when the queued turn
   * runs, so a restore diffs against the Play the Coach will actually see.
   */
  const runCommand = (
    build: (document: PlayDocument) => PlayCommand,
    options: ApplyCommandOptions = {},
  ): Promise<EditorCommitOutcome> =>
    enqueueSave(async (save) => {
      const before = state.getState().document;
      const { command, settled } = withManCoverageSettled(
        before,
        build(before),
        nameAfterEdit,
      );
      const { document: next, inverse } = applyPlayCommandWithInverse(
        before,
        command,
      );
      const beforeHash = documentHash;
      const afterHash = await canonicalSha256(next);
      // A keystroke that moved a defender as well is its own step: merging
      // it would keep the last keystroke's forward and the first one's
      // inverse, and the defender's move in between would never be undone.
      const coalesceKey =
        options.coalesce && !settled
          ? playCommandCoalesceKey(command)
          : undefined;

      history = recordUndoEntry(
        history,
        {
          id: createUndoEntryId(),
          createdAtMs: wallClockNow(),
          beforeHash,
          afterHash,
          forward: command,
          inverse,
          label: options.label ?? describePlayCommand(command),
          ...(coalesceKey === undefined ? {} : { coalesceKey }),
        },
        coalesceWindowMs === undefined ? {} : { coalesceWindowMs },
      );
      documentHash = afterHash;
      showDocument(next);
      publishUndo();
      return persist(next, save, history);
    });

  const applyCommand = (
    command: PlayFieldCommand,
    options: ApplyCommandOptions = {},
  ): Promise<EditorCommitOutcome> => runCommand(() => command, options);

  const applyEdit = (
    build: (document: PlayDocument) => PlayCommand | undefined,
    options: ApplyCommandOptions = {},
  ): Promise<EditorCommitOutcome | undefined> => {
    let asked = false;
    return runCommand((document) => {
      const command = build(document);
      asked = command !== undefined;
      // Nothing to do is expressed as a batch of nothing, which applies
      // cleanly and is thrown away below rather than reaching the history.
      return command ?? { kind: "batch", commands: [] };
    }, options).then((outcome) => (asked ? outcome : undefined));
  };

  const nameByChalk = (
    build: (document: PlayDocument) => string | undefined,
  ): Promise<EditorCommitOutcome | undefined> =>
    enqueueSave(async (save) => {
      const { document: before, draftPlayName } = state.getState();
      const joins =
        settledSave.phase === "saved" &&
        history.redo.length === 0 &&
        history.undo.at(-1)?.afterHash === documentHash &&
        draftPlayName === before.name;
      const name = joins ? build(before) : undefined;
      if (name === undefined || name === before.name) {
        // Nothing to write, so the status goes back to the save before it.
        settleSave(settledSave, save.sequence);
        return undefined;
      }
      const forward: PlayCommand = {
        kind: "set-play-name",
        name,
        autoName: name,
      };
      const { document: next, inverse } = applyPlayCommandWithInverse(
        before,
        forward,
      );
      const beforeHash = documentHash;
      const afterHash = await canonicalSha256(next);
      history = joinLastUndoEntry(
        history,
        { beforeHash, afterHash, forward, inverse },
        wallClockNow(),
      );
      documentHash = afterHash;
      showDocument(next);
      publishUndo();
      return persist(next, save, history);
    });

  const publishVersions = (
    versions: readonly EditorVersionSummary[],
  ): readonly EditorVersionSummary[] => {
    state.setState((current) => ({ ...current, versions }));
    return versions;
  };

  const refreshVersions = async (): Promise<
    readonly EditorVersionSummary[]
  > => {
    if (!persistence.listPlayVersions) return state.getState().versions;
    return publishVersions(
      await persistence.listPlayVersions(state.getState().document.id),
    );
  };

  const commitDocument = (
    nextDocument: PlayDocument,
  ): Promise<EditorCommitOutcome> => {
    const committedDocument = playDocumentSchema.parse(nextDocument);
    return enqueueSave(async (save) => {
      documentHash = await canonicalSha256(committedDocument);
      showDocument(committedDocument);
      publishUndo();
      return persist(committedDocument, save, history);
    });
  };

  const adoptPlay = (
    nextDocument: PlayDocument,
  ): Promise<EditorCommitOutcome> => {
    const adopted = playDocumentSchema.parse(nextDocument);
    return enqueueSave(async (save) => {
      if (adopted.id !== state.getState().document.id) {
        history = createUndoHistory(adopted.id, wallClockNow());
        persistedDocumentHash = undefined;
      }
      documentHash = await canonicalSha256(adopted);
      showDocument(adopted);
      publishUndo();
      state.setState((current) => ({ ...current, versions: [] }));
      return persist(adopted, save, history);
    });
  };

  const showUnsavedPlay = (nextDocument: PlayDocument): Promise<void> =>
    enqueue(async () => {
      const shown = playDocumentSchema.parse(nextDocument);
      history = createUndoHistory(shown.id, wallClockNow());
      documentHash = await canonicalSha256(shown);
      persistedDocumentHash = undefined;
      showDocument(shown);
      publishUndo();
      publishVersions([]);
      showSettled({ phase: "saved", documentHash, budgetMs: saveBudgetMs });
    });

  const openStoredPlay = (input: {
    readonly document: PlayDocument;
    readonly documentHash: string;
    readonly undoHistory?: unknown;
    readonly versions?: readonly EditorVersionSummary[];
  }): Promise<void> =>
    enqueue(() => {
      const opened = playDocumentSchema.parse(input.document);
      history = restoreUndoHistory(
        opened.id,
        input.undoHistory,
        wallClockNow(),
      );
      documentHash = input.documentHash;
      persistedDocumentHash = input.documentHash;
      showDocument(opened);
      publishUndo();
      publishVersions(input.versions ?? []);
      return Promise.resolve();
    });
  const revealPersistedPlay = (
    nextDocument: PlayDocument,
    persistedHash: string,
  ): Promise<void> => {
    const revealed = playDocumentSchema.parse(nextDocument);
    // It takes a save sequence so that the saves queued before it, on the
    // branch the Coach gave up, never reach the status.
    return enqueueSave((save) => {
      if (revealed.id !== state.getState().document.id) {
        settleSave(settledSave, save.sequence);
        return Promise.resolve();
      }
      documentHash = persistedHash;
      persistedDocumentHash = persistedHash;
      showDocument(revealed);
      publishUndo();
      settleSave(
        { phase: "saved", documentHash: persistedHash, budgetMs: saveBudgetMs },
        save.sequence,
      );
      return Promise.resolve();
    });
  };

  const stepHistory = (
    direction: "undo" | "redo",
  ): Promise<EditorUndoOutcome> =>
    enqueueSave(async (save) => {
      const current = state.getState().document;
      const nowMs = wallClockNow();
      const step = direction === "undo" ? undoStep : redoStep;
      const result = await step(history, current, documentHash, nowMs);
      if (result.status !== "applied") {
        // Nothing to write, so the status goes back to the save before it.
        settleSave(settledSave, save.sequence);
        if (result.status === "empty") return { status: "empty" };
        history = result.history;
        publishUndo(result.reason);
        return { status: "quarantined", reason: result.reason };
      }

      history = result.history;
      documentHash =
        direction === "undo" ? result.entry.beforeHash : result.entry.afterHash;
      showDocument(result.document);
      publishUndo();
      const commit = await persist(result.document, save, history);
      return { status: "applied", entry: result.entry, commit };
    });

  return {
    getSnapshot: state.getState,
    subscribe(listener) {
      return state.subscribe(listener);
    },
    setPlayNameDraft(name) {
      state.setState((current) => ({ ...current, draftPlayName: name }));
    },
    resetPlayNameDraft() {
      state.setState((current) => ({
        ...current,
        draftPlayName: current.document.name,
      }));
    },
    async commitPlayName() {
      const current = state.getState();
      if (!current.draftPlayName.trim()) {
        state.setState({
          ...current,
          draftPlayName: current.document.name,
        });
        return undefined;
      }
      if (current.draftPlayName === current.document.name) return undefined;
      return applyCommand({
        kind: "set-play-name",
        name: current.draftPlayName,
      });
    },
    applyCommand,
    applyEdit,
    nameByChalk,
    commitDocument,
    adoptPlay,
    showUnsavedPlay,
    openStoredPlay,
    revealPersistedPlay,
    retryLocalSave() {
      if (state.getState().localSave.phase !== "error") {
        return Promise.resolve(undefined);
      }
      return enqueueSave((save) =>
        persist(state.getState().document, save, history),
      );
    },
    undo: () => stepHistory("undo"),
    redo: () => stepHistory("redo"),
    async createVersion(label) {
      const named = label.trim();
      if (!named) return { status: "failed", reason: "Name this version." };
      if (!persistence.createNamedVersion) return { status: "unavailable" };
      // Queued so the version marks the Play after every pending save lands.
      return enqueue(async () => {
        try {
          const version = await persistence.createNamedVersion!({
            playId: state.getState().document.id,
            revisionId: createVersionId(),
            label: named,
          });
          publishVersions([version, ...state.getState().versions]);
          return { status: "created", version } as const;
        } catch (error) {
          console.error(
            "Chalk could not create a version on this device.",
            error,
          );
          return {
            status: "failed",
            reason: `Chalk could not create this version on this device. ${describeFailure(error)}`,
          } as const;
        }
      });
    },
    async restoreVersion(revisionId) {
      if (!persistence.loadVersionDocument) return { status: "unavailable" };
      let restored: PlayDocument | undefined;
      try {
        restored = await persistence.loadVersionDocument(revisionId);
      } catch (error) {
        console.error("Chalk could not read a version on this device.", error);
        return {
          status: "failed",
          reason: `Chalk could not read that version on this device. ${describeFailure(error)}`,
        };
      }
      if (!restored) {
        return {
          status: "failed",
          reason: "Chalk could not read that version on this device.",
        };
      }
      const target = restored;
      if (
        canonicalStringify(target) ===
        canonicalStringify(state.getState().document)
      ) {
        return { status: "unchanged" };
      }
      // A restore is an ordinary hash-bound edit, so the Coach can undo it.
      const commit = await runCommand(
        (current) => diffPlayDocuments(current, target, "Restore version"),
        { label: "Restore version" },
      );
      return { status: "restored", commit };
    },
    refreshVersions,
    endCoalescing() {
      // A gesture's last edits may still be waiting in the queue when the
      // pointer comes up, on a slow device most of all. The seal takes its
      // turn behind them, so they join the gesture's one undo step.
      void enqueue(() => {
        history = sealUndoCoalescing(history);
        return Promise.resolve();
      });
    },
    getUndoHistory: () => history,
  };
}
