import type { Locator, Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import {
  expectChosen,
  fieldChoice,
  openSettingsPage,
  pickField,
} from "./next-chrome";
import {
  artClearance,
  chooseInLibrary,
  hiddenMen,
  nextPlayAction,
  toPlaybooks,
} from "./next-library";

/**
 * The pictures on the Playbooks page. No two men touch on a Play's card or on
 * a set's, however wide the Play is, and the field fills the card's art. The
 * Preview a card's menu opens is drawn on the same dark field as the editor
 * under a dark shell, on paper under a light one, and on paper when the Coach
 * keeps the field there (ADR 0083). Pictures of the cards, the Formations
 * page and the Preview, from the starter book at a fixed size, are the
 * artifacts.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const DARK_FIELD = "rgb(20, 20, 21)";
const PAPER = "rgb(255, 255, 255)";

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Each pair of men whose symbols touch, by their place in the drawing. */
const touching = (men: readonly Box[]): string[] =>
  men.flatMap((a, at) =>
    men.slice(at + 1).flatMap((b, after) => {
      const apart =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      return apart ? [] : [`${at} and ${at + 1 + after}`];
    }),
  );

/** The men in a card's picture, measured in the picture's own units. */
const menInPicture = async (image: Locator): Promise<Box[]> => {
  await expect(image).toBeVisible();
  // The browser drew it: a picture it could not read has no size.
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0);
  return image.evaluate(async (node) => {
    const markup = await (await fetch((node as HTMLImageElement).src)).text();
    const holder = document.createElement("div");
    holder.innerHTML = markup;
    document.body.append(holder);
    const men = [
      ...holder.querySelectorAll<SVGGraphicsElement>("[data-man]"),
    ].map((man) => {
      const { x, y, width, height } = man.getBBox();
      return { x, y, width, height };
    });
    holder.remove();
    return men;
  });
};

const playCard = (main: Locator, name: string) =>
  main.locator(".pb-card").filter({
    has: main.page().getByText(name, { exact: true }),
  });

const previewPaper = (page: Page) =>
  page
    .locator(".pb-playcard-art .field-paper")
    .evaluate((node) => getComputedStyle(node).fill);

test("keeps every man clear of the next on the Play cards", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openSeededEditor(page);
  const main = await toPlaybooks(page);

  // A set with a tight end on each tackle and a split end on each sideline:
  // seven men shoulder to shoulder on the widest card there is.
  await chooseInLibrary(page, /^Formations/);
  await main
    .getByRole("button", { name: "Start a play in Gun Ace Right" })
    .click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await toPlaybooks(page);
  await chooseInLibrary(page, /^All Plays/);

  const cards = main.locator(".pb-card");
  await expect(cards).toHaveCount(9);
  for (const card of await cards.all()) {
    const name = await card.locator(".pb-card-name").innerText();
    const men = await menInPicture(card.locator(".pb-card-thumb img"));
    expect(men.length, name).toBeGreaterThanOrEqual(11);
    expect(touching(men), name).toEqual([]);
    // Nothing on the Play is drawn under the card's menu.
    expect(await artClearance(card), name).toBeGreaterThanOrEqual(0);
  }

  // The field reaches every edge of the card's art.
  const thumb = playCard(main, "Four Verticals").locator(".pb-card-thumb");
  const frame = (await thumb.boundingBox())!;
  const picture = (await thumb.locator("img").boundingBox())!;
  expect(Math.round(picture.width)).toBe(Math.round(frame.width));
  expect(frame.height - picture.height).toBeLessThanOrEqual(1);

  await page.screenshot({ path: testInfo.outputPath("play-cards.png") });
  await main.getByRole("radio", { name: "List" }).click();
  await expect(main.locator(".pb-scroll")).toHaveAttribute("data-grid", "list");
  await page.screenshot({ path: testInfo.outputPath("play-list.png") });
});

test("keeps every man clear of the next on the Formations page", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openSeededEditor(page);
  const main = await toPlaybooks(page);
  await chooseInLibrary(page, /^Formations/);
  const sets = main.locator(".pb-set-thumb");
  await expect(sets).toHaveCount(31);
  for (const card of await main.locator(".pb-card").all()) {
    const name = await card.locator(".pb-card-name").innerText();
    const men = await card.locator(".pb-set-man").evaluateAll((nodes) =>
      nodes.map((node) => {
        // A man's outline is drawn half outside his radius.
        const ring = Number.parseFloat(getComputedStyle(node).strokeWidth) / 2;
        const { x, y, width, height } = (node as SVGGraphicsElement).getBBox();
        return {
          x: x - ring,
          y: y - ring,
          width: width + ring * 2,
          height: height + ring * 2,
        };
      }),
    );
    expect(men.length, name).toBeGreaterThanOrEqual(11);
    expect(touching(men), name).toEqual([]);

    // Every man is drawn whole, and none stands under the card's plus.
    expect(await hiddenMen(card), name).toEqual([]);
  }
  await page.screenshot({ path: testInfo.outputPath("formations.png") });
  await main.locator(".pb-card").last().scrollIntoViewIfNeeded();
  await page.screenshot({
    path: testInfo.outputPath("formations-defense.png"),
  });
});

test("draws the Preview on the field the Coach works on", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openSeededEditor(page);
  await toPlaybooks(page);
  await nextPlayAction(page, "Four Verticals", "Preview");
  const dialog = page.getByRole("dialog", { name: "Four Verticals" });
  await expect(dialog.locator("[data-scene-player]")).toHaveCount(11);
  expect(await previewPaper(page)).toBe(DARK_FIELD);
  // The lines and the men trade places with the paper.
  expect(
    await dialog
      .locator('[data-scene-path][stroke="#171717"]')
      .first()
      .evaluate((node) => getComputedStyle(node).stroke),
  ).toBe("rgb(237, 237, 237)");
  // It is there to read, not to draw on.
  await expect(dialog.locator(".field-diagram")).toHaveCSS("cursor", "default");
  await page.screenshot({ path: testInfo.outputPath("preview-dark.png") });

  // A yellow sticky stays yellow, so its words stay dark.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await nextPlayAction(page, "Cover 3 — Fire Zone", "Preview");
  const sticky = page
    .getByRole("dialog", { name: "Cover 3 — Fire Zone" })
    .locator("[data-scene-label] text", { hasText: "COVER 3" });
  await expect(sticky).toHaveCSS("fill", "rgb(23, 23, 23)");
  await page.screenshot({ path: testInfo.outputPath("preview-defense.png") });
  await page.keyboard.press("Escape");
  await expect(sticky).toBeHidden();
  await nextPlayAction(page, "Four Verticals", "Preview");
  await expect(dialog.locator("[data-scene-player]")).toHaveCount(11);

  // Light, while it is open: the field is paper again.
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => previewPaper(page)).toBe(PAPER);
  await page.screenshot({ path: testInfo.outputPath("preview-light.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => previewPaper(page)).toBe(DARK_FIELD);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // A Coach who keeps the field on paper gets paper here too.
  const settings = await openSettingsPage(page, "Appearance");
  await pickField(settings, "Paper");
  await expectChosen(fieldChoice(settings, "Paper"));
  await settings.getByRole("button", { name: "Close" }).click();
  await nextPlayAction(page, "Four Verticals", "Preview");
  await expect(dialog.locator("[data-scene-player]")).toHaveCount(11);
  expect(await previewPaper(page)).toBe(PAPER);
});
