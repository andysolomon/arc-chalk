import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

import type { LocalCloud } from "../cloud/local-cloud";

const web = fileURLToPath(new URL("../../apps/web/", import.meta.url));

/**
 * The web app as the stack builds it: with a Google client to sign in with,
 * and with Chalk's Worker answering `/api/*` at the page's own address. The
 * suite's dev server has neither, so a spec about the Worker starts this one.
 *
 * The proxy passes each request on as the browser sent it, `Host` included.
 * So the Worker sees the page's own address, and its Origin check and its
 * `__Host-` cookie work as they do in production. A browser treats 127.0.0.1
 * as secure, so it keeps a `Secure` cookie from it.
 */
export async function startWorkerApp(
  cloud: LocalCloud,
  googleClientId: string,
): Promise<{ readonly origin: string; close(): Promise<void> }> {
  const server = await createServer({
    root: web,
    logLevel: "error",
    // Its own cache, so it never rewrites the one the suite's server is on,
    // nor the one a spec beside this one is on.
    cacheDir: `node_modules/.vite-worker-app-${process.env.TEST_PARALLEL_INDEX ?? "0"}`,
    define: {
      "import.meta.env.VITE_GOOGLE_CLIENT_ID": JSON.stringify(googleClientId),
    },
    server: {
      port: 0,
      proxy: { "/api": { target: cloud.origin, changeOrigin: false } },
    },
  });
  await server.listen();
  const { port } = server.httpServer?.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => server.close(),
  };
}
