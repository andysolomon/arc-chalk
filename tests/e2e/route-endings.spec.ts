import type { Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import {
  inspector,
  meshFromGunTripsRight,
  showMenWithJobs,
} from "./next-inspector";

/**
 * A route ends on the field the way its panel says it does. A call off the
 * route tree is drawn with an arrow whatever the line it replaces ended in,
 * and the ending pressed with the last leg picked is the end of the route.
 * The field and the panel after each are the run's artifacts.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const strokesOfH = (page: Page) =>
  page
    .getByRole("img", { name: /^H route/ })
    .first()
    .locator("[data-scene-path]");

async function expectEnding(page: Page, ending: string): Promise<void> {
  await expect(strokesOfH(page).last()).toHaveAttribute(
    "marker-end",
    `url(#chalk-${ending}-ink)`,
  );
}

const ending = (page: Page, name: string) =>
  inspector(page)
    .getByRole("group", { name: /^(Ending|Other endings)$/ })
    .getByRole("button", { name, exact: true });

async function openDig(page: Page, name: string): Promise<void> {
  await openSeededEditor(page);
  await meshFromGunTripsRight(page, name);
  await showMenWithJobs(page);
  await inspector(page).getByRole("button", { name: "H: DIG — Slot" }).click();
}

test("draws a Go with an arrow over a line that ended in a square", async ({
  page,
}, testInfo) => {
  await openDig(page, "Go over Land");
  const panel = inspector(page);
  await panel.getByRole("button", { name: "Edit Dig" }).click();
  await panel.getByRole("button", { name: /^Line/ }).click();
  await ending(page, "Land").click();
  await expectEnding(page, "square");

  await panel.getByRole("button", { name: "Back to H" }).click();
  await panel.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByRole("img", { name: "H route: GO" })).toHaveCount(1);
  await expectEnding(page, "arrow");
  await page.screenshot({ path: testInfo.outputPath("go-over-land.png") });
});

test("ends the route as pressed with its last leg picked", async ({
  page,
}, testInfo) => {
  await openDig(page, "Last leg");
  const panel = inspector(page);
  await panel.getByRole("button", { name: "Edit Dig" }).click();
  await panel.getByRole("button", { name: /^Line/ }).click();
  await ending(page, "Land").click();
  await expectEnding(page, "square");

  // On the leg of the Dig that runs across, clear of its bend handle.
  const spot = await strokesOfH(page)
    .last()
    .evaluate((stroke: SVGPathElement) => {
      const { x, y } = stroke
        .getPointAtLength(stroke.getTotalLength() * 0.88)
        .matrixTransform(stroke.getScreenCTM()!);
      return { x, y };
    });
  await page.mouse.click(spot.x, spot.y);
  await expect(page.locator('[data-line-highlight="segment"]')).toHaveCount(1);

  await ending(page, "Arrow").click();
  await expect(ending(page, "Arrow")).toHaveAttribute("aria-pressed", "true");
  await expectEnding(page, "arrow");
  await page.screenshot({ path: testInfo.outputPath("last-leg-arrow.png") });
});
