import type { CloudConnection, HeadChannel } from "../services/cloud-service";
import { createHeadChannel } from "../services/cloud-service";
import { clerkIsConfigured } from "./cloud-env";
import { convexClient } from "./convex-client";
import { createConvexReplica } from "./convex-replica";
import { BridgedIdentity } from "./identity-bridge";
import { createSignedOutReplica } from "./signed-out-replica";
import { createTestCloud, testCloudAsked } from "./test-cloud";

/** The app's cloud, and for Clerk, the parts its React bridge fills in. */
export interface PickedCloud extends CloudConnection {
  readonly clerk?: {
    readonly identity: BridgedIdentity;
    readonly head: HeadChannel;
  };
}

/**
 * The specs' test cloud under `?cloud=` on the dev server, Clerk and Convex
 * when both keys are set, and otherwise no cloud: editing stays on this
 * device. A production build folds the test cloud away and drops its module.
 */
export function pickCloud(location: Pick<Location, "search">): PickedCloud {
  if (import.meta.env.DEV && testCloudAsked(location)) {
    return createTestCloud(location);
  }
  if (clerkIsConfigured() && convexClient) {
    const identity = new BridgedIdentity(true, { status: "loading" });
    const head = createHeadChannel();
    return {
      identity,
      replica: createConvexReplica(convexClient),
      headWatcher: head,
      clerk: { identity, head },
    };
  }
  return {
    identity: new BridgedIdentity(false, { status: "unavailable" }),
    replica: createSignedOutReplica(),
  };
}
