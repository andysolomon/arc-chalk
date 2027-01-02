import { canonicalSha256, type PlayNameBrief } from "@chalk/domain";
import {
  createSyncOrchestrator,
  type CloudReplica,
  type IdentityPort,
  type SyncHeadWatcher,
  type SyncOrchestrator,
} from "@chalk/sync";
import { Context, Effect, Layer, SubscriptionRef } from "effect";

import type { ChalkRuntime } from "../app/editor-runtime";
import { startPlayNamer } from "../app/play-namer";

/** What one cloud hands sync: who is signed in, where Plays go, and news of the head. */
export interface CloudConnection {
  readonly identity: IdentityPort;
  readonly replica: CloudReplica;
  readonly headWatcher?: SyncHeadWatcher;
  /**
   * What a model calls the routes the Coach drew by hand, or null when it has
   * no name for them (ADR 0105). Absent on a device with no cloud.
   */
  readonly nameIdea?: (brief: PlayNameBrief) => Promise<string | null>;
}

/**
 * The cloud behind an Effect service: none, the specs' test cloud, or
 * Chalk's Worker. It starts the app's one sync orchestrator and hands it on
 * through a SubscriptionRef that atoms read. The orchestrator runs
 * unchanged; it is undefined until it has opened.
 */
export class CloudService extends Context.Service<
  CloudService,
  {
    readonly identity: IdentityPort;
    readonly sync: SubscriptionRef.SubscriptionRef<
      SyncOrchestrator | undefined
    >;
  }
>()("chalk/web/services/CloudService") {
  static readonly layer = (runtime: ChalkRuntime, cloud: CloudConnection) =>
    Layer.effect(
      CloudService,
      Effect.gen(function* () {
        const sync = yield* SubscriptionRef.make<SyncOrchestrator | undefined>(
          undefined,
        );
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            let halt: (() => void) | undefined;
            let cancelled = false;
            void createSyncOrchestrator({
              repository: runtime.repository,
              replica: cloud.replica,
              identity: cloud.identity,
              currentPlayId: () =>
                runtime.editorStore.getSnapshot().document.id,
              onOpenPlayChanged: (play) => {
                void canonicalSha256(play).then((hash) =>
                  runtime.editorStore.revealPersistedPlay(play, hash),
                );
              },
              onPlaybookChanged: () => runtime.notifyPlaybookChanged(),
              onKeptBoth: (playId, copyId) =>
                runtime.groupKeptPlays(playId, copyId),
              ...(cloud.headWatcher ? { headWatcher: cloud.headWatcher } : {}),
            }).then((orchestrator) => {
              if (cancelled) return;
              Effect.runSync(SubscriptionRef.set(sync, orchestrator));
              const stopOrchestrator = orchestrator.start();
              const unsubscribe = runtime.subscribeLocalEdit(() => {
                orchestrator.notifyLocalEdit();
              });
              const stopNaming = cloud.nameIdea
                ? startPlayNamer(runtime, orchestrator, cloud.nameIdea)
                : undefined;
              halt = () => {
                stopNaming?.();
                unsubscribe();
                stopOrchestrator();
              };
            });
            return () => {
              cancelled = true;
              halt?.();
            };
          }),
          (stop) => Effect.sync(stop),
        );
        return CloudService.of({ identity: cloud.identity, sync });
      }),
    );
}

/** Head news pushed in from outside the service, by whatever asks the Worker. */
export interface HeadChannel extends SyncHeadWatcher {
  readonly advance: (cursor: string) => void;
}

export function createHeadChannel(): HeadChannel {
  let onAdvance: (cursor: string) => void = () => undefined;
  return {
    advance: (cursor) => onAdvance(cursor),
    subscribe(listener) {
      onAdvance = listener;
      // An orchestrator that stops late leaves a newer one's listener alone.
      return () => {
        if (onAdvance === listener) onAdvance = () => undefined;
      };
    },
  };
}
