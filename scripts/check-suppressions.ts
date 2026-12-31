import { readFile, readdir } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const SCAN_ROOTS = ["apps", "packages", "convex", "scripts", "tests"] as const;
const CODE_EXTS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs"]);
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "coverage"]);

const SUPPRESSION_RE = new RegExp(
  "^\\s*(?:\\/\\/|\\/\\*|\\*|\\{\\/\\*)\\s*(?:eslint-disable|" +
    "@" +
    "ts-ignore|" +
    "@" +
    "ts-nocheck)\\b",
);

const ALLOWED_VIRTUALIZER_FILES = new Set([
  "apps/web/src/library/playbook-browser.tsx",
  "apps/web/src/shell/next-sidebar.tsx",
  "apps/web/src/shell/playbooks/play-grid.tsx",
]);

const ALLOWED_VIRTUALIZER_RE =
  /eslint-disable-next-line\s+react-hooks\/incompatible-library\s+--\s+virtualizer API/;

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full, out);
    } else if (entry.isFile() && CODE_EXTS.has(extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

const violations: string[] = [];
let filesChecked = 0;

for (const top of SCAN_ROOTS) {
  const files = await walk(join(root, top));
  for (const file of files.sort()) {
    const rel = relative(root, file).replaceAll("\\", "/");
    if (rel === "scripts/check-suppressions.ts") continue;
    filesChecked++;
    const lines = (await readFile(file, "utf8")).split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (!SUPPRESSION_RE.test(line)) continue;
      if (
        ALLOWED_VIRTUALIZER_FILES.has(rel) &&
        ALLOWED_VIRTUALIZER_RE.test(line)
      ) {
        continue;
      }
      violations.push(
        `${rel}:${i + 1}: ${line.trim()}\n  Fix the underlying type or lint error instead of silencing the check.`,
      );
    }
  }
}

if (violations.length > 0) {
  console.error(
    `Found ${violations.length} banned compiler or lint suppression(s):\n`,
  );
  for (const v of violations) console.error(v);
  process.exit(1);
}

console.log(
  `Suppression ceiling passed (${filesChecked} files checked; 0 unapproved suppressions).`,
);
