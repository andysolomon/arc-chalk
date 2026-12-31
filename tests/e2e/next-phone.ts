import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The app on a phone (#280, W-000018), for the phone specs. Under 668 px
 * wide, or 450 px high, its first screen is a list named "Plays" (ADR 0096).
 * An open Play has a phone bar named "Tab bar", a screen named "Play
 * details", and one panel named "Play inspector". The panel is off the glass at
 * "closed", and floats over the dimmed field at "all" and "man" (ADR 0110,
 * ADR 0112).
 */

/** The phone bar: Back to plays, the Play's name, Undo, Redo and More. */
export const phoneBar = (page: Page): Locator =>
  page.getByRole("banner", { name: "Tab bar" });

/** The one panel over the field. Closed, it is off the glass and inert. */
export const phoneSheet = (page: Page): Locator =>
  page.getByRole("complementary", {
    name: "Play inspector",
    includeHidden: true,
  });

/** The button on the field that opens "All 11" (ADR 0112). */
export const showAll = (page: Page): Locator =>
  page.locator(".editor-stage").getByRole("button", { name: /^Show all \d+$/ });

/** The button on the field that opens the picked line's rows (ADR 0112). */
export const editLine = (page: Page): Locator =>
  page.locator(".editor-stage").getByRole("button", { name: /^Edit \w+$/ });

/** The first screen: every Play, the newest edit first (ADR 0096). */
export const phonePlays = (page: Page): Locator =>
  page.getByRole("main", { name: "Plays", exact: true });

/** The open Play's settings, on the panel that More opens. */
export const phoneDetails = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Play details", exact: true });

/** Checks what the sheet shows: "closed", "all" or "man". */
export async function expectSheetHeight(
  page: Page,
  height: "closed" | "all" | "man",
): Promise<void> {
  await expect(phoneSheet(page)).toHaveAttribute("data-height", height);
}

/**
 * Waits for the sheet to stop springing up or down. WebKit can report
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

/**
 * Taps a man on the field, which goes straight to his rows (ADR 0110). A
 * sheet that is up covers the field, so it is put down first.
 */
export async function tapManOnPhone(page: Page, id: string): Promise<void> {
  await closeSheet(page);
  await sheetSettled(page);
  const at = await manOnGlass(page, id);
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator(`[data-scene-player="${id}"]`)).toHaveClass(
    /selected/,
  );
  await expectSheetHeight(page, "man");
  await sheetSettled(page);
}

/** Taps a man and goes back to the field with him still picked. */
export async function pickManOnPhone(page: Page, id: string): Promise<void> {
  await tapManOnPhone(page, id);
  await closeSheet(page);
  await sheetSettled(page);
}

/**
 * Drags the sheet by its grabber. The finger holds still before it lifts, so
 * the sheet reads no fling.
 */
export async function dragSheet(page: Page, dy: number): Promise<void> {
  await sheetSettled(page);
  const grip = await page.locator(".next-sheet-grabber").boundingBox();
  if (!grip) throw new Error("The sheet has no grabber on screen.");
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 14 });
  await page.waitForTimeout(120);
  await page.mouse.up();
}

/**
 * The picked thing's own rows. A tap on a man has them up already. A line has
 * its own button on the field. A man picked with the panel closed is reached
 * through "All 11".
 */
export async function sheetToRows(page: Page): Promise<Locator> {
  const sheet = phoneSheet(page);
  if ((await sheet.getAttribute("data-height")) !== "man") {
    await closeSheet(page);
    if (await editLine(page).isVisible()) await editLine(page).tap();
    else {
      await showAll(page).tap();
      await sheetSettled(page);
      await sheet.locator(".next-sheet-row[aria-current]").tap();
    }
  }
  await expectSheetHeight(page, "man");
  await sheetSettled(page);
  return sheet;
}

/** Puts the panel away with its own button. */
export async function closeSheet(page: Page): Promise<void> {
  const sheet = phoneSheet(page);
  const height = await sheet.getAttribute("data-height");
  if (height === "man") {
    await sheet.getByRole("button", { name: "Done", exact: true }).click();
  } else if (height === "all") {
    await sheet.getByRole("button", { name: "Show the field" }).click();
  }
  await expectSheetHeight(page, "closed");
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
  // It slides up from the foot of the glass.
  await details.evaluate((node) =>
    Promise.all(node.getAnimations().map(({ finished }) => finished)),
  );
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
