import type { CloudReplica, IdentityPort } from "@chalk/sync";

import { BridgedIdentity, signedIn } from "./identity-bridge";

/**
 * A cloud for the end-to-end specs, on the dev server only: `?cloud=test`
 * signs a Coach in and sends each sync call to `/__test-cloud/<call>` as a
 * POST, where a spec answers it with `page.route`. `?cloud=signed-out`
 * starts signed out and sends the emailed code's two calls there too, as
 * `sendEmailCode` and `verifyEmailCode`. A production build never reaches
 * it; see `pickCloud` in `cloud-connection.ts`.
 */
export function testCloudAsked(location: Pick<Location, "search">): boolean {
  const cloud = new URLSearchParams(location.search).get("cloud");
  return cloud === "test" || cloud === "signed-out";
}

export function createTestCloud(location: Pick<Location, "search">): {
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
  const coach = signedIn({ coachId: "coach_test", email: "coach@example.com" });
  const signedOut =
    new URLSearchParams(location.search).get("cloud") === "signed-out";
  const identity = new BridgedIdentity(
    true,
    signedOut ? { status: "signed_out" } : coach,
  );
  // A refused code answers with the words Clerk would give, as text.
  const auth = async (name: string, body: unknown) => {
    const response = await fetch(`/__test-cloud/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(await response.text());
  };
  identity.sendEmailCodeImpl = (email) => auth("sendEmailCode", { email });
  identity.verifyEmailCodeImpl = async (code) => {
    await auth("verifyEmailCode", { code });
    identity.setSession(coach);
  };
  return {
    identity,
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
