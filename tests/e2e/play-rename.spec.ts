import type { Page } from "@playwright/test";

import { expect, openSeededEditor, savedOnDevice, test } from "./fixtures";
import {
  chooseInLibrary,
  nextPlayAction,
  nextPlayNames,
  toPlaybooks,
} from "./next-library";

/**
 * Renaming a Play from the Playbooks page, without opening it first: a Play
 * of the book is renamed from its actions menu, and the Play in the editor
 * from its card. The editor's name follows, Undo takes the rename back, and
 * a fresh tab finds the new names saved. The run ends with a screenshot of
 * the book's plays under their new names.
 */
test.use({ viewport: { width: 1280, height: 860 } });

/** The open book's Plays as a list, on the book's own page from the library list. */
const openBookPlays = async (page: Page) => {
  const main = await toPlaybooks(page);
  await chooseInLibrary(page, /^Chalk Starter Playbook/);
  await main
    .getByRole("radiogroup", { name: "Layout" })
    .getByRole("radio", { name: "List" })
    .click();
};

const playNames = (page: Page) => nextPlayNames(page);

/** The rename window from a Play's actions menu. */
const renameFrom = async (page: Page, play: string) => {
  await nextPlayAction(page, play, "Rename…");
  return page.getByRole("dialog", { name: `Rename “${play}”` });
};

/** The open Play's name, as the field names itself. */
const expectEditorName = async (page: Page, name: string) => {
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible();
};

test("renames plays from the Playbooks page", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await openSeededEditor(page);
  await openBookPlays(page);
  await expect(playNames(page)).toHaveCount(8);

  // A Play not in the editor, renamed from its menu.
  const names = await playNames(page).allTextContents();
  const other = names.find((name) => name !== "Stick — Thunder")!;
  const sheet = await renameFrom(page, other);
  const field = sheet.getByRole("textbox", { name: "Play name" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(other);
  // An empty name is not saved.
  await field.fill("   ");
  await expect(sheet.getByRole("button", { name: "Save" })).toBeDisabled();
  await field.fill("Trips Right — Y Corner");
  await field.press("Enter");
  await expect(sheet).toBeHidden();
  await expect(playNames(page)).toContainText(["Trips Right — Y Corner"]);
  await expect(playNames(page)).not.toContainText([other]);

  // The Play in the editor, renamed from its card: its menu's Preview,
  // since a press on the card opens it.
  await nextPlayAction(page, "Stick — Thunder", "Preview");
  const card = page.getByRole("dialog", {
    name: "Stick — Thunder",
    exact: true,
  });
  await card
    .getByRole("button", { name: "Rename Stick — Thunder", exact: true })
    .click();
  const cardField = card.getByRole("textbox", { name: "Play name" });
  await expect(cardField).toBeFocused();
  // The arrows move the caret here, not the card to another Play.
  await cardField.press("ArrowLeft");
  await expect(card).toBeVisible();
  await cardField.fill("Stick — Lightning");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  const renamed = page.getByRole("dialog", {
    name: "Stick — Lightning",
    exact: true,
  });
  await expect(
    renamed.getByRole("heading", { name: "Stick — Lightning" }),
  ).toHaveText("Stick — Lightning");
  await renamed.getByRole("button", { name: "Back to the editor" }).click();

  // The editor reads the new name, and Undo takes it back.
  await expectEditorName(page, "Stick — Lightning");
  await page.keyboard.press("Control+z");
  await expectEditorName(page, "Stick — Thunder");
  await page.keyboard.press("Control+Shift+z");
  await expectEditorName(page, "Stick — Lightning");
  await expect(savedOnDevice(page)).toBeVisible();

  // Saved on this device: a new tab finds both names.
  const context = page.context();
  await page.close();
  const again = await context.newPage();
  await again.goto("/");
  await expect(
    again.getByRole("img", { name: "Stick — Lightning football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await openBookPlays(again);
  await expect(playNames(again)).toContainText([
    "Stick — Lightning",
    "Trips Right — Y Corner",
  ]);
  await again.locator(".pb-scroll").hover({ position: { x: 1, y: 1 } });
  await again.screenshot({
    path: testInfo.outputPath("play-rename-book.png"),
    fullPage: true,
  });
});
