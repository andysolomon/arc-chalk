import { type Locator } from "@playwright/test";

import { expect, test } from "./fixtures";

/**
 * The Defenses and Formations books on a phone. Their filters used to wrap to
 * as many as six lines and leave one row of cards. Each filter is one line
 * that scrolls, "All" stays beside it, and the cards get the rest.
 *
 * Each test ends on screenshots of the seeded "Stick — Thunder" at a fixed
 * viewport, so a rerun draws the same pictures.
 */

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box!;
};

/** Whether the whole of a chip shows inside the row that scrolls it. */
const showsInItsRow = (chip: Locator) =>
  chip.evaluate((node) => {
    const row = node.parentElement!.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return box.left >= row.left && box.right <= row.right;
  });

for (const viewport of [
  { width: 360, height: 780 },
  { width: 390, height: 664 },
]) {
  test.describe(`at ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("gives each filter one line and the cards most of the glass", async ({
      page,
    }, testInfo) => {
      await page.goto("/?seed=starter");
      await expect(page.locator("[data-scene-player]")).toHaveCount(11);

      for (const [keys, name, filters] of [
        ["Control+Shift+f", "Formations", ["Personnel", "Set"]],
        ["Control+Shift+d", "Defenses", ["Front", "Coverage"]],
      ] as const) {
        await page.keyboard.press(keys);
        const book = page.getByRole("dialog", { name, exact: true });
        await expect(book).toBeVisible();
        for (const filter of filters) {
          const row = book.getByRole("group", { name: filter, exact: true });
          expect((await boxOf(row)).height).toBeLessThanOrEqual(44);
        }
        const cards = await boxOf(book.locator(".browser-body"));
        expect(cards.height).toBeGreaterThan(viewport.height * 0.55);
        await page.screenshot({
          path: testInfo.outputPath(`${name.toLowerCase()}.png`),
        });
        await book.getByTitle("Close — esc").tap();
        await expect(book).toBeHidden();
      }
    });

    test("brings a picked chip into view and clears it with All", async ({
      page,
    }, testInfo) => {
      await page.goto("/?seed=starter");
      await expect(page.locator("[data-scene-player]")).toHaveCount(11);
      await page.keyboard.press("Control+Shift+d");
      const book = page.getByRole("dialog", { name: "Defenses", exact: true });
      const cards = book.locator(".browser-card");
      const every = await cards.count();

      const coverage = book.getByRole("group", { name: "Coverage" });
      const last = coverage.getByRole("button", { name: "Tampa 2" });
      expect(await showsInItsRow(last)).toBe(false);
      await last.tap();
      await expect(cards).toHaveCount(1);
      await expect.poll(() => showsInItsRow(last)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath("tampa-2.png") });

      // Scrolled to its end, the row still has "All" on the glass.
      const all = coverage.getByRole("button", { name: "All", exact: true });
      await expect(all).toBeInViewport({ ratio: 1 });
      await all.tap();
      await expect(cards).toHaveCount(every);
      await expect
        .poll(() =>
          showsInItsRow(coverage.getByRole("button", { name: "Cover 0" })),
        )
        .toBe(true);
    });
  });
}

test.describe("saving a defense of his own", () => {
  test.use({ viewport: { width: 390, height: 664 } });

  test("is under Mine, where the saved defense is kept", async ({
    page,
  }, testInfo) => {
    await page.goto("/?seed=starter");
    await expect(page.locator("[data-scene-player]")).toHaveCount(11);
    await page.keyboard.press("Control+Shift+d");
    const book = page.getByRole("dialog", { name: "Defenses", exact: true });
    await book.getByText("4-3 Cover 3", { exact: true }).tap();
    await expect(page.locator("[data-scene-player]")).toHaveCount(22);

    await page.keyboard.press("Control+Shift+d");
    const name = book.getByRole("textbox", {
      name: "Save the defense on the field as",
    });
    await expect(name).toBeHidden();
    await book.getByRole("tab", { name: "Mine" }).tap();
    await name.fill("Friday base");
    await book.getByRole("button", { name: "Save", exact: true }).tap();
    await expect(book.locator(".browser-card")).toHaveText(/Friday base/);
    // The name first, then the star, then the cross, each clear of the last.
    const row = [
      book.getByRole("button", { name: "Friday base", exact: true }),
      book.locator(".browser-star"),
      book.getByRole("button", { name: "Remove Friday base" }),
    ];
    const [saved, star, cross] = await Promise.all(row.map(boxOf));
    expect(star!.x).toBeGreaterThanOrEqual(saved!.x + saved!.width);
    expect(cross!.x).toBeGreaterThanOrEqual(star!.x + star!.width);
    await page.screenshot({ path: testInfo.outputPath("mine.png") });
  });
});
