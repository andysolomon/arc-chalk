import { z } from "zod";

/**
 * The shape of each sync call's body. The engine checks what a call means.
 * These only refuse a body that is not the call's shape, as Convex's
 * argument validators did.
 */
const mutation = z.strictObject({
  idempotencyKey: z.string().min(1).max(200),
  entityKind: z.enum(["play", "playbook", "concept", "formation"]),
  entityId: z.string().min(1).max(200),
  operation: z.enum(["put", "delete"]),
  baseRevisionId: z.string().max(200).optional(),
  payloadJson: z.string().optional(),
  payloadHash: z.string().max(200),
  clientCreatedAtMs: z.number(),
  schemaVersion: z.number(),
});

export const syncCalls = {
  pushBatch: z.strictObject({
    mutations: z.array(mutation),
    deviceId: z.string().min(1).max(200),
    deviceLabel: z.string().max(200).optional(),
  }),
  pullAfter: z.strictObject({
    cursor: z.string().max(200).nullable(),
    limit: z.number(),
  }),
  getRevision: z.strictObject({ revisionId: z.string().min(1).max(200) }),
  resolveConflict: z.strictObject({
    conflictId: z.string().min(1).max(200),
    resolution: z.enum(["local", "remote", "keep-both", "combine"]),
    chosenRevisionId: z.string().max(200).optional(),
    combinedPayloadJson: z.string().optional(),
    combinedPayloadHash: z.string().max(200).optional(),
    forkedPlayId: z.string().max(200).optional(),
    deviceId: z.string().min(1).max(200),
  }),
  readHead: z.strictObject({}),
} as const;

export type SyncCallName = keyof typeof syncCalls;

export type SyncCall = {
  [Name in SyncCallName]: {
    readonly name: Name;
    readonly body: z.infer<(typeof syncCalls)[Name]>;
  };
}[SyncCallName];

export function isSyncCallName(name: string): name is SyncCallName {
  return Object.hasOwn(syncCalls, name);
}

/** What a Coach's device tells the model about a Play (ADR 0105). */
export const playNameBody = z.strictObject({
  unit: z.string().min(1).max(20),
  look: z.string().min(1).max(80).optional(),
  jobs: z.array(z.string().min(1).max(80)).min(1).max(16),
});

export type PlayNameBody = z.infer<typeof playNameBody>;

const existingCoachId = z
  .string()
  .regex(/^coach_[A-Za-z0-9_]{1,64}$/)
  .optional();

/** A sign-in with the ID token Google's button gave the browser. */
export const googleSignInBody = z.strictObject({
  credential: z.string().min(1).max(8192),
  existingCoachId,
});

/** A spec's sign-in. The Worker has this address only when started for tests. */
export const testSignInBody = z.strictObject({
  subject: z.string().regex(/^[A-Za-z0-9_]{1,64}$/),
  existingCoachId,
});
