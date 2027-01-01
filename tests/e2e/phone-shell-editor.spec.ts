import { writeFile } from "node:fs/promises";

import type { Locator, Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import { showAll } from "./next-phone";

/**
 * W-000018 (#292): the new shell's editor on an iPhone, from the Paper
 * kit's boards 11, 12, 16, 17, 44, 45 and 69. Under 668 px a list of
 * Plays stands in for the tabs (ADR 0096); an open Play's bar holds the way
 * back to it, the Play's name, Undo, Redo and More; one sheet floats over
 * the dimmed field (ADR 0110) and is off the glass until it is asked for (ADR
 * 0112); playback and the button for "All 11" sit on the field; the field takes
 * the rest of the glass, and nothing sits in the insets the phone
 * reports (ADR 0090).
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

/** An iPhone's status bar and home indicator, as a phone that draws the page under them reports them. */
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
  await page.goto("/?seed=starter");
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

/** The sheet springs up and down; this waits for it to land. */
async function settled(page: Page): Promise<void> {
  await expect
    .poll(() => sheet(page).evaluate((node) => node.getAnimations().length))
    .toBe(0);
}

/** Where a man stands once the field holds still. */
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
 * reads no fling.
 */
async function dragBy(page: Page, x: number, y: number, dy: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 14 });
  await page.waitForTimeout(120);
  await page.mouse.up();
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

test("lists the Plays on a screen of its own, in place of the tabs", async ({
  page,
}, testInfo) => {
  // A row says how long ago its Play was edited.
  await pinClock(page);
  await openEditor(page);
  // The bar has no tabs: the way back, the name, Undo, Redo and More.
  await expect(bar(page).getByRole("navigation")).toHaveCount(0);
  await expect(bar(page).getByRole("heading", { name: PLAY })).toBeVisible();
  for (const name of ["Back to plays", "Undo", "Redo", "More"]) {
    await expect(bar(page).getByRole("button", { name })).toBeVisible();
  }

  await bar(page).getByRole("button", { name: "Back to plays" }).click();
  const plays = page.getByRole("main", { name: "Plays" });
  await expect(plays).toBeVisible();
  await expect(plays.getByRole("button", { name: "Playbooks" })).toBeVisible();
  await expect(plays.getByRole("button", { name: "Game Plans" })).toBeVisible();
  // The Plays a wider screen lists in its sidebar, the open one marked
  // (ADR 0096).
  const open = plays.locator("[data-play][aria-current=page]");
  await expect(open).toHaveAttribute("title", PLAY);

  await pinFonts(page);
  await boardShot(page, "phone-shell-board-16.png");
  await page.screenshot({ path: testInfo.outputPath("phone-plays.png") });

  await open.click();
  await expect(plays).toHaveCount(0);
});

test("opens and closes the sheet as boards 17, 11, 12 and 44", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await pinFonts(page);
  await expect(sheet(page)).toHaveAttribute("data-height", "closed");

  // At rest the sheet is off the glass. A tap on Y opens his panel, and Draw
  // route puts a line in his hand: the sheet goes while it is drawn (board 17).
  await settled(page);
  await expect(sheet(page)).not.toBeInViewport();
  const first = await steadyMan(page, "y");
  await page.touchscreen.tap(first.x, first.y);
  await expect(sheet(page)).toHaveAttribute("data-height", "man");
  await sheet(page)
    .getByRole("button", { name: /^Draw route/ })
    .click();
  await expect(sheet(page)).toHaveAttribute("data-height", "closed");
  await expect(page.getByText("Drawing a route for Y")).toBeVisible();
  await expect(showAll(page)).toHaveCount(0);
  await settled(page);
  const y = await steadyMan(page, "y");
  await page.touchscreen.tap(y.x, y.y - 70);
  await page.touchscreen.tap(y.x - 50, y.y - 110);
  await expect(page.getByText("2 breaks")).toBeVisible();
  await boardShot(page, "phone-shell-board-17.png");

  // Cancel puts the line down. Y, tapped on the field, opens his rows, and
  // "Done" leaves him picked (board 11).
  await page.getByRole("button", { name: /^Cancel/ }).click();
  await expect(sheet(page)).toHaveAttribute("data-height", "closed");
  await settled(page);
  const yAgain = await steadyMan(page, "y");
  await page.touchscreen.tap(yAgain.x, yAgain.y);
  await expect(sheet(page)).toHaveAttribute("data-height", "man");
  await sheet(page).getByRole("button", { name: "Done" }).click();
  await settled(page);
  await expect(page.locator('[data-scene-player="y"]')).toHaveClass(/selected/);
  await boardShot(page, "phone-shell-board-11.png");

  // The button on the field brings "All 11" (board 44), with the Line call and the Protection over the eleven.
  await showAll(page).click();
  await expect(sheet(page)).toHaveAttribute("data-height", "all");
  await expect(allList(page).getByRole("listitem")).toHaveCount(13);
  await settled(page);
  await boardShot(page, "phone-shell-board-44.png");
  await sheet(page).getByRole("button", { name: "Show the field" }).click();
  await expect(sheet(page)).toHaveAttribute("data-height", "closed");

  // A tap on him goes straight to his rows again (board 12).
  await settled(page);
  const again = await steadyMan(page, "y");
  await page.touchscreen.tap(again.x, again.y);
  await expect(sheet(page)).toHaveAttribute("data-height", "man");
  await expect(sheet(page).getByRole("button", { name: "Done" })).toBeVisible();
  await expect(
    sheet(page)
      .getByRole("navigation", { name: "Men" })
      .getByRole("button", { name: "Y, Tight end" }),
  ).toHaveAttribute("aria-current", "true");
  await settled(page);
  await boardShot(page, "phone-shell-board-12.png");
  await page.screenshot({ path: testInfo.outputPath("phone-man-rows.png") });
});

test("scrolls the list inside the sheet, and moves the sheet from the list's top", async ({
  page,
}, testInfo) => {
  // Held sideways the eleven are more than the glass shows at once.
  await page.setViewportSize({ width: 844, height: 390 });
  await openEditor(page);
  await showAll(page).click();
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

  // A drag down that starts lower in the list only scrolls it back, however
  // far it goes.
  await dragBy(page, rows.x + rows.width / 2, rows.y + 40, 270);
  await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBe(0);
  await settled(page);
  await expect(sheet(page)).toHaveAttribute("data-height", "all");
  expect((await box(grabber(page))).y).toBe(before.y);

  // One that starts at the list's top pulls the sheet away.
  await dragBy(page, rows.x + rows.width / 2, rows.y + 40, 200);
  await expect(sheet(page)).toHaveAttribute("data-height", "closed");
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

  test("draws All 11 as board 82, board 44 in light", async ({ page }) => {
    await openEditor(page, "light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await pinFonts(page);
    await settled(page);
    const y = await steadyMan(page, "y");
    await page.touchscreen.tap(y.x, y.y);
    await sheet(page).getByRole("button", { name: "Done" }).click();
    await expect(page.locator('[data-scene-player="y"]')).toHaveClass(
      /selected/,
    );
    // The panel is all the way down before it comes up again, as a panel
    // turned round part way draws its text a hair off.
    await settled(page);
    await showAll(page).click();
    await expect(sheet(page)).toHaveAttribute("data-height", "all");
    await expect(allList(page).getByRole("listitem")).toHaveCount(13);
    await settled(page);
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

const playbackPill = (page: Page) =>
  page.getByRole("group", { name: "Playback" });

/** The pill opens and folds on a transition; this waits for it to land. */
async function pillSettled(page: Page, open: boolean): Promise<void> {
  await expect(playbackPill(page)).toHaveAttribute("data-open", String(open));
  await expect
    .poll(() =>
      playbackPill(page).evaluate(
        (node) => node.getAnimations({ subtree: true }).length,
      ),
    )
    .toBe(0);
  const { width } = await box(playbackPill(page));
  expect(width).toBe(open ? 214 : 44);
}

test("opens the play button into the playback pill, and folds it when the Play ends", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const playback = playbackPill(page);
  // At rest it is one round button in the field's bottom right corner.
  await pillSettled(page, false);
  await expect(playback.getByRole("button")).toHaveCount(1);
  const rest = await box(playback);
  const toolsTop = (
    await box(page.getByRole("navigation", { name: "Drawing tools" }))
  ).y;
  expect(rest.height).toBe(44);
  expect(390 - (rest.x + rest.width)).toBe(12);
  expect(toolsTop - (rest.y + rest.height)).toBeCloseTo(12, 0);
  await page.screenshot({ path: testInfo.outputPath("phone-play-rest.png") });

  const x = page.locator('[data-scene-player="x"]');
  const stance = await x.getAttribute("transform");
  // Each frame of the opening is read for where the button stands.
  await playback.evaluate((node) => {
    const button = node.querySelector(":scope > button");
    const seen: { left: number; width: number }[] = [];
    Object.assign(window, { pillFrames: seen });
    const read = () => {
      seen.push({
        left: button!.getBoundingClientRect().left,
        width: node.getBoundingClientRect().width,
      });
      if (seen.length < 60) requestAnimationFrame(read);
    };
    read();
  });
  await playback.getByRole("button", { name: "Play" }).click();
  await expect(playback.getByRole("status")).toHaveText(/^Phase \d+$/, {
    timeout: 10_000,
  });
  await expect
    .poll(async () => x.getAttribute("transform"), { timeout: 10_000 })
    .not.toBe(stance);

  await playback.getByRole("button", { name: "Pause" }).click();
  await pillSettled(page, true);
  // It opens leftward, so the thumb that pressed Play is over Pause, and
  // the button holds still on every frame while the pill grows.
  const frames = await page.evaluate(
    () =>
      (window as unknown as { pillFrames: { left: number; width: number }[] })
        .pillFrames,
  );
  expect(new Set(frames.map(({ width }) => width)).size).toBeGreaterThan(2);
  expect(
    Math.max(...frames.map(({ left }) => Math.abs(left - frames[0]!.left))),
  ).toBeLessThan(0.5);
  const open = await box(playback);
  expect(open.x + open.width).toBe(rest.x + rest.width);

  // Paused part way it stays open, and the speed is there to change.
  await playback.getByRole("button", { name: /^Speed 1\.0×/ }).click();
  await expect(
    playback.getByRole("button", { name: /^Speed 2\.0×/ }),
  ).toBeVisible();
  await page.waitForTimeout(3_000);
  await pillSettled(page, true);
  await page.screenshot({ path: testInfo.outputPath("phone-playing.png") });

  // Played to its end, it folds back into the corner on its own.
  await playback.getByRole("button", { name: "Play" }).click();
  await expect(playback).toHaveAttribute("data-playback-playing", "true");
  await expect(playback).toHaveAttribute("data-playback-playing", "false", {
    timeout: 15_000,
  });
  await expect(playback).toHaveAttribute("data-open", "true");
  await pillSettled(page, false);
  expect(await box(playback)).toEqual(rest);
});

test("folds a paused pill when the Coach touches the field", async ({
  page,
}) => {
  await openEditor(page);
  const playback = playbackPill(page);
  await playback.getByRole("button", { name: "Play" }).click();
  await expect(playback.getByRole("status")).toHaveText(/^Phase \d+$/, {
    timeout: 10_000,
  });
  await playback.getByRole("button", { name: "Pause" }).click();
  await pillSettled(page, true);
  const stage = await box(page.locator(".field-wrap"));
  await page.touchscreen.tap(stage.x + stage.width / 2, stage.y + 90);
  await pillSettled(page, false);
});

test("opens the pill with reduced motion, where the Play goes straight to its end", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openEditor(page);
  const playback = playbackPill(page);
  await playback.getByRole("button", { name: "Play" }).click();
  await pillSettled(page, true);
  await expect(playback.getByRole("status")).toHaveText(/^Phase \d+$/);
  await pillSettled(page, false);
});

for (const size of [
  // Safari on an iPhone 17 Pro, on an iPhone 14, and the boards' size.
  { width: 402, height: 714 },
  { width: 390, height: 664 },
  { width: 390, height: 844 },
] as const) {
  test(`gives the field the whole glass between the bar and the tools at ${size.width}×${size.height}`, async ({
    page,
  }, testInfo) => {
    // Safari lays the page out clear of the status bar and reports no
    // insets, as this browser does. A blank band above the bar or under the
    // tools is glass the field lost.
    await page.setViewportSize(size);
    await openEditor(page);
    await settled(page);
    const head = await box(bar(page));
    const tools = await box(
      page.getByRole("navigation", { name: "Drawing tools" }),
    );
    const field = await box(page.locator("svg.field-diagram").first());
    expect(head.y).toBe(0);
    expect(tools.y + tools.height).toBeCloseTo(size.height, 0);
    // Edge to edge, from the bar down to the tools with no gap at either.
    expect(field.x).toBeCloseTo(0, 0);
    expect(field.width).toBeCloseTo(size.width, 0);
    expect(field.y).toBeCloseTo(head.y + head.height, 0);
    expect(field.y + field.height).toBeCloseTo(tools.y, 0);
    expect(field.height / size.height).toBeGreaterThan(0.8);
    // The pill stands under the men, not over them.
    const pill = await box(page.getByRole("group", { name: "Playback" }));
    for (const man of await page.locator("[data-scene-player]").all()) {
      const stance = await box(man);
      expect(stance.y + stance.height).toBeLessThanOrEqual(pill.y);
    }
    await page.screenshot({
      path: testInfo.outputPath(
        `phone-whole-glass-${size.width}x${size.height}.png`,
      ),
    });
  });
}

test("keeps every control clear of the insets the phone reports", async ({
  browserName,
  page,
}, testInfo) => {
  test.skip(
    browserName !== "chromium",
    "Only Chromium's protocol can report safe-area insets.",
  );
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: SAFE_TOP, bottom: SAFE_BOTTOM },
  });
  await openEditor(page);
  expect((await box(bar(page))).y).toBe(SAFE_TOP);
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
            scrolls: node.closest("[data-sheet-list]") !== null,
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
    // An open sheet's rows pass under the home indicator as they scroll.
    const outside = boxes.filter(
      ({ top, bottom, scrolls }) =>
        !scrolls && (top < SAFE_TOP || bottom > 844 - SAFE_BOTTOM),
    );
    expect(outside, `${moment}: controls in the safe areas`).toEqual([]);
    return boxes;
  };

  const idle = await check("the field");
  const y = await steadyMan(page, "y");
  await page.touchscreen.tap(y.x, y.y);
  await expect(sheet(page)).toHaveAttribute("data-height", "man");
  await settled(page);
  const rows = await check("his rows");
  // Scrolled to the end, the last row and the last man stand clear of it.
  const ends = await sheet(page).evaluate((node) =>
    [...node.querySelectorAll<HTMLElement>("[data-sheet-list]")].map((list) => {
      list.scrollTop = list.scrollHeight;
      return Math.max(
        ...[...list.querySelectorAll("button, input")].map(
          (row) => row.getBoundingClientRect().bottom,
        ),
      );
    }),
  );
  expect(ends).toHaveLength(2);
  for (const end of ends) expect(end).toBeLessThanOrEqual(844 - SAFE_BOTTOM);
  await sheet(page).getByRole("button", { name: "Done" }).click();
  await bar(page).getByRole("button", { name: "Back to plays" }).click();
  const plays = await check("the list of Plays");

  await writeFile(
    testInfo.outputPath("insets.json"),
    `${JSON.stringify({ idle, rows, plays }, null, 2)}\n`,
  );
  await page.screenshot({ path: testInfo.outputPath("phone-insets.png") });
});
