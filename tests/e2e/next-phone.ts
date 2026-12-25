import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The app on a phone (#280, W-000018), for the phone specs. Under 668 px
 * wide, or 450 px high, its first screen is a list named "Plays" (ADR 0096).
 * An open Play has a phone bar named "Tab bar", a drawer named "Play
 * details", and one sheet named "Play inspector" with four heights: "peek",
 * "all", "man" and "drawing".
 */

/** The phone bar: Back to plays, the Play's name, Undo, Redo and More. */
export const phoneBar = (page: Page): Locator =>
  page.getByRole("banner", { name: "Tab bar" });

/** The one sheet under the field. */
export const phoneSheet = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Play inspector" });

/** The first screen: every Play, the newest edit first (ADR 0096). */
export const phonePlays = (page: Page): Locator =>
  page.getByRole("main", { name: "Plays", exact: true });

/** The open Play's settings, in the drawer that More opens. */
export const phoneDetails = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Play details", exact: true });

/** Checks the sheet's height: "peek", "all", "man" or "drawing". */
export async function expectSheetHeight(
  page: Page,
  height: "peek" | "all" | "man" | "drawing",
): Promise<void> {
  await expect(phoneSheet(page)).toHaveAttribute("data-height", height);
}

/**
 * Waits for the sheet to stop springing to a new height. WebKit can report
 * no animation before the spring has started, so the sheet's top must also
 * hold still for 150 ms.
 */
export async function sheetSettled(page: Page): Promise<void> {
  await expect
    .poll(() =>
      phoneSheet(page).evaluate(async (node) => {
        const top = node.getBoundingClientRect().top;
        await new Promise((done) => setTimeout(done, 150));
        return (
          node.getAnimations().length === 0 &&
          node.getBoundingClientRect().top === top
        );
      }),
    )
    .toBe(true);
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
 * Waits for the toast to go. It sits over the top of the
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
 * all 11" brings "All 11". The picked man's row there opens his rows. A
 * defender has no row in "All 11", so a drag up on the grabber brings his,
 * as phone-shell-editor.spec.ts drags it.
 */
export async function sheetToRows(page: Page): Promise<Locator> {
  const sheet = phoneSheet(page);
  if ((await sheet.getAttribute("data-height")) === "man") return sheet;
  if ((await sheet.getAttribute("data-height")) === "peek") {
    await sheet.getByRole("button", { name: /^Show all \d+$/ }).click();
    await expectSheetHeight(page, "all");
  }
  await sheetSettled(page);
  // The picked man's row in "All 11" opens his rows. On WebKit the list can
  // fill the glass, which leaves no room to drag the grabber up.
  const picked = sheet.locator('.next-sheet-row[aria-current="true"]');
  if ((await picked.count()) > 0) {
    await picked.click();
    await expectSheetHeight(page, "man");
    await sheetSettled(page);
    return sheet;
  }
  const grip = await page.locator(".next-sheet-grabber").boundingBox();
  if (!grip) throw new Error("The sheet has no grabber on screen.");
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  // Held still before the lift, so the sheet reads no fling.
  await page.mouse.move(x, y);
  await page.mouse.down();
  // The drag ends on the glass: a sheet already tall leaves little room
  // above its grabber, and a finger that runs off the top lets go.
  await page.mouse.move(x, Math.max(y - 400, 12), { steps: 14 });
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

/** Goes back from a Play, or from Playbooks or Game Plans, to the list. */
export async function backToPlays(page: Page): Promise<Locator> {
  const plays = phonePlays(page);
  const back = phoneBar(page).getByRole("button", {
    name: "Back to plays",
    exact: true,
  });
  // Straight after a load neither is drawn yet. The list and the bar come
  // up together, so once one shows, the list is there or it is not.
  await expect(plays.or(back).first()).toBeVisible({ timeout: 30_000 });
  if (!(await plays.isVisible())) await back.tap();
  await expect(plays).toBeVisible();
  return plays;
}

/** The open Play's settings, from More. */
export async function openPhoneDetails(page: Page): Promise<Locator> {
  const more = await openPhoneMore(page);
  await more.getByRole("menuitem", { name: "Play details" }).tap();
  const details = phoneDetails(page);
  await expect(details).toBeVisible();
  return details;
}

/**
 * Settings from the foot of the list of Plays. On a phone it opens on Appearance and
 * lists its other pages under "More settings".
 */
export async function openPhoneSettings(page: Page): Promise<Locator> {
  const plays = await backToPlays(page);
  await plays.getByRole("button", { name: "Settings", exact: true }).tap();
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
 * A new offensive Play from the list's "New play". It opens on the Formations
 * browser, which this returns.
 */
export async function newPhonePlay(page: Page): Promise<Locator> {
  const plays = await backToPlays(page);
  await plays.getByRole("button", { name: "New play", exact: true }).tap();
  await page
    .getByRole("menu", { name: "New play" })
    .getByRole("menuitem", { name: "Offensive Play" })
    .tap();
  const browser = page.getByRole("dialog", { name: "Formations" });
  await expect(browser).toBeVisible();
  return browser;
}

/**
 * The Playbooks page from the list of Plays. Off the editor the phone draws the
 * narrow tab bar, whose Menu is the app menu.
 */
export async function phonePlaybooks(page: Page): Promise<Locator> {
  const plays = await backToPlays(page);
  await plays.getByRole("button", { name: "Playbooks", exact: true }).tap();
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/** The Game Plans page from the list of Plays. */
export async function phoneGamePlans(page: Page): Promise<Locator> {
  // A reload on Game Plans comes back to it, with no list to go through.
  const shown = page.getByRole("main", { name: "Game Plans" });
  if (await shown.isVisible()) return shown;
  const plays = await backToPlays(page);
  await plays.getByRole("button", { name: "Game Plans", exact: true }).tap();
  const main = page.getByRole("main", { name: "Game Plans" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/**
 * Zooms the field in or out by two steps of its zoom shortcut, Control and
 * = or -. A phone has no zoom buttons, and mobile WebKit
 * has no mouse wheel to pinch with.
 */
export async function zoomField(page: Page, way: "in" | "out"): Promise<void> {
  await expect(page.locator("svg.field-diagram").first()).toBeVisible();
  for (let step = 0; step < 2; step += 1) {
    await page.keyboard.press(way === "in" ? "Control+Equal" : "Control+Minus");
  }
}
