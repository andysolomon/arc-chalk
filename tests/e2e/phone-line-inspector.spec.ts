import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addChoiceButton, giveHim, openFold } from "./next-inspector";
import {
  expectSheetHeight,
  phoneSheet,
  sheetSettled,
  closeSheet,
  sheetToRows,
  tapManOnPhone,
} from "./next-phone";

/**
 * A picked line's sheet offers only what that line can be. A receiver's route
 * is a route and nothing else, since a motion is given to the man and not made
 * out of his route (ADR 0080). A back's line can carry the ball. A lineman's
 * block has no kind to change and no read, conversion or choice. A motion's
 * sheet is its three choices: the type, moving or set, and a note. The sheet
 * (W-000018) raises to the picked line's panel, folds a back's kinds under
 * Line and draws the read as radios. The sheets on X's route and on his motion
 * are the run's artifacts.
 */

/** A point part way along a drawn line, on the glass. */
const alongLine = (page: Page, id: string) =>
  page.evaluate((id) => {
    const path = document.querySelector<SVGPathElement>(
      `path[data-scene-path='${id}']`,
    );
    const matrix = path?.getScreenCTM();
    if (!path || !matrix) throw new Error(`${id} is not on the field.`);
    const point = path.getPointAtLength(path.getTotalLength() * 0.6);
    const onGlass = new DOMPoint(point.x, point.y).matrixTransform(matrix);
    return { x: onGlass.x, y: onGlass.y };
  }, id);

const tap = async (page: Page, at: { x: number; y: number }) =>
  page.touchscreen.tap(at.x, at.y);

test.use({ viewport: { width: 390, height: 844 } });

test("offers only the options that fit the picked line", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  const sheet = phoneSheet(page);
  const kinds = sheet.getByRole("radiogroup", { name: "Kind of line" });
  const read = sheet.getByRole("radiogroup", { name: "Read" });
  const conversion = sheet.getByRole("textbox", { name: "Conversion" });
  const choice = addChoiceButton(page);
  const pickLine = async (id: string) => {
    await sheetSettled(page);
    await tap(page, await alongLine(page, id));
    await sheetToRows(page);
  };
  const putDown = async () => {
    await closeSheet(page);
    await page.keyboard.press("Escape");
  };

  // A back's line can be the ball's flight, a pitch or a halfback pass.
  await pickLine("rf");
  await openFold(sheet, "Line");
  await expect(kinds.getByRole("radio")).toHaveText(["Route", "Ball"]);
  await putDown();

  // A lineman's block: no kind to change, no read, no conversion, no choice.
  // It is opened from the row that names it.
  await tapManOnPhone(page, "ol2");
  await sheetToRows(page);
  await sheet
    .getByRole("group", { name: "Quick blocks" })
    .getByRole("button")
    .first()
    .tap();
  await expectSheetHeight(page, "closed");
  await sheetToRows(page);
  await sheet.getByRole("button", { name: /^Edit / }).tap();
  await expect(
    sheet.getByRole("textbox", { name: "Assignment" }),
  ).toBeVisible();
  await openFold(sheet, "Line");
  await expect(kinds).toHaveCount(0);
  await expect(read).toHaveCount(0);
  await expect(conversion).toHaveCount(0);
  await expect(choice).toHaveCount(0);
  await putDown();

  // X's route, the screenshot in the report: a route and nothing else, so
  // no kind to pick, with the read, the conversion and the choice it runs on.
  await pickLine("rx");
  await openFold(sheet, "Line");
  await expect(kinds).toHaveCount(0);
  await expect(read).toBeVisible();
  await expect(conversion).toBeVisible();
  await expect(choice).toBeVisible();
  await sheet.screenshot({ path: testInfo.outputPath("route-inspector.png") });

  // His motion is given from his own panel, by type. He is picked from "All
  // 11": on the field his route's first break sits on him.
  await sheet.getByRole("button", { name: "All 11" }).tap();
  await expectSheetHeight(page, "all");
  await sheet
    .getByRole("list", { name: "All 11" })
    .getByRole("button", { name: /^Flat / })
    .tap();
  await expectSheetHeight(page, "man");
  await giveHim(sheet, "Motion");
  const add = sheet.getByRole("group", { name: "Add a pre-snap motion" });
  await expect(add.getByRole("button")).toHaveText([
    "Jet",
    "Orbit",
    "Across",
    "Return",
    "Shift",
  ]);
  for (const type of await add.getByRole("button").all()) {
    const box = (await type.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  await add.getByRole("button", { name: "Across" }).tap();
  await expectSheetHeight(page, "closed");
  await expect(page.getByRole("img", { name: /^X motion/ })).toHaveCount(1);

  // The row that names it opens its panel: the three choices, and nothing
  // of a route's.
  await sheetToRows(page);
  await sheet
    .getByRole("button", { name: "Edit Across · set at the snap" })
    .tap();
  const types = sheet.getByRole("group", { name: "Type of motion" });
  const snap = sheet.getByRole("radiogroup", { name: "At the snap" });
  await expect(types.getByRole("button", { name: "Across" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(snap.getByRole("radio", { name: "Set" })).toBeChecked();
  await expect(
    sheet.getByRole("textbox", { name: "Coaching note" }),
  ).toBeVisible();
  for (const row of ["Timing", "Line"]) {
    await expect(
      sheet.getByRole("button", { name: row, exact: true }),
    ).toHaveCount(0);
  }
  await expect(read).toHaveCount(0);
  await expect(conversion).toHaveCount(0);
  await sheet.screenshot({ path: testInfo.outputPath("motion-inspector.png") });
});
