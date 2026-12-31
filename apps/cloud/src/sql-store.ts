import {
  formatSyncCursor,
  type CloudRevision,
  type EntityKind,
  type SyncChange,
} from "@chalk/contracts";
import type {
  CloudConflictRecord,
  CloudEntityRecord,
  CloudPlayHead,
  MutationReceipt,
  ReplicaStore,
} from "@chalk/sync/engine";

/**
 * One Coach's cloud copy in the SQLite of his Durable Object. The sync
 * engine decides what a record means, so each one is kept as the JSON the
 * engine handed over, under its kind and id. `changes` is the ordered list a
 * device pulls: `seq` is the head it was written at, and `n` keeps two
 * changes of one head in the order they were written.
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meta (
     key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS records (
     kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL,
     PRIMARY KEY (kind, id)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS changes (
     n INTEGER PRIMARY KEY AUTOINCREMENT, seq INTEGER NOT NULL,
     json TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS changes_by_seq ON changes (seq, n)`,
];

type Head = { seq: number; cursor: string };

export class SqlReplicaStore implements ReplicaStore {
  readonly #sql: SqlStorage;
  #coachId: string | undefined;

  constructor(sql: SqlStorage) {
    this.#sql = sql;
    for (const statement of SCHEMA) sql.exec(statement);
    this.#coachId = this.#meta("coach");
  }

  /**
   * A Durable Object is one Coach's and stays his. The first call files the
   * object under its Coach, and a call for anyone else is refused, so a
   * routing mistake cannot write one Coach's Plays into another's copy.
   */
  claim(coachId: string): void {
    if (this.#coachId === undefined) {
      this.#setMeta("coach", coachId);
      this.#coachId = coachId;
    }
    if (this.#coachId !== coachId) {
      throw new Error("This cloud copy belongs to another Coach.");
    }
  }

  #meta(key: string): string | undefined {
    const rows = this.#sql
      .exec<{ value: string }>("SELECT value FROM meta WHERE key = ?", key)
      .toArray();
    return rows[0]?.value;
  }

  #setMeta(key: string, value: string): void {
    this.#sql.exec(
      "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
      key,
      value,
    );
  }

  #get<Record>(coachId: string, kind: string, id: string): Record | null {
    this.claim(coachId);
    const rows = this.#sql
      .exec<{
        json: string;
      }>("SELECT json FROM records WHERE kind = ? AND id = ?", kind, id)
      .toArray();
    const row = rows[0];
    return row === undefined ? null : (JSON.parse(row.json) as Record);
  }

  #put(coachId: string, kind: string, id: string, record: unknown): void {
    this.claim(coachId);
    this.#sql.exec(
      "INSERT INTO records (kind, id, json) VALUES (?, ?, ?) ON CONFLICT (kind, id) DO UPDATE SET json = excluded.json",
      kind,
      id,
      JSON.stringify(record),
    );
  }

  #head(): Head {
    const seq = Number(this.#meta("head") ?? 0);
    return { seq, cursor: formatSyncCursor(seq) };
  }

  getReceipt(
    coachId: string,
    idempotencyKey: string,
  ): Promise<MutationReceipt | null> {
    return Promise.resolve(this.#get(coachId, "receipt", idempotencyKey));
  }

  putReceipt(receipt: MutationReceipt): Promise<void> {
    this.#put(receipt.coachId, "receipt", receipt.idempotencyKey, receipt);
    return Promise.resolve();
  }

  getPlay(coachId: string, playId: string): Promise<CloudPlayHead | null> {
    return Promise.resolve(this.#get(coachId, "play", playId));
  }

  putPlay(coachId: string, play: CloudPlayHead): Promise<void> {
    this.#put(coachId, "play", play.entityId, play);
    return Promise.resolve();
  }

  getEntity(
    coachId: string,
    kind: Exclude<EntityKind, "play">,
    entityId: string,
  ): Promise<CloudEntityRecord | null> {
    return Promise.resolve(this.#get(coachId, `entity:${kind}`, entityId));
  }

  putEntity(
    coachId: string,
    kind: Exclude<EntityKind, "play">,
    record: CloudEntityRecord,
  ): Promise<void> {
    this.#put(coachId, `entity:${kind}`, record.entityId, record);
    return Promise.resolve();
  }

  getRevision(
    coachId: string,
    revisionId: string,
  ): Promise<CloudRevision | null> {
    return Promise.resolve(this.#get(coachId, "revision", revisionId));
  }

  putRevision(coachId: string, revision: CloudRevision): Promise<void> {
    this.#put(coachId, "revision", revision.revisionId, revision);
    return Promise.resolve();
  }

  getConflict(
    coachId: string,
    conflictId: string,
  ): Promise<CloudConflictRecord | null> {
    return Promise.resolve(this.#get(coachId, "conflict", conflictId));
  }

  putConflict(coachId: string, conflict: CloudConflictRecord): Promise<void> {
    this.#put(coachId, "conflict", conflict.conflictId, conflict);
    return Promise.resolve();
  }

  advanceHead(coachId: string, nowMs: number): Promise<Head> {
    this.claim(coachId);
    const seq = this.#head().seq + 1;
    this.#setMeta("head", String(seq));
    this.#setMeta("headUpdatedAtMs", String(nowMs));
    return Promise.resolve({ seq, cursor: formatSyncCursor(seq) });
  }

  getHead(coachId: string): Promise<Head> {
    this.claim(coachId);
    return Promise.resolve(this.#head());
  }

  appendChange(coachId: string, change: SyncChange): Promise<void> {
    this.claim(coachId);
    this.#sql.exec(
      "INSERT INTO changes (seq, json) VALUES (?, ?)",
      change.seq,
      JSON.stringify(change),
    );
    return Promise.resolve();
  }

  listChangesAfter(
    coachId: string,
    afterSeq: number,
    limit: number,
  ): Promise<readonly SyncChange[]> {
    this.claim(coachId);
    const rows = this.#sql
      .exec<{
        json: string;
      }>(
        "SELECT json FROM changes WHERE seq > ? ORDER BY seq, n LIMIT ?",
        afterSeq,
        limit,
      )
      .toArray();
    return Promise.resolve(
      rows.map((row) => JSON.parse(row.json) as SyncChange),
    );
  }
}
