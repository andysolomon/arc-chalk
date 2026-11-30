import { expect, test } from "./fixtures";
import { expectRows, KITS, MENUS, openKitSpike } from "./kit-spike";

/**
 * The headless kit spike (#282) at POINTER, behind `?shell=next&spike=kit`.
 * Each kit opens board 25's four menus and board 09's Settings dialog. Arrow
 * keys move through a menu, Escape gives focus back to its trigger, and the
 * dialog holds focus until it closes. Ends on kit-menus-<kit>.png at
 * 1440×820: the four menus, each captured open, side by side as board 25
 * draws them. The touch checks are in phone-shell-kit-spike.spec.ts.
 */
test.use({ viewport: { width: 1440, height: 820 } });

for (const kit of KITS) {
  test.describe(kit.name, () => {
    test("opens every menu at 28 px rows and saves the four of them as one picture", async ({
      page,
    }, testInfo) => {
      await openKitSpike(page, kit.id, "pointer");
      const shots: { title: string; png: string }[] = [];

      for (const menu of MENUS) {
        const trigger = page.getByRole("button", { name: menu.trigger });
        await trigger.click();
        await expectRows(page, menu.rows);
        for (const row of await page.getByRole("menuitem").all()) {
          expect((await row.boundingBox())?.height).toBe(28);
        }

        // The column and the open menu under it, as one board 25 column.
        const column = page.locator(
          `[data-menu-column]:has(button[aria-label="${menu.trigger}"])`,
        );
        const a = await column.boundingBox();
        const b = await page.getByRole("menu").boundingBox();
        if (!a || !b) throw new Error(`${menu.trigger} has no box`);
        const x = Math.min(a.x, b.x);
        const y = a.y;
        const clip = {
          x,
          y,
          width: Math.max(a.x + a.width, b.x + b.width) - x,
          height: Math.max(a.y + a.height, b.y + b.height) + 24 - y,
        };
        const png = await page.screenshot({ clip, animations: "disabled" });
        shots.push({ title: menu.trigger, png: png.toString("base64") });

        await page.keyboard.press("Escape");
        await expect(page.getByRole("menu")).toHaveCount(0);
        await expect(trigger).toBeFocused();
      }

      // One picture of every menu, laid out as board 25 lays them out.
      await page.setContent(`<!doctype html>
        <body style="margin:0;padding:28px;background:#0f0f10;color:#ececef;font:600 15px/1.3 system-ui,sans-serif;box-sizing:border-box;">
          <div>Menus · ${kit.name}</div>
          <div style="display:flex;gap:12px;align-items:flex-start;margin-top:22px;">
            ${shots
              .map(
                (shot) =>
                  `<img alt="${shot.title}" src="data:image/png;base64,${shot.png}" style="display:block;flex:none;">`,
              )
              .join("")}
          </div>
        </body>`);
      await expect(page.locator("img")).toHaveCount(4);
      await page.screenshot({
        path: testInfo.outputPath(`kit-menus-${kit.id}.png`),
      });
    });

    test("moves through the App menu with the arrow keys and gives focus back on Escape", async ({
      page,
    }) => {
      await openKitSpike(page, kit.id, "pointer");
      const trigger = page.getByRole("button", { name: "App menu" });
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("menuitem", { name: "Undo" })).toBeFocused();

      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      // The separator after Redo is skipped.
      await expect(
        page.getByRole("menuitem", { name: "Reset positions" }),
      ).toBeFocused();

      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });

    test("keeps focus inside Settings until it closes", async ({
      page,
    }, testInfo) => {
      await openKitSpike(page, kit.id, "pointer");
      const trigger = page.getByRole("button", { name: "App menu" });
      await trigger.click();
      await page.getByRole("menuitem", { name: "Settings" }).click();

      const dialog = page.getByRole("dialog", { name: "Settings" });
      await expect(dialog).toBeVisible();
      const box = await dialog.boundingBox();
      expect(box?.width).toBe(760);
      expect(box?.height).toBe(490);
      await expect(page.getByText("Last chosen: Settings")).toBeVisible();

      // Seven sections, Close and two choices make ten stops. Twelve
      // presses go past the last one, both ways.
      for (const key of ["Tab", "Shift+Tab"]) {
        for (let press = 0; press < 12; press += 1) {
          await page.keyboard.press(key);
          await expect(dialog.locator(":focus")).toHaveCount(1);
        }
      }

      await dialog.getByRole("radio", { name: "Light" }).focus();
      await page.screenshot({
        path: testInfo.outputPath(`kit-settings-${kit.id}.png`),
      });
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });
  });
}
