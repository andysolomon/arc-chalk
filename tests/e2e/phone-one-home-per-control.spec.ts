import type { Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import {
  openPhoneDrawer,
  openPhoneMore,
  phoneBar,
  phonePlaybooks,
} from "./next-phone";

/**
 * ADR 0074 on a phone (W-000018): each control has exactly one home. The
 * drawer's "+" starts a Play, More carries Share, Present, Print & export,
 * Zoom and Account, and the drawer's foot carries Settings, Shortcuts and
 * Demo. Off the editor the narrow tab bar's Menu is the app menu, which
 * carries Settings. The test ends on a screenshot of the drawer at a fixed
 * 390×844.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("a phone reaches each control from one place", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const more = await openPhoneMore(page);
  for (const name of ["Present", "Print & export"]) {
    await expect(more.getByRole("menuitem", { name })).toBeVisible();
  }
  for (const name of [/^New play/, /^Settings/, /^Game Plans/, /^Undo/]) {
    await expect(more.getByRole("menuitem", { name })).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await expect(more).toBeHidden();

  const drawer = await openPhoneDrawer(page);
  const plus = drawer.getByRole("button", { name: "New play", exact: true });
  await expect(plus).toBeVisible();
  await expect(plus).toHaveText("");
  for (const name of ["Settings", "Shortcuts", "Demo"]) {
    const button = drawer.getByRole("button", { name, exact: true });
    await expect(button).toBeVisible();
    expect((await button.boundingBox())!.height, name).toBeGreaterThanOrEqual(
      44,
    );
  }
  await page.screenshot({ path: testInfo.outputPath("phone-drawer.png") });
  await drawer.getByRole("button", { name: "Close the sidebar" }).tap();

  await phonePlaybooks(page);
  await phoneBar(page).getByRole("button", { name: "Menu", exact: true }).tap();
  await page
    .getByRole("menu", { name: "Menu" })
    .getByRole("menuitem", { name: "Settings" })
    .tap();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
});

/**
 * A phone held sideways has about 330 px under its header, less than
 * More or the app menu needs. Each menu scrolls inside itself, so its last
 * entry is reachable and never drawn past the bottom of the glass, and the
 * command palette opens from the app menu.
 */
test.describe("held sideways", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("keeps every header menu's last entry on the glass", async ({
    page,
  }, testInfo) => {
    await openSeededEditor(page);
    const onGlass = async (menu: ReturnType<Page["getByRole"]>) => {
      const last = menu.getByRole("menuitem").last();
      await last.scrollIntoViewIfNeeded();
      const box = (await last.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(390);
      // The panel behind the rows holds the last one and keeps its own top
      // on the glass: the menu scrolled, and the page under it did not.
      const panel = (await page
        .locator(".kit-popover")
        .filter({ has: menu })
        .boundingBox())!;
      expect(panel.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
    };
    const more = await openPhoneMore(page);
    await onGlass(more);
    await page.keyboard.press("Escape");

    await phonePlaybooks(page);
    await phoneBar(page)
      .getByRole("button", { name: "Menu", exact: true })
      .tap();
    const menu = page.getByRole("menu", { name: "Menu" });
    await onGlass(menu);
    const palette = menu.getByRole("menuitem", { name: /^Command palette/ });
    await palette.scrollIntoViewIfNeeded();
    await expect(palette).toBeInViewport();
    await page.screenshot({
      path: testInfo.outputPath("phone-sideways-help.png"),
    });
    await palette.tap();
    await expect(
      page.getByRole("dialog", { name: "Command palette" }),
    ).toBeVisible();
  });
});
