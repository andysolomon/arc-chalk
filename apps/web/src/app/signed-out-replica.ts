import { UnauthenticatedError, type CloudReplica } from "@chalk/sync";

export function createSignedOutReplica(): CloudReplica {
  const reject = (): Promise<never> =>
    Promise.reject(new UnauthenticatedError("Not signed in."));
  return {
    pushBatch: reject,
    pullAfter: reject,
    getRevision: reject,
    resolveConflict: reject,
    readHead: reject,
  };
}
