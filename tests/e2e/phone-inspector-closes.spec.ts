import { expect, test } from "./fixtures";
import { openFold, openPanelMore } from "./next-inspector";
import {
  expectSheetHeight,
  phoneSheet,
  sheetToRows,
  showAll,
  tapManOnPhone,
} from "./next-phone";

/**
 * An option picked in the inspector is the answer (product request
 * 2026-09-29): as soon as the Coach taps a call, a shape or a colour, the
 * phone's sheet goes away, so the field shows what he chose. The
 * tablet's drawer is inspector-closes.spec. The sheet (W-000018) opens on
 * the picked man's rows, and goes away on each pick. The field with
 * every pick made is the run's artifact.
 */

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("puts the sheet away as soon as an option is picked", async ({
    page,
  }, testInfo) => {
    await page.goto("/");
    await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.locator("[data-scene-player]")).toHaveCount(11);
    const sheet = phoneSheet(page);
    const routes = await page.locator("[data-scene-path]").count();
    await tapManOnPhone(page, "q");
    await sheetToRows(page);

    // A quick call: drawn, and the sheet is out of the way.
    await sheet.getByRole("button", { name: "3-step drop" }).tap();
    await expectSheetHeight(page, "closed");
    await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);

    // A shape behind his three dots: the same, and the dots close with it.
    await sheetToRows(page);
    const more = await openPanelMore(page);
    await more.getByRole("button", { name: "Square — center" }).tap();
    await expect(more).toHaveCount(0);
    await expectSheetHeight(page, "closed");

    // His route's own panel: a line style is an option too.
    await sheetToRows(page);
    await sheet.getByRole("button", { name: /^Edit 3-step drop/ }).tap();
    await expectSheetHeight(page, "man");
    await openFold(sheet, "Line");
    await sheet.getByRole("button", { name: "Dashed" }).tap();
    await expectSheetHeight(page, "closed");

    // Going somewhere in the sheet is not picking an option: the way back
    // keeps it up, and the field's own button puts it away.
    // "All 11" opens his rows; a tap on the field would pick his route.
    await showAll(page).tap();
    await sheet
      .getByRole("list", { name: "All 11" })
      .getByRole("button", { name: /Quarterback$/ })
      .tap();
    await expectSheetHeight(page, "man");
    await sheet.getByRole("button", { name: "All 11" }).tap();
    await expectSheetHeight(page, "all");
    await sheet.getByRole("button", { name: "Show the field" }).tap();
    await expectSheetHeight(page, "closed");

    await page
      .locator("svg.field-diagram")
      .first()
      .screenshot({ path: testInfo.outputPath("phone-picks-made.png") });
  });
});
