import { expect, test } from "./fixtures";
import {
  expectSheetHeight,
  phoneSheet,
  sheetToRows,
  tapManOnPhone,
} from "./next-phone";
import { openFold } from "./next-inspector";

/**
 * On a phone, a quarterback's panel offers a quarterback's calls (drops,
 * play action, the boot, the handoff) rather than the receivers' route
 * tree. The sheet raises to his rows. Boot right draws his boot and names it
 * on the field and in "All 11". The field after the boot is the run's
 * artifact. The quick tray still draws under the sheet's chips, so the test
 * reads his panel; phone-controls-reachable marks the covered tray as a bug.
 */

test.use({ viewport: { width: 390, height: 664 } });

test("the quick tray gives a quarterback his own calls", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  const sheet = phoneSheet(page);
  await tapManOnPhone(page, "q");
  await sheetToRows(page);
  const call = (name: string) =>
    sheet.getByRole("button", { name, exact: true });
  for (const name of ["3-step drop", "5-step drop", "Play action", "Handoff"]) {
    await expect(call(name)).toHaveCount(1);
  }
  for (const name of ["Slant", "Go", "Corner"]) {
    await expect(call(name)).toHaveCount(0);
  }

  await call("Boot right").tap();
  await expectSheetHeight(page, "peek");
  await expect(
    page.getByRole("img", { name: "Q route: Boot right" }),
  ).toHaveCount(1);
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 15_000 });
  await page.screenshot({ path: testInfo.outputPath("phone-boot-right.png") });

  await sheetToRows(page);
  await openFold(sheet, "Call");
  await expect(call("Boot right")).toHaveAttribute("aria-pressed", "true");
  await sheet.getByRole("button", { name: "All 11" }).tap();
  await expect(
    sheet
      .getByRole("list", { name: "All 11" })
      .getByRole("button", { name: "Boot right Quarterback" }),
  ).toBeVisible();
});
