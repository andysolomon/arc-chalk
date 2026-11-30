import type { CloudReplica, IdentityPort } from "@chalk/sync";

import { BridgedIdentity, signedIn } from "./identity-bridge";

/**
 * A cloud for the end-to-end specs, on the dev server only: `?cloud=test`
 * signs a Coach in and sends each sync call to `/__test-cloud/<call>` as a
 * POST, where a spec answers it with `page.route`. A production build
 * never reaches it; see `CloudGate`.
 */
export function testCloudAsked(location: Pick<Location, "search">): boolean {
  return new URLSearchParams(location.search).get("cloud") === "test";
}

export function createTestCloud(): {
  readonly identity: IdentityPort;
  readonly replica: CloudReplica;
} {
  const call = async <Result>(name: string, body: unknown) => {
    const response = await fetch(`/__test-cloud/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`Sync failed: ${response.status}`);
    return (await response.json()) as Result;
  };
  return {
    identity: new BridgedIdentity(
      true,
      signedIn({ coachId: "coach_test", email: "coach@example.com" }),
    ),
    replica: {
      pushBatch: (request) => call("pushBatch", request),
      pullAfter: (cursor, limit) => call("pullAfter", { cursor, limit }),
      getRevision: (revisionId) => call("getRevision", { revisionId }),
      resolveConflict: (request) => call("resolveConflict", request),
      readHead: async () =>
        (await call<{ cursor: string }>("readHead", {})).cursor,
    },
  };
}
