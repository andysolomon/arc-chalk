import { expect, test } from "./fixtures";
import { expectRows, KITS, MENUS, openKitSpike } from "./kit-spike";

/**
 * The headless kit spike (#282) at TOUCH on a phone, behind
 * `?shell=next&spike=kit`. Each kit opens board 25's four menus and board
 * 09's Settings with a tap. Every trigger and every menu row is at least
 * 44 px tall, a tapped row closes its menu, and Settings fills the screen
 * under 668 px. Ends on kit-menus-<kit>-touch.png with the App menu open.
 * The keyboard checks are in shell-kit-spike.spec.ts.
 */
/**
 * A box's height to the hundredth of a pixel. A popup placed at a fractional
 * offset measures 43.99997 px for a 44 px row on a 2.625× screen.
 */
function px(box: { height: number } | null): number {
  return Math.round((box?.height ?? 0) * 100) / 100;
}

for (const kit of KITS) {
  test(`${kit.name} opens every menu and Settings with a tap, at 44 px`, async ({
    page,
  }, testInfo) => {
    await openKitSpike(page, kit.id, "touch");
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("The phone has no viewport.");

    for (const menu of MENUS) {
      const trigger = page.getByRole("button", { name: menu.trigger });
      const target = await trigger.boundingBox();
      expect(target?.width).toBeGreaterThanOrEqual(44);
      expect(px(target)).toBeGreaterThanOrEqual(44);

      await trigger.tap();
      await expectRows(page, menu.rows);
      for (const row of await page.getByRole("menuitem").all()) {
        expect(px(await row.boundingBox())).toBeGreaterThanOrEqual(44);
      }

      // A tapped row runs and closes the menu.
      const last = menu.rows[menu.rows.length - 1] ?? "";
      const row = page.getByRole("menuitem", { name: last });
      await row.scrollIntoViewIfNeeded();
      await row.tap();
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expect(page.getByText(`Last chosen: ${last}`)).toBeVisible();
    }

    await page.getByRole("button", { name: "App menu" }).tap();
    await page.getByRole("menuitem", { name: "Settings" }).tap();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await expect(dialog).toBeVisible();
    expect(await dialog.boundingBox()).toEqual({
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
    });
    const close = dialog.getByRole("button", { name: "Close" });
    expect(px(await close.boundingBox())).toBeGreaterThanOrEqual(44);
    await close.tap();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: "App menu" }).tap();
    await expectRows(page, MENUS[0].rows);
    await page.screenshot({
      path: testInfo.outputPath(`kit-menus-${kit.id}-touch.png`),
      animations: "disabled",
    });
  });
}
