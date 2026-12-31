import type {
  AuthSession,
  CloudRevision,
  PullPage,
  PushBatchRequest,
  PushBatchResult,
  ResolveConflictRequest,
  ResolveConflictResult,
} from "@chalk/contracts";

export type SyncStatus =
  | "local"
  | "syncing"
  | "synced"
  | "offline"
  | "conflict"
  | "signed-out"
  | "revoked";

export interface CloudReplica {
  pushBatch(request: PushBatchRequest): Promise<PushBatchResult>;
  pullAfter(cursor: string | null, limit: number): Promise<PullPage>;
  getRevision(revisionId: string): Promise<CloudRevision | null>;
  resolveConflict(
    request: ResolveConflictRequest,
  ): Promise<ResolveConflictResult>;
  readHead(): Promise<string>;
}

export interface IdentityPort {
  /** The OAuth client Google's sign-in button is made for. A build with no cloud has none. */
  readonly googleClientId?: string;
  getSession(): AuthSession;
  subscribe(listener: () => void): () => void;
  /** Signs this device in with the ID token Google's button gave the page. */
  signInWithGoogle(credential: string): Promise<void>;
  signOut(): Promise<void>;
}

export interface SyncHeadWatcher {
  subscribe(onAdvance: (cursor: string) => void): () => void;
}
