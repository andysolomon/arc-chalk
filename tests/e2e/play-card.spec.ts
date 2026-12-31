import { expect, openSeededEditor, test } from "./fixtures";
import {
  chooseInLibrary,
  nextPick,
  nextPlayAction,
  nextPlayNames,
  toPlaybooks,
} from "./next-library";

/**
 * Preview in a Play's menu opens its card over the page: the Play drawn
 * large, what it is, a walk through the book, and Open in editor one press
 * away. A press on the card itself opens the editor (board 07). The cards on
 * the page are wide enough to read. The test ends with a screenshot of a
 * Play's card.
 */

test("reads a play on its card and opens it in the editor from there", async ({
  page,
}, testInfo) => {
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
  await page.screenshot({ path: testInfo.outputPath("play-card.png") });
  await dialog.getByRole("button", { name: "Open in editor" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("img", { name: "Four Verticals football play" }),
  ).toBeVisible();
  await expect(main).toHaveCount(0);
});
