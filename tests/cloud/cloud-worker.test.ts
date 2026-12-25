// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  formatSyncCursor,
  MAX_PUSH_BATCH,
  type PullPage,
  type PushBatchResult,
} from "@chalk/contracts";
import {
  canonicalSha256,
  canonicalStringify,
  stickThunderPlay,
} from "@chalk/domain";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, describe, expect, it } from "vitest";

import { startLocalCloud, type LocalCloud } from "./local-cloud";

/**
 * Ways Chalk's cloud on Cloudflare could fail that a spec in a browser
 * cannot reach, written down before the Worker was. Each test below names
 * one and runs against the Worker in workerd, with its real Durable Object
 * and SQLite.
 *
 *  1. A write that fails part way leaves half of itself stored. No call can
 *     make the store fail, so no test below reaches this one. The Durable
 *     Object runs each write in a storage transaction, and a probe in
 *     workerd showed that a throw inside one undoes its SQL.
 *  1a. A batch the engine refuses is answered as a crash, or stores something.
 *  1b. One rejected mutation takes the ones beside it down with it.
 *  2. Two devices that push at once both win, and one edit is lost.
 *  3. One Coach's call reads or writes another Coach's cloud copy.
 *  4. A request with no token, or a forged or stale one, is served.
 *  4a. A token Clerk made for another site is served here.
 *  4b. A Worker told to ask for an audience serves a token without it.
 *  5. A mutation sent twice is applied twice.
 *  6. A device that pulls in pages skips a change or sees one out of order.
 *  7. A Durable Object that restarts has lost the Coach's cloud copy.
 *  8. A body that is not the call's shape reaches the engine.
 *  9. A sign-in takes the Coach id another sign-in holds.
 * 10. A device that remembers its Coach id is given a different one.
 * 11. A test sign-in works on a Worker that was not started for tests.
 */

const clouds: LocalCloud[] = [];
const folders: string[] = [];

async function cloud(options?: Parameters<typeof startLocalCloud>[0]) {
  const started = await startLocalCloud(options);
  clouds.push(started);
  return started;
}

afterEach(async () => {
  await Promise.all(clouds.splice(0).map((started) => started.dispose()));
  await Promise.all(
    folders.splice(0).map((folder) => rm(folder, { recursive: true })),
  );
});

async function put(
  change: { id?: string; name?: string } = {},
  extra: { idempotencyKey?: string; baseRevisionId?: string } = {},
) {
  const play = { ...stickThunderPlay, ...change };
  return {
    idempotencyKey: extra.idempotencyKey ?? `put_${play.id}_${play.name}`,
    entityKind: "play" as const,
    entityId: play.id,
    operation: "put" as const,
    ...(extra.baseRevisionId === undefined
      ? {}
      : { baseRevisionId: extra.baseRevisionId }),
    payloadJson: canonicalStringify(play),
    payloadHash: await canonicalSha256(play),
    clientCreatedAtMs: 1_786_000_000_000,
    schemaVersion: 1,
  };
}

type Put = Awaited<ReturnType<typeof put>>;

async function signIn(started: LocalCloud, token = "test.coach_a") {
  const answer = await started.call("/api/coach", {}, token);
  expect(answer.status).toBe(200);
  return (answer.body as { coachId: string }).coachId;
}

async function push(
  started: LocalCloud,
  mutations: readonly unknown[],
  token = "test.coach_a",
  deviceId = "device_a",
) {
  const answer = await started.call(
    "/api/sync/pushBatch",
    { mutations, deviceId },
    token,
  );
  return { status: answer.status, result: answer.body as PushBatchResult };
}

async function pull(
  started: LocalCloud,
  cursor: string | null = null,
  limit = 100,
  token = "test.coach_a",
) {
  const answer = await started.call(
    "/api/sync/pullAfter",
    { cursor, limit },
    token,
  );
  expect(answer.status).toBe(200);
  return answer.body as PullPage;
}

describe("Chalk's cloud Worker", () => {
  it("answers a batch the engine refuses with its words and stores nothing", async () => {
    const started = await cloud();
    await signIn(started);
    const tooMany = await Promise.all(
      Array.from({ length: MAX_PUSH_BATCH + 1 }, (_, index) =>
        put({ id: `play_${index}` }),
      ),
    );

    const answer = await started.call("/api/sync/pushBatch", {
      mutations: tooMany,
      deviceId: "device_a",
    });
    expect(answer).toEqual({
      status: 400,
      body: {
        error: `A push batch may contain at most ${MAX_PUSH_BATCH} mutations.`,
      },
    });
    expect((await pull(started)).headCursor).toBe(formatSyncCursor(0));
  });

  it("applies the mutations beside one the engine rejects", async () => {
    const started = await cloud();
    await signIn(started);
    const rejected = {
      ...(await put({ id: "play_second" })),
      payloadJson: undefined,
    };
    const answer = await push(started, [await put(), rejected]);
    expect(answer.result.outcomes.map((outcome) => outcome.status)).toEqual([
      "applied",
      "rejected",
    ]);
    const changes = (await pull(started)).changes;
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.map((change) => change.entityId)).not.toContain(
      "play_second",
    );
  });

  it("gives two devices that push one base at once an edit and a conflict", async () => {
    const started = await cloud();
    await signIn(started);
    const seed = await push(started, [await put()]);
    const outcome = seed.result.outcomes[0];
    const baseRevisionId =
      outcome?.status === "applied" ? outcome.revisionId : "";
    expect(baseRevisionId).not.toBe("");

    const edits: Put[] = await Promise.all(
      ["Device A edit", "Device B edit"].map((name, index) =>
        put({ name }, { idempotencyKey: `edit_${index}`, baseRevisionId }),
      ),
    );
    const answers = await Promise.all(
      edits.map((edit, index) =>
        push(started, [edit], "test.coach_a", `device_${index}`),
      ),
    );
    const statuses = answers.map((answer) => answer.result.outcomes[0]?.status);
    expect([...statuses].sort()).toEqual(["applied", "conflict"]);
  });

  it("keeps one Coach's cloud copy from another Coach", async () => {
    const started = await cloud();
    await signIn(started, "test.coach_a");
    await signIn(started, "test.coach_b");
    const pushed = await push(started, [await put()], "test.coach_a");
    const outcome = pushed.result.outcomes[0];
    const revisionId = outcome?.status === "applied" ? outcome.revisionId : "";

    expect((await pull(started, null, 100, "test.coach_b")).changes).toEqual(
      [],
    );
    const theirs = await started.call(
      "/api/sync/getRevision",
      { revisionId },
      "test.coach_b",
    );
    expect(theirs).toEqual({ status: 200, body: null });
    const mine = await started.call("/api/sync/getRevision", { revisionId });
    expect((mine.body as { revisionId: string }).revisionId).toBe(revisionId);
  });

  it("refuses a request with no token, a forged one or a stale one", async () => {
    const issuer = "https://clerk.chalk.test";
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const stranger = await generateKeyPair("RS256");
    const keys = {
      keys: [{ ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" }],
    };
    const started = await cloud({ testAuth: false, issuer, keys });
    const token = (
      claims: {
        iss?: string;
        aud?: string;
        azp?: string | null;
        exp?: string;
      },
      key = privateKey,
    ) => {
      const azp = claims.azp === undefined ? started.origin : claims.azp;
      const jwt = new SignJWT({
        email: "coach@example.com",
        ...(azp === null ? {} : { azp }),
      })
        .setProtectedHeader({ alg: "RS256", kid: "k1" })
        .setSubject("user_2abc")
        .setIssuer(claims.iss ?? issuer)
        .setIssuedAt()
        .setExpirationTime(claims.exp ?? "2m");
      if (claims.aud !== undefined) jwt.setAudience(claims.aud);
      return jwt.sign(key);
    };
    const status = async (bearer: string | null, on = started) =>
      (await on.call("/api/coach", {}, bearer)).status;

    expect(await status(null)).toBe(401);
    expect(await status("not-a-token")).toBe(401);
    expect(await status(await token({}, stranger.privateKey))).toBe(401);
    expect(await status(await token({ iss: "https://elsewhere.test" }))).toBe(
      401,
    );
    expect(await status(await token({ exp: "-1m" }))).toBe(401);
    // 4a: Clerk's session token names the site it was made for.
    expect(await status(await token({ azp: "https://elsewhere.test" }))).toBe(
      401,
    );

    const good = await started.call("/api/coach", {}, await token({}));
    expect(good).toEqual({
      status: 200,
      body: { coachId: "coach_user2abc", email: "coach@example.com" },
    });
    // A token from a Clerk template names no site, and is served.
    expect(await status(await token({ azp: null }))).toBe(200);

    // 4b: a Worker told to ask for an audience refuses a token without it.
    const strict = await cloud({
      testAuth: false,
      issuer,
      keys,
      audience: "chalk",
    });
    const forStrict = (aud?: string) =>
      token({ azp: strict.origin, ...(aud === undefined ? {} : { aud }) });
    expect(await status(await forStrict(), strict)).toBe(401);
    expect(await status(await forStrict("another-app"), strict)).toBe(401);
    expect(await status(await forStrict("chalk"), strict)).toBe(200);
  });

  it("refuses a test sign-in on a Worker that was not started for tests", async () => {
    const started = await cloud({ testAuth: false });
    expect((await started.call("/api/coach", {}, "test.coach_a")).status).toBe(
      401,
    );
  });

  it("applies a mutation once when a device sends it twice", async () => {
    const started = await cloud();
    await signIn(started);
    const mutation = await put();
    const first = await push(started, [mutation]);
    const second = await push(started, [mutation]);
    expect(first.result.outcomes[0]?.status).toBe("applied");
    expect(second.result.outcomes[0]?.status).toBe("duplicate");
    expect((await pull(started)).headCursor).toBe(first.result.headCursor);
  });

  it("hands a device every change in order, one page at a time", async () => {
    const started = await cloud();
    await signIn(started);
    const ids = ["play_one", "play_two", "play_three"];
    for (const id of ids) await push(started, [await put({ id })]);
    const all = (await pull(started)).changes;

    const paged = [];
    let cursor: string | null = null;
    for (;;) {
      const page: PullPage = await pull(started, cursor, 1);
      paged.push(...page.changes);
      cursor = page.nextCursor;
      if (page.isDone) break;
    }
    expect(paged).toEqual(all);
    expect(paged.map((change) => change.seq)).toEqual(
      [...paged.map((change) => change.seq)].sort((a, b) => a - b),
    );
    expect(new Set(paged.map((change) => change.entityId))).toEqual(
      new Set(ids),
    );
  });

  it("keeps a Coach's cloud copy when its Durable Object restarts", async () => {
    const persistTo = await mkdtemp(join(tmpdir(), "chalk-cloud-"));
    folders.push(persistTo);
    const first = await cloud({ persistTo });
    const coachId = await signIn(first);
    const pushed = await push(first, [await put()]);
    const before = await pull(first);
    await first.dispose();
    clouds.splice(clouds.indexOf(first), 1);

    const second = await cloud({ persistTo });
    expect(await signIn(second)).toBe(coachId);
    const after = await pull(second);
    expect(after).toEqual(before);
    expect(after.headCursor).toBe(pushed.result.headCursor);
  });

  it("refuses a body that is not the call's shape", async () => {
    const started = await cloud();
    await signIn(started);
    const status = async (path: string, body: unknown) =>
      (await started.call(path, body)).status;

    expect(
      await status("/api/sync/pushBatch", { mutations: "all of them" }),
    ).toBe(400);
    expect(
      await status("/api/sync/pushBatch", {
        mutations: [],
        deviceId: "d",
        coachId: "coach_b",
      }),
    ).toBe(400);
    expect(await status("/api/sync/pullAfter", { cursor: 4, limit: 10 })).toBe(
      400,
    );
    expect(await status("/api/sync/dropEverything", {})).toBe(404);
    expect((await started.fetch("/api/sync/readHead")).status).toBe(405);
    const text = await started.fetch("/api/sync/readHead", {
      method: "POST",
      headers: { authorization: "Bearer test.coach_a" },
      body: "{not json",
    });
    expect(text.status).toBe(400);
  });

  it("gives a sign-in its own Coach id when it asks for one that is held", async () => {
    const started = await cloud();
    const held = await signIn(started, "test.coach_a");
    await push(started, [await put()], "test.coach_a");

    const asked = await started.call(
      "/api/coach",
      { existingCoachId: held },
      "test.coach_b",
    );
    const given = (asked.body as { coachId: string }).coachId;
    expect(given).not.toBe(held);
    expect((await pull(started, null, 100, "test.coach_b")).changes).toEqual(
      [],
    );
  });

  it("lets a device keep the Coach id it remembers", async () => {
    const started = await cloud();
    const remembered = { existingCoachId: "coach_from_this_device" };
    const first = await started.call("/api/coach", remembered);
    const second = await started.call("/api/coach", {});
    expect(first.body).toEqual({ coachId: "coach_from_this_device" });
    expect(second.body).toEqual(first.body);
  });

  it("refuses a sync call from a Coach who has not been stored", async () => {
    const started = await cloud();
    const answer = await started.call("/api/sync/readHead", {});
    expect(answer).toEqual({ status: 401, body: { error: "Coach not found" } });
  });
});
