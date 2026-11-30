import type {
  ApplyCommandOptions,
  EditorCommitOutcome,
  EditorSnapshot,
  EditorStore,
} from "@chalk/editor";
import type { PlayCommand, PlayDocument } from "@chalk/domain";
import { Context, Data, Effect, Layer, SubscriptionRef } from "effect";

/** A write the store took but could not save on this device. */
export class SaveFailed extends Data.TaggedError("SaveFailed")<{
  readonly durationMs: number;
}> {}

/**
 * Hears the store's own promise for an edit as soon as the edit is queued.
 * A caller that needs the outcome keeps it even if a newer edit interrupts
 * the effect that queued this one.
 */
export type QueuedEdit = (
  outcome: Promise<EditorCommitOutcome | undefined>,
) => void;

/**
 * Today's editor store behind an Effect service. The store, and the save
 * queue inside it, run unchanged: this only mirrors its snapshot into a
 * SubscriptionRef that atoms read, and hands its edits a typed error.
 */
export class EditorStoreService extends Context.Service<
  EditorStoreService,
  {
    readonly snapshot: SubscriptionRef.SubscriptionRef<EditorSnapshot>;
    readonly applyEdit: (
      build: (document: PlayDocument) => PlayCommand | undefined,
      options?: ApplyCommandOptions,
      queued?: QueuedEdit,
    ) => Effect.Effect<EditorCommitOutcome | undefined, SaveFailed>;
  }
>()("chalk/web/services/EditorStoreService") {
  static readonly layer = (store: EditorStore) =>
    Layer.effect(
      EditorStoreService,
      Effect.gen(function* () {
        const snapshot = yield* SubscriptionRef.make(store.getSnapshot());
        // The store notifies on every setState. The ref takes the new
        // snapshot as it is; atoms that read a part of it compare that part
        // with Object.is, so a save-state change leaves the Play's readers
        // alone.
        yield* Effect.acquireRelease(
          Effect.sync(() =>
            store.subscribe(() => {
              Effect.runSync(
                SubscriptionRef.set(snapshot, store.getSnapshot()),
              );
            }),
          ),
          (unsubscribe) => Effect.sync(unsubscribe),
        );
        const applyEdit = Effect.fn("EditorStoreService.applyEdit")(function* (
          build: (document: PlayDocument) => PlayCommand | undefined,
          options?: ApplyCommandOptions,
          queued?: QueuedEdit,
        ) {
          const outcome = yield* Effect.promise(() => {
            const pending = store.applyEdit(build, options);
            queued?.(pending);
            return pending;
          });
          if (outcome && !outcome.ok) {
            return yield* new SaveFailed({ durationMs: outcome.durationMs });
          }
          return outcome;
        });
        return EditorStoreService.of({ snapshot, applyEdit });
      }),
    );
}
