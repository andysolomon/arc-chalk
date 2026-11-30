import type { EditorStore } from "@chalk/editor";
import type { PlayCommand, PlayDocument } from "@chalk/domain";
import { Effect } from "effect";
import { AsyncResult, Atom } from "effect/reactivity";

import { EditorStoreService } from "../services/editor-store-service";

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
   * as an updater.
   */
  const applyEdit = runtime.fn(
    ({
      build,
    }: {
      build: (document: PlayDocument) => PlayCommand | undefined;
    }) =>
      Effect.gen(function* () {
        return yield* (yield* EditorStoreService).applyEdit(build);
      }),
  );

  return {
    runtime,
    snapshot,
    document,
    players,
    playName,
    playUnit,
    localSave,
    applyEdit,
  };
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
