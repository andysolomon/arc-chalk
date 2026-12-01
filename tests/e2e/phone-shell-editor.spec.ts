import { writeFile } from "node:fs/promises";

import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";

/**
 * W-000018 (#292): the new shell's editor on an iPhone, from the Paper
 * kit's boards 11, 12, 16, 17, 44, 45 and 69. Under 668 px the tabs fold
 * into the drawer; the bar holds the menu, the Play's name, Undo, Redo and
 * More; one sheet moves between four heights; playback sits on the field;
 * nothing sits in the top 47 px or the bottom 34 px.
 *
 * Runs on `phone-chromium` and `phone-webkit` at 390×844, the boards' size.
 * Ends on the baselines phone-shell-board-11.png, -12, -16, -17, -44, -45
 * and -69, one per project, and on the pictures and `insets.json` each test
 * saves. Every run starts from the Stick starter Playbook in the dark theme,
 * except the light tests, which end on -82 and -83, boards 44 and 45 in
 * light.
 */
test.use({ viewport: { width: 390, height: 844 } });
test.describe.configure({ timeout: 60_000 });

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

/** WebKit takes a while to draw a high-density screen twice over. */
const SCREENSHOT_TIMEOUT = 20_000;

/** The iPhone's status bar and home indicator, from the Paper kit's tokens.ts. */
const SAFE_TOP = 47;
const SAFE_BOTTOM = 34;

const PLAY = "Stick — Thunder";

const bar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });
const sheet = (page: Page) =>
  page.getByRole("complementary", { name: "Play inspector" });
const grabber = (page: Page) => page.locator(".next-sheet-grabber");
const allList = (page: Page) => page.getByRole("list", { name: "All 11" });

async function openEditor(
  page: Page,
  theme: "dark" | "light" = "dark",
): Promise<void> {
  // A clean device, once per test. Most boards are drawn dark, so the theme
  // is set to dark; in light the device's colour scheme decides.
  await page.addInitScript((dark) => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("phoneShellEditor.cleared")) return;
    sessionStorage.setItem("phoneShellEditor.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    if (dark) window.localStorage.setItem("chalk.theme", "dark");
  }, theme === "dark");
  await page.goto("/?shell=next&seed=starter");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(bar(page).getByRole("status")).toHaveAccessibleName("Saved");
}

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error("Not on screen.");
  return rect;
}

/** Where a man stands on the screen, by his scene id. */
async function manAt(page: Page, id: string) {
  return page.locator(`[data-scene-player="${id}"]`).evaluate((node) => {
    const matrix = (node as SVGGraphicsElement).getScreenCTM();
    if (!matrix) throw new Error("The man is not drawn.");
    const at = new DOMPoint(0, 0).matrixTransform(matrix);
    return { x: Math.round(at.x), y: Math.round(at.y) };
  });
}

/** The sheet springs to a new height; this waits for it to land. */
async function settled(page: Page): Promise<void> {
  await expect
    .poll(() => sheet(page).evaluate((node) => node.getAnimations().length))
    .toBe(0);
}

/** Where a man stands once the field has stopped refitting around him. */
async function steadyMan(page: Page, id: string) {
  let last = await manAt(page, id);
  await expect
    .poll(async () => {
      const now = await manAt(page, id);
      const still = now.x === last.x && now.y === last.y;
      last = now;
      return still;
    })
    .toBe(true);
  return last;
}

/**
 * Drags from a point by `dy` and holds still before lifting, so the sheet
 * reads no fling and lands on the height nearest where the finger let go.
 */
async function dragBy(page: Page, x: number, y: number, dy: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 14 });
  await page.waitForTimeout(120);
  await page.mouse.up();
}

async function dragGrabber(page: Page, dy: number) {
  await settled(page);
  const grip = await box(grabber(page));
  await dragBy(page, grip.x + grip.width / 2, grip.y + grip.height / 2, dy);
}

/** Geist is not bundled, so a picture pins a font both Linux machines have. */
async function pinFonts(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `*, *::before, *::after { font-family: "Liberation Sans", sans-serif !important; }
      code, kbd, .kit-keys, .next-sheet-count { font-family: "Liberation Mono", monospace !important; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
}

async function boardShot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    timeout: SCREENSHOT_TIMEOUT,
  });
}

test("folds the tabs into the drawer as board 16", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  // The bar has no tabs: the menu, the name, Undo, Redo and More.
  await expect(bar(page).getByRole("navigation")).toHaveCount(0);
  await expect(bar(page).getByRole("heading", { name: PLAY })).toBeVisible();
  for (const name of ["Menu", "Undo", "Redo", "More"]) {
    await expect(bar(page).getByRole("button", { name })).toBeVisible();
  }

  await bar(page).getByRole("button", { name: "Menu" }).click();
  const drawer = page.getByRole("navigation", { name: "Sidebar" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Playbooks" })).toBeVisible();
  await expect(
    drawer.getByRole("button", { name: "Game Plans" }),
  ).toBeVisible();
  const open = drawer.getByRole("navigation", { name: "Open Plays" });
  await expect(open.locator('[aria-current="page"]')).toContainText(PLAY);
  await expect(
    open.getByRole("button", { name: `Close ${PLAY}` }),
  ).toBeVisible();

  await pinFonts(page);
  await boardShot(page, "phone-shell-board-16.png");
  await page.screenshot({ path: testInfo.outputPath("phone-drawer.png") });

  await drawer.getByRole("button", { name: "Close the sidebar" }).click();
  await expect(drawer).toHaveCount(0);
});

test("moves the sheet between four heights as boards 17, 11, 44 and 12", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await pinFonts(page);
  await expect(sheet(page)).toHaveAttribute("data-height", "peek");

  // Y's chip opens his rows, and Draw route puts a line in his hand: the
  // sheet keeps one row while it is drawn (board 17).
  await sheet(page).getByRole("button", { name: /^Y, / }).click();
  await expect(sheet(page)).toHaveAttribute("data-height", "man");
  await sheet(page)
    .getByRole("button", { name: /^Draw route/ })
    .click();
  await expect(sheet(page)).toHaveAttribute("data-height", "drawing");
  await expect(sheet(page)).toContainText("Y · Tight end");
  // The field takes the room the man's rows gave back, so Y moves.
  await settled(page);
  const y = await steadyMan(page, "y");
  await page.touchscreen.tap(y.x, y.y - 70);
  await page.touchscreen.tap(y.x - 50, y.y - 110);
  await expect(page.getByText("2 breaks")).toBeVisible();
  await boardShot(page, "phone-shell-board-17.png");

  // Cancel puts the line down and the sheet peeks; Y, tapped on the field,
  // is picked in his chip (board 11).
  await page.getByRole("button", { name: /^Cancel/ }).click();
  await expect(sheet(page)).toHaveAttribute("data-height", "peek");
  // The field takes back the room the drawing row gave it, so Y moves.
  await settled(page);
  const yAgain = await steadyMan(page, "y");
  await page.touchscreen.tap(yAgain.x, yAgain.y);
  await expect(
    sheet(page).getByRole("button", { name: /^Y, / }),
  ).toHaveAttribute("aria-pressed", "true");
  await boardShot(page, "phone-shell-board-11.png");

  // The grabber, dragged up, brings "All 11" (board 44), then his rows (12).
  await dragGrabber(page, -280);
  await expect(sheet(page)).toHaveAttribute("data-height", "all");
  await expect(allList(page).getByRole("listitem")).toHaveCount(11);
  await boardShot(page, "phone-shell-board-44.png");

  await dragGrabber(page, -320);
  await expect(sheet(page)).toHaveAttribute("data-height", "man");
  await expect(sheet(page).getByRole("button", { name: "Done" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Next man" })).toContainText(
    "3 of 11",
  );
  await boardShot(page, "phone-shell-board-12.png");
  await page.screenshot({ path: testInfo.outputPath("phone-man-rows.png") });
});

test("scrolls the list inside the sheet, and moves the sheet from the list's top", async ({
  page,
  browserName,
}, testInfo) => {
  test.fixme(
    browserName === "webkit",
    "W-000030 (#329): on WebKit a drag down from the list's top can leave the sheet part way down while it reads peek",
  );
  await openEditor(page);
  await sheet(page).getByRole("button", { name: "Show all 11" }).click();
  await expect(sheet(page)).toHaveAttribute("data-height", "all");
  await settled(page);
  const list = allList(page);
  const before = await box(grabber(page));
  const rows = await box(list);

  // A drag up inside the list scrolls it, and the sheet holds its height.
  await dragBy(page, rows.x + rows.width / 2, rows.y + 240, -140);
  await expect
    .poll(() => list.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(60);
  await expect(sheet(page)).toHaveAttribute("data-height", "all");
  expect((await box(grabber(page))).y).toBe(before.y);
  await page.screenshot({
    path: testInfo.outputPath("phone-list-scrolled.png"),
  });

  // A drag down scrolls back to the top, then lowers the sheet a height.
  await dragBy(page, rows.x + rows.width / 2, rows.y + 40, 400);
  await expect(sheet(page)).toHaveAttribute("data-height", "peek");
  // WebKit can report no animation before the spring starts, so the
  // grabber is read until it has come down.
  await expect
    .poll(async () => (await box(grabber(page))).y)
    .toBeGreaterThan(before.y + 200);
  await settled(page);
  await page.screenshot({
    path: testInfo.outputPath("phone-sheet-lowered.png"),
  });
});

test("holds Share, Present, Print & export, Zoom and Account in More as board 45, and Share opens a sheet as board 69", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await pinFonts(page);
  await bar(page).getByRole("button", { name: "More" }).click();
  const more = page.getByRole("menu", { name: "More" });
  for (const name of [
    "Share…",
    "Present",
    "Print & export",
    "Zoom to fit",
    "Zoom to selection",
    "Account",
  ]) {
    await expect(more.getByRole("menuitem", { name })).toBeVisible();
  }
  await boardShot(page, "phone-shell-board-45.png");

  await more.getByRole("menuitem", { name: "Share…" }).click();
  const share = page.getByRole("dialog", { name: "Share" });
  await expect(share).toBeVisible();
  await expect(
    share.getByRole("heading", { name: "Share Link" }),
  ).toBeVisible();
  // A sheet: the whole width, down to the foot of the screen.
  const panel = await box(share);
  expect(panel.width).toBe(390);
  await expect
    .poll(async () => {
      const sheetBox = await box(page.locator(".nm-share-sheet"));
      return Math.round(sheetBox.y + sheetBox.height);
    })
    .toBe(844);
  await boardShot(page, "phone-shell-board-69.png");
  await page.screenshot({ path: testInfo.outputPath("phone-share-sheet.png") });

  await share.getByRole("button", { name: "Done" }).click();
  await expect(share).toHaveCount(0);
});

test.describe("in the light theme", () => {
  test.use({ colorScheme: "light" });

  test("draws the sheet at half height as board 82, board 44 in light", async ({
    page,
  }) => {
    await openEditor(page, "light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await pinFonts(page);
    await settled(page);
    const y = await steadyMan(page, "y");
    await page.touchscreen.tap(y.x, y.y);
    await expect(
      sheet(page).getByRole("button", { name: /^Y, / }),
    ).toHaveAttribute("aria-pressed", "true");
    await dragGrabber(page, -280);
    await expect(sheet(page)).toHaveAttribute("data-height", "all");
    await expect(allList(page).getByRole("listitem")).toHaveCount(11);
    await boardShot(page, "phone-shell-board-82.png");
  });

  test("holds More as board 83, board 45 in light", async ({ page }) => {
    await openEditor(page, "light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await pinFonts(page);
    await bar(page).getByRole("button", { name: "More" }).click();
    const more = page.getByRole("menu", { name: "More" });
    await expect(more.getByRole("menuitem", { name: "Account" })).toBeVisible();
    await boardShot(page, "phone-shell-board-83.png");
  });
});

test("plays the Play from the control on the field", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const playback = page.getByRole("group", { name: "Playback" });
  await expect(playback.getByRole("status")).toHaveText("Pre-snap");
  // Playback is on the field, between the bar and the sheet.
  const pill = await box(playback);
  const stage = await box(page.locator(".field-wrap"));
  expect(pill.y).toBeGreaterThan(stage.y);
  expect(pill.y + pill.height).toBeLessThanOrEqual(stage.y + stage.height);

  const x = page.locator('[data-scene-player="x"]');
  const stance = await x.getAttribute("transform");
  await playback.getByRole("button", { name: "Play" }).click();
  await expect(playback.getByRole("status")).toHaveText(/^Phase \d+$/, {
    timeout: 10_000,
  });
  await expect
    .poll(async () => x.getAttribute("transform"), { timeout: 10_000 })
    .not.toBe(stance);
  await page.screenshot({ path: testInfo.outputPath("phone-playing.png") });
});

test("keeps every control clear of the top 47 px and the bottom 34 px", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const check = async (moment: string) => {
    const boxes = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          "button, [role='button'], [role='slider'], input, [role='menuitem']",
        ),
      ]
        .map((node) => {
          const rect = node.getBoundingClientRect();
          // What a finger at its middle would touch: a control clipped by
          // the sheet or hidden under another is not on the glass.
          const hit = document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          );
          return {
            name:
              node.getAttribute("aria-label") ?? node.textContent?.trim() ?? "",
            top: Math.round(rect.top),
            bottom: Math.round(rect.bottom),
            shown:
              rect.width > 2 &&
              rect.height > 2 &&
              hit !== null &&
              (node === hit || node.contains(hit)),
          };
        })
        .filter(({ shown }) => shown),
    );
    expect(boxes.length).toBeGreaterThan(10);
    const outside = boxes.filter(
      ({ top, bottom }) => top < SAFE_TOP || bottom > 844 - SAFE_BOTTOM,
    );
    expect(outside, `${moment}: controls in the safe areas`).toEqual([]);
    return boxes;
  };

  const idle = await check("the peek");
  await sheet(page).getByRole("button", { name: /^Y, / }).click();
  await expect(sheet(page)).toHaveAttribute("data-height", "man");
  const rows = await check("his rows");
  await sheet(page).getByRole("button", { name: "Done" }).click();
  await bar(page).getByRole("button", { name: "Menu" }).click();
  const drawer = await check("the drawer");

  await writeFile(
    testInfo.outputPath("insets.json"),
    `${JSON.stringify({ idle, rows, drawer }, null, 2)}\n`,
  );
  await page.screenshot({ path: testInfo.outputPath("phone-insets.png") });
});
