import type { IdentityPort, SyncOrchestrator, SyncSnapshot } from "@chalk/sync";
import { Effect } from "effect";
import { AsyncResult, Atom } from "effect/reactivity";

import type { AppLifecycle, Connectivity } from "../app/app-lifecycle";
import type { ChalkRuntime } from "../app/editor-runtime";
import { CloudService, type CloudConnection } from "../services/cloud-service";

function makeCloudAtoms(runtime: ChalkRuntime, cloud: CloudConnection) {
  const services = Atom.runtime(CloudService.layer(runtime, cloud));

  const service = services.atom(
    Effect.gen(function* () {
      return yield* CloudService;
    }),
  );

  /** Who is signed in, through the port the service hands sync. */
  const identity = Atom.make((get): IdentityPort => {
    const result = get(service);
    return AsyncResult.isSuccess(result)
      ? result.value.identity
      : cloud.identity;
  });

  const orchestrator = services.subscriptionRef(
    Effect.gen(function* () {
      return (yield* CloudService).sync;
    }),
  );

  /** The sync orchestrator, once the service has opened it. */
  const sync = Atom.make((get): SyncOrchestrator | undefined => {
    const result = get(orchestrator);
    return AsyncResult.isSuccess(result) ? result.value : undefined;
  });

  return { identity, sync };
}

export type CloudAtoms = ReturnType<typeof makeCloudAtoms>;

const byCloud = new WeakMap<
  ChalkRuntime,
  WeakMap<CloudConnection, CloudAtoms>
>();

/** The atoms over one cloud, built once for that runtime and cloud. */
export function cloudAtoms(
  runtime: ChalkRuntime,
  cloud: CloudConnection,
): CloudAtoms {
  let clouds = byCloud.get(runtime);
  if (!clouds) {
    clouds = new WeakMap();
    byCloud.set(runtime, clouds);
  }
  let atoms = clouds.get(cloud);
  if (!atoms) {
    atoms = makeCloudAtoms(runtime, cloud);
    clouds.set(cloud, atoms);
  }
  return atoms;
}

/** A snapshot from sync, and when the shell heard it. */
export interface HeardSync {
  readonly snapshot: SyncSnapshot;
  readonly heardAtMs: number;
}

const noSync = Atom.make<HeardSync | undefined>(undefined);
const alwaysOnline = Atom.make<Connectivity>("online");

const bySync = new WeakMap<SyncOrchestrator, Atom.Atom<HeardSync>>();
const byLifecycle = new WeakMap<AppLifecycle, Atom.Atom<Connectivity>>();

/**
 * Sync's snapshot as an atom. Each snapshot carries the time it arrived, so
 * a "synced" heard before the newest local save does not stand for it.
 */
export function syncAtom(
  sync: SyncOrchestrator | undefined,
): Atom.Atom<HeardSync | undefined> {
  if (!sync) return noSync;
  let atom = bySync.get(sync);
  if (!atom) {
    atom = Atom.make((get) => {
      const heard = (): HeardSync => ({
        snapshot: sync.getSnapshot(),
        heardAtMs: Date.now(),
      });
      get.addFinalizer(sync.subscribe(() => get.setSelf(heard())));
      return heard();
    });
    bySync.set(sync, atom);
  }
  return atom;
}

/** Whether the browser has a network, from the installed shell's lifecycle. */
export function connectivityAtom(
  lifecycle: AppLifecycle | undefined,
): Atom.Atom<Connectivity> {
  if (!lifecycle) return alwaysOnline;
  let atom = byLifecycle.get(lifecycle);
  if (!atom) {
    atom = Atom.make((get) => {
      get.addFinalizer(
        lifecycle.subscribe(() =>
          get.setSelf(lifecycle.getSnapshot().connectivity),
        ),
      );
      return lifecycle.getSnapshot().connectivity;
    });
    byLifecycle.set(lifecycle, atom);
  }
  return atom;
}

/** Where the open Play stands in the cloud, when the tab bar has news of it. */
export type CloudPhase = "offline" | "sync-failed" | "synced";

/**
 * "Offline" while the browser has no network. Online, a drain that threw
 * leaves sync "offline" with the error it caught: that is "Sync failed".
 * "Synced" holds only when sync said so after the newest save on this
 * device. Anything else (signed out, a drain under way, edits waiting) has
 * no word of its own, and the tab bar says "Saved".
 */
export function cloudPhase(
  heard: HeardSync | undefined,
  connectivity: Connectivity,
  savedAtMs: number | undefined,
): CloudPhase | undefined {
  if (connectivity === "offline") return "offline";
  if (!heard) return undefined;
  const { snapshot, heardAtMs } = heard;
  if (snapshot.status === "offline" && snapshot.lastError !== undefined) {
    return "sync-failed";
  }
  if (
    snapshot.status === "synced" &&
    (savedAtMs === undefined || heardAtMs >= savedAtMs)
  ) {
    return "synced";
  }
  return undefined;
}
