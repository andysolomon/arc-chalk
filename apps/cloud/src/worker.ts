import type { z } from "zod";

import { authenticate } from "./auth";
import { coachOf, storeCoach } from "./coaches";
import { HttpError, type Env } from "./env";
import {
  isSyncCallName,
  storeCoachBody,
  syncCalls,
  type SyncCall,
} from "./requests";

export { CoachReplica } from "./coach-replica";

/**
 * Chalk's cloud. Every call is a POST with a JSON body and a Coach's Clerk
 * token as "Authorization: Bearer <token>".
 *
 *   POST /api/coach                  {existingCoachId?} -> {coachId, email?}
 *   POST /api/sync/pushBatch         PushBatchRequest -> PushBatchResult
 *   POST /api/sync/pullAfter         {cursor, limit} -> PullPage
 *   POST /api/sync/getRevision       {revisionId} -> CloudRevision | null
 *   POST /api/sync/resolveConflict   ResolveConflictRequest -> ResolveConflictResult
 *   POST /api/sync/readHead          {} -> {cursor}
 *
 * Any other address is the web app's.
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

async function api(
  request: Request,
  env: Env,
  path: string,
): Promise<Response> {
  if (request.method !== "POST") throw new HttpError(405, "Use POST.");
  const caller = await authenticate(request, env);
  const body = await readBody(request);

  if (path === "/api/coach") {
    const { existingCoachId } = parsed(storeCoachBody, body);
    return json(await storeCoach(env.DB, caller, existingCoachId, Date.now()));
  }

  const name = /^\/api\/sync\/([A-Za-z]+)$/.exec(path)?.[1];
  if (name === undefined || !isSyncCallName(name)) {
    throw new HttpError(404, "No such call.");
  }
  const call = { name, body: parsed(syncCalls[name], body) } as SyncCall;
  const { coachId } = await coachOf(env.DB, caller);
  const replica = env.COACH_REPLICA.get(env.COACH_REPLICA.idFromName(coachId));
  const answer = await replica.sync(coachId, call);
  return answer.ok ? sent(answer.json) : json({ error: answer.message }, 400);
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
