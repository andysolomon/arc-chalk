import type { Locator, Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import {
  openLibraryControls,
  settingPopover,
  settingRow,
  tabBar,
} from "./next-chrome";

/**
 * No popover runs off the window. A row's popover hangs from the top of its
 * row, so on a short window the Library ran past the bottom of the glass
 * with its plays out of reach. Every floating panel is now nudged back
 * inside the window, and one taller than the window scrolls inside itself.
 * The test ends on a screenshot of the Library's popover on a short
 * 1280×560 window, dark.
 */
test.use({ viewport: { width: 1280, height: 560 }, colorScheme: "dark" });

test.skip(
  ({ viewport }) => (viewport?.width ?? 0) < 1180,
  "a docked card needs a desktop's width",
);

/** Asserts the whole of a panel lies inside the window. */
async function expectInsideWindow(page: Page, panel: Locator) {
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  if (!box) throw new Error("no box");
  const { width, height } = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
}

test("a Play details popover low on a short window stays inside it", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  // The Library is a row in Play details (ADR 0092).
  await openLibraryControls(page);
  await settingRow(page, "library").click();
  const library = settingPopover(page, "library");
  await expectInsideWindow(page, library);
  // The plays at the end of the Library can still be reached.
  const last = library.getByRole("button", { name: "Browse Playbook" });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await expectInsideWindow(page, library);
  await page.screenshot({
    path: testInfo.outputPath("rail-library-in-window.png"),
  });
});

test("the Share panel on a short window stays inside it", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await tabBar(page)
    .getByRole("button", { name: "Share", exact: true })
    .click();
  await expectInsideWindow(page, page.getByRole("dialog", { name: "Share" }));
  await page.screenshot({
    path: testInfo.outputPath("share-assets-in-window.png"),
  });
});
