/**
 * Decides what the deploy timer does with a release (ADR 0111): whether its
 * plan is safe to run with nobody reading it, when to try again, and when to
 * tell somebody. `deploy-release.ts` gives it the machine to work on.
 */

const MINUTE = 60_000;
/** Runs in a row that may fail before somebody hears of it. */
const QUICK_TRIES = 3;
const SLOW_TRY = 60 * MINUTE;

interface Trouble {
  readonly tag: string;
  /** "held" waits for a person. "failed" is tried again. */
  readonly kind: "held" | "failed";
  readonly tries: number;
  readonly at: number;
  readonly text: string;
  readonly reported: boolean;
}

export interface DeployRecord {
  /** The release the site was last seen to serve. */
  readonly live?: string;
  readonly trouble?: Trouble;
  /** The site is right, and a report about it may still be open. */
  readonly closing?: boolean;
}

type Later<T> = T | Promise<T>;

export interface Ports {
  now(): number;
  tags(): Later<readonly string[]>;
  load(): Later<DeployRecord>;
  save(record: DeployRecord): Later<void>;
  /** Puts the release's files in place, with what they depend on. */
  checkout(tag: string): Later<void>;
  /** The plan as `alchemy plan --log-format json` prints it. */
  plan(): Later<string>;
  deploy(): Later<void>;
  /** What is wrong with the site, or undefined if it serves this release. */
  liveProblem(): Later<string | undefined>;
  report(text: string): Later<void>;
  closeReport(): Later<void>;
}

/** The newest `v1.2.3` tag. Any other tag is not a release. */
export function newestRelease(tags: readonly string[]): string | undefined {
  const parts = (tag: string) => tag.slice(1).split(".").map(Number);
  return tags
    .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag))
    .sort((left, right) => {
      const [a, b] = [parts(left), parts(right)];
      return a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!;
    })
    .at(-1);
}

interface Change {
  readonly name: string;
  readonly action: string;
}

/** Coaches' accounts and Plays, and the client their sign-in is made for. */
const forAPerson = new Set([
  "Coaches",
  "Web/COACH_REPLICA",
  "Web/DB",
  "Web/GOOGLE_CLIENT_ID",
  "Web/VITE_GOOGLE_CLIENT_ID",
]);

/** An app change updates these, and may give the Worker a new binding. */
function isAppChange({ name, action }: Change): boolean {
  if (action === "noop") return true;
  if (forAPerson.has(name)) return false;
  if (name === "Web" || name === "Web/Build") return action === "update";
  return (
    name.startsWith("Web/") && (action === "create" || action === "update")
  );
}

function readPlan(output: string): { ready: boolean; changes: Change[] } {
  const changes: Change[] = [];
  let ready = false;
  for (const line of output.split("\n")) {
    let data: Record<string, unknown> | undefined;
    try {
      data = (JSON.parse(line) as { data?: Record<string, unknown> }).data;
    } catch {
      continue;
    }
    if (data?.type === "plan.phase" && data.phase === "plan-ready")
      ready = true;
    // An action of the stack's own is a resource to nobody, so it is held too.
    if (
      data?.type !== "plan.resource.completed" &&
      data?.type !== "plan.action.completed"
    )
      continue;
    const name = String(data.fqn);
    changes.push({ name, action: String(data.action) });
    const bindings = (data.bindings ?? []) as { sid: string; action: string }[];
    for (const { sid, action } of bindings)
      changes.push({ name: `${name}/${sid}`, action: String(action) });
  }
  return { ready, changes };
}

/** Why a person has to read this plan first. Empty if nobody does. */
export function planProblems(output: string): string[] {
  const { ready, changes } = readPlan(output);
  const names = new Set(changes.map(({ name }) => name));
  if (!ready || !names.has("Web") || !names.has("Coaches"))
    return ["The plan could not be read to the end."];
  return changes
    .filter((change) => !isAppChange(change))
    .map(({ name, action }) => `\`${name}\`: ${action}`);
}

async function send(ports: Ports, record: DeployRecord): Promise<void> {
  const { trouble } = record;
  if (!trouble || trouble.reported) return;
  if (trouble.kind === "failed" && trouble.tries < QUICK_TRIES) return;
  try {
    await ports.report(trouble.text);
  } catch (error) {
    // The next run sends it.
    console.error("The report was not sent.", error);
    return;
  }
  await ports.save({ ...record, trouble: { ...trouble, reported: true } });
}

async function close(ports: Ports, live: string): Promise<void> {
  try {
    await ports.closeReport();
  } catch (error) {
    // The next run closes it.
    console.error("The report was not closed.", error);
    return;
  }
  await ports.save({ live });
}

/**
 * One run of the timer. `approved` is a release a person has read the plan of.
 * Returns what it did, in a sentence for the log.
 */
export async function deployNewest(
  ports: Ports,
  approved?: string,
): Promise<string> {
  const tag = newestRelease(await ports.tags());
  if (approved && approved !== tag)
    throw new Error(`${approved} is not the newest release, ${tag} is.`);
  if (!tag) return "There is no release to deploy.";

  const record = await ports.load();
  if (record.live === tag) {
    if (record.closing) await close(ports, tag);
    return `${tag} is live.`;
  }

  const before = record.trouble?.tag === tag ? record.trouble : undefined;
  const waits =
    before &&
    !approved &&
    (before.kind === "held" ||
      (before.tries >= QUICK_TRIES && ports.now() - before.at < SLOW_TRY));
  if (waits) {
    await send(ports, record);
    return `${tag} waits: ${before.text}`;
  }

  const stop = async (kind: Trouble["kind"], text: string) => {
    const next: DeployRecord = {
      ...record,
      trouble: {
        tag,
        kind,
        tries: (before?.tries ?? 0) + 1,
        at: ports.now(),
        text,
        reported: before?.kind === kind && before.reported,
      },
    };
    await ports.save(next);
    await send(ports, next);
    return text;
  };

  let step = "get the release's files";
  try {
    await ports.checkout(tag);
    step = "plan the deploy";
    const problems = planProblems(await ports.plan());
    if (problems.length > 0 && !approved)
      return await stop(
        "held",
        `${tag} is not deployed. A person has to read its plan first:\n\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
      );
    step = "deploy";
    await ports.deploy();
    step = "check the site";
    const problem = await ports.liveProblem();
    if (problem) return await stop("failed", `${tag} was deployed. ${problem}`);
  } catch (error) {
    // The report is public, so the error itself stays in this machine's log.
    console.error(error);
    return await stop("failed", `${tag} is not live. It failed to ${step}.`);
  }

  await ports.save({ live: tag, closing: true });
  await close(ports, tag);
  return `${tag} is live now.`;
}
