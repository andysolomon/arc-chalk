import type { CoachReplica } from "./coach-replica";

/** The Worker's bindings. `alchemy.run.ts` declares each one under this name. */
export interface Env {
  /** One Durable Object per Coach, named by his Coach id. */
  readonly COACH_REPLICA: DurableObjectNamespace<CoachReplica>;
  /** The table of Coaches. */
  readonly DB: D1Database;
  /** The web app's build. Absent when the Worker runs without it, as in tests. */
  readonly ASSETS?: Fetcher;
  /** Clerk's issuer, such as https://verb-noun-00.clerk.accounts.dev. */
  readonly CLERK_JWT_ISSUER_DOMAIN?: string;
  /** An audience a Coach's token must name. Unset, no audience is asked for. */
  readonly CLERK_JWT_AUDIENCE?: string;
  /**
   * "on" lets a spec sign in as `Bearer test.<subject>` with no Clerk. The
   * stack never sets it, so a deployed Worker refuses such a token.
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
