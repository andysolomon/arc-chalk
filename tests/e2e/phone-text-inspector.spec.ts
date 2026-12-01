import type { Page } from "@playwright/test";

import { expect, openBlankEditor, shellUnderTest, test } from "./fixtures";
import { sheetSettled, sheetToPeek } from "./next-phone";

/**
 * Whether the sheet is up on the note or down at its peek. Today's sheet
 * says "full" or "peek". The new shell's (#280) says "man" for the rows of
 * the thing picked, and "peek".
 */
async function expectSheet(page: Page, up: boolean): Promise<void> {
  const sheet = page.getByRole("complementary", { name: "Play inspector" });
  if (shellUnderTest === "old") {
    await expect(sheet).toHaveAttribute("data-sheet", up ? "full" : "peek");
  } else {
    await expect(sheet).toHaveAttribute("data-height", up ? "man" : "peek");
  }
}

/**
 * A note the Coach writes or taps on its own opens the phone's sheet full on
 * its Text panel: a placed note is typed into at once, and a tapped one shows
 * what it says without a trip to the sheet's handle. The sheet on the
 * retyped note is the run's artifact. The new shell's sheet (#280) raises
 * to the note's rows the same way, and its Done puts it down.
 */

test.use({ viewport: { width: 390, height: 844 } });

test("opens the sheet on the Text panel for a note placed and for a note tapped", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible();
  const sheet = page.getByRole("complementary", { name: "Play inspector" });
  await expectSheet(page, false);

  // Placed: the sheet is full on the note and the caret is in it.
  await page.getByRole("button", { name: "Text — T" }).tap();
  const field = (await page.locator("svg.field-diagram").boundingBox())!;
  await page.touchscreen.tap(
    field.x + field.width / 2,
    field.y + field.height / 3,
  );
  await expect(page.locator("[data-scene-label]")).toHaveCount(1);
  await expectSheet(page, true);
  const text = sheet.getByRole("textbox", { name: "Label text" });
  await expect(text).toBeFocused();
  await expect(text).toHaveValue("5 Yds");
  // The sheet rose under the finger, and the tap that placed the note did
  // not go on to pick a meaning there.
  await expect(sheet.locator(".button-grid .active")).toHaveCount(0);
  await text.fill("MAX SPLIT");
  await expect(page.locator("svg.field-diagram")).toContainText("MAX SPLIT");

  // Back to the field, then the note tapped: the sheet opens on it again.
  if (shellUnderTest === "old") {
    await page.getByRole("button", { name: "Show the field" }).tap();
  } else {
    await sheetToPeek(page);
    // The field takes back the room the rows gave up, so the note moves.
    await sheetSettled(page);
  }
  await expectSheet(page, false);
  const note = (await page.locator("[data-scene-label]").boundingBox())!;
  await page.touchscreen.tap(note.x + note.width / 2, note.y + note.height / 2);
  await expectSheet(page, true);
  await expect(text).toHaveValue("MAX SPLIT");
  await text.fill("CRACK");
  await expect(page.locator("svg.field-diagram")).toContainText("CRACK");

  await sheet.screenshot({
    path: testInfo.outputPath("phone-text-inspector.png"),
  });
});
