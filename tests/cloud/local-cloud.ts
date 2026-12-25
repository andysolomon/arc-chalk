import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";

const root = fileURLToPath(new URL("../../", import.meta.url));

/**
 * Chalk's cloud Worker running on this machine in workerd, the runtime
 * Cloudflare runs: the same Durable Object, SQLite and D1, with nothing sent
 * to Cloudflare. The specs and tests talk to it over HTTP.
 */
export interface LocalCloud {
  /** The address the Worker answers at, as a token's `azp` names it. */
  readonly origin: string;
  /** POSTs a call. `token` is a Coach's bearer token, or null for none. */
  call(
    path: string,
    body: unknown,
    token?: string | null,
  ): Promise<{ readonly status: number; readonly body: unknown }>;
  fetch(path: string, init?: RequestInit): Promise<Response>;
  dispose(): Promise<void>;
}

export interface LocalCloudOptions {
  /** Lets `Bearer test.<subject>` sign in. On unless a test turns it off. */
  readonly testAuth?: boolean;
  /** Clerk's issuer, and the key set the Worker finds at its address. */
  readonly issuer?: string;
  readonly keys?: unknown;
  /** An audience every token must name. */
  readonly audience?: string;
  /** A folder to keep storage in, so a second cloud can open the first's. */
  readonly persistTo?: string;
}

let bundled: Promise<string> | undefined;

function bundle(): Promise<string> {
  bundled ??= build({
    entryPoints: [`${root}apps/cloud/src/worker.ts`],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    mainFields: ["module", "main"],
    conditions: ["workerd", "worker", "browser"],
    external: ["cloudflare:*"],
    write: false,
    logLevel: "silent",
  }).then((result) => result.outputFiles[0]?.text ?? "");
  return bundled;
}

async function migrations(): Promise<readonly string[]> {
  const sql = await readFile(
    `${root}apps/cloud/migrations/0001_coaches.sql`,
    "utf8",
  );
  return sql
    .replace(/^--.*$/gm, "")
    .split(";")
    .map((statement) => statement.replace(/\s+/g, " ").trim())
    .filter((statement) => statement !== "");
}

export async function startLocalCloud(
  options: LocalCloudOptions = {},
): Promise<LocalCloud> {
  const { issuer, keys, persistTo } = options;
  const miniflare = new Miniflare(
    convertV4MiniflareOptions({
      // A Durable Object's storage is filed under its Worker's name.
      name: "chalk-cloud",
      modules: [
        { type: "ESModule", path: "worker.mjs", contents: await bundle() },
      ],
      compatibilityDate: "2026-10-01",
      durableObjects: {
        COACH_REPLICA: { className: "CoachReplica", useSQLite: true },
      },
      d1Databases: { DB: "chalk-cloud" },
      bindings: {
        ...(options.testAuth === false ? {} : { CHALK_TEST_AUTH: "on" }),
        ...(issuer === undefined ? {} : { CLERK_JWT_ISSUER_DOMAIN: issuer }),
        ...(options.audience === undefined
          ? {}
          : { CLERK_JWT_AUDIENCE: options.audience }),
      },
      ...(persistTo === undefined
        ? {}
        : { resourcePersistencePath: persistTo }),
      // The only address the Worker asks for is the issuer's key set.
      outboundService: (request: { url: string }) =>
        issuer !== undefined && request.url.startsWith(issuer)
          ? Response.json(keys)
          : new Response("No such address.", { status: 404 }),
    }),
  );
  const database = await miniflare.getD1Database("DB");
  const known = await database
    .prepare("SELECT name FROM sqlite_master WHERE name = 'coaches'")
    .first();
  if (known === null) {
    for (const statement of await migrations()) {
      await database.prepare(statement).run();
    }
  }
  const base = await miniflare.ready;

  const send = (path: string, init?: RequestInit) =>
    fetch(new URL(path, base), init);
  return {
    origin: new URL(base).origin,
    fetch: send,
    async call(path, body, token = "test.coach_a") {
      const response = await send(path, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token === null ? {} : { authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(body),
      });
      return {
        status: response.status,
        body: (await response.json()) as unknown,
      };
    },
    dispose: () => miniflare.dispose(),
  };
}
