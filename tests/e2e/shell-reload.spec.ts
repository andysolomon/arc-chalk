import { test, type Page } from "@playwright/test";

import { addDefense } from "./defense-helpers";
import { expect } from "./fixtures";

/**
 * W-000009 (#283): the app opens the editor inside the tab bar's shell,
 * edits the Play there, and opens the same Play after a reload.
 *
 * It takes Playwright's own `test` and opens its addresses as written, so
 * the clean device and the seed are its own.
 */

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });

const field = (page: Page) =>
  page.getByRole("img", { name: "Stick — Thunder football play" });

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(field(page)).toBeVisible({ timeout: 30_000 });
}

test.beforeEach(async ({ page }) => {
  // A clean device once per test; the reload below keeps its Play.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("shellReload.cleared")) return;
    sessionStorage.setItem("shellReload.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
});

test("opens the tab bar, edits the Play, and keeps it after a reload", async ({
  page,
}, testInfo) => {
  await open(page, "/?seed=starter");

  const bar = tabBar(page);
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("navigation", { name: "Open Plays" })).toHaveText(
    "Stick — Thunder",
  );
  await expect(bar.getByRole("status")).toHaveText("Saved");

  // The sidebar, field and inspector edit the Play.
  await expect(page.getByRole("navigation", { name: "Sidebar" })).toBeVisible();
  await addDefense(page);
  await expect(bar.getByRole("status")).toHaveText("Saved");

  await open(page, "/");
  await expect(tabBar(page)).toBeVisible();
  await expect(page.locator("[data-scene-player]")).toHaveCount(22);
  await page.evaluate(async () => document.fonts.ready);
  await page.screenshot({
    path: testInfo.outputPath("new-shell-after-reload.png"),
  });
});
