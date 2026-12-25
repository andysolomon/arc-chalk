import { DurableObject } from "cloudflare:workers";
import {
  applyPullAfter,
  applyPushBatch,
  applyResolveConflict,
  readRevision,
  SyncProtocolError,
} from "@chalk/sync/engine";

import type { Env } from "./env";
import type { SyncCall } from "./requests";
import { SqlReplicaStore } from "./sql-store";

/**
 * What a sync call came to: the answer as JSON text, ready to send, or the
 * engine's own words for why it refused.
 */
export type SyncAnswer =
  | { readonly ok: true; readonly json: string }
  | { readonly ok: false; readonly message: string };

/**
 * One Coach's cloud copy. Cloudflare runs one request at a time in a
 * Durable Object, so two devices that push at once are served in turn and
 * the second sees what the first wrote. That is the guarantee the sync
 * engine had from a Convex mutation.
 */
export class CoachReplica extends DurableObject<Env> {
  readonly #store: SqlReplicaStore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#store = new SqlReplicaStore(ctx.storage.sql);
  }

  async sync(coachId: string, call: SyncCall): Promise<SyncAnswer> {
    this.#store.claim(coachId);
    try {
      const value = await this.#answer(coachId, call);
      return { ok: true, json: JSON.stringify(value ?? null) };
    } catch (error) {
      // The engine refused the call. Anything else is this Worker's fault
      // and goes up as an error.
      if (error instanceof SyncProtocolError) {
        return { ok: false, message: error.message };
      }
      throw error;
    }
  }

  #answer(coachId: string, call: SyncCall): Promise<unknown> {
    const store = this.#store;
    switch (call.name) {
      case "pushBatch":
        return this.#atOnce(() =>
          applyPushBatch(store, coachId, call.body, Date.now()),
        );
      case "resolveConflict":
        return this.#atOnce(() =>
          applyResolveConflict(store, coachId, call.body, Date.now()),
        );
      case "pullAfter":
        return applyPullAfter(
          store,
          coachId,
          call.body.cursor,
          call.body.limit,
        );
      case "getRevision":
        return readRevision(store, coachId, call.body.revisionId);
      case "readHead":
        return store.getHead(coachId).then((head) => ({ cursor: head.cursor }));
    }
  }

  /**
   * Runs a write so that all of it is stored or none of it. A batch the
   * engine refuses at its third mutation leaves no trace of the first two,
   * so the device can send the whole batch again.
   */
  #atOnce<Result>(write: () => Promise<Result>): Promise<Result> {
    return this.ctx.storage.transaction(write);
  }
}
