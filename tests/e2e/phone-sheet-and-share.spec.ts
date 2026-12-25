import { expect, openSeededEditor, test } from "./fixtures";

/**
 * Verifies phone field room and chrome deduplication (f12 & f22): picking a
 * player opens the sheet to half height so the field stays visible above it,
 * and the Share sheet omits Present and Print (which live in More).
 */
test.use({ viewport: { width: 390, height: 844 } });

test("phone sheet stops at half height when picking a player, and Share omits Present and Print", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);

  // Pick Z from the sheet's peek row to open his panel.
  const sheet = page.getByRole("complementary", { name: "Play inspector" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: /^Z, / }).tap();
  await expect(sheet).toHaveAttribute("data-height", "man");
  await expect(
    sheet.getByRole("button", { name: "Done", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => sheet.evaluate((node) => node.getAnimations().length))
    .toBe(0);

  // The sheet stops near half the viewport, leaving the field visible above it.
  // Its element stays full height and slides down via translateY inside the
  // clipped frame, so the visible height is the distance from its top edge to
  // the bottom of the screen.
  const sheetBox = (await sheet.boundingBox())!;
  expect(sheetBox.y).toBeGreaterThanOrEqual(320);
  expect(844 - sheetBox.y).toBeLessThanOrEqual(520);

  const playerBox = (await page
    .locator('[data-scene-player="z"]')
    .boundingBox())!;
  expect(playerBox.y + playerBox.height).toBeLessThanOrEqual(sheetBox.y + 8);
  await page.screenshot({
    path: testInfo.outputPath("phone-man-half-height.png"),
  });

  // Close sheet back to peek, then verify More vs Share deduplication.
  await sheet.getByRole("button", { name: "Done", exact: true }).tap();
  const bar = page.getByRole("banner", { name: "Tab bar" });
  await bar.getByRole("button", { name: "More", exact: true }).tap();
  const more = page.getByRole("menu", { name: "More" });
  await expect(more.getByRole("menuitem", { name: "Present" })).toBeVisible();
  await expect(
    more.getByRole("menuitem", { name: "Print & export" }),
  ).toBeVisible();

  await more.getByRole("menuitem", { name: "Share…" }).tap();
  const share = page.getByRole("dialog", { name: "Share" });
  await expect(share).toBeVisible();
  await expect(share.getByRole("menuitem", { name: "Present" })).toHaveCount(0);
  await expect(share.getByRole("menuitem", { name: "Print…" })).toHaveCount(0);
  await expect(
    share.getByRole("menuitem", { name: "Export PNG" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("phone-share-no-duplicates.png"),
  });
});
