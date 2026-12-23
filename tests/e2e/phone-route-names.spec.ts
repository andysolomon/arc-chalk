import { expect, test } from "./fixtures";
import {
  expectSheetHeight,
  phoneSheet,
  sheetToRows,
  tapManOnPhone,
} from "./next-phone";
import { openFold } from "./next-inspector";

/**
 * On a phone, a quick route renames the route it reshapes (issue #160):
 * Mesh, from the tool row, gives Z a corner, and Curl from his panel, which
 * the sheet raises to as his rows, leaves Z running a curl called CURL on
 * the field, in its accessible name and in "All 11". The field after the
 * rename is the run's artifact.
 */

test.use({ viewport: { width: 390, height: 664 } });

test("renames a concept's route when a quick route from the tray replaces it", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  const sheet = phoneSheet(page);
  await page
    .getByRole("navigation", { name: "Drawing tools" })
    .getByRole("button", { name: "Add or change the concept" })
    .tap();
  await page
    .getByRole("dialog", { name: "Concepts and line calls" })
    .getByRole("button", { name: /^Mesh/ })
    .first()
    .tap();
  await expect(page.getByRole("img", { name: "Z route: CORNER" })).toHaveCount(
    1,
  );
  // A set put on picks every man in it; Escape puts the pick down.
  await page.keyboard.press("Escape");

  await tapManOnPhone(page, "z");
  await sheetToRows(page);
  await openFold(sheet, "Route");
  await sheet
    .getByRole("group", { name: "Quick routes", exact: true })
    .getByRole("button", { name: "Curl", exact: true })
    .tap();
  await expectSheetHeight(page, "peek");

  await expect(page.getByRole("img", { name: "Z route: CURL" })).toHaveCount(1);
  await expect(page.getByRole("img", { name: "Z route: CORNER" })).toHaveCount(
    0,
  );
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 15_000 });
  await page.screenshot({
    path: testInfo.outputPath("phone-curl-renamed.png"),
  });

  await sheet.getByRole("button", { name: /^Show all \d+$/ }).tap();
  await expect(
    sheet
      .getByRole("list", { name: "All 11" })
      .getByRole("button", { name: /^CURL Receiver$/i }),
  ).toBeVisible();
});
