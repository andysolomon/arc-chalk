import type { Page } from "@playwright/test";

import { expect, openSeededEditor, shellUnderTest, test } from "./fixtures";
import {
  chooseInLibrary,
  nextPick,
  nextPlayAction,
  nextPlayNames,
  toPlaybooks,
} from "./next-library";

/**
 * A Play selected in the open book opens its card over the page rather than
 * the editor: the Play drawn large, what it is, a walk through the book, and
 * Open in editor one press away. The cards on the page are wide enough to
 * read. The test ends with a screenshot of a Play's card.
 */

const openBook = async (page: Page) => {
  await openSeededEditor(page);
  await page
    .getByRole("navigation", { name: "Workspace views" })
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  await expect(page.locator(".book-title strong")).toHaveText(
    "Chalk Starter Playbook",
  );
};

const play = (page: Page, name: string) =>
  page.locator(".playbook-scroll [data-play-id]", { hasText: name });

test("reads a play on its card and opens it in the editor from there", async ({
  page,
}, testInfo) => {
  if (shellUnderTest === "next") {
    await readsInNewShell(page, testInfo.outputPath("play-card.png"));
    return;
  }
  await openBook(page);
  const scroller = page.locator(".playbook-scroll");
  await expect(scroller).toHaveAttribute("data-layout", "grid");

  // Wide cards — no more than four across a desk, three on an iPad — each
  // card's art at the sheet's own sixteen by nine.
  const columns = Number(await scroller.getAttribute("data-grid-columns"));
  expect(columns).toBeGreaterThanOrEqual(2);
  expect(columns).toBeLessThanOrEqual(4);
  const card = play(page, "Four Verticals");
  const art = await card.locator(".playbook-thumb").boundingBox();
  expect(art!.width).toBeGreaterThanOrEqual(300);
  expect(art!.height).toBeGreaterThanOrEqual((art!.width * 9) / 16 - 4);

  // Selecting a Play opens its card; the editor stays where it was.
  await page.getByRole("combobox", { name: "Sort plays" }).selectOption("name");
  await card.locator(".playbook-open").click();
  const dialog = page.getByRole("dialog", { name: "Four Verticals" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".playbook-card-type")).toContainText("Offense");
  const field = dialog.getByRole("img", {
    name: "Four Verticals football play",
  });
  await expect(field).toBeVisible();
  await expect(field.locator("[data-scene-player]")).not.toHaveCount(0);
  await expect(field.locator("[data-scene-path]")).not.toHaveCount(0);
  const drawn = await field.boundingBox();
  expect(drawn!.width).toBeGreaterThanOrEqual(600);

  // The arrows walk the Plays the page shows, in its order.
  const names = await page
    .locator(".playbook-scroll [data-play-id] .playbook-text strong")
    .allTextContents();
  const at = names.indexOf("Four Verticals");
  await expect(dialog.locator(".play-card-place")).toHaveText(
    `${at + 1} of ${names.length}`,
  );
  await page.keyboard.press("ArrowRight");
  const next = page.getByRole("dialog", { name: names[at + 1] });
  await expect(next).toBeVisible();
  await next.getByRole("button", { name: "Previous play" }).click();
  await expect(dialog).toBeVisible();

  // Escape closes the card and leaves the Coach on the page.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".book-title strong")).toBeVisible();

  // More… is the Play's sheet: copy, move, delete.
  await card.locator(".playbook-open").click();
  await dialog.getByRole("button", { name: "More…" }).click();
  const sheet = page.getByRole("dialog", { name: "Four Verticals" });
  await expect(sheet.getByRole("button", { name: "Delete…" })).toBeVisible();
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(sheet).toBeHidden();

  // Open in editor puts the Play on the field.
  await card.locator(".playbook-open").click();
  await expect(dialog).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("play-card.png"),
  });
  await dialog.getByRole("button", { name: "Open in editor" }).click();
  await expect(page.getByRole("textbox", { name: "Play name" })).toHaveValue(
    "Four Verticals",
  );
});

/**
 * The same card in the new shell. A press on a card opens the
 * editor there (board 07), so its menu's Preview opens the card.
 */
async function readsInNewShell(page: Page, shot: string) {
  await openSeededEditor(page);
  const main = await toPlaybooks(page);
  await chooseInLibrary(page, /^Chalk Starter Playbook/);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Chalk Starter Playbook",
  );
  const scroller = main.locator(".pb-scroll");
  await expect(scroller).toHaveAttribute("data-grid", "grid");

  // Wide cards, no more than four across a desk, each card's art at the
  // sheet's own sixteen by nine.
  const columns = Number(await scroller.getAttribute("data-columns"));
  expect(columns).toBeGreaterThanOrEqual(2);
  expect(columns).toBeLessThanOrEqual(4);
  const card = main.locator("[data-play-id]", { hasText: "Four Verticals" });
  const frame = await card.locator(".pb-card-thumb").boundingBox();
  expect(frame!.width).toBeGreaterThanOrEqual(300);
  // The picture is drawn whole inside its frame, so its own size is the art's.
  const art = await card
    .locator(".pb-card-thumb img")
    .evaluate((image: HTMLImageElement) => ({
      width: image.naturalWidth,
      height: image.naturalHeight,
    }));
  expect(art.height).toBeGreaterThanOrEqual((art.width * 9) / 16 - 4);

  // Preview opens the card; the editor stays where it was.
  await nextPick(
    main.getByRole("group", { name: "Filter plays" }),
    "Sort",
    "Name",
  );
  await nextPlayAction(page, "Four Verticals", "Preview");
  const dialog = page.getByRole("dialog", { name: "Four Verticals" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".pb-card-type")).toContainText("Offense");
  const field = dialog.getByRole("img", {
    name: "Four Verticals football play",
  });
  await expect(field).toBeVisible();
  await expect(field.locator("[data-scene-player]")).not.toHaveCount(0);
  await expect(field.locator("[data-scene-path]")).not.toHaveCount(0);
  const drawn = await field.boundingBox();
  expect(drawn!.width).toBeGreaterThanOrEqual(600);

  // The arrows walk the Plays the page shows, in its order.
  const names = await nextPlayNames(page).allTextContents();
  const at = names.indexOf("Four Verticals");
  await expect(dialog.locator(".pb-playcard-place")).toHaveText(
    `${at + 1} of ${names.length}`,
  );
  await page.keyboard.press("ArrowRight");
  const next = page.getByRole("dialog", { name: names[at + 1] });
  await expect(next).toBeVisible();
  await next.getByRole("button", { name: "Previous play" }).click();
  await expect(dialog).toBeVisible();

  // Escape closes the card and leaves the Coach on the page.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(main.getByRole("heading", { level: 1 })).toBeVisible();

  // More… is the Play's menu: copy, move, delete.
  await nextPlayAction(page, "Four Verticals", "Preview");
  await dialog.getByRole("button", { name: "More…" }).click();
  const menu = page.getByRole("menu", { name: "More…" });
  await expect(menu.getByRole("menuitem", { name: "Delete…" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();

  // Open in editor puts the Play on the field.
  await page.screenshot({ path: shot });
  await dialog.getByRole("button", { name: "Open in editor" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("img", { name: "Four Verticals football play" }),
  ).toBeVisible();
  await expect(main).toHaveCount(0);
}
