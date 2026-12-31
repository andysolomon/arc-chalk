import type { Locator, Page } from "@playwright/test";

import { expect, openBlankEditor, test } from "./fixtures";
import { giveHim, openPanelMore } from "./next-inspector";
import {
  expectSheetHeight,
  newPhonePlay,
  phoneSheet,
  sheetSettled,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

/**
 * On a phone, a man's sheet offers only what he can be given (ADR 0108): a
 * route, a block or a motion for a receiver, a block for a lineman, one call
 * for the quarterback. It opens on the picture of what he does now, with his
 * route lit, and lists his lines under it. The sheet for each man is the run's
 * artifact.
 */

test.use({ viewport: { width: 390, height: 844 } });

/** What he can be given, by the tabs over his calls. */
const offered = (page: Page): Locator =>
  phoneSheet(page)
    .getByRole("radiogroup", { name: "Give him" })
    .getByRole("radio");

const call = (page: Page, grid: string, name: string): Locator =>
  phoneSheet(page)
    .getByRole("group", { name: grid, exact: true })
    .getByRole("button", { name, exact: true });

const open = async (page: Page): Promise<void> => {
  await page.goto("/");
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
};

test("a receiver opens on the route tree with his route lit, and is given another, then a block", async ({
  page,
}, testInfo) => {
  await open(page);
  const sheet = phoneSheet(page);
  await tapManOnPhone(page, "z");
  await sheetToRows(page);

  // The tree and his route are both in view with nothing to open.
  await expect(offered(page)).toHaveText(["Route", "Block", "Motion"]);
  await expect(offered(page).first()).toBeChecked();
  await expect(call(page, "Quick routes", "Go")).toBeInViewport({ ratio: 1 });
  const assignment = sheet.getByRole("region", {
    name: "Assignment",
    exact: true,
  });
  await expect(
    assignment.getByRole("button", { name: /^Edit Thunder/ }),
  ).toBeAttached();
  await page.screenshot({ path: testInfo.outputPath("receiver.png") });

  // A route picked puts the sheet down to the field, and is lit when his
  // sheet is raised again.
  await call(page, "Quick routes", "Post").tap();
  await expectSheetHeight(page, "closed");
  await toastGone(page);
  await sheetToRows(page);
  await expect(call(page, "Quick routes", "Post")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(assignment).toContainText("Post");
  await page.screenshot({ path: testInfo.outputPath("receiver-post.png") });

  // A block is given beside his route, and both are listed.
  await giveHim(sheet, "Block");
  await sheet
    .getByRole("group", { name: "Quick blocks" })
    .getByRole("button")
    .first()
    .tap();
  await expectSheetHeight(page, "closed");
  await toastGone(page);
  await sheetToRows(page);
  await expect(assignment.getByRole("listitem")).toHaveCount(2);

  // His three dots, in the sheet's head beside "Done", say what each action
  // does, and all four are on the screen at once.
  const more = await openPanelMore(page);
  for (const action of [
    "Flip his routes",
    "Mirror him across the ball",
    "Put him back on his spot",
    "Clear his lines",
  ]) {
    await expect(
      more.getByRole("button", { name: action, exact: true }),
    ).toBeInViewport({ ratio: 1 });
  }
  await page.screenshot({ path: testInfo.outputPath("receiver-actions.png") });

  // Cleared, he has nothing listed, and the tree has nothing lit.
  await more.getByRole("button", { name: "Clear his lines" }).tap();
  await expectSheetHeight(page, "closed");
  await toastGone(page);
  await sheetToRows(page);
  await expect(assignment).toHaveCount(0);
  await giveHim(sheet, "Route");
  await expect(
    sheet
      .getByRole("group", { name: "Quick routes" })
      .getByRole("button", { pressed: true }),
  ).toHaveCount(0);
});

test("a lineman is offered a block and nothing else, and the quarterback his call", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  const browser = await newPhonePlay(page);
  await browser.getByText("Gun Doubles Right", { exact: true }).tap();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  // A set put on picks every man in it. Escape puts the pick down.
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

  const lineman = await idOf("LT offense player");
  const sheet = phoneSheet(page);
  await tapManOnPhone(page, lineman);
  await sheetToRows(page);
  await expect(offered(page)).toHaveCount(0);
  for (const grid of ["Quick routes", "Add a pre-snap motion"]) {
    await expect(
      sheet.getByRole("group", { name: grid, exact: true }),
    ).toHaveCount(0);
  }
  await expect(call(page, "Quick blocks", "Down")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("lineman.png") });
  await call(page, "Quick blocks", "Down").tap();
  await expectSheetHeight(page, "closed");
  await toastGone(page);
  await sheetToRows(page);
  await expect(call(page, "Quick blocks", "Down")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({ path: testInfo.outputPath("lineman-blocking.png") });

  await sheet.getByRole("button", { name: "Done" }).tap();
  await sheetSettled(page);
  await page.keyboard.press("Escape");
  await tapManOnPhone(page, await idOf("Q offense player"));
  await sheetToRows(page);
  await expect(offered(page)).toHaveText(["Call", "Block", "Motion"]);
  await expect(call(page, "Quick pass calls", "3-step drop")).toBeInViewport({
    ratio: 1,
  });
  await expect(sheet.getByRole("group", { name: "Quick routes" })).toHaveCount(
    0,
  );
  await page.screenshot({ path: testInfo.outputPath("quarterback.png") });
});
