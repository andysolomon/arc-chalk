import { MemoryIdentity } from "@chalk/sync";

import type { CloudConnection } from "../services/cloud-service";

/**
 * A cloud for the end-to-end specs, on the dev server only: `?cloud=test`
 * signs a Coach in and sends each sync call to `/__test-cloud/<call>` as a
 * POST, where a spec answers it with `page.route`. `?cloud=signed-out`
 * starts signed out and sends the credential from Google's button there too,
 * as `signInWithGoogle`. A production build never reaches it; see
 * `pickCloud` in `cloud-connection.ts`.
 */
export function testCloudAsked(location: Pick<Location, "search">): boolean {
  const cloud = new URLSearchParams(location.search).get("cloud");
  return cloud === "test" || cloud === "signed-out";
}

const COACH = { coachId: "coach_test", email: "coach@example.com" };

async function call<Result>(name: string, body: unknown): Promise<Result> {
  const response = await fetch(`/__test-cloud/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Sync failed: ${response.status}`);
  return (await response.json()) as Result;
}

class TestIdentity extends MemoryIdentity {
  readonly googleClientId = "chalk-test.apps.googleusercontent.com";

  override async signInWithGoogle(credential: string): Promise<void> {
    try {
      await call("signInWithGoogle", { credential });
    } catch {
      throw new Error("Chalk could not sign you in. Try again.");
    }
    this.signIn(COACH);
  }
}

export function createTestCloud(
  location: Pick<Location, "search">,
): CloudConnection {
  const signedOut =
    new URLSearchParams(location.search).get("cloud") === "signed-out";
  const identity = new TestIdentity();
  if (!signedOut) identity.signIn(COACH);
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
