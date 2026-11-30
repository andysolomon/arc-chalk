import { expect, type Page } from "@playwright/test";

/**
 * What the print formats specs share (W-000025): a clean dark device at a
 * fixed time, the new shell's Print & export, its Preview frame and the
 * board baselines.
 */

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;
const PREPARED_AT = new Date("2026-09-13T15:00:00Z");

/** A clean device with the starter Playbook, in dark, at a fixed time. */
export async function cleanDevice(page: Page) {
  await page.clock.setFixedTime(PREPARED_AT);
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (!sessionStorage.getItem("printFormats.cleared")) {
      sessionStorage.setItem("printFormats.cleared", "1");
      window.localStorage.clear();
      indexedDB.deleteDatabase("chalk-production-beta");
    }
    sessionStorage.setItem("chalk.seedStarter", "1");
    sessionStorage.setItem("chalk.season", "none");
    // The boards are dark.
    window.localStorage.setItem("chalk.theme", "dark");
  });
}

/** The new shell's Print & export, from the command palette. */
export async function openPrintExport(page: Page) {
  await page.goto("/?shell=next");
  await expect(
    page.getByRole("img", { name: /football play$/ }).first(),
  ).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("ControlOrMeta+k");
  await page
    .getByRole("dialog", { name: "Command palette" })
    .getByPlaceholder("Type a command — formation, defense, export, clear…")
    .fill("print preview");
  // A click, not Enter, so the page is left under a pointer and a control
  // that gets focus back draws no keyboard ring in the baselines.
  await page
    .getByRole("dialog", { name: "Command palette" })
    .getByRole("menuitem", { name: /^Print preview/ })
    .first()
    .click();
  const screen = page.getByRole("region", { name: "Print & export" });
  await expect(screen).toBeVisible();
  return screen;
}

export const preview = (page: Page) =>
  page.frameLocator('iframe[title="Preview"]').locator("body");

export async function expectBoard(page: Page, name: string) {
  // The call sheet's foot names its Prepared Revision by id, new each run.
  const mask = [preview(page).locator(".foot span:last-child")];
  await page.evaluate(async () => document.fonts.ready);
  // Geist is not bundled, so the picture pins a font both Linux machines have.
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
  await expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    caret: "hide",
    mask,
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
}
