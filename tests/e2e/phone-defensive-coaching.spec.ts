import type { Page } from "@playwright/test";

import { expect, shellUnderTest, test } from "./fixtures";
import { addDefense, openDefense } from "./defense-helpers";
import { storedPlay } from "./next-inspector";
import {
  phoneSheet,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

test.use({ viewport: { width: 390, height: 844 } });

/**
 * Brings the sheet up to where Defensive adjustments opens. Today's sheet
 * has it under the roster at full height. The new shell (#280) keeps it in
 * a defender's panel, so the Mike is picked and the sheet raised to his
 * rows.
 */
async function sheetWithAdjustments(page: Page): Promise<void> {
  if (shellUnderTest === "old") {
    await page
      .getByRole("button", { name: "Show all assignments", exact: true })
      .tap();
    return;
  }
  const picked = page.locator("[data-scene-player].selected");
  if ((await picked.count()) === 0) {
    const play = await storedPlay(page);
    const mike = play.players.find(
      (man) => man.unit === "defense" && man.label === "M",
    )!;
    await toastGone(page);
    await tapManOnPhone(page, mike.id);
  }
  await sheetToRows(page);
  await expect(
    phoneSheet(page).getByRole("button", { name: "Defensive adjustments" }),
  ).toBeVisible();
}

test("phone tips and defensive controls stay reachable at narrow widths", async ({
  page,
}, info) => {
  await page.goto("/");
  await addDefense(page);
  // Tips opens from Defensive adjustments, in the expanded sheet.
  await sheetWithAdjustments(page);
  await (
    await openDefense(page)
  )
    .getByRole("button", { name: "Defensive tips", exact: true })
    .tap();
  await expect(
    page.getByRole("heading", { name: "Defensive tips", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Run defense", exact: true }).tap();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Apply setup", exact: true }).tap();
  await expect
    .poll(
      async () =>
        (await storedPlay(page)).players.filter(
          (p) => p.defensiveTechnique?.showBlitzFromDepth !== undefined,
        ).length,
    )
    .toBe(3);
  await sheetWithAdjustments(page);
  const dialog = await openDefense(page);
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const bounds = await dialog.evaluate((node) => ({
      width: node.getBoundingClientRect().width,
      scroll: node.scrollWidth,
      client: node.clientWidth,
    }));
    expect(bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.scroll).toBeLessThanOrEqual(bounds.client + 1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog
    .getByRole("combobox", { name: "Offense read key", exact: true })
    .selectOption("option");
  await expect(
    dialog.getByRole("combobox", { name: "Offense read key", exact: true }),
  ).toHaveValue("option");
  await dialog
    .getByRole("combobox", { name: "Offense read key", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("phone-read-controls.png") });
  await dialog
    .getByRole("button", { name: "Defensive tips", exact: true })
    .tap();
  await page
    .getByRole("button", { name: "Reads & scramble", exact: true })
    .tap();
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("phone-defensive-tips.png") });
});
