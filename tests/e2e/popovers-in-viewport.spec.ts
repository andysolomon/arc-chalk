import type { Locator, Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import {
  openLibraryControls,
  sidebarPopover,
  sidebarRow,
  tabBar,
} from "./next-chrome";

/**
 * No popover runs off the window. A row's popover hangs from the top of its
 * row, so on a short window the Library ran past the bottom of the glass
 * with its plays out of reach. Every floating panel is now nudged back
 * inside the window, and one taller than the window scrolls inside itself.
 * The test ends on a screenshot of the sidebar's Library on a short
 * 1280×560 window, dark.
 */
test.use({ viewport: { width: 1280, height: 560 }, colorScheme: "dark" });

test.skip(
  ({ viewport }) => (viewport?.width ?? 0) < 1180,
  "a docked sidebar needs a desktop's width",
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

test("a sidebar popover low on a short window stays inside it", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  // The Library row heads the sidebar's Play page. Folded, the sidebar
  // leaves the tools alone: no board draws icons for the sidebar's rows,
  // so there is no folded Library or Help to check.
  await openLibraryControls(page);
  await sidebarRow(page, "library").click();
  const library = sidebarPopover(page, "library");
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
