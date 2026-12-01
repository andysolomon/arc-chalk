import { type Page } from "@playwright/test";

import { expect, openSeededEditor, shellUnderTest, test } from "./fixtures";
import {
  meshFromGunTripsRight as meshPlay,
  openNextFold,
} from "./next-inspector";

/**
 * On desktop, the mouse over one of a man's lines in his panel lights that
 * line on the field, and only that one. Moving off the row puts the light
 * out, and so does opening the line from the row, which takes the row away
 * under the pointer. The field with H's Dig lit is the run's artifact.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Play inspector" });

/** A new offensive play, lined up in Gun Trips Right and running Mesh. */
async function meshFromGunTripsRight(page: Page): Promise<void> {
  await openSeededEditor(page);
  await meshPlay(page, "Mesh — line hover");
}

test("lights the hovered line on the field", async ({ page }, testInfo) => {
  test.fixme(
    shellUnderTest === "next",
    "W-000030 (#329): a line's row in the man's panel does not light the line on the field",
  );
  test.setTimeout(60_000);
  await meshFromGunTripsRight(page);
  await inspector(page).getByRole("button", { name: "H: DIG — Slot" }).click();
  await openNextFold(inspector(page), "Alternate route");

  const lit = page.locator("[data-highlighted-path]");
  const dig = page.getByRole("img", { name: "H route: DIG" });
  const row = inspector(page).getByRole("button", { name: "Edit Route" });
  await expect(lit).toHaveCount(0);

  // Over the row, his Dig and nothing else is lit.
  await row.hover();
  await expect(dig.locator("[data-highlighted-path]").first()).toBeVisible();
  const litPaths = await lit.evaluateAll((nodes) => [
    ...new Set(nodes.map((node) => node.getAttribute("data-highlighted-path"))),
  ]);
  expect(litPaths).toHaveLength(1);

  await expect(page.locator(".toast")).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("dig-lit.png"),
  });

  // Off the row, the light goes out.
  await page.mouse.move(5, 5);
  await expect(lit).toHaveCount(0);

  // Opening the line from the row takes the row away; the light goes too.
  await row.hover();
  await expect(lit.first()).toBeVisible();
  await row.click();
  await expect(row).toHaveCount(0);
  await expect(lit).toHaveCount(0);
});
