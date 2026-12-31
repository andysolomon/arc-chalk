import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const secondsArg = process.argv.find((a) => a.startsWith("--seconds="));
const seconds = Number(secondsArg?.split("=")[1] ?? "20");
const port = Number(process.env.CHALK_FUZZ_PORT ?? "4179");
const url = `http://127.0.0.1:${port}/`;

if (!existsSync(join(root, "apps/web/dist/index.html"))) {
  console.error(
    "Missing apps/web/dist/index.html. Run `bun run build` before `bun run fuzz:ui`.",
  );
  process.exit(1);
}

const server = spawn(
  "bun",
  [
    "run",
    "--cwd",
    "apps/web",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--strictPort",
  ],
  { cwd: root, stdio: "ignore" },
);

const waitReady = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond on ${url}`);
};

try {
  await waitReady();
  const exitCode = await new Promise<number>((resolve, reject) => {
    const child = spawn(
      join(root, "node_modules/.bin/bombadil"),
      [
        "browser",
        "test",
        "--headless",
        "--exit-on-violation",
        "--no-screenshots",
        "--time-limit",
        `${seconds}s`,
        url,
        join(root, "tests/fuzz/chalk.bombadil.ts"),
      ],
      { cwd: root, stdio: "inherit" },
    );
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  });
  process.exitCode = exitCode;
} finally {
  server.kill("SIGTERM");
}
