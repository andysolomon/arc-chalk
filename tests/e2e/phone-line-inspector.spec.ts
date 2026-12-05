import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addChoiceButton, openFold } from "./next-inspector";
import {
  expectSheetHeight,
  phoneSheet,
  sheetSettled,
  sheetToPeek,
  sheetToRows,
  tapManOnPhone,
} from "./next-phone";

/**
 * A picked line's inspector offers only what that line can be: a receiver's
 * route is a route and nothing else — a motion is given to the man, not made
 * out of his route (ADR 0080) — a back's line can carry the ball, and a
 * lineman's block has no kind to change and no read, conversion or choice.
 * A motion's sheet is its three choices: the type, moving or set, and a
 * note. The sheet (W-000018) raises to the picked line's panel, folds a
 * back's kinds under Kind of line and draws the read as radios. The sheets
 * on X's route and on his motion are the run's artifacts.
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
  const kindRow = sheet.getByRole("button", { name: "Kind of line" });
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
    await sheetToPeek(page);
    await page.keyboard.press("Escape");
  };

  // A back's line can be the ball's flight, a pitch or a halfback pass.
  await pickLine("rf");
  await openFold(sheet, "Kind of line");
  await expect(kinds.getByRole("radio")).toHaveText(["Route", "Ball"]);
  await putDown();

  // A lineman's block: no kind to change, no read, no conversion, no choice.
  // It is opened from his Block row.
  await tapManOnPhone(page, "ol2");
  await sheetToRows(page);
  await sheet
    .getByRole("group", { name: "Quick blocks" })
    .getByRole("button")
    .first()
    .tap();
  await expectSheetHeight(page, "peek");
  await sheetToRows(page);
  await openFold(sheet, "Block");
  await sheet.getByRole("button", { name: /^Edit / }).tap();
  await openFold(sheet, "Coaching note");
  await expect(
    sheet.getByRole("textbox", { name: "Assignment" }),
  ).toBeVisible();
  await expect(kindRow).toHaveCount(0);
  await expect(read).toHaveCount(0);
  await expect(conversion).toHaveCount(0);
  await expect(choice).toHaveCount(0);
  await putDown();

  // X's route, the screenshot in the report: a route and nothing else, so
  // no kind to pick, with the read, the conversion and the choice it runs on.
  await pickLine("rx");
  await expect(kindRow).toHaveCount(0);
  await openFold(sheet, "Read progression");
  await expect(read).toBeVisible();
  await expect(conversion).toBeVisible();
  await expect(choice).toBeVisible();
  await sheet.screenshot({ path: testInfo.outputPath("route-inspector.png") });

  // His motion is given from his own rows, by type. He is picked from "All
  // 11": on the field his route's first break sits on him.
  await sheet.getByRole("button", { name: "All 11" }).tap();
  await expectSheetHeight(page, "all");
  await sheet
    .getByRole("list", { name: "All 11" })
    .getByRole("button", { name: /^Flat / })
    .tap();
  await expectSheetHeight(page, "man");
  await openFold(sheet, "Motion at snap");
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
  await expectSheetHeight(page, "peek");
  await expect(page.getByRole("img", { name: /^X motion/ })).toHaveCount(1);

  // The row that names it opens its panel: the three choices, and nothing
  // of a route's.
  await sheetToRows(page);
  await openFold(sheet, "Motion at snap");
  await sheet
    .getByRole("button", { name: "Edit Across · set at the snap" })
    .tap();
  const types = sheet.getByRole("group", { name: "Type of motion" });
  const snap = sheet.getByRole("group", { name: "At the snap" });
  await expect(types.getByRole("button", { name: "Across" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(snap.getByRole("button", { name: "Set" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    sheet.getByRole("textbox", { name: "Coaching note" }),
  ).toBeVisible();
  await expect(kindRow).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: "Appearance" })).toHaveCount(
    0,
  );
  await expect(sheet.getByRole("button", { name: "Advanced" })).toHaveCount(0);
  await expect(read).toHaveCount(0);
  await sheet.screenshot({ path: testInfo.outputPath("motion-inspector.png") });
});
