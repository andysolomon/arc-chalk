import { execFile } from "node:child_process";
import {
  access,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import {
  deployNewest,
  newestRelease,
  planProblems,
  type DeployRecord,
  type Ports,
} from "./release-deploy";

/**
 * Deploys the newest release to production (ADR 0111). A systemd timer runs it
 * on the machine that holds the Cloudflare and Infisical sign-ins, and
 * `README.md` beside this file says how to set that up.
 *
 *   bun scripts/deploy/deploy-release.ts                     what the timer runs
 *   bun scripts/deploy/deploy-release.ts --check             plan only, change nothing
 *   bun scripts/deploy/deploy-release.ts --approve v1.2.3    deploy a held release
 *
 * It uses Node's own modules only, so its checkout needs no install.
 */
const SITE = "https://arc-chalk.andrewsolomon-edu.workers.dev";
const REPO = "andysolomon/arc-chalk";
const REPORT = "Production deploy needs a person";
const MINUTE = 60_000;

const home =
  process.env.CHALK_DEPLOY_HOME ??
  join(homedir(), ".local/share/arc-chalk-deploy");
const infisical =
  process.env.CHALK_DEPLOY_INFISICAL ??
  join(homedir(), "platform/scripts/with-infisical.sh");
const tool = fileURLToPath(new URL("../../", import.meta.url));
const release = join(home, "release");
const recordFile = join(home, "record.json");
const builtPage = join(release, "apps/web/dist/index.html");

const exec = promisify(execFile);
/** Runs a program and returns what it printed. Throws if it fails. */
async function run(
  cwd: string,
  minutes: number,
  program: string,
  ...args: string[]
): Promise<string> {
  const { stdout } = await exec(program, args, {
    cwd,
    timeout: minutes * MINUTE,
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

async function siteProblem(): Promise<string | undefined> {
  const ask = (path: string) =>
    fetch(`${SITE}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  const page = await ask("/");
  if (page.status !== 200) return `The site answers ${page.status}.`;
  // A deploy that found nothing to change built nothing to compare with.
  if (
    (await exists(builtPage)) &&
    (await page.text()) !== (await readFile(builtPage, "utf8"))
  )
    return "The site serves another build.";
  const session = await ask("/api/auth/session");
  if (session.status !== 401)
    return `The cloud answers ${session.status} to a device that is signed out.`;
  const share = await ask("/share");
  if (!share.headers.has("content-security-policy"))
    return "The share page has lost its security headers.";
  return undefined;
}

async function openReport(): Promise<string | undefined> {
  const list = await run(
    home,
    1,
    "gh",
    ...["issue", "list", "--repo", REPO, "--state", "open"],
    ...["--search", `in:title "${REPORT}"`, "--json", "number,title"],
  );
  const issues = JSON.parse(list) as { number: number; title: string }[];
  const issue = issues.find(({ title }) => title === REPORT);
  return issue && String(issue.number);
}

const ports: Ports = {
  now: () => Date.now(),
  async tags() {
    await run(tool, 2, "git", "fetch", "--quiet", "--tags", "origin", "main");
    // Only a release that main holds. The Merge Gate has passed on main.
    const tags = await run(
      tool,
      1,
      "git",
      "tag",
      "--list",
      "--merged",
      "origin/main",
    );
    return tags.split("\n").filter(Boolean);
  },
  async load() {
    if (!(await exists(recordFile))) return {};
    return JSON.parse(await readFile(recordFile, "utf8")) as DeployRecord;
  },
  async save(record) {
    await writeFile(`${recordFile}.next`, JSON.stringify(record, null, 2));
    await rename(`${recordFile}.next`, recordFile);
  },
  async checkout(tag) {
    if (!(await exists(release)))
      await run(tool, 5, "git", "worktree", "add", "--detach", release, tag);
    const [now, wanted] = await Promise.all([
      run(release, 1, "git", "rev-parse", "HEAD"),
      run(release, 1, "git", "rev-parse", `${tag}^{commit}`),
    ]);
    if (now !== wanted) {
      await run(release, 5, "git", "checkout", "--force", "--detach", tag);
      // The page an older release built is nothing to compare the site with.
      await rm(join(release, "apps/web/dist"), {
        recursive: true,
        force: true,
      });
    }
    await run(release, 5, "bun", "install", "--frozen-lockfile");
  },
  plan: () =>
    run(
      release,
      5,
      infisical,
      ...["bun", "run", "--silent", "cf:plan"],
      ...["--no-input", "--log-format", "json"],
    ),
  async deploy() {
    console.log(
      await run(
        release,
        15,
        infisical,
        ...["bun", "run", "--silent", "cf:deploy", "--yes", "--no-input"],
      ),
    );
  },
  async liveProblem() {
    let problem: string | undefined;
    // Cloudflare takes some seconds to serve a new version everywhere.
    for (let tries = 0; tries < 8; tries += 1) {
      if (tries > 0) await wait(10_000);
      problem = await siteProblem().catch(() => "The site does not answer.");
      if (!problem) return undefined;
    }
    return problem;
  },
  async report(text) {
    const body = `${text}\n\nThe log is on the machine that deploys: \`journalctl --user -u arc-chalk-deploy\`. \`scripts/deploy/README.md\` says what to do next.`;
    const number = await openReport();
    await (number
      ? run(home, 1, "gh", "issue", "comment", number, "-R", REPO, "-b", body)
      : run(
          home,
          1,
          "gh",
          ...["issue", "create", "-R", REPO, "-t", REPORT, "-b", body],
        ));
    // The desktop may be locked or absent. The issue is the report.
    await run(home, 1, "notify-send", "-u", "critical", REPORT, text).catch(
      () => undefined,
    );
  },
  async closeReport() {
    const number = await openReport();
    if (number)
      await run(
        home,
        1,
        "gh",
        ...["issue", "close", number, "-R", REPO],
        ...["-c", "The newest release is live."],
      );
  },
};

await mkdir(home, { recursive: true });
const [flag, approved] = process.argv.slice(2);
if (flag === "--check") {
  const tag = newestRelease(await ports.tags());
  if (!tag) throw new Error("There is no release to plan.");
  await ports.checkout(tag);
  const problems = planProblems(await ports.plan());
  console.log(
    problems.length === 0
      ? `The timer would deploy ${tag}.`
      : `The timer would hold ${tag}:\n${problems.join("\n")}`,
  );
} else if (flag === undefined || (flag === "--approve" && approved)) {
  console.log(await deployNewest(ports, approved));
} else {
  throw new Error("Use no flag, --check, or --approve <newest release>.");
}
