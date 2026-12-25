/* eslint-disable @typescript-eslint/require-await */
import type { AuthSession, CoachIdentity } from "@chalk/contracts";

import type { IdentityPort } from "./ports";

/**
 * Used in a build that names no Google client. Local editing stays available;
 * cloud operations stay gated.
 */
export class UnavailableIdentity implements IdentityPort {
  readonly configured = false;
  readonly #session: AuthSession = { status: "unavailable" };

  getSession(): AuthSession {
    return this.#session;
  }

  subscribe(): () => void {
    return () => undefined;
  }

  async signInWithGoogle(): Promise<void> {
    throw new Error("Cloud sign-in is not configured on this device.");
  }

  async signOut(): Promise<void> {
    return;
  }
}

export class MemoryIdentity implements IdentityPort {
  readonly configured = true;
  #session: AuthSession;
  readonly #listeners = new Set<() => void>();

  constructor(session: AuthSession = { status: "signed_out" }) {
    this.#session = session;
  }

  getSession(): AuthSession {
    return this.#session;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  signIn(identity: CoachIdentity): void {
    this.#session = { status: "signed_in", identity };
    this.#emit();
  }

  async signInWithGoogle(credential: string): Promise<void> {
    void credential;
  }

  async signOut(): Promise<void> {
    this.#session = { status: "signed_out" };
    this.#emit();
  }

  #emit(): void {
    for (const listener of this.#listeners) listener();
  }
}
