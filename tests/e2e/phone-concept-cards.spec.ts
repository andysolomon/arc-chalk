import { expect, openSeededEditor, test } from "./fixtures";
import { expectSheetHeight, phoneSheet, sheetSettled } from "./next-phone";

/**
 * The offense's calls on a phone. The tool row's button opens the Concepts
 * alone, two to a row, with no search or filter over them. The line's call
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
  const cards = concepts.locator(".call-card");
  await expect(cards).toHaveCount(10);
  await expect(concepts.getByRole("textbox")).toHaveCount(0);

  // All ten are on the glass at once, two to a row, none cut off.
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
  await page.screenshot({ path: testInfo.outputPath("phone-concepts.png") });

  await concepts.getByRole("button", { name: "Mesh", exact: true }).tap();
  await expect(concepts).toBeHidden();
  await expect(phoneSheet(page)).toContainText("Mesh");
});

test("gives the line its call from the sheet", async ({ page }, testInfo) => {
  await openSeededEditor(page);
  const sheet = phoneSheet(page);
  await sheet.getByRole("button", { name: /^Show all \d+$/ }).tap();
  await expectSheetHeight(page, "all");
  await sheetSettled(page);
  const line = sheet.locator('[data-unit-call="line"]');
  await expect(line).toContainText("No line call yet");
  expect((await line.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({
    path: testInfo.outputPath("phone-line-call-row.png"),
  });

  await line.tap();
  const calls = page.getByRole("dialog", { name: "Line calls" });
  await calls.getByRole("button", { name: "Drive", exact: true }).tap();
  await expect(calls).toBeHidden();
  await expect(sheet).toContainText("Drive");
});
