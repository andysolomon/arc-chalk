import { type Locator } from "@playwright/test";
import { expect, openSeededEditor, test } from "./fixtures";
import { manPanel, openFold } from "./next-inspector";

/**
 * A man's Appearance section stacks its controls: shapes, the Fill label and
 * its segments, then the Color label and its swatches. The section's body
 * used to lay out as plain flow, so the Fill label ran inline and the
 * swatches sat flush against the segments with no label of their own. The
 * open panel is saved as the run's artifact.
 */

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error("not laid out");
  return rect;
}

test.use({ deviceScaleFactor: 2 });

test("stacks a man's Fill and Color under their own labels", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await page
    .locator('[data-scene-player][aria-label$=" offense player"]')
    .first()
    .click({ force: true });
  // The Appearance row (board 03) stacks Shape, then Fill and Color under
  // their own labels.
  const panel = manPanel(page);
  await expect(panel).toBeVisible();
  await openFold(panel, "Appearance");
  const shapeBox = await box(panel.getByRole("group", { name: "Shape" }));
  const fillLabelBox = await box(panel.getByText("Fill", { exact: true }));
  const fillBox = await box(panel.getByRole("radiogroup", { name: "Fill" }));
  const colorLabelBox = await box(panel.getByText("Color", { exact: true }));
  const colorBox = await box(panel.getByRole("group", { name: "Color" }));
  // Each row starts at the same left edge as its label and clears the
  // row above it.
  expect(fillLabelBox.x).toBeCloseTo(shapeBox.x, 0);
  expect(fillBox.x).toBeCloseTo(fillLabelBox.x, 0);
  expect(colorLabelBox.x).toBeCloseTo(fillBox.x, 0);
  expect(colorBox.x).toBeCloseTo(colorLabelBox.x, 0);
  expect(fillLabelBox.y).toBeGreaterThanOrEqual(shapeBox.y + shapeBox.height);
  expect(fillBox.y).toBeGreaterThanOrEqual(
    fillLabelBox.y + fillLabelBox.height,
  );
  expect(colorLabelBox.y).toBeGreaterThanOrEqual(fillBox.y + fillBox.height);
  expect(colorBox.y).toBeGreaterThanOrEqual(
    colorLabelBox.y + colorLabelBox.height,
  );
  await panel.screenshot({
    path: testInfo.outputPath("player-appearance.png"),
  });
});
