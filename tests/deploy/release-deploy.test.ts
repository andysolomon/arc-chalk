import {
  deployNewest,
  newestRelease,
  planProblems,
  type DeployRecord,
  type Ports,
} from "../../scripts/deploy/release-deploy";

/**
 * The deploy that runs with nobody watching (ADR 0111). A browser cannot reach
 * it, so these are the ways it could fail, listed before the code. It could:
 *
 *  1. Deploy a plan that deletes, replaces or unbinds something.
 *  2. Make a second Worker or a second table of Coaches, because the stack's
 *     state was lost and everything looks new.
 *  3. Change the database, the Coaches' cloud copies or Google sign-in with
 *     nobody reading the change.
 *  4. Take a plan it could not read, or half of one, for a plan with no danger.
 *  5. Pick v1.99.0 over v1.178.0, and take production back in time.
 *  6. Deploy the same release again on every run.
 *  7. Try a held release again on every run, or report it on every run.
 *  8. Give up after one lost connection, or build every five minutes for ever.
 *  9. Record a release as live when the site still serves the one before.
 * 10. Stay stuck on a held release when a newer one is out.
 * 11. Lose a report, because GitHub was away when it was sent.
 * 12. Leave the report open after the problem is gone, or because GitHub was
 *     away when it should have closed.
 * 13. Deploy a held release that a person approved, but skip the live check.
 */

const event = (data: object) =>
  JSON.stringify({ level: "info", kind: "event", data });

const resource = (
  fqn: string,
  action: string,
  bindings: Record<string, string> = {},
) =>
  event({
    type: "plan.resource.completed",
    fqn,
    action,
    bindings: Object.entries(bindings).map(([sid, change]) => ({
      sid,
      action: change,
    })),
  });

const ready = event({ type: "plan.phase", phase: "plan-ready" });
const quiet = {
  AI: "noop",
  COACH_REPLICA: "noop",
  DB: "noop",
  GOOGLE_CLIENT_ID: "noop",
  VITE_GOOGLE_CLIENT_ID: "noop",
};

const plan = ({
  coaches = "noop",
  web = "update",
  bindings = {},
  more = [],
}: {
  coaches?: string;
  web?: string;
  bindings?: Record<string, string>;
  more?: string[];
} = {}) =>
  [
    "a line that is not JSON",
    resource("Coaches", coaches),
    resource("Web/Build", "update"),
    resource("Web", web, { ...quiet, ...bindings }),
    ...more,
    ready,
  ].join("\n");

describe("the plan it reads", () => {
  it("lets an app change through, and a binding the app gained", () => {
    expect(planProblems(plan())).toEqual([]);
    expect(planProblems(plan({ bindings: { IMAGES: "create" } }))).toEqual([]);
  });

  it.each([
    ["Old", plan({ more: [resource("Old", "delete")] })],
    ["Web", plan({ web: "replace" })],
    ["Web/AI", plan({ bindings: { AI: "delete" } })],
    ["Old", plan({ more: [resource("Old", "orphaned")] })],
  ])("holds a plan that takes %s away (1)", (name, output) => {
    expect(planProblems(output).join()).toContain(name);
  });

  it("holds a plan that makes the Worker or the Coaches new (2)", () => {
    const problems = planProblems(plan({ coaches: "create", web: "create" }));
    expect(problems.join()).toContain("Coaches");
    expect(problems.join()).toContain("Web");
  });

  it("holds a change to the Coaches, their copies or sign-in (3)", () => {
    expect(planProblems(plan({ coaches: "update" }))).toHaveLength(1);
    for (const name of ["COACH_REPLICA", "DB", "GOOGLE_CLIENT_ID"])
      expect(
        planProblems(plan({ bindings: { [name]: "update" } })),
      ).toHaveLength(1);
  });

  it("holds a plan it cannot read to the end (4)", () => {
    expect(planProblems("")).not.toEqual([]);
    expect(planProblems("[Web] update\nPlan ready")).not.toEqual([]);
    expect(planProblems(plan().replace(ready, ""))).not.toEqual([]);
    expect(
      planProblems([resource("Web", "update", quiet), ready].join("\n")),
    ).not.toEqual([]);
    expect(planProblems(plan({ web: "rebuild" }))).not.toEqual([]);
    expect(
      planProblems(
        plan({ more: [event({ type: "plan.resource.completed", fqn: "X" })] }),
      ),
    ).not.toEqual([]);
  });
});

it("orders releases by number, and skips tags that are not releases (5)", () => {
  expect(
    newestRelease(["v1.99.0", "v1.178.0", "v1.178.0-beta.1", "v2", "v1.9.12"]),
  ).toBe("v1.178.0");
  expect(newestRelease(["nightly"])).toBeUndefined();
});

/** A site, a stack and GitHub that a test can break. */
function world(tag = "v1.2.0", record: DeployRecord = {}) {
  const state = {
    tags: ["v1.1.0", tag],
    record,
    plan: plan(),
    planFails: false,
    live: undefined as string | undefined,
    githubAway: false,
    now: 0,
    deploys: [] as string[],
    plans: 0,
    reports: [] as string[],
    closed: 0,
  };
  let checkedOut = "";
  const ports: Ports = {
    now: () => state.now,
    tags: () => state.tags,
    load: () => state.record,
    save: (next) => {
      state.record = next;
    },
    checkout: (next) => {
      checkedOut = next;
    },
    plan: () => {
      state.plans += 1;
      if (state.planFails) throw new Error("no connection");
      return state.plan;
    },
    deploy: () => {
      state.deploys.push(checkedOut);
    },
    liveProblem: () => state.live,
    report: (text) => {
      if (state.githubAway) throw new Error("GitHub is away");
      state.reports.push(text);
    },
    closeReport: () => {
      if (state.githubAway) throw new Error("GitHub is away");
      state.closed += 1;
    },
  };
  /** One run of the timer, five minutes after the last. */
  const run = (approved?: string) => {
    state.now += 5 * 60_000;
    return deployNewest(ports, approved);
  };
  return { state, run };
}

describe("a run of the timer", () => {
  it("deploys a new release once (6)", async () => {
    const { state, run } = world();
    await run();
    await run();
    expect(state.deploys).toEqual(["v1.2.0"]);
    expect(state.record.live).toBe("v1.2.0");
    expect(state.plans).toBe(1);
  });

  it("holds a dangerous release and says so once (7)", async () => {
    const { state, run } = world();
    state.plan = plan({ coaches: "replace" });
    await run();
    await run();
    await run();
    expect(state.deploys).toEqual([]);
    expect(state.plans).toBe(1);
    expect(state.reports).toHaveLength(1);
    expect(state.reports[0]).toContain("v1.2.0");
    expect(state.reports[0]).toContain("Coaches");
  });

  it("tries a failed release again, reports the third failure, then slows to once an hour (8)", async () => {
    const { state, run } = world();
    state.planFails = true;
    await run();
    await run();
    expect(state.reports).toHaveLength(0);
    await run();
    expect(state.reports).toHaveLength(1);
    for (let runs = 0; runs < 24; runs += 1) await run();
    expect(state.plans).toBe(5);
    expect(state.reports).toHaveLength(1);
    state.planFails = false;
    for (let runs = 0; runs < 12; runs += 1) await run();
    expect(state.record.live).toBe("v1.2.0");
  });

  it("does not call a release live until the site serves it (9)", async () => {
    const { state, run } = world();
    state.live = "The site still serves the build before.";
    await run();
    expect(state.record.live).toBeUndefined();
    state.live = undefined;
    await run();
    expect(state.record.live).toBe("v1.2.0");
  });

  it("moves on from a held release to a newer one, and closes the report (10, 12)", async () => {
    const { state, run } = world();
    state.plan = plan({ web: "replace" });
    await run();
    expect(state.closed).toBe(0);
    state.tags.push("v1.3.0");
    state.plan = plan();
    await run();
    expect(state.deploys).toEqual(["v1.3.0"]);
    expect(state.closed).toBe(1);
  });

  it("sends a report that GitHub missed on the next run (11)", async () => {
    const { state, run } = world();
    state.plan = plan({ web: "replace" });
    state.githubAway = true;
    await run();
    state.githubAway = false;
    await run();
    await run();
    expect(state.reports).toHaveLength(1);
    expect(state.plans).toBe(1);
  });

  it("closes a report that GitHub missed on the next run (12)", async () => {
    const { state, run } = world();
    state.githubAway = true;
    await run();
    expect(state.record.live).toBe("v1.2.0");
    state.githubAway = false;
    await run();
    await run();
    expect(state.closed).toBe(1);
  });

  it("deploys a held release a person approved, and still checks the site (13)", async () => {
    const { state, run } = world();
    state.plan = plan({ coaches: "update" });
    await run();
    await expect(run("v1.1.0")).rejects.toThrow("v1.2.0");
    expect(state.deploys).toEqual([]);
    state.live = "The site is down.";
    await run("v1.2.0");
    expect(state.record.live).toBeUndefined();
    state.live = undefined;
    await run("v1.2.0");
    expect(state.record.live).toBe("v1.2.0");
    expect(state.closed).toBe(1);
  });
});
