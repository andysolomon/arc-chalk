import { expect, openSeededEditor, test } from "./fixtures";
import {
  expectSheetHeight,
  phoneSheet,
  sheetSettled,
  showAll,
} from "./next-phone";

/**
 * The offense's calls on a phone. The tool row's button opens the Concepts
 * alone, two to a row, with no search or filter over them: the passes, and
 * the runs under them (ADR 0114). The line's call
 * has its own row at the head of "All 11". The Concepts and the sheet are
 * the artifacts, at 390×844.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("draws a concept from its picture", async ({ page }, testInfo) => {
  await openSeededEditor(page);
  await page
    .getByRole("navigation", { name: "Drawing tools" })
    .getByRole("button", { name: "Add or change the concept" })
    .tap();
  const concepts = page.getByRole("dialog", { name: "Concepts" });
  const cards = concepts
    .getByRole("region", { name: "Pass" })
    .locator(".call-card");
  const runs = concepts.getByRole("region", { name: "Run" });
  await expect(cards).toHaveCount(10);
  await expect(concepts.getByRole("textbox")).toHaveCount(0);

  // All ten passes are on the glass at once, two to a row, none cut off, and
  // the heading over the runs shows there is more.
  const boxes = await cards.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { bottom, left, right } = node.getBoundingClientRect();
      return { bottom, left, right };
    }),
  );
  expect(new Set(boxes.map(({ left }) => Math.round(left))).size).toBe(2);
  const edge = (await concepts.boundingBox())!;
  for (const box of boxes) {
    expect(box.right).toBeLessThanOrEqual(edge.x + edge.width);
    expect(box.bottom).toBeLessThanOrEqual(edge.y + edge.height);
  }
  await expect(runs.getByRole("heading")).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath("phone-concepts.png") });

  await concepts.getByRole("button", { name: "Mesh", exact: true }).tap();
  await expect(concepts).toBeHidden();
  await expect(showAll(page)).toContainText("Mesh");
});

test("draws a run from its picture", async ({ page }, testInfo) => {
  await openSeededEditor(page);
  await page
    .getByRole("navigation", { name: "Drawing tools" })
    .getByRole("button", { name: "Add or change the concept" })
    .tap();
  const concepts = page.getByRole("dialog", { name: "Concepts" });
  const runs = concepts.getByRole("region", { name: "Run" });
  await expect(runs.locator(".call-card")).toHaveCount(10);
  await runs
    .getByRole("button", { name: "Draw", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("phone-runs.png") });
  await runs.getByRole("button", { name: "Power", exact: true }).tap();
  await expect(concepts).toBeHidden();
  await expect(showAll(page)).toContainText("Power");
  await page.screenshot({ path: testInfo.outputPath("phone-power.png") });
});

test("gives the line its call from the sheet", async ({ page }, testInfo) => {
  await openSeededEditor(page);
  const sheet = phoneSheet(page);
  await showAll(page).tap();
  await expectSheetHeight(page, "all");
  await sheetSettled(page);
  const line = sheet.locator('[data-unit-call="line"]');
  await expect(line).toContainText("None yet");
  expect((await line.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({
    path: testInfo.outputPath("phone-line-call-row.png"),
  });

  await line.tap();
  const calls = page.getByRole("dialog", { name: "Line calls" });
  await calls.getByRole("button", { name: "Drive", exact: true }).tap();
  await expect(calls).toBeHidden();
  await expect(showAll(page)).toContainText("Drive");
});
