import type { ChalkLocalRepository } from "@chalk/local-db";
import { UnavailableIdentity } from "@chalk/sync";

import type { CloudConnection } from "../services/cloud-service";
import { createSignedOutReplica } from "./signed-out-replica";
import { createTestCloud, testCloudAsked } from "./test-cloud";
import { createWorkerCloud } from "./worker-cloud";

/**
 * The specs' test cloud under `?cloud=` on the dev server, Chalk's Worker
 * when the build names a Google client to sign in with, and otherwise no
 * cloud: editing stays on this device. A production build folds the test
 * cloud away and drops its module.
 */
export function pickCloud(
  location: Pick<Location, "search">,
  repository: ChalkLocalRepository,
): CloudConnection {
  if (import.meta.env.DEV && testCloudAsked(location)) {
    return createTestCloud(location);
  }
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (googleClientId) return createWorkerCloud(googleClientId, repository);
  return {
    identity: new UnavailableIdentity(),
    replica: createSignedOutReplica(),
  };
}
