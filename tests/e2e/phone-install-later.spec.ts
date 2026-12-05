import { expect, openSeededEditor, test } from "./fixtures";
import { installPrompts, offerInstall } from "./install-prompt";

/**
 * On a phone, "Not now" sets the install notice aside, and More keeps
 * "Install Chalk" while the browser still offers to install.
 */

test("keeps Install in More after Not now", async ({ page }, testInfo) => {
  await openSeededEditor(page);
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await offerInstall(page);

  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("button", { name: "Not now" })).toBeHidden();

  await page.getByRole("button", { name: "More", exact: true }).click();
  const install = page
    .getByRole("menu", { name: "More" })
    .getByRole("menuitem", { name: "Install Chalk" });
  await expect(install).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("install-in-more.png"),
  });
  await install.click();
  await expect.poll(() => installPrompts(page)).toBe(1);

  // Installed, the row goes.
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(page.getByRole("menu", { name: "More" })).toBeVisible();
  await expect(install).toHaveCount(0);
});
