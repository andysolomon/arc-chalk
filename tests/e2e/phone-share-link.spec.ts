import type { Page } from "@playwright/test";

import { expect as baseExpect, test } from "./fixtures";
import {
  answerShare,
  EDITOR_CONTROLS,
  NOTES,
  PLAY,
  pinFonts,
  shareLink,
  TITLE,
} from "./share-link";

// The redrawn page loads in its own chunk, which a busy dev server can take
// a few seconds to build on first use.
const expect = baseExpect.configure({ timeout: 15_000 });

/**
 * W-000012 (#286): the page a Share Link opens on a phone, redrawn to board
 * 39 of the Paper kit behind `?shell=next`. The Play's name sits at the top,
 * the timeline and the attachments in two bars under the field, and the
 * note about the link last. Every control takes a finger. Ends on
 * share-link-board-39.png and share-link-board-77.png, its light version,
 * baselines at 390 by 844. The desktop checks are
 * in share-link.spec.ts.
 */
test.use({ viewport: { width: 390, height: 844 } });

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

/** Boards 39 and 77: the shared Play on a phone, dark and light. */
async function drawsSharedPlay(page: Page, name: string) {
  await answerShare(page, { outcome: "granted" });
  await page.goto(shareLink("shell=next"));

  const shared = page.getByRole("main", { name: "Share Link" });
  await expect(shared).toHaveAttribute("data-layout", "phone");
  await expect(
    shared.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible();
  await expect(shared.locator("header")).toContainText(PLAY);
  await expect(shared.locator("header")).toContainText(`1 / 1 · ${TITLE}`);
  await expect(
    shared.getByText("Anyone with this link can view the publication."),
  ).toBeVisible();

  // Each control is 44 px under a finger.
  for (const control of [
    shared.getByRole("button", { name: "Play" }),
    shared.getByRole("button", { name: /^Speed 1×/ }),
    shared.getByRole("button", { name: "Attached image" }),
    shared.getByRole("link", { name: "Film Reference" }),
  ]) {
    await expect(control).toBeVisible();
    const box = await control.boundingBox();
    expect(box?.height).toBe(44);
  }

  // The speed steps with a tap.
  await shared.getByRole("button", { name: /^Speed 1×/ }).tap();
  await expect(shared.getByRole("button", { name: /^Speed 2×/ })).toBeVisible();
  await shared.getByRole("button", { name: /^Speed 2×/ }).tap();
  await shared.getByRole("button", { name: /^Speed 0.5×/ }).tap();
  await expect(shared.getByRole("button", { name: /^Speed 1×/ })).toBeVisible();

  for (const name of EDITOR_CONTROLS) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
      0,
    );
  }
  await expect(page.getByText(NOTES)).toHaveCount(0);

  // The page fits the phone: nothing scrolls sideways or down.
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - window.innerWidth,
    y: document.documentElement.scrollHeight - window.innerHeight,
  }));
  expect(overflow).toEqual({ x: 0, y: 0 });

  await pinFonts(page);
  await expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
}

test("draws the shared Play as board 39 under the flag", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await drawsSharedPlay(page, "share-link-board-39.png");
});

test.describe("in the light theme", () => {
  test.use({ colorScheme: "light" });

  test("draws the shared Play as board 77, board 39 in light", async ({
    page,
  }) => {
    await drawsSharedPlay(page, "share-link-board-77.png");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});

test("states a revoked link on a phone", async ({ page }, testInfo) => {
  await answerShare(page, { outcome: "revoked" });
  await page.goto(shareLink("shell=next"));
  await expect(page.getByRole("alert")).toHaveText(
    "This Share Link has been revoked.",
  );
  await page.screenshot({
    path: testInfo.outputPath("share-link-phone-revoked.png"),
  });
});
