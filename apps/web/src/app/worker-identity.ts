import type { AuthSession, CoachIdentity } from "@chalk/contracts";
import {
  unlessBrowserRefuses,
  type ChalkLocalRepository,
} from "@chalk/local-db";
import { rememberCoachId, storedCoachId, type IdentityPort } from "@chalk/sync";

import {
  keepOpenedFor,
  openedFor,
  openNextFor,
  reloadIntoAccount,
} from "./device-accounts";

/**
 * Who this device was signed in as when the Worker last answered. The
 * session itself is a cookie script cannot read, so this is what an offline
 * device goes by. It stays out of IndexedDB because a backup copies that to
 * other devices.
 */
const KNOWN_COACH_KEY = "chalk.coach";

const UNREACHABLE =
  "Chalk could not reach the cloud. Check this device's connection, then try again.";

function asCoach(value: unknown): CoachIdentity | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { coachId, email } = value as Record<string, unknown>;
  if (typeof coachId !== "string" || coachId === "") return undefined;
  return { coachId, ...(typeof email === "string" ? { email } : {}) };
}

function knownCoach(): CoachIdentity | undefined {
  const text = unlessBrowserRefuses(
    () => localStorage.getItem(KNOWN_COACH_KEY),
    null,
  );
  if (text === null) return undefined;
  try {
    return asCoach(JSON.parse(text));
  } catch {
    return undefined;
  }
}

function rememberKnown(coach: CoachIdentity): void {
  unlessBrowserRefuses(
    () => localStorage.setItem(KNOWN_COACH_KEY, JSON.stringify(coach)),
    undefined,
  );
}

function post(path: string, body: unknown): Promise<Response> {
  return fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch((cause: unknown) => {
    throw new Error(UNREACHABLE, { cause });
  });
}

/**
 * The session Chalk's Worker keeps for this device (ADR 0101). Only the
 * Worker signs a Coach out: a 401, or its answer to `signOut`. A device that
 * cannot reach it stays as it was.
 *
 * A page is only ever signed in to the account its database is for (ADR
 * 0103). Signing in to another one reloads Chalk into that account's own.
 */
export class WorkerIdentity implements IdentityPort {
  #session: AuthSession;
  #answered = false;
  readonly #listeners = new Set<() => void>();

  constructor(
    readonly googleClientId: string,
    private readonly repository: ChalkLocalRepository,
  ) {
    const coach = knownCoach();
    const owner = openedFor();
    this.#session =
      coach && (owner ?? coach.coachId) === coach.coachId
        ? { status: "signed_in", identity: coach }
        : { status: "loading" };
  }

  /** Asks the Worker who is signed in, and again on coming back online if it could not say. */
  start(): void {
    void this.#ask();
    window.addEventListener("online", () => {
      if (!this.#answered) void this.#ask();
    });
  }

  getSession(): AuthSession {
    return this.#session;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  async signInWithGoogle(credential: string): Promise<void> {
    const existingCoachId = await this.#owner();
    const response = await post("/api/auth/google", {
      credential,
      ...(existingCoachId === undefined ? {} : { existingCoachId }),
    });
    const coach = response.ok ? asCoach(await response.json()) : undefined;
    if (!coach) throw new Error("Chalk could not sign you in. Try again.");
    if (existingCoachId !== undefined && existingCoachId !== coach.coachId) {
      if (await this.#openAs(coach, existingCoachId)) {
        // The page is on its way out, so the sign-in never looks finished here.
        return new Promise<never>(() => undefined);
      }
      await post("/api/auth/sign-out", {});
      throw new Error(
        "This browser would not keep a second account's Playbooks apart, so Chalk did not sign in.",
      );
    }
    this.#answered = true;
    await this.#claim(coach.coachId);
    this.#set({ status: "signed_in", identity: coach });
  }

  async signOut(): Promise<void> {
    const response = await post("/api/auth/sign-out", {});
    if (!response.ok) {
      throw new Error("Chalk could not sign this device out. Try again.");
    }
    this.#set({ status: "signed_out" });
  }

  /**
   * A call made under `asked` was answered 401. A session begun since then
   * is not the one that ended, so it stays.
   */
  sessionEnded(asked: AuthSession): void {
    if (this.#session === asked) this.#set({ status: "signed_out" });
  }

  /** The account this page's database is for, once one has signed in to it. */
  async #owner(): Promise<string | undefined> {
    return (await storedCoachId(this.repository)) ?? openedFor();
  }

  /** Files this page's database under this account. */
  async #claim(coachId: string): Promise<void> {
    await rememberCoachId(this.repository, coachId, Date.now());
    keepOpenedFor(coachId);
  }

  /** Reloads into this Coach's own database. False when the browser refuses. */
  async #openAs(coach: CoachIdentity, owner: string): Promise<boolean> {
    if (!openNextFor(coach.coachId, owner)) return false;
    rememberKnown(coach);
    // Said now, because the reload may not leave time for it, and the owner's
    // next session would open with a notice that this one was cut short.
    await this.repository.endSession();
    reloadIntoAccount();
    return true;
  }

  async #ask(): Promise<void> {
    const asked = this.#session;
    let answer: CoachIdentity | "signed_out" | undefined;
    try {
      const response = await fetch("/api/auth/session", {
        credentials: "same-origin",
      });
      if (response.status === 401) answer = "signed_out";
      else if (response.ok) answer = asCoach(await response.json());
    } catch {
      // Offline, or not the Worker's words: no answer.
    }
    if (answer !== undefined) this.#answered = true;
    if (this.#session !== asked) return;
    if (answer === "signed_out") {
      this.#set({ status: "signed_out" });
    } else if (answer !== undefined) {
      const owner = await this.#owner();
      if (this.#session !== asked) return;
      if (owner === undefined || owner === answer.coachId) {
        await this.#claim(answer.coachId);
        if (this.#session !== asked) return;
        const known = asked.status === "signed_in" ? asked.identity : undefined;
        if (known?.coachId !== answer.coachId || known.email !== answer.email) {
          this.#set({ status: "signed_in", identity: answer });
        }
      } else if (
        // A page that was signed in was open before the other account was, and
        // the Coach may be drawing on it. One that is just loading moves over.
        asked.status !== "loading" ||
        !(await this.#openAs(answer, owner))
      ) {
        this.#set({ status: "signed_out" });
      }
    } else if (asked.status === "loading") {
      this.#set({ status: "signed_out" });
    }
  }

  #set(session: AuthSession): void {
    const before = this.#session;
    this.#session = session;
    if (session.status === "signed_in") {
      rememberKnown(session.identity);
    } else if (
      // Another tab may have signed in to another account since. Its note stays.
      before.status !== "signed_in" ||
      knownCoach()?.coachId === before.identity.coachId
    ) {
      unlessBrowserRefuses(
        () => localStorage.removeItem(KNOWN_COACH_KEY),
        undefined,
      );
    }
    for (const listener of this.#listeners) listener();
  }
}
