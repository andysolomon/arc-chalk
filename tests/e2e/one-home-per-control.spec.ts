import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  choosePlaybooks,
  openSettingsDialog,
  openTabBarMenu,
  tabBar,
} from "./next-chrome";

/**
 * ADR 0074: every control has one home. On the Playbooks page, Settings
 * and Help sit in the app menu, as on every page. The test ends on a
 * screenshot of the seeded starter book at the desktop project's fixed
 * 1440×960 viewport, so a rerun on the same commit redraws the same
 * picture.
 */
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "Desktop chrome; the phone has phone-one-home-per-control.spec.ts.",
);

/** The seeded starter book, kept across a reload (the fixture seeds once). */
const openStarter = async (page: Page) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
};

test("the Playbooks page carries Help and Settings in the app menu", async ({
  page,
}, testInfo) => {
  await openStarter(page);
  // Playbooks keeps Settings and Help in the app menu at the tab bar's
  // left, as every page does.
  await choosePlaybooks(page);
  await expect(page.getByRole("main", { name: "Playbooks" })).toBeVisible();

  // Settings opens over the page, and Escape puts it away without
  // leaving the page for the editor.
  const settings = await openSettingsDialog(page);
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await expect(page.getByRole("main", { name: "Playbooks" })).toBeVisible();

  // The top bar says which page this is, beside Game Plans. The app menu
  // has it too, with Help: the shortcuts and the tour.
  await expect(
    tabBar(page).getByRole("button", { name: "Playbooks", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  const menu = await openTabBarMenu(page, "Menu");
  for (const name of ["Playbooks", "Shortcuts", "Demo"]) {
    await expect(menu.getByRole("menuitem", { name })).toBeVisible();
  }
  await page.screenshot({
    path: testInfo.outputPath("playbooks-header-help.png"),
  });
});
