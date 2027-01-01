import { expect, openSeededEditor, test } from "./fixtures";
import {
  expectSheetHeight,
  phoneSheet,
  sheetSettled,
  showAll,
} from "./next-phone";

/**
 * A protection on a phone (ADR 0115): its row is at the head of "All 11"
 * under the line's call, and its adjustments are under the calls. The sheet
 * and the field with the protection on it are the artifacts, at 390×844.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("slides the line from the sheet and names the protection", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await showAll(page).tap();
  await expectSheetHeight(page, "all");
  await sheetSettled(page);
  const sheet = phoneSheet(page);
  const row = sheet.locator('[data-unit-call="protection"]');
  await expect(row).toContainText("None yet");
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await row.tap();

  const cards = page.getByRole("dialog", { name: "Protections" });
  await expect(cards.locator(".call-card")).toHaveCount(7);
  await page.screenshot({ path: testInfo.outputPath("phone-protections.png") });
  await cards.getByRole("button", { name: "Half slide left" }).tap();
  await expect(cards).toBeHidden();
  await expect(showAll(page)).toContainText("Half slide left");
  await page.screenshot({ path: testInfo.outputPath("phone-field.png") });

  await showAll(page).tap();
  await expectSheetHeight(page, "all");
  await sheetSettled(page);
  await sheet.getByRole("button", { name: "Protection adjustments" }).tap();
  const reset = sheet.getByRole("button", { name: "Reset protection" });
  await reset.scrollIntoViewIfNeeded();
  await expect(reset).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("phone-adjustments.png"),
  });
});
