import type { Caller } from "./auth";
import { HttpError } from "./env";

export interface Coach {
  readonly coachId: string;
  readonly email?: string;
}

interface Row {
  readonly coach_id: string;
  readonly email: string | null;
}

const toCoach = (row: Row): Coach => ({
  coachId: row.coach_id,
  ...(row.email === null ? {} : { email: row.email }),
});

async function byToken(db: D1Database, caller: Caller): Promise<Row | null> {
  return db
    .prepare("SELECT coach_id, email FROM coaches WHERE token_identifier = ?")
    .bind(caller.tokenIdentifier)
    .first<Row>();
}

/** The Coach a signed-in caller is, or 401 when he has not been stored yet. */
export async function coachOf(db: D1Database, caller: Caller): Promise<Coach> {
  const row = await byToken(db, caller);
  if (row === null) throw new HttpError(401, "Coach not found");
  return toCoach(row);
}

/** The id Convex gave a Coach who brought none: his Clerk subject's letters. */
const idFromSubject = (subject: string) =>
  `coach_${subject.replace(/[^a-zA-Z0-9]/g, "").slice(0, 32)}`;

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `coach_${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Finds the caller's Coach, or files him on his first sign-in. A device that
 * remembers a Coach id asks to keep it, and gets it when no one holds it.
 * Otherwise the id comes from his Clerk subject. `coach_id` is the table's
 * key, so two sign-ins can never share one Coach: the one that loses an id
 * tries the next.
 */
export async function storeCoach(
  db: D1Database,
  caller: Caller,
  existingCoachId: string | undefined,
  nowMs: number,
): Promise<Coach> {
  const candidates = [
    ...(existingCoachId === undefined ? [] : [existingCoachId]),
    idFromSubject(caller.subject),
    randomId(),
  ];
  for (const coachId of candidates) {
    const known = await byToken(db, caller);
    if (known !== null) {
      await db
        .prepare(
          "UPDATE coaches SET last_seen_at_ms = ? WHERE token_identifier = ?",
        )
        .bind(nowMs, caller.tokenIdentifier)
        .run();
      return toCoach(known);
    }
    await db
      .prepare(
        "INSERT INTO coaches (coach_id, token_identifier, clerk_subject, email, created_at_ms, last_seen_at_ms) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      )
      .bind(
        coachId,
        caller.tokenIdentifier,
        caller.subject,
        caller.email ?? null,
        nowMs,
        nowMs,
      )
      .run();
  }
  return coachOf(db, caller);
}
