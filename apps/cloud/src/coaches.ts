export interface Coach {
  readonly coachId: string;
  readonly email?: string;
  readonly name?: string;
}

/** Someone a provider vouches for. The provider and subject name him. */
export interface Identity {
  readonly provider: "google" | "test";
  readonly subject: string;
  readonly emailVerified: boolean;
  readonly email?: string;
  readonly name?: string;
}

interface Row {
  readonly coach_id: string;
  readonly email: string | null;
  readonly name: string | null;
}

const toCoach = (row: Row): Coach => ({
  coachId: row.coach_id,
  ...(row.email === null ? {} : { email: row.email }),
  ...(row.name === null ? {} : { name: row.name }),
});

/** The Coach with this id, or null. */
export async function coachById(
  db: D1Database,
  coachId: string,
): Promise<Coach | null> {
  const row = await db
    .prepare("SELECT coach_id, email, name FROM coaches WHERE coach_id = ?")
    .bind(coachId)
    .first<Row>();
  return row === null ? null : toCoach(row);
}

async function byIdentity(
  db: D1Database,
  identity: Identity,
): Promise<Row | null> {
  return db
    .prepare(
      "SELECT coaches.coach_id, coaches.email, coaches.name FROM identities JOIN coaches ON coaches.coach_id = identities.coach_id WHERE identities.provider = ? AND identities.subject = ?",
    )
    .bind(identity.provider, identity.subject)
    .first<Row>();
}

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `coach_${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The Coach an identity signs in as, filed on his first sign-in. A device
 * that remembers a Coach id asks to keep it, and gets it when no one holds
 * it. Otherwise the id is random.
 *
 * `coach_id` is the key of `coaches`, so two sign-ins never share a Coach:
 * the one that loses an id tries the next. The provider and subject are the
 * key of `identities`, so one account signing in twice at once files one
 * Coach: the sign-in that loses gives back the id it took and reads the
 * winner's.
 */
export async function coachFor(
  db: D1Database,
  identity: Identity,
  existingCoachId: string | undefined,
  nowMs: number,
): Promise<Coach> {
  const candidates = [
    ...(existingCoachId === undefined ? [] : [existingCoachId]),
    randomId(),
    randomId(),
  ];
  for (const coachId of candidates) {
    const known = await byIdentity(db, identity);
    if (known !== null) {
      await db
        .prepare(
          "UPDATE coaches SET last_seen_at_ms = ?, email = coalesce(?, email), name = coalesce(?, name) WHERE coach_id = ?",
        )
        .bind(
          nowMs,
          identity.email ?? null,
          identity.name ?? null,
          known.coach_id,
        )
        .run();
      return (await coachById(db, known.coach_id)) ?? toCoach(known);
    }
    const taken = await db
      .prepare(
        "INSERT INTO coaches (coach_id, email, name, created_at_ms, last_seen_at_ms) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      )
      .bind(
        coachId,
        identity.email ?? null,
        identity.name ?? null,
        nowMs,
        nowMs,
      )
      .run();
    if (taken.meta.changes !== 1) continue;
    const filed = await db
      .prepare(
        "INSERT INTO identities (provider, subject, coach_id, email, email_verified, created_at_ms) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      )
      .bind(
        identity.provider,
        identity.subject,
        coachId,
        identity.email ?? null,
        identity.emailVerified ? 1 : 0,
        nowMs,
      )
      .run();
    if (filed.meta.changes !== 1) {
      await db
        .prepare("DELETE FROM coaches WHERE coach_id = ?")
        .bind(coachId)
        .run();
    }
  }
  const row = await byIdentity(db, identity);
  if (row === null) throw new Error("A sign-in was given no Coach id.");
  return toCoach(row);
}
