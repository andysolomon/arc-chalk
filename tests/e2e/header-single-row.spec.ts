import {
  closeNewPlayBrowser,
  expect,
  openBlankEditor,
  shellUnderTest,
  test,
} from "./fixtures";
import {
  backToEditor,
  openPresent,
  openSharePanel,
  openTabBarMenu,
  openVersions,
  tabBar,
} from "./next-chrome";
import { newPlayInBrowser, renamePlay } from "./next-inspector";

/**
 * Today's header and the new shell's tab bar (#280) each keep one row at
 * every width a tablet or a desk gives them, however long the Play's name.
 */

for (const touch of [false, true]) {
  for (const width of [668, 694, 768, 820, 834, 1024, 1180, 1240, 1366]) {
    test.describe(`${touch ? "touch" : "mouse"} single-row header at ${width}`, () => {
      test.use({
        viewport: { width, height: 1194 },
        hasTouch: touch,
        isMobile: touch,
      });
      test("keeps the editor and destination headers on one row", async ({
        page,
      }, info) => {
        test.fixme(
          shellUnderTest === "next" && touch,
          "W-000030 (#329): under a finger the open tab's button is 42 px high, not 44, because it fills a 44 px tab inside its 1 px border",
        );
        await page.goto("/");
        const long =
          "A very long play name that must never push Save onto another row";
        const header =
          shellUnderTest === "old" ? page.getByRole("banner") : tabBar(page);
        if (shellUnderTest === "old") {
          const name = header.getByRole("textbox", { name: "Play name" });
          await expect(name).toHaveValue("Stick — Thunder");
          await name.fill(long);
          await name.press("Enter");
        } else {
          await renamePlay(page, long);
        }
        const check = async () => {
          const rect = await header.boundingBox();
          expect(rect!.height).toBeLessThanOrEqual(60);
          const boxes = await header
            .locator("button:visible, input:visible, select:visible")
            .evaluateAll((nodes) =>
              nodes.map((node) => {
                const { x, y, width, height } = node.getBoundingClientRect();
                const close = node.classList.contains("next-tab-close");
                return { x, y, width, height, close };
              }),
            );
          for (const box of boxes) {
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
            // The new shell's kit draws a tab's close mark at 16 px under a
            // mouse, beside its 26 px tab, and at 44 px under a finger.
            const least = touch ? 44 : box.close ? 16 : 26;
            expect(box.height).toBeGreaterThanOrEqual(least);
            expect(
              Math.abs(box.y + box.height / 2 - (rect!.y + rect!.height / 2)),
            ).toBeLessThanOrEqual(1);
          }
          for (let i = 1; i < boxes.length; i++) {
            expect(boxes[i]!.x).toBeGreaterThanOrEqual(
              boxes[i - 1]!.x + boxes[i - 1]!.width - 1,
            );
          }
        };
        await check();
        await page.screenshot({
          path: info.outputPath("editor-single-row.png"),
        });
        if (shellUnderTest === "old") {
          for (const view of ["Playbooks", "Editor"]) {
            await header
              .getByRole("button", { name: view, exact: true })
              .click();
            await check();
          }
        } else {
          // The new shell goes to Playbooks from its tab bar, and back by
          // the Play's tab.
          await header
            .getByRole("button", { name: "Playbooks", exact: true })
            .click();
          await expect(
            page.getByRole("main", { name: "Playbooks" }),
          ).toBeVisible();
          await check();
          await backToEditor(page, long);
          await check();
        }
        await page.screenshot({
          path: info.outputPath("returned-editor-single-row.png"),
        });
      });
    });
  }
}

test.describe("iPad portrait overflow actions", () => {
  test.use({
    viewport: { width: 834, height: 1194 },
    hasTouch: true,
    isMobile: true,
  });
  test("keeps New play, Present, Print and Save usable in both themes", async ({
    page,
  }, info) => {
    await openBlankEditor(page);
    if (shellUnderTest === "next") {
      await newShellOverflowActions(page, info.outputPath.bind(info));
      return;
    }
    const header = page.getByRole("banner");
    const more = page.locator(".more-panel");
    const openMore = () =>
      header.getByRole("button", { name: "More actions", exact: true }).click();
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        localStorage.setItem("chalk.theme", theme);
        window.dispatchEvent(new Event("chalk-theme-change"));
      }, theme);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.screenshot({
        path: info.outputPath(`ipad-portrait-${theme}.png`),
      });
      await openMore();
      await expect(
        more.getByRole("button", { name: "Reset positions", exact: true }),
      ).toBeDisabled();
      await more
        .getByRole("button", { name: "New defensive play", exact: true })
        .click();
      await expect(
        header.getByRole("button", { name: "Play type", exact: true }),
      ).toContainText("Defense");
      await closeNewPlayBrowser(page, "defensive");
      await openMore();
      await more.getByRole("button", { name: "Present", exact: true }).click();
      await expect(
        page.getByRole("region", { name: "Present", exact: true }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await openMore();
      await more
        .getByRole("button", { name: "Print & export", exact: true })
        .click();
      await expect(
        page.getByRole("region", { name: "Print & export" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await header
        .getByRole("button", { name: "Versions", exact: true })
        .click();
      await expect(page.locator(".menu-versions .menu-panel")).toBeVisible();
      await page.keyboard.press("Escape");
      await openMore();
      await more
        .getByRole("button", { name: "New offensive play", exact: true })
        .click();
      await expect(
        header.getByRole("button", { name: "Play type", exact: true }),
      ).toContainText("Offense");
      await closeNewPlayBrowser(page, "offensive");
    }
    await page.screenshot({
      path: info.outputPath("ipad-portrait-dark-final.png"),
    });
  });
});

/**
 * The same actions in the new shell's tab bar at 834: New play is its "+",
 * Present and Print are the Share panel's, and Reset positions and
 * Versions are the app menu's. The open Play's tab carries its unit.
 */
async function newShellOverflowActions(
  page: import("@playwright/test").Page,
  outputPath: (name: string) => string,
) {
  const openTab = tabBar(page)
    .getByRole("navigation", { name: "Open Plays" })
    .locator("[aria-current=page]");
  for (const theme of ["light", "dark"]) {
    await page.evaluate((theme) => {
      localStorage.setItem("chalk.theme", theme);
      window.dispatchEvent(new Event("chalk-theme-change"));
    }, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.screenshot({ path: outputPath(`ipad-portrait-${theme}.png`) });
    const menu = await openTabBarMenu(page, "Menu");
    await expect(
      menu.getByRole("menuitem", { name: "Reset positions" }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await newPlayInBrowser(page, "defensive");
    await closeNewPlayBrowser(page, "defensive");
    await expect(openTab).toHaveAttribute("data-unit", "defense");
    const present = await openPresent(page);
    await page.keyboard.press("Escape");
    await expect(present).toBeHidden();
    const share = await openSharePanel(page);
    await share.getByRole("menuitem", { name: "Print…" }).click();
    const print = page.getByRole("region", { name: "Print & export" });
    await expect(print).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(print).toBeHidden();
    const versions = await openVersions(page);
    await page.keyboard.press("Escape");
    await expect(versions).toBeHidden();
    await newPlayInBrowser(page, "offensive");
    await closeNewPlayBrowser(page, "offensive");
    await expect(openTab).toHaveAttribute("data-unit", "offense");
  }
  await page.screenshot({ path: outputPath("ipad-portrait-dark-final.png") });
}
