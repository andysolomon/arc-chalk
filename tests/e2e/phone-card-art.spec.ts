import { expect, test } from "./fixtures";
import {
  artClearance,
  chooseInLibrary,
  drawnCorner,
  hiddenMen,
  nextPlayAction,
} from "./next-library";
import { phonePlaybooks } from "./next-phone";

/**
 * The Playbooks pictures on a phone. The Preview rises on the dark field under
 * a dark shell (ADR 0083). The button in a card's corner keeps a thumb's target
 * and is drawn small enough to cover none of the picture. Pictures of the
 * Preview and the Formations page are the artifacts.
 */
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});

test("draws the Preview dark and every man of a set in view", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const main = await phonePlaybooks(page);
  const play = main.locator(".pb-card", { hasText: "Four Verticals" });
  expect((await drawnCorner(play)).target).toBeGreaterThanOrEqual(44);
  expect(await artClearance(play)).toBeGreaterThanOrEqual(0);
  await nextPlayAction(page, "Four Verticals", "Preview");
  const card = page.getByRole("dialog", { name: "Four Verticals" });
  await expect(card.locator(".field-paper")).toHaveCSS(
    "fill",
    "rgb(20, 20, 21)",
  );
  await page.screenshot({ path: testInfo.outputPath("phone-preview.png") });
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  await chooseInLibrary(page, /^Formations/);
  const sets = main.locator(".pb-card");
  await expect(sets).toHaveCount(31);
  for (const set of await sets.all()) {
    const name = await set.locator(".pb-card-name").innerText();
    expect((await drawnCorner(set)).target, name).toBeGreaterThanOrEqual(44);
    expect(await hiddenMen(set), name).toEqual([]);
  }
  await page.screenshot({ path: testInfo.outputPath("phone-formations.png") });
});
