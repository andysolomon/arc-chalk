import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";

const root = fileURLToPath(new URL("../../", import.meta.url));

/**
 * Chalk's cloud Worker running on this machine in workerd, the runtime
 * Cloudflare runs: the same Durable Object, SQLite and D1, with nothing sent
 * to Cloudflare. The specs and tests talk to it over HTTP.
 */
/** Who a call is from: a test Coach's name, a cookie, or null for no one. */
export type Who = string | null | { readonly cookie: string };

export interface Answer {
  readonly status: number;
  readonly body: unknown;
  /** Each `Set-Cookie` the Worker answered with. */
  readonly setCookies: readonly string[];
}

export interface LocalCloud {
  /** The address the Worker answers at, which a page's `Origin` names. */
  readonly origin: string;
  /** Runs SQL on the Worker's D1 database, for a test that must look at or change what is stored. */
  sql<Row>(query: string, ...values: readonly unknown[]): Promise<Row[]>;
  /**
   * POSTs a call from one of Chalk's pages. A test Coach named here is
   * signed in at /api/auth/test the first time, and his cookie is kept.
   */
  call(path: string, body: unknown, who?: Who): Promise<Answer>;
  /** Signs a test Coach in again, as a new device would. */
  signIn(
    subject?: string,
    body?: { readonly existingCoachId?: string },
  ): Promise<Answer & { readonly cookie: string }>;
  fetch(path: string, init?: RequestInit): Promise<Response>;
  dispose(): Promise<void>;
}

export interface LocalCloudOptions {
  /** Gives the Worker /api/auth/test. On unless a test turns it off. */
  readonly testAuth?: boolean;
  /** The OAuth client a Google token must be made for. */
  readonly googleClientId?: string;
  /** The key set the Worker finds at Google's address. */
  readonly googleKeys?: unknown;
  /**
   * Answers for the model the Worker runs, given the input it was sent. A
   * Worker started without one has no model.
   */
  readonly model?: (input: unknown) => unknown;
  /** A folder to keep storage in, so a second cloud can open the first's. */
  readonly persistTo?: string;
}

/** The value a `Set-Cookie` sets, as a `Cookie` header sends it back. */
export const cookieOf = (setCookie: string) => setCookie.split(";")[0] ?? "";

const GOOGLE_KEYS = "https://www.googleapis.com/oauth2/v3/certs";

/** Stands in for Workers AI: `env.AI.run` asks the test for its answer. */
const MODEL_ADDRESS = "https://model.test/run";
const modelWorker = `
import { WorkerEntrypoint } from "cloudflare:workers";
export class Model extends WorkerEntrypoint {
  async run(model, input) {
    const answer = await fetch("${MODEL_ADDRESS}", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (!answer.ok) throw new Error(await answer.text());
    return answer.json();
  }
}
export default { fetch: () => new Response(null, { status: 404 }) };
`;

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
  const folder = `${root}apps/cloud/migrations/`;
  const files = (await readdir(folder)).filter((name) => name.endsWith(".sql"));
  const sql = await Promise.all(
    files.sort().map((name) => readFile(`${folder}${name}`, "utf8")),
  );
  return sql
    .join("\n")
    .replace(/^--.*$/gm, "")
    .split(";")
    .map((statement) => statement.replace(/\s+/g, " ").trim())
    .filter((statement) => statement !== "");
}

export async function startLocalCloud(
  options: LocalCloudOptions = {},
): Promise<LocalCloud> {
  const { googleClientId, googleKeys, model, persistTo } = options;
  const miniflare = new Miniflare(
    convertV4MiniflareOptions({
      ...(persistTo === undefined
        ? {}
        : { resourcePersistencePath: persistTo }),
      workers: [
        {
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
          ratelimits: {
            NAMING_LIMIT: {
              namespace_id: "1040",
              simple: { limit: 20, period: 60 },
            },
          },
          ...(model === undefined
            ? {}
            : {
                serviceBindings: { AI: { name: "model", entrypoint: "Model" } },
              }),
          bindings: {
            ...(options.testAuth === false ? {} : { CHALK_TEST_AUTH: "on" }),
            ...(googleClientId === undefined
              ? {}
              : { GOOGLE_CLIENT_ID: googleClientId }),
          },
          // The only address the Worker asks for is Google's key set.
          outboundService: (request: { url: string }) =>
            googleKeys !== undefined && request.url === GOOGLE_KEYS
              ? Response.json(googleKeys)
              : new Response("No such address.", { status: 404 }),
        },
        ...(model === undefined
          ? []
          : [
              {
                name: "model",
                modules: [
                  {
                    type: "ESModule" as const,
                    path: "model.mjs",
                    contents: modelWorker,
                  },
                ],
                compatibilityDate: "2026-10-01",
                outboundService: async (request: Request) => {
                  try {
                    return Response.json(model(await request.json()));
                  } catch (error) {
                    return new Response(String(error), { status: 500 });
                  }
                },
              },
            ]),
      ],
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

  const origin = new URL(base).origin;
  const send = (path: string, init?: RequestInit) =>
    fetch(new URL(path, base), init);
  const cookies = new Map<string, string>();

  const post = async (
    path: string,
    body: unknown,
    cookie: string | undefined,
  ): Promise<Answer> => {
    const response = await send(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin,
        ...(cookie === undefined ? {} : { cookie }),
      },
      body: JSON.stringify(body),
    });
    return {
      status: response.status,
      body: (await response.json()) as unknown,
      setCookies: response.headers.getSetCookie(),
    };
  };

  const signIn: LocalCloud["signIn"] = async (
    subject = "coach_a",
    body = {},
  ) => {
    const answer = await post(
      "/api/auth/test",
      { subject, ...body },
      undefined,
    );
    const cookie = cookieOf(answer.setCookies[0] ?? "");
    if (answer.status === 200) cookies.set(subject, cookie);
    return { ...answer, cookie };
  };

  return {
    origin,
    async sql<Row>(query: string, ...values: readonly unknown[]) {
      const answer = await database
        .prepare(query)
        .bind(...values)
        .all();
      return answer.results as Row[];
    },
    fetch: send,
    signIn,
    async call(path, body, who = "coach_a") {
      if (who === null) return post(path, body, undefined);
      if (typeof who !== "string") return post(path, body, who.cookie);
      const cookie = cookies.get(who) ?? (await signIn(who)).cookie;
      return post(path, body, cookie);
    },
    dispose: () => miniflare.dispose(),
  };
}
