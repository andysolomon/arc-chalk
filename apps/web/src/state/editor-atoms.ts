import type { ApplyCommandOptions, EditorStore } from "@chalk/editor";
import type { PlayCommand, PlayDocument } from "@chalk/domain";
import { Cause, Effect, Option } from "effect";
import { AsyncResult, Atom } from "effect/reactivity";

import {
  EditorStoreService,
  type QueuedEdit,
  SaveFailed,
} from "../services/editor-store-service";

/** Where the open Play stands on this device, as the tab bar says it. */
export type SavePhase = "saving" | "saved" | "error";

function makeEditorAtoms(store: EditorStore) {
  const runtime = Atom.runtime(EditorStoreService.layer(store));

  /** The store's whole snapshot, mirrored through the service's ref. */
  const snapshot = runtime.subscriptionRef(
    Effect.gen(function* () {
      return (yield* EditorStoreService).snapshot;
    }),
  );

  /**
   * The open Play. It changes only when the store shows a new document, so
   * a save going from "saving" to "saved" does not reach its readers.
   */
  const document = Atom.make((get): PlayDocument | undefined => {
    const result = get(snapshot);
    return AsyncResult.isSuccess(result) ? result.value.document : undefined;
  });

  const players = Atom.make((get) => get(document)?.players ?? []);

  /** The open Play's name and side, for its tab. */
  const playName = Atom.make((get) => get(document)?.name);
  const playUnit = Atom.make((get) => get(document)?.unit);

  /** Whether the open Play is stored on this device: saving, saved or failed. */
  const localSave = Atom.make((get) => {
    const result = get(snapshot);
    return AsyncResult.isSuccess(result) ? result.value.localSave : undefined;
  });

  /**
   * One edit, run through the store's save queue when a gesture ends. The
   * builder travels in an object: a setter given a bare function calls it
   * as an updater. A newer edit interrupts this one's effect, so the result
   * is always the newest edit's, the way the store's status is; `queued`
   * hands a caller its own edit's outcome all the same.
   */
  const applyEdit = runtime.fn(
    ({
      build,
      options,
      queued,
    }: {
      build: (document: PlayDocument) => PlayCommand | undefined;
      options?: ApplyCommandOptions;
      queued?: QueuedEdit;
    }) =>
      Effect.gen(function* () {
        return yield* (yield* EditorStoreService).applyEdit(
          build,
          options,
          queued,
        );
      }),
  );

  /**
   * The save state the tab bar shows. The newest edit from the new shell
   * that fails says "save failed" through its typed error until a later
   * save is stored. Writes that do not come through `applyEdit`, such as
   * undo or a retry, report through the store's own status.
   */
  const savePhase = Atom.make((get): SavePhase | undefined => {
    const local = get(localSave);
    if (!local) return undefined;
    if (local.phase !== "saved" && editFailed(get(applyEdit))) return "error";
    return local.phase;
  });

  return {
    runtime,
    snapshot,
    document,
    players,
    playName,
    playUnit,
    localSave,
    applyEdit,
    savePhase,
  };
}

/** Whether an edit's result is the store refusing to save it. */
export function editFailed(result: AsyncResult.AsyncResult<unknown, unknown>) {
  return (
    AsyncResult.isFailure(result) &&
    Option.exists(
      Cause.findErrorOption(result.cause),
      (error) => error instanceof SaveFailed,
    )
  );
}

export type EditorAtoms = ReturnType<typeof makeEditorAtoms>;

const byStore = new WeakMap<EditorStore, EditorAtoms>();

/** The atoms over one editor store, built once for that store. */
export function editorAtoms(store: EditorStore): EditorAtoms {
  let atoms = byStore.get(store);
  if (!atoms) {
    atoms = makeEditorAtoms(store);
    byStore.set(store, atoms);
  }
  return atoms;
}
