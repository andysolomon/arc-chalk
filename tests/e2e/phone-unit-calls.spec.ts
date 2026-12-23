import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { phonePlaybooks, phoneSheet } from "./next-phone";

/**
 * The coverage on a phone (ADR 0075, issue #188): the assignments sheet's
 * peek names it, its full height reaches the Coverage row, and a coverage
 * picked there drops the sheet back to its peek so the field shows what was
 * called. The Coverages and the field with the
 * new one drawn are the run's artifacts.
 *
 * A defensive Play starts from the Playbooks page's "+ New", which opens
 * on the Defenses browser. Its sheet's peek names the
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

  const main = await phonePlaybooks(page);
  await main.getByRole("button", { name: "+ New" }).tap();
  await page.getByRole("menuitem", { name: "Defensive Play" }).tap();
  await expect(page.locator("[data-scene-player]")).toHaveCount(0);

  // 4-3 Cover 3 with its lines, over Gun Doubles Right. The new Play opens
  // on the Defenses browser already.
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

  // A set put on picks every man in it; Escape puts the pick down.
  await page.keyboard.press("Escape");
  const sheet = phoneSheet(page);
  const peekWords = sheet.locator(".next-sheet-count-words > span");
  await expect(sheet).toHaveAttribute("data-height", "peek");
  await expect(peekWords).toHaveText(["11 of 11", "Cover 3"]);

  // "All 11" heads its list with the Coverage row, a finger's height tall.
  await sheet.getByRole("button", { name: /^Show all \d+$/ }).tap();
  await expect(sheet).toHaveAttribute("data-height", "all");
  const row = sheet.locator('[data-unit-call="coverage"]');
  await expect(row).toContainText("Cover 3");
  expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await row.tap();

  // A coverage picked drops the sheet to its peek, naming the new one.
  const coverages = page.getByRole("dialog", { name: "Coverages" });
  await expect(coverages.locator(".call-card")).toHaveCount(8);
  await expect(coverages.locator('[aria-pressed="true"]')).toHaveText(
    "Cover 3Take off",
  );
  await page.screenshot({ path: testInfo.outputPath("phone-coverages.png") });
  await pickFrom(page, "Coverages", "Cover 4");
  await expect(sheet).toHaveAttribute("data-height", "peek");
  await expect(peekWords).toHaveText(["11 of 11", "Cover 4"]);
  await page
    .locator("svg.field-diagram")
    .first()
    .screenshot({ path: testInfo.outputPath("phone-cover-4.png") });
});
