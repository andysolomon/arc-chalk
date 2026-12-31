import { COACH_HEADER } from "@chalk/contracts";
import type { ChalkLocalRepository } from "@chalk/local-db";
import { UnauthenticatedError, type CloudReplica } from "@chalk/sync";

import {
  createHeadChannel,
  type CloudConnection,
} from "../services/cloud-service";
import { WorkerIdentity } from "./worker-identity";

/** How often a page on screen asks whether another device changed something. */
const HEAD_POLL_MS = 15_000;

/** What the Worker said went wrong, or the status when it said nothing. */
async function reason(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null;
  return typeof body?.error === "string"
    ? body.error
    : `Sync failed: ${response.status}`;
}

/** A POST to the Worker that serves this page, as the signed-in Coach. */
function workerCall(identity: WorkerIdentity) {
  return async <Result>(path: string, body: unknown): Promise<Result> => {
    const asked = identity.getSession();
    if (asked.status !== "signed_in") {
      throw new UnauthenticatedError("Not signed in.");
    }
    const response = await fetch(`/api/${path}`, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "content-type": "application/json",
        [COACH_HEADER]: asked.identity.coachId,
      },
      body: JSON.stringify(body),
    });
    // 409: another tab signed in to another account, so the browser's session
    // is no longer this page's.
    if (response.status === 401 || response.status === 409) {
      identity.sessionEnded(asked);
      throw new UnauthenticatedError("Not signed in.");
    }
    if (!response.ok) throw new Error(await reason(response));
    return (await response.json()) as Result;
  };
}

type WorkerCall = ReturnType<typeof workerCall>;

/** Sync's calls. */
function createWorkerReplica(post: WorkerCall): CloudReplica {
  const call: WorkerCall = (name, body) => post(`sync/${name}`, body);
  return {
    pushBatch: (request) => call("pushBatch", request),
    pullAfter: (cursor, limit) => call("pullAfter", { cursor, limit }),
    getRevision: (revisionId) => call("getRevision", { revisionId }),
    resolveConflict: (request) => call("resolveConflict", request),
    readHead: async () =>
      (await call<{ cursor: string }>("readHead", {})).cursor,
  };
}

/**
 * Asks for the cloud's head while the page is on screen, and at once when it
 * comes back on screen or online. Runs as long as the page does.
 */
function pollHead(
  identity: WorkerIdentity,
  readHead: () => Promise<string>,
  advance: (cursor: string) => void,
): void {
  let seen: string | undefined;
  let asking = false;
  const ask = async () => {
    if (
      asking ||
      !navigator.onLine ||
      document.visibilityState !== "visible" ||
      identity.getSession().status !== "signed_in"
    ) {
      return;
    }
    asking = true;
    try {
      const cursor = await readHead();
      if (cursor !== seen) {
        seen = cursor;
        advance(cursor);
      }
    } catch {
      // Sync may have failed on the same outage, so the next answer is news
      // even if the head has not moved.
      seen = undefined;
    } finally {
      asking = false;
    }
  };
  window.setInterval(() => void ask(), HEAD_POLL_MS);
  document.addEventListener("visibilitychange", () => void ask());
  window.addEventListener("online", () => void ask());
}

/** Chalk's own Worker, at the address that serves this page (ADRs 0100 and 0101). */
export function createWorkerCloud(
  googleClientId: string,
  repository: ChalkLocalRepository,
): CloudConnection {
  const identity = new WorkerIdentity(googleClientId, repository);
  const post = workerCall(identity);
  const replica = createWorkerReplica(post);
  const head = createHeadChannel();
  identity.start();
  pollHead(identity, () => replica.readHead(), head.advance);
  return {
    identity,
    replica,
    headWatcher: head,
    nameIdea: async (brief) =>
      (await post<{ idea: string | null }>("plays/name", brief)).idea,
  };
}
