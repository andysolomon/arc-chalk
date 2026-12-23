import { type Page } from "@playwright/test";
import { selectPlayers } from "./defense-helpers";
import { expect, openSeededEditor, startNewPlay, test } from "./fixtures";

/**
 * The defense's call in the field's corner, under the offense's: what it is
 * called and its men by level, front then linebackers then secondary. It
 * keeps up as the Coach calls another coverage, and it goes when the defense
 * does. The field with both chips on it is the run's artifact.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const offense = (page: Page) => page.locator("[data-formation-status]");
const defense = (page: Page) => page.locator("[data-defense-status]");

async function putOnDefense(page: Page, name: string): Promise<void> {
  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses" });
  await browser.getByRole("textbox", { name: "Search defenses" }).fill(name);
  await browser.getByText(name, { exact: true }).click();
  await expect(browser).toBeHidden();
}

test("an offensive play names the shadow defense under its own set", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await page.keyboard.press("Escape");
  await expect(offense(page)).toBeVisible();
  await expect(defense(page)).toHaveCount(0);

  await putOnDefense(page, "Nickel Cover 2");
  await expect(defense(page)).toHaveText("NICKEL COVER 2 · 4-2-5");
  const above = (await offense(page).boundingBox())!;
  const below = (await defense(page).boundingBox())!;
  expect(below.x).toBeCloseTo(above.x, 0);
  expect(below.y).toBeGreaterThan(above.y + above.height);
  await page
    .locator(".field-wrap")
    .screenshot({ path: testInfo.outputPath("both-calls.png") });

  // Both go while a man is picked, and come back when he is put down.
  const man = await page
    .locator('[data-scene-player][aria-label="Q offense player"]')
    .getAttribute("data-scene-player");
  await selectPlayers(page, [man!]);
  await expect(offense(page)).toHaveCount(0);
  await expect(defense(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(defense(page)).toBeVisible();

  // A hidden shadow is not on the field, so nothing names it.
  await page.keyboard.press("h");
  await expect(defense(page)).toHaveCount(0);
  await expect(offense(page)).toBeVisible();
});

test("a defensive play names the coverage the Coach calls, not the one it came with", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await startNewPlay(page, "defensive");
  await expect(defense(page)).toHaveCount(0);

  await putOnDefense(page, "4-3 Cover 3");
  await expect(offense(page)).toHaveCount(0);
  await expect(defense(page)).toHaveText("4-3 COVER 3 · 4-3-4");

  await page
    .getByRole("complementary", { name: "Play inspector" })
    .locator('.play-call [data-unit-call="coverage"]')
    .click();
  const picker = page.getByRole("dialog", { name: "Coverages" });
  await picker.getByRole("button", { name: "Cover 4", exact: true }).click();
  await expect(picker).toBeHidden();
  await expect(defense(page)).toHaveText("4-3 · COVER 4 · 4-3-4");
  await page
    .locator(".field-wrap")
    .screenshot({ path: testInfo.outputPath("coverage-called.png") });
});
