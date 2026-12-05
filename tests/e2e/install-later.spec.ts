import { expect, openSeededEditor, test } from "./fixtures";
import { installPrompts, offerInstall } from "./install-prompt";

/**
 * "Not now" sets the install notice aside on this device, and the app menu
 * keeps "Install Chalk" while the browser still offers to install.
 */

test("keeps Install in the app menu after Not now", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "A desktop app menu.");
  await page.setViewportSize({ width: 1440, height: 960 });
  await openSeededEditor(page);
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await offerInstall(page);

  const notice = page.getByText(
    "Install Chalk to open it from the home screen, even offline.",
  );
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(notice).toBeHidden();

  const bar = page.getByRole("banner", { name: "Tab bar" });
  await bar.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("menu", { name: "Menu" });
  const install = menu.getByRole("menuitem", { name: "Install Chalk" });
  await expect(install).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("install-in-app-menu.png"),
  });
  await install.click();
  await expect.poll(() => installPrompts(page)).toBe(1);

  // Installed, the row goes.
  await bar.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("menuitem", { name: "Install Chalk" }),
  ).toHaveCount(0);
});
