import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The new shell on a phone (#280, W-000018), for the phone specs that run
 * in both shells (W-000029). Under 668 px wide, or 450 px high, the new
 * shell draws a phone bar named "Tab bar", a drawer named "Sidebar", and
 * one sheet named "Play inspector" with four heights: "peek", "all", "man"
 * and "drawing". These helpers only reach the new shell's chrome. Each
 * spec keeps today's path beside them.
 */

/** The phone bar: Menu, the Play's name, Undo, Redo and More. */
export const phoneBar = (page: Page): Locator =>
  page.getByRole("banner", { name: "Tab bar" });

/** The one sheet under the field. */
export const phoneSheet = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Play inspector" });

/** The drawer that the phone bar's Menu opens. */
export const phoneDrawer = (page: Page): Locator =>
  page.getByRole("navigation", { name: "Sidebar", exact: true });

/** Checks the sheet's height: "peek", "all", "man" or "drawing". */
export async function expectSheetHeight(
  page: Page,
  height: "peek" | "all" | "man" | "drawing",
): Promise<void> {
  await expect(phoneSheet(page)).toHaveAttribute("data-height", height);
}

/** Waits for the sheet to stop springing to a new height. */
export async function sheetSettled(page: Page): Promise<void> {
  await expect
    .poll(() =>
      phoneSheet(page).evaluate((node) => node.getAnimations().length),
    )
    .toBe(0);
}

/** Where a man stands on the glass, by his scene id. */
export async function manOnGlass(
  page: Page,
  id: string,
): Promise<{ x: number; y: number }> {
  return page.locator(`[data-scene-player="${id}"]`).evaluate((node) => {
    const matrix = (node as SVGGraphicsElement).getScreenCTM();
    if (!matrix) throw new Error("The man is not drawn.");
    const at = new DOMPoint(0, 0).matrixTransform(matrix);
    return { x: at.x, y: at.y };
  });
}

/**
 * Waits for the new shell's toast to go. It sits over the top of the
 * field, so a tap there would land on it.
 */
export async function toastGone(page: Page): Promise<void> {
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 15_000 });
}

/** Taps a man on the field, once the field has stopped refitting. */
export async function tapManOnPhone(page: Page, id: string): Promise<void> {
  await sheetSettled(page);
  const at = await manOnGlass(page, id);
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator(`[data-scene-player="${id}"]`)).toHaveClass(
    /selected/,
  );
}

/**
 * Raises the sheet to the picked thing's own rows. From the peek "Show
 * all 11" brings "All 11", and a drag up on the grabber brings the rows,
 * as phone-shell-editor.spec.ts drags it. A defender has no row in "All
 * 11", so the drag reaches him too.
 */
export async function sheetToRows(page: Page): Promise<Locator> {
  const sheet = phoneSheet(page);
  if ((await sheet.getAttribute("data-height")) === "man") return sheet;
  if ((await sheet.getAttribute("data-height")) === "peek") {
    await sheet.getByRole("button", { name: /^Show all \d+$/ }).click();
    await expectSheetHeight(page, "all");
  }
  await sheetSettled(page);
  const grip = await page.locator(".next-sheet-grabber").boundingBox();
  if (!grip) throw new Error("The sheet has no grabber on screen.");
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  // Held still before the lift, so the sheet reads no fling.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 400, { steps: 14 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expectSheetHeight(page, "man");
  await sheetSettled(page);
  return sheet;
}

/** Puts the sheet down to its peek with its own button. */
export async function sheetToPeek(page: Page): Promise<void> {
  const sheet = phoneSheet(page);
  const height = await sheet.getAttribute("data-height");
  if (height === "man") {
    await sheet.getByRole("button", { name: "Done", exact: true }).click();
  } else if (height === "all") {
    await sheet.getByRole("button", { name: "Show the field" }).click();
  }
  await expectSheetHeight(page, "peek");
}

/** Opens the drawer from the phone bar's Menu. */
export async function openPhoneDrawer(page: Page): Promise<Locator> {
  await phoneBar(page).getByRole("button", { name: "Menu", exact: true }).tap();
  await expect(phoneDrawer(page)).toBeVisible();
  return phoneDrawer(page);
}

/**
 * Settings from the drawer's foot. On a phone it opens on Appearance and
 * lists its other pages under "More settings".
 */
export async function openPhoneSettings(page: Page): Promise<Locator> {
  const drawer = await openPhoneDrawer(page);
  await drawer.getByRole("button", { name: "Settings", exact: true }).tap();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  return settings;
}

/** Opens More at the phone bar's right end and returns its menu. */
export async function openPhoneMore(page: Page): Promise<Locator> {
  await phoneBar(page).getByRole("button", { name: "More", exact: true }).tap();
  const more = page.getByRole("menu", { name: "More" });
  await expect(more).toBeVisible();
  return more;
}

/**
 * A new offensive Play from the drawer's "+". It opens on the Formations
 * browser, which this returns.
 */
export async function newPlayFromDrawer(page: Page): Promise<Locator> {
  const drawer = await openPhoneDrawer(page);
  await drawer.getByRole("button", { name: "New play", exact: true }).tap();
  const browser = page.getByRole("dialog", { name: "Formations" });
  await expect(browser).toBeVisible();
  return browser;
}

/**
 * The Playbooks page from the drawer. Off the editor the phone draws the
 * narrow tab bar, whose Menu is the app menu.
 */
export async function phonePlaybooks(page: Page): Promise<Locator> {
  const drawer = await openPhoneDrawer(page);
  await drawer.getByRole("button", { name: "Playbooks", exact: true }).tap();
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/** The Game Plans page from the drawer. */
export async function phoneGamePlans(page: Page): Promise<Locator> {
  const drawer = await openPhoneDrawer(page);
  await drawer.getByRole("button", { name: "Game Plans", exact: true }).tap();
  const main = page.getByRole("main", { name: "Game Plans" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/**
 * Why a sideways phone test is fixme in the new shell: at 844×390 the bar,
 * the playback control and the sheet's peek leave the field a strip about
 * 60 px tall.
 */
export const SIDEWAYS_BUG =
  "W-000030 (#329): held sideways the new shell leaves the field a strip under the playback control and the sheet's peek, too short to work on";

/**
 * Zooms the field in or out the way a pinch does. The new shell has no zoom
 * buttons on a phone. A wheel with Control held is what a trackpad's pinch
 * sends, and the field reads it as a pinch.
 */
export async function pinchZoom(page: Page, way: "in" | "out"): Promise<void> {
  const box = await page.locator("svg.field-diagram").first().boundingBox();
  if (!box) throw new Error("The field is not on screen.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, way === "in" ? -300 : 150);
  await page.keyboard.up("Control");
}
