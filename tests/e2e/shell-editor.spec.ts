import type { Locator, Page } from "@playwright/test";

import { closeNewPlayBrowser, expect, test } from "./fixtures";
import { coarsePointer, POINTER, TOUCH } from "./shell-controls";

/**
 * W-000014 (#288): the desktop editor in the new shell, with nothing
 * selected, drawn from boards 02, 13 and 28 of the Paper kit. The tab bar
 * holds the menu, Playbooks, Game Plans, a tab for each open Play and "+",
 * then the save state, Zoom, Share and the avatar. Zoom and Share show only
 * while a Play is open. ⇧. folds the sidebar to the rail and back. Closing
 * every tab leaves board 28's empty state, and twelve tabs with long names
 * keep to one row.
 *
 * Ends on shell-editor-board-02.png and shell-editor-tab-bar.png, baselines
 * at board 02's size, and on many-tabs.png and the pictures each test
 * saves. Every run starts from the Stick starter Playbook in the dark
 * theme.
 */
test.use({ viewport: { width: 1440, height: 960 } });

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

const PLAY = "Stick — Thunder";

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });
const openPlays = (page: Page) =>
  tabBar(page).getByRole("navigation", { name: "Open Plays" });
const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });

/** The four parts at the tab bar's right end, in order. */
function rightEnd(page: Page) {
  const bar = tabBar(page);
  return {
    save: bar.getByRole("status"),
    zoom: bar.getByRole("button", { name: /^Zoom, \d+%$/ }),
    share: bar.getByRole("button", { name: "Share", exact: true }),
    avatar: bar.getByRole("button", { name: "Account", exact: true }),
  };
}

async function openEditor(page: Page): Promise<void> {
  // A clean device, in the dark theme the boards are drawn in, once per
  // test; a reload keeps its Plays.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("shellEditor.cleared")) return;
    sessionStorage.setItem("shellEditor.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    window.localStorage.setItem("chalk.theme", "dark");
  });
  await page.goto("/?shell=next&seed=starter");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(rightEnd(page).save).toHaveAccessibleName("Saved");
}

async function width(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not on screen.");
  return Math.round(box.width);
}

/** Geist is not bundled, so a picture pins a font both Linux machines have. */
async function pinFonts(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `*, *::before, *::after { font-family: "Liberation Sans", sans-serif !important; }
      code, kbd, .kit-keys { font-family: "Liberation Mono", monospace !important; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
  // Off the field and every control, so nothing is drawn hovered.
  await page.mouse.move(0, 959);
}

test("draws the editor with nothing selected, as board 02 and board 13 at 1440 do", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 02 baseline is drawn in Chromium.",
  );
  await openEditor(page);

  // The four regions board 02 draws, left to right.
  await expect(sidebar(page)).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Drawing tools" }),
  ).toBeVisible();
  await expect(page.locator(".field-wrap")).toBeVisible();
  await expect(page.locator(".inspector")).toBeVisible();
  // The "Play" page of the sidebar opens first.
  await expect(
    sidebar(page).getByRole("radio", { name: "Play" }),
  ).toBeChecked();
  await expect(
    sidebar(page).getByRole("button", { name: /^Formation/ }),
  ).toBeVisible();

  await pinFonts(page);
  await expect(tabBar(page)).toHaveScreenshot("shell-editor-tab-bar.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
  await expect(page).toHaveScreenshot("shell-editor-board-02.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
});

test("keeps the save state, Zoom, Share and the avatar at the tab bar's right end, and Zoom and Share only on a Play", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const end = rightEnd(page);

  // On a Play: all four, in board 13's order, past the last tab.
  const parts = [end.save, end.zoom, end.share, end.avatar];
  for (const part of parts) await expect(part).toBeVisible();
  const lefts = await Promise.all(
    parts.map(async (part) => (await part.boundingBox())?.x ?? 0),
  );
  expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
  const tabs = await openPlays(page).boundingBox();
  expect(lefts[0]).toBeGreaterThan((tabs?.x ?? 0) + (tabs?.width ?? 0));
  await expect(end.zoom).toHaveAccessibleName("Zoom, 100%");

  // On Playbooks: the save state and the avatar, and no Zoom or Share.
  await tabBar(page).getByRole("button", { name: "Playbooks" }).click();
  await expect(page.getByRole("main", { name: "Playbooks" })).toBeVisible();
  await expect(end.save).toBeVisible();
  await expect(end.avatar).toBeVisible();
  await expect(end.zoom).toHaveCount(0);
  await expect(end.share).toHaveCount(0);
  await tabBar(page).screenshot({
    path: testInfo.outputPath("tab-bar-on-playbooks.png"),
    animations: "disabled",
  });

  // Back on the Play, by its tab: all four again.
  await openPlays(page)
    .getByRole("button", { name: PLAY, exact: true })
    .click();
  for (const part of parts) await expect(part).toBeVisible();
});

test("folds the sidebar to the rail with ⇧. and opens it again", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const sizes = (await coarsePointer(page)) ? TOUCH : POINTER;
  const sidebarWidth = sizes === TOUCH ? 300 : 244;
  const rail = page.getByRole("navigation", { name: "Drawing tools" });
  const field = page.locator(".field-wrap");

  expect(await width(sidebar(page))).toBe(sidebarWidth);
  expect(await width(rail)).toBe(sizes.rail);
  const fieldOpen = await width(field);

  await page.keyboard.press("Shift+Period");
  await expect(sidebar(page)).toHaveCount(0);
  expect(await width(rail)).toBe(sizes.rail);
  // The field takes the sidebar's room.
  await expect.poll(() => width(field)).toBe(fieldOpen + sidebarWidth);
  await page.screenshot({
    path: testInfo.outputPath("sidebar-folded.png"),
    animations: "disabled",
  });

  await page.keyboard.press("Shift+Period");
  await expect(sidebar(page)).toBeVisible();
  expect(await width(sidebar(page))).toBe(sidebarWidth);
  await expect.poll(() => width(field)).toBe(fieldOpen);
});

test("shows board 28's empty state once every tab is closed", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await openPlays(page)
    .getByRole("button", { name: `Close ${PLAY}` })
    .click();

  const empty = page.getByRole("main", { name: "No Play open" });
  await expect(empty).toBeVisible();
  await expect(
    empty.getByRole("heading", { name: "No Play open" }),
  ).toBeVisible();
  await expect(empty).toContainText(
    "Open one from Playbooks, or start a new Play.",
  );
  await expect(openPlays(page).getByRole("button")).toHaveCount(0);
  await expect(rightEnd(page).zoom).toHaveCount(0);
  await expect(rightEnd(page).share).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("no-play-open.png"),
    animations: "disabled",
  });

  // "+ New play" opens a Play in a tab of its own.
  await empty.getByRole("button", { name: "+ New play" }).click();
  await closeNewPlayBrowser(page, "offensive");
  await expect(empty).toBeHidden();
  await expect(openPlays(page).locator("[aria-current=page]")).toHaveCount(1);
});

test("sends theme and field ground from the Field page to Settings, under Appearance", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await sidebar(page).getByRole("radio", { name: "Field" }).click();
  await expect(
    sidebar(page)
      .getByRole("group", { name: "Show on field" })
      .or(sidebar(page).getByRole("region", { name: "Show on field" })),
  ).toBeVisible();
  await sidebar(page)
    .getByRole("button", { name: /^Theme and field ground/ })
    .click();

  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  await expect(
    settings.getByRole("tab", { name: "Appearance" }),
  ).toHaveAttribute("aria-selected", "true");
  await page.screenshot({
    path: testInfo.outputPath("field-page-appearance.png"),
    animations: "disabled",
  });
});

/** A Play name of exactly sixty characters, numbered so each tab differs. */
function longName(index: number): string {
  const name =
    `${String(index).padStart(2, "0")} Trips Right Bunch Mesh Rail Wheel Switch Pivot Stick Smash`
      .slice(0, 60)
      .replace(/ $/, "x");
  expect(name).toHaveLength(60);
  return name;
}

async function renameOpenPlay(page: Page, name: string): Promise<void> {
  await openPlays(page)
    .locator("[aria-current=page] .next-tab-open")
    .dblclick();
  const field = openPlays(page).getByRole("textbox", { name: "Play name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(
    openPlays(page).getByRole("button", { name, exact: true }),
  ).toBeVisible();
}

test("keeps twelve tabs with 60-character Play names on one row", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await openEditor(page);
  await renameOpenPlay(page, longName(1));
  for (let index = 2; index <= 12; index += 1) {
    await tabBar(page).getByRole("button", { name: "New play" }).click();
    await page
      .getByRole("group", { name: "New play" })
      .getByRole("button", { name: /^New offensive play/ })
      .click();
    await closeNewPlayBrowser(page, "offensive");
    await renameOpenPlay(page, longName(index));
  }

  const tabs = openPlays(page).locator(".next-tab");
  await expect(tabs).toHaveCount(12);
  // One row: every tab sits on the bar's one line, and the bar keeps its height.
  const bar = await tabBar(page).boundingBox();
  const sizes = (await coarsePointer(page)) ? TOUCH : POINTER;
  expect(Math.round(bar?.height ?? 0)).toBe(sizes.bar);
  const tops = new Set<number>();
  for (const tab of await tabs.all()) {
    const box = await tab.boundingBox();
    expect(box).not.toBeNull();
    tops.add(Math.round(box?.y ?? 0));
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
      (bar?.y ?? 0) + (bar?.height ?? 0),
    );
  }
  expect(tops.size).toBe(1);
  // The right end stays whole.
  for (const part of Object.values(rightEnd(page))) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }

  await page.mouse.move(0, 959);
  await page.screenshot({
    path: testInfo.outputPath("many-tabs.png"),
    animations: "disabled",
  });
});
