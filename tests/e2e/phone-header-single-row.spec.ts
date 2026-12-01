import type { Page, TestInfo } from "@playwright/test";

import {
  chooseWorkspaceView,
  closePlayName,
  expect,
  headerCommand,
  playNameField,
  shellUnderTest,
  test,
} from "./fixtures";
import { renamePlay } from "./next-inspector";
import { openPhoneDrawer, phoneBar, phonePlaybooks } from "./next-phone";

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
];

test.use({ hasTouch: true, isMobile: true });
test("keeps one row through portrait, destinations and rotation", async ({
  page,
}, info) => {
  // Four sizes, each renaming through the drawer.
  test.setTimeout(90_000);
  if (shellUnderTest === "next") {
    await oneRowInNewShell(page, info);
    return;
  }
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const header = page.getByRole("banner");
    // The row names no play; the drawer does.
    await expect(
      header.getByRole("button", { name: "New play", exact: true }),
    ).toBeVisible();
    await expect(
      header.getByRole("textbox", { name: "Play name" }),
    ).toHaveCount(0);
    const name = await playNameField(page);
    const originalName = await name.inputValue();
    await closePlayName(page);
    const renamed = `A long play name stays on the row at ${viewport.width}`;
    const check = async () => {
      const rect = (await header.boundingBox())!;
      expect(rect.height).toBeLessThanOrEqual(56);
      const controls = await header
        .locator("button:visible, input:visible, select:visible")
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return { x, y, width, height };
          }),
        );
      for (const control of controls) {
        expect(control.x).toBeGreaterThanOrEqual(0);
        expect(control.x + control.width).toBeLessThanOrEqual(viewport.width);
        expect(control.height).toBeGreaterThanOrEqual(44);
        expect(
          Math.abs(control.y + control.height / 2 - rect.y - rect.height / 2),
        ).toBeLessThanOrEqual(1);
      }
    };
    await check();
    await (await playNameField(page)).fill(renamed);
    await (await playNameField(page)).press("Enter");
    await closePlayName(page);
    await check();
    await expect(await headerCommand(page, "Undo")).toBeEnabled();
    await (await headerCommand(page, "Undo")).click();
    await expect(await playNameField(page)).toHaveValue(originalName);
    await closePlayName(page);
    await (await headerCommand(page, "Redo")).click();
    await expect(await playNameField(page)).toHaveValue(renamed);
    await closePlayName(page);
    await (await headerCommand(page, "Play type")).click();
    await expect(
      page.getByRole("group", { name: "Play classification" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    for (const view of ["Playbooks", "Editor"] as const) {
      await chooseWorkspaceView(page, view);
      await check();
    }
    await page.screenshot({
      path: info.outputPath(`header-${viewport.width}.png`),
    });
  }
});

/**
 * The new shell's phone bar (#280, W-000018) at the same four sizes: one
 * row a finger tall, every control on the glass and on the row's middle.
 * A tap on the Play's name renames it in place, and Undo and Redo on the
 * row take the rename back and forth. The drawer's Play type row opens
 * the Play's classification. Off the editor the narrow tab bar takes its
 * place, and a press on the Play's card goes back.
 */
async function oneRowInNewShell(page: Page, info: TestInfo) {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible(
      { timeout: 30_000 },
    );
    const bar = phoneBar(page);
    const check = async () => {
      const rect = (await bar.boundingBox())!;
      expect(rect.height).toBeLessThanOrEqual(56);
      const controls = await bar
        .locator("button:visible, input:visible, select:visible")
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return { x, y, width, height };
          }),
        );
      expect(controls.length).toBeGreaterThanOrEqual(2);
      for (const control of controls) {
        expect(control.x).toBeGreaterThanOrEqual(0);
        expect(control.x + control.width).toBeLessThanOrEqual(viewport.width);
        expect(control.height).toBeGreaterThanOrEqual(44);
        expect(
          Math.abs(control.y + control.height / 2 - rect.y - rect.height / 2),
        ).toBeLessThanOrEqual(1);
      }
    };
    await check();
    const title = bar.getByRole("heading", { level: 1 });
    const original = (await title.innerText()).trim();
    const name = `A long play name stays on the row at ${viewport.width}`;
    await renamePlay(page, name);
    await check();
    const undoName = bar.locator('[data-command="undo"]');
    await undoName.tap();
    await expect(title).toHaveText(original);
    await bar.locator('[data-command="redo"]').tap();
    await expect(title).toHaveText(name);
    await check();

    const drawer = await openPhoneDrawer(page);
    await drawer.locator('[data-row="play-type"] > button').tap();
    await expect(
      drawer.getByRole("group", { name: "Play classification" }),
    ).toBeVisible();
    await drawer.getByRole("button", { name: "Close the sidebar" }).tap();
    await expect(drawer).toBeHidden();

    const lines = page.locator("[data-scene-path]");
    const drawn = await lines.count();
    await page
      .getByRole("navigation", { name: "Drawing tools" })
      .getByRole("button", { name: "Clear every line" })
      .tap();
    await expect(lines).toHaveCount(0);
    const undo = bar.locator('[data-command="undo"]');
    await expect(undo).toBeEnabled();
    await undo.tap();
    await expect(lines).toHaveCount(drawn);
    await bar.locator('[data-command="redo"]').tap();
    await expect(lines).toHaveCount(0);
    // The next size opens the same Play, so its lines go back on.
    await undo.tap();
    await expect(lines).toHaveCount(drawn);
    await check();

    const main = await phonePlaybooks(page);
    await check();
    await main
      .locator(".pb-card")
      .filter({ has: page.getByText(name, { exact: true }) })
      .locator(".pb-card-open")
      .tap();
    await expect(bar.getByRole("heading", { level: 1 })).toHaveText(name);
    await check();
    await page.screenshot({
      path: info.outputPath(`header-${viewport.width}.png`),
    });
  }
}
