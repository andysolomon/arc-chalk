import type { CoachReplica } from "./coach-replica";

/** The Worker's bindings. `alchemy.run.ts` declares each one under this name. */
export interface Env {
  /** One Durable Object per Coach, named by his Coach id. */
  readonly COACH_REPLICA: DurableObjectNamespace<CoachReplica>;
  /** Coaches, the ways they sign in, and their signed-in devices. */
  readonly DB: D1Database;
  /** The web app's build. Absent when the Worker runs without it, as in tests. */
  readonly ASSETS?: Fetcher;
  /**
   * The OAuth client a Google token must be made for. It is public: the
   * sign-in button carries the same value. Without it no one can sign in.
   */
  readonly GOOGLE_CLIENT_ID?: string;
  /**
   * "on" lets a spec sign in at /api/auth/test with no Google account. The
   * stack never sets it, so a deployed Worker has no such address.
   */
  readonly CHALK_TEST_AUTH?: string;
}

/** An answer that is the caller's doing, with the status to send. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}
