import { type Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import { openPlayFilters } from "./next-library";
import { openPhoneDrawer, phonePlaybooks } from "./next-phone";

/**
 * On a phone, focus raises the keyboard over half the glass. Opening the
 * Formations browser from the drawer's Formation row, the Playbooks page or
 * a filter leaves every text field alone (#59, #87). A filter opens as a
 * list whose first row takes the focus, so a screen reader lands in it. The
 * open filter sheet is the artifact.
 */

/** The text field that holds the caret, by its accessible name, if one does. */
const focusedField = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    return active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement
      ? active.getAttribute("aria-label")
      : null;
  });

test("a phone opens browsers and filters without raising the keyboard", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const drawer = await openPhoneDrawer(page, "Play details");
  await drawer.getByRole("button", { name: /^Formation, / }).tap();
  const browser = page.getByRole("dialog", { name: "Formations" });
  await expect(
    browser.getByRole("textbox", { name: "Search formations" }),
  ).toBeVisible();
  expect(await focusedField(page)).toBeNull();
  await browser.getByTitle("Close — esc").click();
  await expect(browser).toBeHidden();

  const main = await phonePlaybooks(page);
  await expect(
    main.getByRole("searchbox", { name: "Search plays" }),
  ).toBeVisible();
  expect(await focusedField(page)).toBeNull();
  await (
    await openPlayFilters(main)
  )
    .getByRole("button", { name: "Unit" })
    .tap();
  const list = page.getByRole("listbox");
  await expect(list).toBeVisible();
  await expect
    .poll(() => list.evaluate((node) => node.contains(document.activeElement)))
    .toBe(true);
  expect(await focusedField(page)).toBeNull();
  await page.screenshot({
    path: testInfo.outputPath("phone-filter-sheet.png"),
  });
});
