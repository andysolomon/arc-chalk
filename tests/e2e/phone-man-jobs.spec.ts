import type { Page } from "@playwright/test";

import { expect, openBlankEditor, test } from "./fixtures";
import {
  expectSheetHeight,
  newPlayFromDrawer,
  phoneSheet,
  sheetSettled,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

/**
 * On a phone, a man's rows open on what he is asked to do now, and offer
 * only what he can be given: a route, a motion or a block for a receiver, a
 * block for a lineman, one call for the quarterback. With an assignment on
 * him those rows are folded each time he is picked. With none, the first of
 * them is open. The sheet for each man is the run's artifact.
 */

test.use({ viewport: { width: 390, height: 844 } });

const row = (page: Page, name: string) =>
  phoneSheet(page).getByRole("button", { name, exact: true });

/** The "+" rows on the sheet, in order, each with whether it is open. */
const foldsOf = (page: Page) =>
  phoneSheet(page)
    .locator(".kit-add-row-trigger")
    .evaluateAll((rows) =>
      rows.map(
        (each) =>
          `${each.querySelector(".kit-add-row-title")?.textContent}${
            each.getAttribute("aria-expanded") === "true" ? " (open)" : ""
          }`,
      ),
    );

const open = async (page: Page): Promise<void> => {
  await page.goto("/");
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
};

test("a receiver with a route opens on that route, with the rest folded", async ({
  page,
}, testInfo) => {
  await open(page);
  const sheet = phoneSheet(page);
  await tapManOnPhone(page, "z");
  await sheetToRows(page);

  const assignment = sheet.getByRole("region", {
    name: "Assignment",
    exact: true,
  });
  await expect(
    assignment.getByRole("button", { name: /^Edit Thunder/ }),
  ).toBeVisible();
  const folded = ["Route", "Motion", "Block", "Appearance"];
  expect(await foldsOf(page)).toEqual([...folded, "Flip, move or clear"]);
  await expect(row(page, "Draw route")).toBeHidden();
  await expect(row(page, "Go")).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath("receiver.png") });

  // Route holds the tree and the way to draw one. What he runs is changed
  // there, and the row is folded again when he is next opened.
  await row(page, "Route").tap();
  await expect(row(page, "Draw route")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("receiver-route.png") });
  await row(page, "Go").tap();
  await expectSheetHeight(page, "peek");
  await toastGone(page);
  await sheetToRows(page);
  await expect(assignment).toContainText("Go");
  expect(await foldsOf(page)).toEqual([...folded, "Flip, move or clear"]);

  // A block is given beside his route, and both are listed.
  await row(page, "Block").tap();
  await sheet
    .getByRole("group", { name: "Quick blocks" })
    .getByRole("button")
    .first()
    .tap();
  await expectSheetHeight(page, "peek");
  await toastGone(page);
  await sheetToRows(page);
  await expect(assignment.getByRole("listitem")).toHaveCount(2);

  // The four actions that were icons say what they do.
  await row(page, "Flip, move or clear").tap();
  for (const action of [
    "Flip his routes",
    "Mirror him across the ball",
    "Put him back on his spot",
    "Clear his lines",
  ]) {
    await expect(row(page, action)).toBeVisible();
  }
  await row(page, "Clear his lines").scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("receiver-actions.png") });

  // Cleared, he has no assignment, so the routes are open to pick from.
  await row(page, "Clear his lines").tap();
  await expectSheetHeight(page, "peek");
  await toastGone(page);
  await sheetToRows(page);
  await expect(assignment).toContainText("No route yet");
  await expect(row(page, "Route")).toHaveAttribute("aria-expanded", "true");
});

test("a lineman is offered a block and nothing else, and the quarterback his call", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  const browser = await newPlayFromDrawer(page);
  await browser.getByText("Gun Doubles Right", { exact: true }).tap();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  // A set put on picks every man in it; Escape puts the pick down.
  await page.keyboard.press("Escape");
  await toastGone(page);
  const idOf = async (label: string): Promise<string> => {
    const id = await page
      .locator(`[data-scene-player][aria-label="${label}"]`)
      .first()
      .getAttribute("data-scene-player");
    if (!id) throw new Error(`No ${label} on the field.`);
    return id;
  };

  const lineman = await idOf("player offense player");
  await tapManOnPhone(page, lineman);
  await sheetToRows(page);
  expect(await foldsOf(page)).toEqual([
    "Block (open)",
    "Appearance",
    "Flip, move or clear",
  ]);
  await page.screenshot({ path: testInfo.outputPath("lineman.png") });
  await phoneSheet(page)
    .getByRole("group", { name: "Quick blocks" })
    .getByRole("button")
    .first()
    .tap();
  await expectSheetHeight(page, "peek");
  await toastGone(page);
  await sheetToRows(page);
  expect(await foldsOf(page)).toEqual([
    "Block",
    "Appearance",
    "Flip, move or clear",
  ]);
  await page.screenshot({ path: testInfo.outputPath("lineman-blocking.png") });

  await phoneSheet(page).getByRole("button", { name: "Done" }).tap();
  await sheetSettled(page);
  await page.keyboard.press("Escape");
  await tapManOnPhone(page, await idOf("Q offense player"));
  await sheetToRows(page);
  expect(await foldsOf(page)).toEqual([
    "Call (open)",
    "Motion",
    "Block",
    "Appearance",
    "Flip, move or clear",
  ]);
  await page.screenshot({ path: testInfo.outputPath("quarterback.png") });
});
