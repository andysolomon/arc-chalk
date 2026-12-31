import type { Locator, Page } from "@playwright/test";

import { selectPlayers } from "./defense-helpers";
import { expect, openBlankEditor, test } from "./fixtures";
import { openFormations, storedChrome } from "./next-chrome";
import { openNextEditor } from "./next-game-plans";
import {
  inspector,
  linePanel,
  manPanel,
  pressUndo,
  putDownSet,
  quickCallButton,
  runPanelMore,
  showMenWithJobs,
  storedPlay,
  unitCallRow,
} from "./next-inspector";

/**
 * The right sidebar's pictures (ADR 0108), used the way a Coach uses them. A
 * route is pressed on the tree and drawn on the field the same way round, and
 * its numbers are set on its own drawing. One lineman's block becomes the call
 * for all five. Men picked together show the yards between them. A line in
 * hand is drawn in the panel as the pointer moves, and a line is flipped and
 * straightened from its three dots. The men who have a job stay in view once
 * the Coach opens their row. Every test ends on a picture of the panel beside
 * the field. The phone's pictures are phone-chalkboard.spec.
 */
test.use({ viewport: { width: 1440, height: 960 } });

async function gunDoublesRight(page: Page): Promise<void> {
  await openBlankEditor(page);
  const formations = await openFormations(page);
  await formations.getByText("Gun Doubles Right", { exact: true }).click();
  await expect(formations).toBeHidden();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await putDownSet(page);
}

/** Picks a man on offense by his letter, or by his position on the line. */
async function pick(page: Page, letter: string): Promise<string> {
  const id = await page
    .locator(`[aria-label="${letter} offense player"]`)
    .getAttribute("data-scene-player");
  if (!id) throw new Error(`Nobody on offense is lettered ${letter}.`);
  await selectPlayers(page, [id]);
  await expect(manPanel(page)).toBeVisible();
  return id;
}

/**
 * His route as stored: how far across from his stance each break is, his right
 * being positive, and how far past the line of scrimmage.
 */
async function routeOf(page: Page, playerId: string) {
  const { points = [] } =
    (await storedPlay(page)).paths.find(
      (path) => path.playerId === playerId && path.kind === "route",
    ) ?? {};
  return points.map(({ depthYards, lateralYards }) => ({
    across: lateralYards - points[0]!.lateralYards,
    deep: depthYards,
  }));
}

const middleOf = async (button: Locator) => {
  const box = (await button.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const well = (scope: Locator, name: string) =>
  scope.getByRole("spinbutton", { name, exact: true });

async function setWell(scope: Locator, name: string, yards: string) {
  await well(scope, name).fill(yards);
  await well(scope, name).press("Enter");
}

const beside = (page: Page, path: string) =>
  page.screenshot({ animations: "disabled", path });

test("draws the route pressed on the tree the same way round on the field, and sets its numbers on its own picture", async ({
  page,
}, testInfo) => {
  await gunDoublesRight(page);
  const call = (name: string) => quickCallButton(page, "Quick routes", name);

  // X is split left and Z right, so the tree turns: an Out goes to his own
  // sideline and a Dig to the ball.
  await pick(page, "X");
  expect((await middleOf(call("Out"))).x).toBeLessThan(
    (await middleOf(call("Dig"))).x,
  );
  const z = await pick(page, "Z");
  expect((await middleOf(call("Out"))).x).toBeGreaterThan(
    (await middleOf(call("Dig"))).x,
  );

  // Each branch can be pressed on its own line, away from its name.
  const branch = await inspector(page)
    .getByRole("group", { name: "Quick routes" })
    .evaluate((tree) => {
      const names = [...tree.querySelectorAll(".next-tree-name")].map(
        (name) => name.textContent,
      );
      const line =
        tree.querySelectorAll<SVGPathElement>(".next-tree-press")[
          names.indexOf("Dig")
        ]!;
      const half = line.getPointAtLength(line.getTotalLength() * 0.6);
      const at = new DOMPoint(half.x, half.y).matrixTransform(
        line.getScreenCTM()!,
      );
      return { x: at.x, y: at.y };
    });
  await page.mouse.click(branch.x, branch.y);
  await expect(call("Dig")).toHaveAttribute("aria-pressed", "true");
  await expect(
    inspector(page)
      .getByRole("group", { name: "Quick routes" })
      .getByRole("button", { pressed: true }),
  ).toHaveCount(1);
  await expect
    .poll(async () => (await routeOf(page, z)).at(-1)?.across ?? 0)
    .toBeLessThan(-3);
  await beside(page, testInfo.outputPath("dig-on-the-tree.png"));

  // The route's own panel draws it to scale, and its two numbers are typed on
  // the drawing. Each is one undo.
  await inspector(page)
    .getByRole("button", { name: "Edit Dig", exact: true })
    .click();
  const panel = linePanel(page);
  await expect(panel).toHaveAccessibleName("Z · Dig panel");
  const drawn = await routeOf(page, z);
  await setWell(panel, "Depth", "15");
  await expect
    .poll(async () => (await routeOf(page, z)).at(-1)!.deep)
    .toBeCloseTo(15, 1);
  await setWell(panel, "Across", "8");
  await expect
    .poll(async () => (await routeOf(page, z)).at(-1)!.across)
    .toBeCloseTo(-8, 1);
  await expect(well(panel, "Across")).toHaveValue(/^8(\.0)?$/);
  await beside(page, testInfo.outputPath("dig-set-by-its-numbers.png"));
  await pressUndo(page);
  await pressUndo(page);
  await expect.poll(() => routeOf(page, z)).toEqual(drawn);
});

test("gives a lineman his block, then the same call to all five", async ({
  page,
}, testInfo) => {
  await gunDoublesRight(page);
  const blocks = page.getByRole("img", { name: /block$/ });
  await pick(page, "LT");
  const panel = manPanel(page);
  await quickCallButton(page, "Quick blocks", "Down").click();
  await expect(blocks).toHaveCount(1);
  await beside(page, testInfo.outputPath("one-lineman-down.png"));

  await panel.getByRole("radio", { name: "All five" }).click();
  await quickCallButton(page, "Line calls", "Reach").click();
  await expect(blocks).toHaveCount(5);
  await expect(quickCallButton(page, "Line calls", "Reach")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(panel).toBeVisible();
  await beside(page, testInfo.outputPath("all-five-reach.png"));

  // The unit's Line row says it too.
  await page.keyboard.press("Escape");
  await expect(unitCallRow(page, "line")).toContainText("Reach");
});

test("shows the yards between men picked together, and follows their split", async ({
  page,
}, testInfo) => {
  await gunDoublesRight(page);
  const men = (await storedPlay(page)).players;
  const [y, z] = ["Y", "Z"].map((letter) =>
    men.find(({ label }) => label === letter)!,
  );
  const apart = Math.abs(y!.position.lateralYards - z!.position.lateralYards);
  await selectPlayers(page, [y!.id, z!.id]);
  const panel = inspector(page).getByRole("region", {
    name: "Selection panel",
  });
  const gap = panel.locator(".next-group-gap");
  await expect(gap).toHaveText(`${apart.toFixed(1)} yd`);

  await setWell(panel, "Split", "6");
  await expect(gap).toHaveText("6.0 yd");
  await expect
    .poll(async () => {
      const now = (await storedPlay(page)).players;
      const at = (id: string) =>
        now.find((man) => man.id === id)!.position.lateralYards;
      return Math.abs(at(y!.id) - at(z!.id));
    })
    .toBeCloseTo(6, 1);
  await beside(page, testInfo.outputPath("six-yards-apart.png"));
});

test("steps to the next man from the foot of a panel", async ({
  page,
}, testInfo) => {
  await gunDoublesRight(page);
  await pick(page, "X");
  const foot = inspector(page).getByRole("group", { name: "Next man" });
  const next = foot.getByRole("button", { name: /^Next, / });
  const previous = foot.getByRole("button", { name: /^Previous, / });
  await expect(previous).toHaveCount(0);

  // Each press is the man beside him, picked on the field too.
  const seen = new Set<string | null>();
  for (let place = 1; place <= 11; place += 1) {
    await expect(foot).toHaveText(new RegExp(`(^|\\D)${place} of 11`));
    seen.add(await manPanel(page).getAttribute("aria-label"));
    await expect(page.locator("[data-scene-player].selected")).toHaveCount(1);
    if (place < 11) await next.click();
  }
  expect(seen.size).toBe(11);
  await expect(next).toHaveCount(0);
  await previous.click();
  await expect(foot).toContainText("10 of 11");
  await beside(page, testInfo.outputPath("the-tenth-man.png"));
});

test("draws the line in hand in the panel as the pointer moves", async ({
  page,
}, testInfo) => {
  await gunDoublesRight(page);
  const z = await pick(page, "Z");
  await page.keyboard.press("r");
  const panel = manPanel(page, "Z");
  // Only the line in hand is there: nothing else can be pressed by mistake.
  await expect(panel.getByRole("group", { name: "Quick routes" })).toHaveCount(
    0,
  );
  const deep = panel.locator(".next-profile-number").first();
  const at = await page
    .locator(`[data-scene-player="${z}"]`)
    .evaluate((node) => {
      const centre = new DOMPoint(0, 0).matrixTransform(
        (node as unknown as SVGGraphicsElement).getScreenCTM()!,
      );
      return { x: centre.x, y: centre.y };
    });
  await page.mouse.move(at.x, at.y - 60);
  await expect(deep).toHaveText(/^\d+\.\d yd deep$/);
  const near = Number.parseFloat(await deep.innerText());
  await page.mouse.move(at.x, at.y - 120);
  await expect
    .poll(async () => Number.parseFloat(await deep.innerText()))
    .toBeGreaterThan(near + 2);

  // A number typed is how deep the break is, wherever the pointer is.
  await page.keyboard.type("12");
  await expect(deep).toHaveText("12 yd deep");
  await page.mouse.click(at.x, at.y - 120);
  await page.mouse.move(at.x - 90, at.y - 120);
  await beside(page, testInfo.outputPath("line-in-hand.png"));
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await routeOf(page, z)).at(-1)?.deep ?? 0)
    .toBeGreaterThan(9);
});

test("flips and straightens a route from the three dots in its panel", async ({
  page,
}, testInfo) => {
  await gunDoublesRight(page);
  const z = await pick(page, "Z");
  await quickCallButton(page, "Quick routes", "Wheel").click();
  await inspector(page)
    .getByRole("button", { name: "Edit Wheel", exact: true })
    .click();
  await expect(linePanel(page)).toBeVisible();
  const bends = async () =>
    (await storedPlay(page)).paths
      .filter(({ playerId }) => playerId === z)
      .flatMap(({ points }) => points)
      .filter(({ control }) => control !== undefined).length;
  const across = async () => (await routeOf(page, z)).at(-1)?.across ?? 0;
  await expect.poll(across).toBeGreaterThan(1);
  const outward = await across();
  expect(await bends()).toBeGreaterThan(0);

  await runPanelMore(page, "Flip");
  await expect.poll(across).toBeCloseTo(-outward, 1);
  await runPanelMore(page, "Straighten");
  await expect.poll(bends).toBe(0);
  expect(await across()).toBeCloseTo(-outward, 1);
  await beside(page, testInfo.outputPath("wheel-flipped-and-straight.png"));

  await pressUndo(page);
  await expect.poll(bends).toBeGreaterThan(0);
});

test("keeps the men who have a job in view once the Coach opens their row", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await expect(
    inspector(page).getByRole("heading", { name: "6 of 11 need a job" }),
  ).toBeVisible();
  const z = inspector(page).getByRole("button", { name: /^Z: Thunder — / });
  await expect(z).toHaveCount(0);
  await showMenWithJobs(page);
  await expect(z).toBeVisible();

  // The device keeps the row open the next time too.
  await expect
    .poll(() => storedChrome(page))
    .toMatchObject({ open: { roster: true } });
  await page.reload();
  await expect(z).toBeVisible({ timeout: 30_000 });
  await beside(page, testInfo.outputPath("men-with-a-job.png"));
});
