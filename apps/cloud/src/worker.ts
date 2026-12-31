import { COACH_HEADER } from "@chalk/contracts";
import type { z } from "zod";

import { coachById, coachFor, type Identity } from "./coaches";
import { HttpError, type Env } from "./env";
import { googleIdentity } from "./google";
import { nameIdea } from "./play-names";
import {
  googleSignInBody,
  isSyncCallName,
  playNameBody,
  syncCalls,
  testSignInBody,
  type SyncCall,
} from "./requests";
import {
  clearedCookie,
  endEverySession,
  endSession,
  sessionOf,
  startSession,
} from "./sessions";

export { CoachReplica } from "./coach-replica";

/**
 * Chalk's cloud. A Coach signs in with Google once, and the Worker gives
 * his device a session cookie. Every call after that is a POST with a JSON
 * body and that cookie.
 *
 *   POST /api/auth/google            {credential, existingCoachId?} -> Coach
 *   GET  /api/auth/session           -> Coach, or 401
 *   POST /api/auth/sign-out          {} -> {}
 *   POST /api/auth/sign-out-everywhere {} -> {}
 *   POST /api/plays/name             PlayNameBody -> {idea: string | null}
 *   POST /api/sync/pushBatch         PushBatchRequest -> PushBatchResult
 *   POST /api/sync/pullAfter         {cursor, limit} -> PullPage
 *   POST /api/sync/getRevision       {revisionId} -> CloudRevision | null
 *   POST /api/sync/resolveConflict   ResolveConflictRequest -> ResolveConflictResult
 *   POST /api/sync/readHead          {} -> {cursor}
 *
 * A call for a name or for sync names the Coach its page is open for, and gets
 * 409 when the session is another Coach's.
 *
 * A POST must come from Chalk's own pages: its `Origin` is this Worker's
 * address. Any address outside /api/ is the web app's.
 */

/** Fifty revisions of 512 KiB fit, with room for their envelopes. */
const MAX_BODY_BYTES = 32 * 1024 * 1024;

const sent = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });

const json = (value: unknown, status = 200) =>
  sent(JSON.stringify(value ?? null), status);

async function readBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new HttpError(413, "Body too large");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, "Body too large");
  try {
    return text === "" ? {} : (JSON.parse(text) as unknown);
  } catch {
    throw new HttpError(400, "The body is not JSON.");
  }
}

function parsed<Schema extends z.ZodType>(
  schema: Schema,
  body: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new HttpError(400, "The body is not this call's shape.");
  }
  return result.data;
}

const withCookie = (response: Response, setCookie: string | undefined) => {
  if (setCookie !== undefined) response.headers.append("set-cookie", setCookie);
  return response;
};

/**
 * A browser sends `Origin` with every POST a page makes. One that is not
 * this Worker's own address came from another site, or from no page at all.
 */
function fromChalk(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    throw new HttpError(403, "Not from Chalk.");
  }
}

async function signIn(
  request: Request,
  env: Env,
  identity: Identity,
  existingCoachId: string | undefined,
): Promise<Response> {
  const nowMs = Date.now();
  const coach = await coachFor(env.DB, identity, existingCoachId, nowMs);
  const cookie = await startSession(env.DB, coach.coachId, request, nowMs);
  return withCookie(json(coach), cookie);
}

async function api(
  request: Request,
  env: Env,
  path: string,
): Promise<Response> {
  if (path === "/api/auth/session" && request.method === "GET") {
    const session = await sessionOf(env.DB, request, Date.now());
    const coach = await coachById(env.DB, session.coachId);
    if (coach === null) throw new HttpError(401, "Not authenticated");
    return withCookie(json(coach), session.renewedCookie);
  }
  if (request.method !== "POST") throw new HttpError(405, "Use POST.");
  fromChalk(request);

  if (path === "/api/auth/google") {
    const body = parsed(googleSignInBody, await readBody(request));
    const identity = await googleIdentity(body.credential, env);
    return signIn(request, env, identity, body.existingCoachId);
  }
  if (path === "/api/auth/test" && env.CHALK_TEST_AUTH === "on") {
    const body = parsed(testSignInBody, await readBody(request));
    const identity: Identity = {
      provider: "test",
      subject: body.subject,
      emailVerified: false,
    };
    return signIn(request, env, identity, body.existingCoachId);
  }
  if (path === "/api/auth/sign-out") {
    await endSession(env.DB, request);
    return withCookie(json({}), clearedCookie);
  }

  const session = await sessionOf(env.DB, request, Date.now());
  if (path === "/api/auth/sign-out-everywhere") {
    await endEverySession(env.DB, session.coachId);
    return withCookie(json({}), clearedCookie);
  }

  const openFor = request.headers.get(COACH_HEADER);
  if (openFor !== null && openFor !== session.coachId) {
    throw new HttpError(409, "Signed in to another account.");
  }

  if (path === "/api/plays/name") {
    const body = parsed(playNameBody, await readBody(request));
    const { success } = (await env.NAMING_LIMIT?.limit({
      key: session.coachId,
    })) ?? { success: true };
    if (!success) throw new HttpError(429, "Too many names at once.");
    return withCookie(
      json({ idea: await nameIdea(env.AI, body) }),
      session.renewedCookie,
    );
  }

  const body = await readBody(request);
  const name = /^\/api\/sync\/([A-Za-z]+)$/.exec(path)?.[1];
  if (name === undefined || !isSyncCallName(name)) {
    throw new HttpError(404, "No such call.");
  }
  const call = { name, body: parsed(syncCalls[name], body) } as SyncCall;
  const { coachId } = session;
  const replica = env.COACH_REPLICA.get(env.COACH_REPLICA.idFromName(coachId));
  const answer = await replica.sync(coachId, call);
  return withCookie(
    answer.ok ? sent(answer.json) : json({ error: answer.message }, 400),
    session.renewedCookie,
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/api/")) {
      return env.ASSETS
        ? env.ASSETS.fetch(request)
        : new Response("Not found", { status: 404 });
    }
    try {
      return await api(request, env, pathname);
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ error: error.message }, error.status);
      }
      console.error(error);
      return json({ error: "Chalk's cloud failed." }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
