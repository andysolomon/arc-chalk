import type { Page, TestInfo } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  clock,
  dragThumbTo,
  field,
  markTimes,
  marks,
  openNextShell,
  openPresent,
  pinFonts,
  placesOnField,
  present,
  scrubbed,
  scrubber,
  storeOnePhasePlay,
} from "./shell-present";

/**
 * Present in the new shell (#280, W-000013), behind `?shell=next`: the
 * field and one bar, from the Paper kit's boards 32 (1440×960, chromium) and
 * 33 (1194×834, webkit-ipad). The scrubber is the kit's slider, bound to
 * playback, with a mark at each break. Dragging onto the second mark shows
 * that phase, ArrowRight steps playback by one step, and a Play whose lines
 * run straight has one phase and no marks.
 *
 * Ends on shell-present-board.png and shell-present-board-light.png, from
 * boards 70 and 71 in light, a baseline per project, and on the pictures
 * each test saves. The phone checks, board 34 and the 44 px
 * handle are in phone-shell-present.spec.ts.
 */

/** The baseline is drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

/** WebKit takes a while to draw a high-density screen twice over. */
const SCREENSHOT_TIMEOUT = 20_000;

// Each test opens the app, Present and a picture or two; WebKit on a 2×
// iPad screen needs more than the default 30 s for that on a busy runner.
test.describe.configure({ timeout: 60_000 });

// Boards 32 and 33 draw Present dark. The light versions are below.
test.use({ colorScheme: "dark" });

async function matchesBoard(page: Page, testInfo: TestInfo, name: string) {
  await openNextShell(page);
  await openPresent(page);
  await expect(marks(page)).toHaveCount(4);
  await expect(present(page)).toContainText("← → variations");

  await pinFonts(page);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    timeout: SCREENSHOT_TIMEOUT,
  });
  await page.screenshot({
    path: testInfo.outputPath(`${name}-${testInfo.project.name}.png`),
    animations: "disabled",
  });
}

test("matches the board: the field and one bar", async ({ page }, testInfo) => {
  await matchesBoard(page, testInfo, "shell-present-board");
});

test.describe("in the light theme", () => {
  test.use({ colorScheme: "light" });

  // Boards 70 (1440×960, chromium) and 71 (1194×834, webkit-ipad).
  test("matches the light board: the field and one bar", async ({
    page,
  }, testInfo) => {
    await matchesBoard(page, testInfo, "shell-present-board-light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});

test("drags the handle to the second mark and shows that phase", async ({
  page,
}, testInfo) => {
  await openNextShell(page);
  await openPresent(page);
  const atSnap = await placesOnField(page);
  const [first, second] = await markTimes(page);
  expect(first).toBeGreaterThan(0);
  expect(second).toBeGreaterThan(first!);

  await dragThumbTo(page, marks(page).nth(0));
  await expect.poll(() => scrubbed(page)).toBe(first);
  const atFirst = await placesOnField(page);

  await dragThumbTo(page, marks(page).nth(1));
  await expect.poll(() => scrubbed(page)).toBe(second);
  // The field rests at the second break, and its men have moved on from
  // where the first break left them.
  await expect(field(page)).toHaveAttribute(
    "data-playback-time",
    String(second),
  );
  await expect(clock(page)).toHaveText(
    new RegExp(`^${(second! / 1000).toFixed(1)}s / `),
  );
  const atSecond = await placesOnField(page);
  expect(atSecond).not.toEqual(atFirst);
  expect(atSecond).not.toEqual(atSnap);

  await pinFonts(page);
  await page.screenshot({
    path: testInfo.outputPath("shell-present-second-break.png"),
    animations: "disabled",
  });
});

test("steps playback one step with ArrowRight on the handle", async ({
  page,
}, testInfo) => {
  await openNextShell(page);
  await openPresent(page);
  const position = await present(page)
    .locator(".next-present-position")
    .textContent();

  await scrubber(page).focus();
  await page.keyboard.press("Home");
  await expect.poll(() => scrubbed(page)).toBe(0);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => scrubbed(page)).toBe(100);
  await expect(field(page)).toHaveAttribute("data-playback-time", "100");
  await expect(clock(page)).toHaveText(/^0\.1s \/ /);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => scrubbed(page)).toBe(200);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => scrubbed(page)).toBe(100);

  // The handle keeps the arrows: the variation stays where it was.
  await expect(present(page).locator(".next-present-position")).toHaveText(
    position!,
  );
  // Escape still leaves for the editor.
  await page.keyboard.press("Escape");
  await expect(present(page)).toBeHidden();

  await page.screenshot({
    path: testInfo.outputPath("shell-present-after-escape.png"),
    animations: "disabled",
  });
});

test("shows no marks on a Play with one phase", async ({ page }, testInfo) => {
  await openNextShell(page);
  await storeOnePhasePlay(page);
  await openPresent(page);

  await expect(present(page).locator("[data-breaks]")).toHaveAttribute(
    "data-breaks",
    "0",
  );
  await expect(marks(page)).toHaveCount(0);
  // Its lines still play: the scrubber is live.
  await expect(scrubber(page)).toBeEnabled();

  await pinFonts(page);
  await page.screenshot({
    path: testInfo.outputPath("shell-present-one-phase.png"),
    animations: "disabled",
  });
});
