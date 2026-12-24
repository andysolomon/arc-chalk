import { expect, test } from "@playwright/test";

/**
 * The editor's baseline at the Paper chrome boards' desktop size,
 * 1440×960. The boards are the design (#280, W-000009), so a redraw is
 * checked against its own baseline, not against the original prototype.
 *
 * The baseline is captured on Linux. CI allows for the small difference in
 * how Chromium draws text on GitHub's runners.
 */
const CI_RASTERIZATION_DELTA = 0.02;

test("the editor at 1440×960", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    try {
      sessionStorage.setItem("chalk.seedStarter", "1");
      // The baseline is the everyday shell, not Thanksgiving week (ADR 0082).
      sessionStorage.setItem("chalk.season", "none");
    } catch {
      // The query string below still opts in.
    }
  });

  // The sidebar says how long ago each Play was edited (ADR 0094), so the
  // clock stands two weeks past the starter Plays.
  await page.clock.setFixedTime(new Date("2026-08-20T12:00:00Z"));
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  const bar = page.getByRole("banner", { name: "Tab bar" });
  await expect(bar.getByRole("status")).toHaveText("Saved");
  await page.evaluate(async () => document.fonts.ready);

  await expect(page).toHaveScreenshot(
    "next-shell-editor-desktop-1440x960.png",
    {
      animations: "disabled",
      caret: "hide",
      fullPage: true,
      maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    },
  );
});
