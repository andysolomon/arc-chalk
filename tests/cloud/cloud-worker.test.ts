// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  COACH_HEADER,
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

import { cookieOf, startLocalCloud, type LocalCloud } from "./local-cloud";

interface Coach {
  readonly coachId: string;
}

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
 *  4. A request from a device that is not signed in is served.
 *  5. A mutation sent twice is applied twice.
 *  6. A device that pulls in pages skips a change or sees one out of order.
 *  7. A Durable Object that restarts has lost the Coach's cloud copy.
 *  8. A body that is not the call's shape reaches the engine.
 *  9. A sign-in takes the Coach id another sign-in holds.
 * 10. A device that remembers its Coach id is given a different one.
 * 11. A test sign-in works on a Worker that was not started for tests.
 *
 * Signing in with Google, and the session a device holds after it:
 *
 * 12. A Google token that is forged, stale, unsigned, made for another app,
 *     from another issuer or for an unverified email signs someone in.
 * 13. Someone who reads the sessions table signs in with what he finds.
 * 14. A session still works after its device signed out, or after it ran out.
 * 15. "Sign out everywhere" leaves another device signed in.
 * 16. A page on another site makes a signed-in Coach's browser call the cloud.
 * 17. One Google account that signs in twice, even at once, is two Coaches.
 * 18. Two Google accounts with one email become one Coach.
 * 19. The session cookie can be read by script, or is sent over plain http.
 * 20. A session near its end is not renewed, so a Coach who opens Chalk every
 *     day is signed out after a month.
 *
 * Two accounts on one device (ADR 0103):
 *
 * 21. A page still open for one Coach sends or reads Plays under the session
 *     of the Coach who signed in on that device after him.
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

async function signIn(started: LocalCloud, who = "coach_a") {
  const answer = await started.signIn(who);
  expect(answer.status).toBe(200);
  return (answer.body as { coachId: string }).coachId;
}

async function push(
  started: LocalCloud,
  mutations: readonly unknown[],
  who = "coach_a",
  deviceId = "device_a",
) {
  const answer = await started.call(
    "/api/sync/pushBatch",
    { mutations, deviceId },
    who,
  );
  return { status: answer.status, result: answer.body as PushBatchResult };
}

async function pull(
  started: LocalCloud,
  cursor: string | null = null,
  limit = 100,
  who = "coach_a",
) {
  const answer = await started.call(
    "/api/sync/pullAfter",
    { cursor, limit },
    who,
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
    expect(answer).toMatchObject({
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
        push(started, [edit], "coach_a", `device_${index}`),
      ),
    );
    const statuses = answers.map((answer) => answer.result.outcomes[0]?.status);
    expect([...statuses].sort()).toEqual(["applied", "conflict"]);
  });

  it("keeps one Coach's cloud copy from another Coach", async () => {
    const started = await cloud();
    await signIn(started, "coach_a");
    await signIn(started, "coach_b");
    const pushed = await push(started, [await put()], "coach_a");
    const outcome = pushed.result.outcomes[0];
    const revisionId = outcome?.status === "applied" ? outcome.revisionId : "";

    expect((await pull(started, null, 100, "coach_b")).changes).toEqual([]);
    const theirs = await started.call(
      "/api/sync/getRevision",
      { revisionId },
      "coach_b",
    );
    expect(theirs).toMatchObject({ status: 200, body: null });
    const mine = await started.call("/api/sync/getRevision", { revisionId });
    expect((mine.body as { revisionId: string }).revisionId).toBe(revisionId);
  });

  it("refuses a call from a device that is not signed in", async () => {
    const started = await cloud();
    const made = { cookie: `__Host-chalk_session=${"a".repeat(43)}` };
    for (const who of [null, made]) {
      const answer = await started.call("/api/sync/readHead", {}, who);
      expect(answer.status).toBe(401);
      expect(answer.body).toEqual({ error: "Not authenticated" });
    }
    expect((await started.fetch("/api/auth/session")).status).toBe(401);
  });

  it("has no test sign-in on a Worker that was not started for tests", async () => {
    const started = await cloud({ testAuth: false });
    expect((await started.signIn("coach_a")).status).toBe(401);
    expect(await started.sql("SELECT coach_id FROM coaches")).toEqual([]);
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
    const { cookie } = await started.signIn();
    const text = await started.fetch("/api/sync/readHead", {
      method: "POST",
      headers: { origin: started.origin, cookie },
      body: "{not json",
    });
    expect(text.status).toBe(400);
  });

  it("gives a sign-in its own Coach id when it asks for one that is held", async () => {
    const started = await cloud();
    const held = await signIn(started, "coach_a");
    await push(started, [await put()], "coach_a");

    const asked = await started.signIn("coach_b", { existingCoachId: held });
    const given = (asked.body as Coach).coachId;
    expect(given).not.toBe(held);
    expect((await pull(started, null, 100, "coach_b")).changes).toEqual([]);
  });

  it("refuses a page that is open for another Coach than the session's", async () => {
    const started = await cloud();
    const first = await signIn(started, "coach_a");
    const { cookie, body } = await started.signIn("coach_b");
    const second = (body as Coach).coachId;
    const send = (path: string, coachId: string, sent: unknown) =>
      started.fetch(path, {
        method: "POST",
        headers: { origin: started.origin, cookie, [COACH_HEADER]: coachId },
        body: JSON.stringify(sent),
      });
    const mutations = { mutations: [await put()], deviceId: "device_a" };

    const pushed = await send("/api/sync/pushBatch", first, mutations);
    expect(pushed.status).toBe(409);
    const read = await send("/api/sync/readHead", first, {});
    expect(read.status).toBe(409);
    expect((await pull(started, null, 100, "coach_b")).changes).toEqual([]);

    expect((await send("/api/sync/pushBatch", second, mutations)).status).toBe(
      200,
    );
  });

  it("lets a device keep the Coach id it remembers", async () => {
    const started = await cloud();
    const first = await started.signIn("coach_a", {
      existingCoachId: "coach_from_this_device",
    });
    const second = await started.signIn("coach_a");
    expect(first.body).toEqual({ coachId: "coach_from_this_device" });
    expect(second.body).toEqual(first.body);
  });
});

describe("Signing in to Chalk's cloud with Google", () => {
  const CLIENT_ID = "chalk-test.apps.googleusercontent.com";

  async function google() {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const stranger = await generateKeyPair("RS256");
    const started = await cloud({
      testAuth: false,
      googleClientId: CLIENT_ID,
      googleKeys: {
        keys: [{ ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" }],
      },
    });
    const token = (
      claims: {
        sub?: string;
        iss?: string;
        aud?: string;
        exp?: string;
        emailVerified?: boolean;
      } = {},
      key = privateKey,
    ) =>
      new SignJWT({
        email: "coach@example.com",
        email_verified: claims.emailVerified ?? true,
        name: "Coach Example",
      })
        .setProtectedHeader({ alg: "RS256", kid: "k1" })
        .setSubject(claims.sub ?? "1000001")
        .setIssuer(claims.iss ?? "https://accounts.google.com")
        .setAudience(claims.aud ?? CLIENT_ID)
        .setIssuedAt()
        .setExpirationTime(claims.exp ?? "5m")
        .sign(key);
    const signInWith = (credential: string) =>
      started.call("/api/auth/google", { credential }, null);
    return { started, token, signInWith, strangerKey: stranger.privateKey };
  }

  const session = (answer: { setCookies: readonly string[] }) => ({
    cookie: cookieOf(answer.setCookies[0] ?? ""),
  });

  it("refuses a Google token that is forged, stale, unsigned or not Chalk's", async () => {
    const { started, token, signInWith, strangerKey } = await google();
    const status = async (credential: string) =>
      (await signInWith(credential)).status;
    const part = (value: unknown) =>
      btoa(JSON.stringify(value)).replaceAll("=", "");
    const unsigned = `${part({ alg: "none" })}.${part({
      sub: "1000001",
      iss: "https://accounts.google.com",
      aud: CLIENT_ID,
      email_verified: true,
      exp: Math.floor(Date.now() / 1000) + 300,
    })}.`;

    expect(await status("not-a-token")).toBe(401);
    expect(await status(unsigned)).toBe(401);
    expect(await status(await token({}, strangerKey))).toBe(401);
    expect(await status(await token({ exp: "-1m" }))).toBe(401);
    expect(await status(await token({ aud: "another-app" }))).toBe(401);
    expect(await status(await token({ iss: "https://elsewhere.test" }))).toBe(
      401,
    );
    expect(await status(await token({ emailVerified: false }))).toBe(401);
    expect(await started.sql("SELECT coach_id FROM coaches")).toEqual([]);
    expect(await started.sql("SELECT id_hash FROM sessions")).toEqual([]);

    const good = await signInWith(await token());
    expect(good.status).toBe(200);
    expect(good.body).toMatchObject({
      email: "coach@example.com",
      name: "Coach Example",
    });
    const who = await started.fetch("/api/auth/session", {
      headers: { cookie: session(good).cookie },
    });
    expect(await who.json()).toEqual(good.body);
  });

  it("gives the browser a cookie that script cannot read and http cannot carry", async () => {
    const { token, signInWith } = await google();
    const [setCookie, ...others] = (await signInWith(await token())).setCookies;
    expect(others).toEqual([]);
    expect(setCookie).toMatch(/^__Host-chalk_session=[A-Za-z0-9_-]{43};/);
    const attributes = (setCookie ?? "").split("; ").slice(1);
    expect(attributes).toEqual(
      expect.arrayContaining(["HttpOnly", "Secure", "SameSite=Lax", "Path=/"]),
    );
    expect(attributes.some((each) => each.startsWith("Domain"))).toBe(false);
  });

  it("stores nothing that signs someone in", async () => {
    const { started, token, signInWith } = await google();
    const good = await signInWith(await token());
    const value = session(good).cookie.split("=")[1] ?? "";
    const rows = await started.sql<Record<string, unknown>>(
      "SELECT * FROM sessions",
    );
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(value);

    const idHash = String(rows[0]?.id_hash);
    for (const found of [idHash, idHash.slice(0, 43)]) {
      const answer = await started.call(
        "/api/sync/readHead",
        {},
        { cookie: `__Host-chalk_session=${found}` },
      );
      expect(answer.status).toBe(401);
    }
  });

  it("ends a session when its device signs out or its time runs out", async () => {
    const { started, token, signInWith } = await google();
    const head = (who: { cookie: string }) =>
      started.call("/api/sync/readHead", {}, who);

    const first = session(await signInWith(await token()));
    expect((await head(first)).status).toBe(200);
    const out = await started.call("/api/auth/sign-out", {}, first);
    expect(out.setCookies[0]).toMatch(/^__Host-chalk_session=; .*Max-Age=0/);
    expect((await head(first)).status).toBe(401);

    const second = session(await signInWith(await token()));
    await started.sql("UPDATE sessions SET expires_at_ms = ?", Date.now() - 1);
    expect((await head(second)).status).toBe(401);
    expect(await started.sql("SELECT id_hash FROM sessions")).toEqual([]);
  });

  it("signs every device of one Coach out, and no other Coach", async () => {
    const { started, token, signInWith } = await google();
    const head = async (who: { cookie: string }) =>
      (await started.call("/api/sync/readHead", {}, who)).status;
    const phone = session(await signInWith(await token()));
    const laptop = session(await signInWith(await token()));
    const other = session(await signInWith(await token({ sub: "2000002" })));

    await started.call("/api/auth/sign-out-everywhere", {}, phone);
    expect(await head(phone)).toBe(401);
    expect(await head(laptop)).toBe(401);
    expect(await head(other)).toBe(200);
  });

  it("refuses a POST that does not come from one of Chalk's pages", async () => {
    const { started, token, signInWith } = await google();
    const { cookie } = session(await signInWith(await token()));
    const from = async (origin: string | undefined, path: string) =>
      (
        await started.fetch(path, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie,
            ...(origin === undefined ? {} : { origin }),
          },
          body: "{}",
        })
      ).status;

    for (const path of [
      "/api/sync/readHead",
      "/api/auth/sign-out-everywhere",
    ]) {
      expect(await from("https://elsewhere.test", path)).toBe(403);
      expect(await from(undefined, path)).toBe(403);
    }
    expect(await from(started.origin, "/api/sync/readHead")).toBe(200);
  });

  it("files one Coach for a Google account that signs in twice at once", async () => {
    const { started, token, signInWith } = await google();
    const answers = await Promise.all(
      Array.from({ length: 4 }, async () => signInWith(await token())),
    );
    const ids = answers.map((answer) => (answer.body as Coach).coachId);
    expect(answers.map((answer) => answer.status)).toEqual([
      200, 200, 200, 200,
    ]);
    expect(new Set(ids).size).toBe(1);
    expect(await started.sql("SELECT coach_id FROM coaches")).toHaveLength(1);
    expect(await started.sql("SELECT subject FROM identities")).toHaveLength(1);
    const later = await signInWith(await token());
    expect((later.body as Coach).coachId).toBe(ids[0]);
  });

  it("keeps two Google accounts with one email as two Coaches", async () => {
    const { started, token, signInWith } = await google();
    const mine = await signInWith(await token({ sub: "1000001" }));
    const theirs = await signInWith(await token({ sub: "2000002" }));
    expect((theirs.body as Coach).coachId).not.toBe(
      (mine.body as Coach).coachId,
    );

    await started.call(
      "/api/sync/pushBatch",
      { mutations: [await put()], deviceId: "device_a" },
      session(mine),
    );
    const seen = await started.call(
      "/api/sync/pullAfter",
      { cursor: null, limit: 100 },
      session(theirs),
    );
    expect((seen.body as PullPage).changes).toEqual([]);
  });

  it("renews a session that is past half its life", async () => {
    const { started, token, signInWith } = await google();
    const who = session(await signInWith(await token()));
    const fresh = await started.call("/api/sync/readHead", {}, who);
    expect(fresh.setCookies).toEqual([]);

    const soon = Date.now() + 24 * 60 * 60 * 1000;
    await started.sql("UPDATE sessions SET expires_at_ms = ?", soon);
    const renewed = await started.call("/api/sync/readHead", {}, who);
    expect(renewed.status).toBe(200);
    expect(cookieOf(renewed.setCookies[0] ?? "")).toBe(who.cookie);
    const [row] = await started.sql<{ expires_at_ms: number }>(
      "SELECT expires_at_ms FROM sessions",
    );
    expect(row?.expires_at_ms).toBeGreaterThan(
      Date.now() + 29 * 24 * 60 * 60 * 1000,
    );
  });
});
