import type { Page, TestInfo } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  dragThumbTo,
  markTimes,
  marks,
  openNextShell,
  openPresent,
  pinFonts,
  present,
  scrubbed,
  thumb,
} from "./shell-present";

/**
 * Present in the new shell on a phone (#280, W-000013), from the Paper
 * kit's board 34 at 390×844. The bar splits in two: playback over the
 * variations and Back. Under a finger the scrubber's handle is a 44 px
 * target, though the dot inside it is 22 px. Ends on
 * shell-present-phone.png and shell-present-phone-light.png, a baseline per
 * project, and on the picture after the drag. The keyboard checks are in shell-present.spec.ts.
 */
// Board 34 draws Present dark; board 72, below, draws it light.
test.use({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });

/** The baseline is drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

/** WebKit takes a while to draw a high-density screen twice over. */
const SCREENSHOT_TIMEOUT = 20_000;

/** A target under a finger, from the Paper kit's tokens.ts. */
const TOUCH_TARGET = 44;

async function matchesBoard(page: Page, testInfo: TestInfo, name: string) {
  await openNextShell(page);
  await openPresent(page);
  await expect(marks(page)).toHaveCount(4);

  const handle = await thumb(page).boundingBox();
  expect(handle?.width).toBe(TOUCH_TARGET);
  expect(handle?.height).toBe(TOUCH_TARGET);
  // The speed is one button that steps through the rates.
  const speed = present(page).getByRole("button", { name: /^Speed 1×/ });
  await expect(speed).toBeVisible();
  expect((await speed.boundingBox())?.height).toBe(TOUCH_TARGET);
  await expect(
    present(page).getByRole("button", { name: "Back to the editor" }),
  ).toBeVisible();

  await pinFonts(page);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    timeout: SCREENSHOT_TIMEOUT,
  });

  // A finger drags the handle onto the second break.
  const [, second] = await markTimes(page);
  await dragThumbTo(page, marks(page).nth(1));
  await expect.poll(() => scrubbed(page)).toBe(second);
  await page.screenshot({
    path: testInfo.outputPath(`${name}-second-break.png`),
    animations: "disabled",
  });
}

test("matches board 34 and gives the handle 44 px under a finger", async ({
  page,
}, testInfo) => {
  await matchesBoard(page, testInfo, "shell-present-phone");
});

test.describe("in the light theme", () => {
  test.use({ colorScheme: "light" });

  test("matches board 72, board 34 in light", async ({ page }, testInfo) => {
    await matchesBoard(page, testInfo, "shell-present-phone-light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});
