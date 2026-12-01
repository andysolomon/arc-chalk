import { type Page } from "@playwright/test";

import { expect, shellUnderTest, test } from "./fixtures";
import { phonePlaybooks, phoneSheet } from "./next-phone";

/**
 * The coverage on a phone (ADR 0075, issue #188): the assignments sheet's
 * peek names it, its full height reaches the Coverage row, and a coverage
 * picked there drops the sheet back to its peek so the field shows what was
 * called. The field with the new coverage drawn is the run's artifact.
 *
 * The new shell (#280) starts a defensive Play from the Playbooks page's
 * "+ New", which opens on the Defenses browser. Its sheet's peek names the
 * coverage after the count, and "All 11" heads its list with the unit
 * calls.
 */

test.use({ viewport: { width: 390, height: 844 } });

async function pickFrom(page: Page, dialog: string, name: string) {
  const browser = page.getByRole("dialog", { name: dialog });
  await expect(browser).toBeVisible();
  await browser.getByText(name, { exact: true }).tap();
  await expect(browser).toBeHidden();
}

test("names the coverage in the sheet's peek and changes it from the sheet", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
    timeout: 30_000,
  });

  if (shellUnderTest === "next") {
    const main = await phonePlaybooks(page);
    await main.getByRole("button", { name: "+ New" }).tap();
    await page.getByRole("menuitem", { name: "Defensive Play" }).tap();
  } else {
    await page.getByRole("button", { name: "New play", exact: true }).tap();
    await page
      .getByRole("group", { name: "New play" })
      .getByRole("button", { name: /^New defensive play/ })
      .tap();
  }
  await expect(page.locator("[data-scene-player]")).toHaveCount(0);

  // 4-3 Cover 3 with its lines, over Gun Doubles Right. The new shell opens
  // the new Play on the Defenses browser already.
  if (shellUnderTest === "old") await page.keyboard.press("Control+Shift+d");
  const defenses = page.getByRole("dialog", { name: "Defenses" });
  const toggle = defenses.getByRole("button", { name: "With assignments" });
  if ((await toggle.getAttribute("aria-pressed")) !== "true") {
    await toggle.tap();
  }
  await defenses
    .getByRole("textbox", { name: "Search defenses" })
    .fill("4-3 Cover 3");
  await pickFrom(page, "Defenses", "4-3 Cover 3");
  await page.keyboard.press("Control+Shift+f");
  await pickFrom(page, "Formations", "Gun Doubles Right");
  await expect(page.locator("[data-scene-player]")).toHaveCount(22);

  if (shellUnderTest === "next") {
    // A set put on picks every man in it; Escape puts the pick down.
    await page.keyboard.press("Escape");
    const sheet = phoneSheet(page);
    await expect(sheet).toHaveAttribute("data-height", "peek");
    await expect(sheet).toContainText("11 of 11 · Cover 3");

    // "All 11" heads its list with the Coverage row, a finger's height tall.
    await sheet.getByRole("button", { name: /^Show all \d+$/ }).tap();
    await expect(sheet).toHaveAttribute("data-height", "all");
    const row = sheet.locator('[data-unit-call="coverage"]');
    await expect(row).toContainText("Cover 3");
    expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await row.tap();

    // A coverage picked drops the sheet to its peek, naming the new one.
    await pickFrom(page, "Unit calls", "Cover 4");
    await expect(sheet).toHaveAttribute("data-height", "peek");
    await expect(sheet).toContainText("11 of 11 · Cover 4");
    await page
      .locator("svg.field-diagram")
      .first()
      .screenshot({ path: testInfo.outputPath("phone-cover-4.png") });
    return;
  }

  // The peek says what the defense is in.
  const sheet = page.getByRole("complementary", { name: "Play inspector" });
  await expect(sheet).toHaveAttribute("data-sheet", "peek");
  await expect(sheet.locator(".sheet-calls")).toHaveText("Cover 3");

  // Full, the sheet reaches the Coverage row, a finger's height tall.
  await page.getByRole("button", { name: "Show all assignments" }).tap();
  await expect(sheet).toHaveAttribute("data-sheet", "full");
  const row = sheet.locator('.play-call [data-unit-call="coverage"]');
  await expect(row).toContainText("Cover 3");
  expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await row.tap();

  // A coverage picked drops the sheet to its peek, naming the new one.
  await pickFrom(page, "Unit calls", "Cover 4");
  await expect(sheet).toHaveAttribute("data-sheet", "peek");
  await expect(sheet.locator(".sheet-calls")).toHaveText("Cover 4");

  await page
    .locator("svg.field-diagram")
    .first()
    .screenshot({ path: testInfo.outputPath("phone-cover-4.png") });
});
