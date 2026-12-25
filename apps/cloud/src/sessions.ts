import { HttpError } from "./env";

/**
 * A signed-in device holds a cookie with 32 random bytes in it. The table
 * keeps only the SHA-256 of that value, so a copy of the table signs no one
 * in. `__Host-` makes a browser accept the cookie only over https, for this
 * exact address, and send it nowhere else. `HttpOnly` keeps it from script.
 */
export const SESSION_COOKIE = "__Host-chalk_session";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A device stays signed in this long after it last renewed. */
export const SESSION_LIFETIME_MS = 30 * DAY_MS;

export interface Session {
  readonly coachId: string;
  /** The `Set-Cookie` to answer with when the session was just renewed. */
  readonly renewedCookie?: string;
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

async function hashOf(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

const cookie = (token: string, maxAgeSeconds: number) =>
  `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=Lax`;

/** The `Set-Cookie` that makes a browser forget its session. */
export const clearedCookie = cookie("", 0);

function tokenOf(request: Request): string | undefined {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === SESSION_COOKIE && /^[A-Za-z0-9_-]{43}$/.test(value ?? "")) {
      return value;
    }
  }
  return undefined;
}

/** Signs a device in as a Coach and returns the cookie to give it. */
export async function startSession(
  db: D1Database,
  coachId: string,
  request: Request,
  nowMs: number,
): Promise<string> {
  const token = newToken();
  await db
    .prepare(
      "INSERT INTO sessions (id_hash, coach_id, created_at_ms, expires_at_ms, last_seen_at_ms, user_agent) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(
      await hashOf(token),
      coachId,
      nowMs,
      nowMs + SESSION_LIFETIME_MS,
      nowMs,
      request.headers.get("user-agent")?.slice(0, 300) ?? null,
    )
    .run();
  return cookie(token, SESSION_LIFETIME_MS / 1000);
}

/**
 * The Coach this request's device is signed in as, or 401. A session with
 * less than half its life left is renewed, so a Coach who opens Chalk at
 * least every two weeks is never signed out.
 */
export async function sessionOf(
  db: D1Database,
  request: Request,
  nowMs: number,
): Promise<Session> {
  const token = tokenOf(request);
  if (token === undefined) throw new HttpError(401, "Not authenticated");
  const idHash = await hashOf(token);
  const row = await db
    .prepare("SELECT coach_id, expires_at_ms FROM sessions WHERE id_hash = ?")
    .bind(idHash)
    .first<{ coach_id: string; expires_at_ms: number }>();
  if (row === null) throw new HttpError(401, "Not authenticated");
  if (row.expires_at_ms <= nowMs) {
    await db
      .prepare("DELETE FROM sessions WHERE id_hash = ?")
      .bind(idHash)
      .run();
    throw new HttpError(401, "Not authenticated");
  }
  if (row.expires_at_ms - nowMs >= SESSION_LIFETIME_MS / 2) {
    return { coachId: row.coach_id };
  }
  await db
    .prepare(
      "UPDATE sessions SET expires_at_ms = ?, last_seen_at_ms = ? WHERE id_hash = ?",
    )
    .bind(nowMs + SESSION_LIFETIME_MS, nowMs, idHash)
    .run();
  return {
    coachId: row.coach_id,
    renewedCookie: cookie(token, SESSION_LIFETIME_MS / 1000),
  };
}

/** Signs this request's device out. A device that is not signed in is left so. */
export async function endSession(
  db: D1Database,
  request: Request,
): Promise<void> {
  const token = tokenOf(request);
  if (token === undefined) return;
  await db
    .prepare("DELETE FROM sessions WHERE id_hash = ?")
    .bind(await hashOf(token))
    .run();
}

/** Signs every one of a Coach's devices out. */
export async function endEverySession(
  db: D1Database,
  coachId: string,
): Promise<void> {
  await db
    .prepare("DELETE FROM sessions WHERE coach_id = ?")
    .bind(coachId)
    .run();
}
