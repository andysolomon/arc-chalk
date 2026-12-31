import { expect, openSeededEditor, test } from "./fixtures";

/**
 * The phone's Share sheet omits Present and Print, which live in More (f22).
 * Ends on a picture of the Share sheet.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("the phone's Share omits Present and Print", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);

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
