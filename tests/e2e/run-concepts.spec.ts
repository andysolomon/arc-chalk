import { type PlayDocument } from "@chalk/domain";
import { type Page } from "@playwright/test";

import { expect, openBlankEditor, test } from "./fixtures";
import {
  giveHim,
  inspector,
  manPanel,
  putDownSet,
  storedPlay,
  toast,
  unitCallRow,
} from "./next-inspector";
import { openFormations, paletteCommand } from "./next-chrome";

/**
 * The run concepts on every stock set (ADR 0114). A run is a job for all
 * eleven, drawn to the play side from where the men stand, so the same call
 * has to be football from the I, one back in the gun and two tight ends. Each
 * set is its own test. The Coach puts it on, draws each run it has the men
 * for, and the carrier's path is measured in the frame it is drawn in. The
 * Concepts and the field under every run are the artifacts.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const RUNS = [
  "Inside Zone",
  "Outside Zone",
  "Duo",
  "Power",
  "Counter",
  "Trap",
  "Iso",
  "Toss",
  "Jet Sweep",
  "Draw",
];

const NOT_ISO = RUNS.filter((run) => run !== "Iso");

/**
 * The stock sets and the runs each has the men for. `to` is the way a run
 * goes from the right-handed set: to the tight end, or away from the back
 * when neither side has one more than the other. `jet` is the way the man in
 * motion is going, which is not always the same.
 */
const SETS = [
  { set: "Gun Doubles", to: -1, jet: 1, runs: NOT_ISO },
  { set: "Gun Trips", to: 1, jet: -1, runs: NOT_ISO },
  { set: "Gun Bunch", to: 1, jet: -1, runs: NOT_ISO },
  // Nobody is in the backfield to hand it to.
  { set: "Empty", to: 1, jet: 1, runs: ["Jet Sweep"] },
  { set: "I-Form", to: 1, jet: -1, runs: RUNS },
  { set: "Gun Spread", to: -1, jet: -1, runs: NOT_ISO },
  { set: "Gun Ace", to: -1, jet: -1, runs: NOT_ISO },
  { set: "Strong", to: 1, jet: -1, runs: RUNS },
  { set: "Pistol Trips", to: 1, jet: -1, runs: NOT_ISO },
  { set: "Goal Line", to: 1, jet: -1, runs: RUNS },
].flatMap(({ set, to, jet, runs }) => [
  { set: `${set} Right`, to, jet, runs },
  { set: `${set} Left`, to: -to, jet: -jet, runs },
]);

/** The frame's scale and the line of scrimmage, as the editor draws them. */
const DEPTH_PX_PER_YARD = 12;
const LINE_OF_SCRIMMAGE_Y = 430;
const BALL_X = 500;
/** Two linemen stand 36 px apart, so a gap passes each of them at 18. */
const THROUGH_A_MAN_PX = 15;

interface Point {
  readonly x: number;
  readonly y: number;
}

/** A line on the field, sampled every few frame pixels, stance to tip. */
async function sampled(page: Page, pathId: string): Promise<Point[]> {
  return page
    .locator(`[data-scene-path-group="${pathId}"] [data-scene-path]`)
    .evaluateAll((strokes) =>
      (strokes as unknown as SVGPathElement[]).flatMap((stroke) => {
        const length = stroke.getTotalLength();
        const steps = Math.max(1, Math.ceil(length / 3));
        return Array.from({ length: steps + 1 }, (_, step) => {
          const { x, y } = stroke.getPointAtLength((length * step) / steps);
          return { x, y };
        });
      }),
    );
}

const spotOf = (man: PlayDocument["players"][number]): Point => ({
  x: BALL_X + man.position.lateralYards * (976 / (160 / 3)),
  y: LINE_OF_SCRIMMAGE_Y - man.position.depthYards * DEPTH_PX_PER_YARD,
});

/** What is wrong with the run on the field, in words, or nothing. */
function problemsWith(
  play: PlayDocument,
  run: readonly Point[],
  toward: number,
): string[] {
  const problems: string[] = [];
  const carried = play.paths.filter(({ kind }) => kind === "route");
  if (carried.length !== 1) problems.push(`${carried.length} men carry it`);
  const carrier = carried[0]?.playerId;
  for (const man of play.players) {
    const name = man.label || "a lineman";
    const jobs = play.paths.filter(({ playerId }) => playerId === man.id);
    if (man.label === "Q" ? jobs.length > 0 : jobs.length === 0) {
      problems.push(`${name} has ${jobs.length} jobs`);
    }
    if (man.id === carrier) continue;
    const spot = spotOf(man);
    const nearest = Math.min(
      ...run.map(({ x, y }) => Math.hypot(x - spot.x, y - spot.y)),
    );
    if (nearest < THROUGH_A_MAN_PX) problems.push(`it runs through ${name}`);
  }
  const tip = run.at(-1)!;
  if (LINE_OF_SCRIMMAGE_Y - tip.y < 6 * DEPTH_PX_PER_YARD) {
    problems.push("it stops short of six yards");
  }
  if (Math.sign(tip.x - BALL_X) !== toward)
    problems.push("it goes the wrong way");
  return problems;
}

async function putOn(page: Page, name: string): Promise<void> {
  await openFormations(page);
  const browser = page.getByRole("dialog", { name: "Formations" });
  await browser.getByRole("textbox", { name: "Search formations" }).fill(name);
  await browser.getByText(name, { exact: true }).click();
  await expect(browser).toBeHidden();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await putDownSet(page);
}

const concepts = (page: Page) => page.getByRole("dialog", { name: "Concepts" });
const field = (page: Page) => page.locator("svg.field-diagram").first();

async function call(page: Page, name: string): Promise<void> {
  await unitCallRow(page, "concept").click();
  await concepts(page).getByRole("button", { name, exact: true }).click();
  await expect(concepts(page)).toBeHidden();
  await expect(toast(page)).toContainText(name);
  await expect(unitCallRow(page, "concept")).toContainText(name);
}

/** The Play once it is stored with a route this concept drew. */
async function storedWith(page: Page, key: string): Promise<PlayDocument> {
  let play: PlayDocument | undefined;
  await expect
    .poll(async () => {
      play = await storedPlay(page);
      return play.paths.some(
        ({ concept, kind }) => kind === "route" && concept === key,
      );
    })
    .toBe(true);
  return play!;
}

const keyOf = (run: string) => run.toLowerCase().replace(" ", "");

test.describe("runs drawn by alignment", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "The frame is measured the same everywhere; one engine draws the artifact.",
  );

  for (const { set, to, jet, runs } of SETS) {
    test(`every run it has the men for works from ${set}`, async ({
      page,
    }, testInfo) => {
      await openBlankEditor(page);
      await putOn(page, set);

      await unitCallRow(page, "concept").click();
      const cards = concepts(page).getByRole("region", { name: "Run" });
      await expect(cards.locator(".call-card-name")).toHaveText(RUNS);
      await expect(
        cards.locator(".call-card:enabled .call-card-name"),
      ).toHaveText([...runs]);
      await concepts(page).screenshot({
        path: testInfo.outputPath("00-concepts.png"),
      });
      await page.keyboard.press("Escape");

      const found: Record<string, string[]> = {};
      for (const [index, run] of runs.entries()) {
        await call(page, run);
        await expect(toast(page)).toContainText("lines drawn");
        const play = await storedWith(page, keyOf(run));
        const carried = play.paths.find(({ kind }) => kind === "route")!;
        const problems = problemsWith(
          play,
          await sampled(page, carried.id),
          run === "Jet Sweep" ? jet : to,
        );
        if (problems.length > 0) found[run] = problems;
        await field(page).screenshot({
          path: testInfo.outputPath(
            `${String(index + 1).padStart(2, "0")}-${run
              .toLowerCase()
              .replace(" ", "-")}.png`,
          ),
        });
      }
      expect(found).toEqual({});
    });
  }
});

test("Power stays on through a changed block, and a pass takes its blocks away", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await putOn(page, "I-Form Right");
  await call(page, "Power");
  const power = await storedWith(page, "power");
  expect(power.name).toBe("Power — I-Form Right");
  const blocks = (play: PlayDocument) =>
    play.paths.filter(({ kind }) => kind === "block");
  // The line, the tight end, the fullback and two receivers.
  expect(blocks(power)).toHaveLength(9);

  // One man's block is the Coach's to change. It is still Power.
  const z = spotOf(power.players.find(({ label }) => label === "Z")!);
  const box = (await field(page).boundingBox())!;
  const [viewX, viewY, width, height] = (await field(page).getAttribute(
    "viewBox",
  ))!
    .split(" ")
    .map(Number) as [number, number, number, number];
  await page.mouse.click(
    box.x + ((z.x - viewX) / width) * box.width,
    box.y + ((z.y - viewY) / height) * box.height,
  );
  await expect(manPanel(page, "Z")).toBeVisible();
  await giveHim(inspector(page), "Block");
  await inspector(page)
    .getByRole("button", { name: "Cut", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(unitCallRow(page, "concept")).toContainText("Power");
  await page.screenshot({ path: testInfo.outputPath("power-changed.png") });

  // A pass drawn over it leaves nobody pulling.
  await call(page, "Smash");
  const smash = await storedWith(page, "smash");
  expect(blocks(smash)).toHaveLength(1);
  expect(blocks(smash)[0]!.preset).toBe("cut");
  expect(smash.paths.some(({ concept }) => concept === "power")).toBe(false);

  // A run over the pass replaces that, and pressing it again takes it off.
  await call(page, "Jet Sweep");
  const jet = await storedWith(page, "jetsweep");
  expect(jet.paths.filter(({ kind }) => kind === "motion")).toHaveLength(1);
  await field(page).screenshot({ path: testInfo.outputPath("jet-sweep.png") });
  await unitCallRow(page, "concept").click();
  await concepts(page).locator('[aria-pressed="true"]').click();
  await expect(toast(page)).toContainText("lines cleared");
  await expect(page.locator("[data-scene-path-group]")).toHaveCount(0);
  await expect(unitCallRow(page, "concept")).toContainText("None yet");
});

test("the command palette calls a run by name", async ({ page }, testInfo) => {
  await openBlankEditor(page);
  await putOn(page, "Gun Trips Right");
  await page.keyboard.press("Control+k");
  // One back has nobody to lead for him.
  const typed = page
    .getByRole("dialog", { name: "Command palette" })
    .locator("input");
  await typed.fill("iso");
  await expect(paletteCommand(page, "Concept — Iso")).toBeDisabled();
  await typed.fill("counter");
  await paletteCommand(page, "Concept — Counter").click();
  await expect(unitCallRow(page, "concept")).toContainText("Counter");
  await page.screenshot({ path: testInfo.outputPath("palette-counter.png") });
});
