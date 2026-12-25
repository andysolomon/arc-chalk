/**
 * Chalk on Cloudflare, as an Alchemy stack: one Worker that serves the web
 * app's build from `apps/web/dist` and answers `/api/*` with Chalk's cloud
 * (`apps/cloud`). Each Coach's cloud copy is a Durable Object, and D1 holds
 * the table of Coaches. A Coach signs in with Google (ADR 0101). Share Links
 * and images still run on Convex (ADR 0099).
 *
 *   bun run cf:plan      show what would change (needs Cloudflare + Infisical access)
 *   bun run cf:deploy    build, then deploy the `prod` stage
 *
 * Account-level setup (profiles, shared state, Infisical) is in andysolomon/platform.
 */
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Infisical from "@alchemy.run/infisical";
import * as Alchemy from "alchemy";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";

// andysolomon/platform catalog/accounts.ts. Also hosts the shared Alchemy state store.
const accountId = "c0457f4f00b91d97692833320c5d21eb";

/** Same stage -> environment mapping as platform src/secrets.ts. */
const infisicalEnvironment = (stage: string) =>
  stage === "prod"
    ? "prod"
    : stage === "staging" || stage === "uat"
      ? "staging"
      : "dev";

/**
 * A Share Link page takes a secret in its address, so it sends no referrer,
 * cannot be framed and loads scripts from this address only. `vercel.json`
 * holds the same rule for the Vercel deployment; change both together.
 */
const sharePolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "connect-src 'self' https://*.convex.cloud https://*.convex.site",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join("; ");

const shareHeaders = [
  "  Referrer-Policy: no-referrer",
  "  X-Content-Type-Options: nosniff",
  "  X-Frame-Options: DENY",
  `  Content-Security-Policy: ${sharePolicy}`,
].join("\n");

/** Cloudflare's `_headers` format. `/share` is `/share.html` without its ending. */
export const headers = ["/s/*", "/share", "/share.html"]
  .map((path) => `${path}\n${shareHeaders}`)
  .join("\n\n");

/** Cloudflare's `_redirects` format. Status 200 serves the page and keeps the address. */
export const redirects = "/s/:id /share 200";

export default Alchemy.Stack(
  "ArcChalk",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state({ accountId }),
    // Earlier entries have lower precedence: the process env is only a fallback.
    secrets: [
      Alchemy.Secrets.ProcessEnv(),
      Infisical.Secrets(({ stage }) => ({
        project: "platform",
        environment: infisicalEnvironment(stage),
        path: "/arc-chalk",
      })),
    ],
  },
  Effect.gen(function* () {
    const stage = yield* Alchemy.Stage;
    const prod = stage === "prod";

    // Coaches, their sign-ins and their sessions (apps/cloud/migrations).
    const coaches = yield* Cloudflare.D1.Database("Coaches", {
      ...(prod ? { name: "arc-chalk-coaches" } : {}),
      migrations: "./apps/cloud/migrations",
    });

    // The OAuth client a Coach's Google token must be made for. It is public.
    // Without it the page has no sign-in button and the Worker signs no one in.
    const googleClientId = Config.String("ARC_CHALK_GOOGLE_CLIENT_ID").pipe(
      Config.withDefault(""),
    );

    const web = yield* Cloudflare.Website.StaticSite("Web", {
      // A Coach's Plays live in the browser under this address. Renaming the
      // Worker strands them.
      ...(prod ? { name: "arc-chalk" } : {}),
      command: "bun run build",
      outdir: "apps/web/dist",
      main: "./apps/cloud/src/worker.ts",
      compatibility: { date: "2026-10-01" },
      env: {
        // The Worker's bindings, under the names apps/cloud/src/env.ts reads.
        // CHALK_TEST_AUTH is never set here: only a test's Worker has it.
        DB: coaches,
        COACH_REPLICA: Cloudflare.DurableObject("CoachReplica"),
        GOOGLE_CLIENT_ID: googleClientId,
        // Names the routes a Coach drew by hand (ADR 0105). One Coach may ask
        // 20 times a minute, so a page in a loop cannot run up a bill.
        AI: Cloudflare.Workers.AI(),
        NAMING_LIMIT: Cloudflare.RateLimit("NAMING_LIMIT", {
          namespaceId: 1040,
          simple: { limit: 20, period: 60 },
        }),
        // StaticSite hands these to the build command too, where Vite reads
        // this one. The Worker does not use it.
        VITE_GOOGLE_CLIENT_ID: googleClientId,
      },
      assets: {
        // An address that is not a file opens the app, which reads the address itself.
        notFoundHandling: "single-page-application",
        // The Worker answers these itself. Every other address is a file's.
        runWorkerFirst: ["/api/*"],
        headers,
        redirects,
      },
    });

    return { url: web.url, coaches: coaches.databaseId };
  }),
);
