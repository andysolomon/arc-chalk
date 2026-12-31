import { writeFile } from "node:fs/promises";

import { expect, openSeededEditor, test } from "./fixtures";

/**
 * Position view prints one group of the open Play at full weight and fades
 * everyone else back (parity matrix, Exports). The command palette lists one
 * command per group.
 */

test("prints the receivers' Position view from the command palette", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "One desktop print.");
  await page.setViewportSize({ width: 1440, height: 960 });
  await openSeededEditor(page);
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });

  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette
    .getByPlaceholder("Type a command — formation, defense, export, clear…")
    .fill("position view");
  for (const group of ["Receivers", "Backs", "Line", "QB", "Defense"]) {
    await expect(
      palette.getByText(`Export: Position view — ${group}`, { exact: true }),
    ).toBeVisible();
  }

  const popup = page.waitForEvent("popup");
  await palette
    .getByText("Export: Position view — Receivers", { exact: true })
    .click();
  const sheet = await popup;
  await expect(sheet).toHaveTitle("Stick — Thunder — Receivers — Chalk");
  // The receivers' assignments are the ones listed under the diagram.
  await expect(sheet.locator("svg").first()).toBeVisible();
  await expect(sheet.locator(".as > b")).toHaveText(["X", "Y", "Z"]);

  // The sheet as printed, kept beside the run for anyone to open.
  await writeFile(
    testInfo.outputPath("position-view-receivers.html"),
    await sheet.content(),
    "utf8",
  );
  await sheet.setViewportSize({ width: 816, height: 1056 });
  await sheet.screenshot({
    path: testInfo.outputPath("position-view-receivers.png"),
    fullPage: true,
  });
  await sheet.close();
});
