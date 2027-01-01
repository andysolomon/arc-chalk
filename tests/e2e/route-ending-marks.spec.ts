import type { Locator, Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import { linePanel, openFold, storedPlay } from "./next-inspector";

/**
 * The mark a route ends in, where a Coach looks for it: on the field while the
 * route is still picked, and on the button that sets it. F's route in the Stick
 * starter Play has two legs, and a second click picks the one leg under it.
 * Each test ends on pictures from that Play.
 */

const ENDINGS = [
  ["Arrow", "arrow"],
  ["Dot", "dot"],
  ["Stop", "bar"],
  ["Zone", "bubble"],
  ["Curl", "hook"],
  ["Read", "diamond"],
  ["Land", "square"],
  ["Cont", "chevron"],
  ["None", "none"],
] as const;

/** The field's strokes of F's route: one, or one a leg once they differ. */
const strokes = (page: Page): Locator =>
  page.locator(
    'svg.field-diagram :is([data-scene-path="rf"], [data-scene-path^="rf-segment-"])',
  );

/** The mark a stroke is drawn with, such as "square". */
const markOf = async (stroke: Locator): Promise<string> =>
  /chalk-(\w+)-/.exec((await stroke.getAttribute("marker-end")) ?? "")?.[1] ??
  "none";

/** Clicks F's route a share of the way along it. */
async function clickRoute(page: Page, share: number): Promise<void> {
  const at = await strokes(page)
    .first()
    .evaluate((element, along) => {
      const path = element as unknown as SVGPathElement;
      const point = path
        .getPointAtLength(path.getTotalLength() * along)
        .matrixTransform(path.getScreenCTM()!);
      return { x: point.x, y: point.y };
    }, share);
  await page.mouse.click(at.x, at.y);
}

/** Picks F's route, and opens what the panel says of its line. */
async function pickRoute(page: Page, share: number): Promise<Locator> {
  await openSeededEditor(page);
  await clickRoute(page, share);
  const panel = linePanel(page);
  await expect(panel).toBeVisible();
  await openFold(panel, "Line");
  return panel;
}

const route = async (page: Page) =>
  (await storedPlay(page)).paths.find(({ id }) => id === "rf")!;

test("shows every ending on a route that is still picked", async ({
  page,
}, testInfo) => {
  // The blue handle on the route's end used to cover the mark, so "Dot" and
  // "None" looked the same until the Coach let go of the route.
  const panel = await pickRoute(page, 0.92);
  const end = await strokes(page)
    .last()
    .evaluate((element) => {
      const path = element as unknown as SVGPathElement;
      const point = path
        .getPointAtLength(path.getTotalLength())
        .matrixTransform(path.getScreenCTM()!);
      return { x: point.x, y: point.y };
    });
  const clip = { x: end.x - 16, y: end.y - 16, width: 32, height: 32 };
  const looks = new Map<string, string>();
  for (const [name, mark] of ENDINGS) {
    await panel.getByRole("button", { name, exact: true }).click();
    await expect.poll(() => markOf(strokes(page).last())).toBe(mark);
    const shot = await page.screenshot({
      clip,
      path: testInfo.outputPath(`picked-${name.toLowerCase()}.png`),
    });
    const look = shot.toString("base64");
    expect(looks.get(look), `${name} looks like another ending`).toBe(
      undefined,
    );
    looks.set(look, name);
  }
});

test("shows each ending's mark on its button", async ({ page }, testInfo) => {
  const panel = await pickRoute(page, 0.92);
  for (const [name] of ENDINGS) {
    const button = panel.getByRole("button", { name, exact: true });
    await expect(button.locator("svg")).toBeVisible();
    // The mark and the word fit on the button.
    expect(
      await button.evaluate((it) => it.scrollWidth <= it.clientWidth),
      name,
    ).toBe(true);
  }
  await panel.screenshot({ path: testInfo.outputPath("ending-marks.png") });
});

test.describe("on one leg", () => {
  // At an iPad's size the handles' targets cover most of these short legs.
  test.use({ viewport: { width: 1440, height: 960 } });

  test("marks the end of an earlier leg and leaves the route's ending", async ({
    page,
  }, testInfo) => {
    const panel = await pickRoute(page, 0.55);
    // A quick second click puts a break in. A slower one picks the leg.
    await page.waitForTimeout(600);
    await clickRoute(page, 0.55);
    await expect(page.locator('[data-line-highlight="segment"]')).toHaveCount(
      1,
    );
    const ending = await markOf(strokes(page).last());

    // A leg that runs into the next one has no mark, and the panel says so.
    const none = panel.getByRole("button", { name: "None", exact: true });
    await expect(none).toHaveAttribute("aria-pressed", "true");

    await panel.getByRole("button", { name: "Read", exact: true }).click();
    await expect.poll(() => markOf(strokes(page).first())).toBe("diamond");
    await expect.poll(() => markOf(strokes(page).last())).toBe(ending);
    await expect
      .poll(async () => (await route(page)).style.ending)
      .toBe(ending);
    await page.screenshot({ path: testInfo.outputPath("first-leg-read.png") });
  });
});
