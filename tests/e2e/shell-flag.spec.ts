import { test, type Page } from "@playwright/test";

import { addDefense } from "./defense-helpers";
import { expect } from "./fixtures";

/**
 * W-000009 (#283): `?shell=next` opens today's editor inside the new shell
 * and the device remembers it. `?shell=old` goes back, and any other value
 * opens today's shell for that load.
 *
 * The spec tests the flag itself, so it opens its addresses as written in
 * both runs: it takes Playwright's own `test`, whose `page.goto` adds no
 * `?shell=next` under CHALK_E2E_SHELL=next.
 */

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });

/** Today's header is the one that carries the Play's name field. */
const todaysHeader = (page: Page) =>
  page.getByRole("banner").getByRole("textbox", { name: "Play name" });

const field = (page: Page) =>
  page.getByRole("img", { name: "Stick — Thunder football play" });

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(field(page)).toBeVisible({ timeout: 30_000 });
}

test.beforeEach(async ({ page }) => {
  // A clean device once per test; the reloads below keep its Play and flag.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("shellFlag.cleared")) return;
    sessionStorage.setItem("shellFlag.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
});

test("?shell=next opens the new shell, edits the Play, and stays on after a reload", async ({
  page,
}, testInfo) => {
  await open(page, "/?shell=next&seed=starter");

  const bar = tabBar(page);
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("navigation", { name: "Open Plays" })).toHaveText(
    "Stick — Thunder",
  );
  await expect(bar.getByRole("status")).toHaveText("Saved");
  await expect(todaysHeader(page)).toHaveCount(0);

  // Today's sidebar, field and inspector still edit the Play.
  await expect(page.getByRole("navigation", { name: "Sidebar" })).toBeVisible();
  await addDefense(page);
  await expect(bar.getByRole("status")).toHaveText("Saved");

  await open(page, "/");
  await expect(tabBar(page)).toBeVisible();
  await expect(todaysHeader(page)).toHaveCount(0);
  await expect(page.locator("[data-scene-player]")).toHaveCount(22);
  await page.evaluate(async () => document.fonts.ready);
  await page.screenshot({
    path: testInfo.outputPath("new-shell-after-reload.png"),
  });

  await open(page, "/?shell=old");
  await expect(todaysHeader(page)).toBeVisible();
  await expect(tabBar(page)).toHaveCount(0);

  // ?shell=old also forgets the choice.
  await open(page, "/");
  await expect(todaysHeader(page)).toBeVisible();
  await expect(tabBar(page)).toHaveCount(0);
});

test("any other shell value opens today's shell and leaves the device's choice alone", async ({
  page,
}, testInfo) => {
  await open(page, "/?shell=next&seed=starter");
  await expect(tabBar(page)).toBeVisible();

  await open(page, "/?shell=bogus");
  await expect(todaysHeader(page)).toBeVisible();
  await expect(tabBar(page)).toHaveCount(0);
  await page.evaluate(async () => document.fonts.ready);
  await page.screenshot({
    path: testInfo.outputPath("todays-shell-for-bogus.png"),
  });

  await open(page, "/");
  await expect(tabBar(page)).toBeVisible();
});
