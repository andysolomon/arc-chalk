// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import { startLocalCloud, type LocalCloud } from "./local-cloud";

/**
 * Ways naming a Play in the cloud could fail that a spec in a browser cannot
 * reach, written down before the code was (ADR 0105). Each test names one and
 * runs against the Worker in workerd. The model is the one part that is not
 * real: a test answers for it.
 *
 *  1. Someone who is not signed in runs the model on the owner's account.
 *  2. A body that is not a brief reaches the model, so one call costs more
 *     than a name does.
 *  3. A page stuck in a loop runs the model without end.
 *  4. The model answers with a sentence, its reasoning, the set Chalk already
 *     knows or nothing at all, and that becomes the Play's name.
 *  5. The model is down or the day's allowance is spent, and the call fails
 *     as a crash of Chalk's cloud.
 *  6. A Worker with no model bound to it crashes when it is asked.
 */

const clouds: LocalCloud[] = [];

async function cloud(model?: (input: unknown) => unknown) {
  const started = await startLocalCloud(model === undefined ? {} : { model });
  clouds.push(started);
  return started;
}

afterEach(async () => {
  await Promise.all(clouds.splice(0).map((started) => started.dispose()));
});

const brief = {
  unit: "Offense",
  look: "Gun Doubles Right",
  jobs: ["X (left): slant", "H (left): flat"],
};

/** What the model sends back, in the shape Workers AI gives it. */
const says = (content: string | null) => () => ({
  choices: [{ message: { role: "assistant", content } }],
});

const ask = (started: LocalCloud, body: unknown = brief, who?: null) =>
  started.call("/api/plays/name", body, who);

describe("naming a Play in Chalk's cloud", () => {
  it("answers with the model's name for what each man does", async () => {
    const asked: unknown[] = [];
    const started = await cloud((input) => {
      asked.push(input);
      return says("Slant Flat")();
    });
    const answer = await ask(started);
    expect(answer).toMatchObject({ status: 200, body: { idea: "Slant Flat" } });
    expect(JSON.stringify(asked)).toContain("X (left): slant");
  });

  it("runs no model for someone who is not signed in", async () => {
    let runs = 0;
    const started = await cloud(() => {
      runs += 1;
      return says("Slant Flat")();
    });
    expect((await ask(started, brief, null)).status).toBe(401);
    expect(runs).toBe(0);
  });

  it("refuses a body that is not a brief before the model sees it", async () => {
    let runs = 0;
    const started = await cloud(() => {
      runs += 1;
      return says("Slant Flat")();
    });
    for (const body of [
      {},
      { ...brief, jobs: [] },
      { ...brief, jobs: Array.from({ length: 40 }, () => "X (left): slant") },
      { ...brief, jobs: ["x".repeat(5_000)] },
      { ...brief, look: "x".repeat(5_000) },
      { ...brief, model: "@cf/something/larger" },
    ]) {
      expect((await ask(started, body)).status).toBe(400);
    }
    expect(runs).toBe(0);
  });

  it("stops a page that asks without end, and only that Coach's", async () => {
    let runs = 0;
    const started = await cloud(() => {
      runs += 1;
      return says("Slant Flat")();
    });
    const answers = [];
    for (let count = 0; count < 30; count += 1) {
      answers.push((await ask(started)).status);
    }
    expect(answers).toContain(200);
    expect(answers.at(-1)).toBe(429);
    expect(runs).toBeLessThan(30);
    const other = await started.call("/api/plays/name", brief, "coach_b");
    expect(other.status).toBe(200);
  });

  it.each([
    ['"Slant Flat."', "Slant Flat"],
    ["**Slant Flat**\n\nBoth slants clear the flat.", "Slant Flat"],
    ["Name: Slant Flat", "Slant Flat"],
    ["Slant Flat Concept", "Slant Flat"],
    ["Slant Flat — Gun Doubles Right", "Slant Flat"],
    ["The best name for this combination would be Slant Flat", null],
    ["Gun Doubles Right", null],
    ["<think>The X runs a slant", null],
    ["I'm sorry, I can't help with that.", null],
    ["", null],
    [null, null],
  ])("reads %j from the model as %j", async (content, idea) => {
    const started = await cloud(says(content));
    expect((await ask(started)).body).toEqual({ idea });
  });

  it("answers with no name when the model cannot be run", async () => {
    const started = await cloud(() => {
      throw new Error("3036: You have used up your daily free allocation.");
    });
    expect(await ask(started)).toMatchObject({
      status: 200,
      body: { idea: null },
    });
  });

  it("answers with no name when the Worker has no model", async () => {
    expect(await ask(await cloud())).toMatchObject({
      status: 200,
      body: { idea: null },
    });
  });
});
