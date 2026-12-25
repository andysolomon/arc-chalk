---
status: accepted
amends: 0099-chalk-moves-to-cloudflare
amended_by: 0101-coaches-sign-in-with-google
---

# A Coach's cloud copy is a Durable Object (amends ADR 0099)

ADR 0099 moves sync from Convex to Cloudflare as its second step. The sync engine in `packages/sync` already runs against a `ReplicaStore`, and the app already reaches the cloud through `CloudReplica`. This ADR says what stands behind those two on Cloudflare. The app does not use it yet.

## Decision

**Each Coach has one Durable Object, named by his Coach id.** `CoachReplica` in `apps/cloud` runs the engine against `SqlReplicaStore`, which keeps the Coach's records in the object's SQLite. A record is stored as the JSON the engine handed over, under its kind and id. The engine is unchanged.

**The object gives the engine what a Convex mutation gave it.** Cloudflare runs one request at a time in a Durable Object, so two devices that push at once are served in turn. Each push and each resolution runs in one storage transaction, so a write that fails part way leaves nothing.

**The Worker answers the calls of `CloudReplica` over HTTP.** Each is a POST with a JSON body: `/api/sync/pushBatch`, `pullAfter`, `getRevision`, `resolveConflict` and `readHead`. `/api/coach` finds or files the Coach. The Worker checks each body's shape before the engine sees it.

**D1 holds the table of Coaches.** A row ties a Clerk identity to a Coach id. The id is the table's key, so two sign-ins cannot share a Coach. A device that remembers its Coach id keeps it when no one else holds it.

**The Worker checks a Coach's Clerk token itself.** The token must be signed by the issuer's key, name that issuer and not be expired. Clerk's own session token names the site it was made for as `azp`, and the Worker refuses one made for another site. So Chalk needs no token template in Clerk. A Worker given `CLERK_JWT_AUDIENCE` also asks each token to name that audience.

**A test signs in without Clerk only on a Worker started for tests.** With the binding `CHALK_TEST_AUTH` set to "on", the token `test.<subject>` is a Coach. The stack never sets that binding.

## Considered Options

- **One table of columns per kind of record.** Queries could filter on a Play's fields. Nothing reads the cloud copy but the engine, by kind and id, so columns would only be a second description of each record to keep in step.
- **KV for the table of Coaches.** KV can serve an old value for a minute after a write. Two first sign-ins could both find a Coach id free.
- **A WebSocket that tells a device the head moved.** Convex's head query does this today. It comes with the change that points the app at the Worker, since a device that only pulls on its own triggers still syncs.

## Consequences

- Convex let a second sign-in file itself under a Coach id that another row already had. D1's key refuses that, and the second sign-in gets an id of its own.
- A revision is at most 512 KiB, under the 2 MB a SQLite row may hold in a Durable Object.
- The tests in `tests/cloud` and the spec `cloud-worker-sync.spec.ts` start the Worker in workerd through `miniflare`. They send nothing to Cloudflare.
- `verify-sync` now names `coach-replica.ts` and `sql-store.ts`. The sync model takes one request at a time and whole writes as given, and those two files are where that holds or fails.
- Step 3 adds Share Links and images to this Worker. The change after this one adds the app's adapter, a build that syncs with the Worker, and Play groups as a synced record.
