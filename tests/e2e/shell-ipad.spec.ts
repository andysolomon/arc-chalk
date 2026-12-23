import type { Locator, Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import { openFieldControls } from "./next-chrome";
import { openFold } from "./next-inspector";

/**
 * W-000017 (#291): the new shell's editor on an iPad, from the Paper kit's
 * boards 10, 14, 15 and 68. Under 1024 px the panel for a man slides over
 * the field and the field keeps its width; upright, the sidebar is a drawer
 * that the rail's first tile opens. Every target under a finger is 44 px.
 *
 * Runs on `webkit-ipad`, which holds the iPad sideways at 1194×834; the
 * upright tests set 834×1194. Ends on shell-ipad-board-10.png,
 * shell-ipad-board-14.png, shell-ipad-board-15.png and
 * shell-ipad-board-68.png, baselines at each board's size, and on the
 * pictures each test saves. Every run starts from the Stick starter
 * Playbook in the dark theme.
 */

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

/** WebKit takes a while to draw a high-density screen twice over. */
const SCREENSHOT_TIMEOUT = 20_000;

/** The kit's TOUCH size: every target under a finger. */
const TOUCH_TARGET = 44;

const PLAY = "Stick — Thunder";

test.describe.configure({ timeout: 60_000 });

// The iPad project: WebKit with a finger. The desktop and phone projects skip.
test.skip(
  ({ browserName, isMobile }) => browserName !== "webkit" || !isMobile,
  "An iPad layout, drawn in WebKit.",
);

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });
const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Play inspector" });
const field = (page: Page) => page.locator(".field-wrap");

async function openEditor(page: Page): Promise<void> {
  await pinClock(page);
  // A clean device, in the dark theme the boards are drawn in, once per
  // test; a reload keeps its Plays.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("shellIpad.cleared")) return;
    sessionStorage.setItem("shellIpad.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    window.localStorage.setItem("chalk.theme", "dark");
  });
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(tabBar(page).getByRole("status")).toHaveAccessibleName("Saved");
}

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error("Not on screen.");
  return rect;
}

const fieldWidth = async (page: Page) =>
  Math.round((await box(field(page))).width);

/** Taps a man on the field, by his scene id. */
async function tapMan(page: Page, id: string): Promise<void> {
  const point = await page
    .locator(`[data-scene-player="${id}"]`)
    .evaluate((node) => {
      const matrix = (node as SVGGraphicsElement).getScreenCTM();
      if (!matrix) throw new Error("The man is not drawn.");
      const at = new DOMPoint(0, 0).matrixTransform(matrix);
      return { x: at.x, y: at.y };
    });
  await page.touchscreen.tap(point.x, point.y);
}

/** Geist is not bundled, so a picture pins a font both Linux machines have. */
async function pinFonts(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `*, *::before, *::after { font-family: "Liberation Sans", sans-serif !important; }
      code, kbd, .kit-keys { font-family: "Liberation Mono", monospace !important; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
}

async function boardShot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    timeout: SCREENSHOT_TIMEOUT,
  });
}

/** Whether what a finger at (x, y) would touch belongs to `top`. */
async function onTop(page: Page, top: Locator, x: number, y: number) {
  const node = await top.elementHandle();
  return page.evaluate(
    ({ x, y, node }) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && node !== null && node.contains(hit);
    },
    { x, y, node },
  );
}

test.describe("upright", () => {
  test.use({ viewport: { width: 834, height: 1194 } });

  test("draws the editor with nothing picked as board 15, the field the full width", async ({
    page,
  }, testInfo) => {
    await openEditor(page);
    await expect(sidebar(page)).toHaveCount(0);
    await expect(inspector(page)).toHaveCount(0);
    const rail = page.getByRole("navigation", { name: "Drawing tools" });
    await expect(
      rail.getByRole("button", { name: "Show the sidebar" }),
    ).toBeVisible();
    // Past the rail, the field takes the rest of the glass.
    const railBox = await box(rail);
    const fieldBox = await box(field(page));
    expect(fieldBox.x).toBeGreaterThan(railBox.x + railBox.width);
    expect(834 - (fieldBox.x + fieldBox.width)).toBeLessThanOrEqual(18);

    await pinFonts(page);
    await boardShot(page, "shell-ipad-board-15.png");
    await page.screenshot({
      path: testInfo.outputPath("ipad-upright-idle.png"),
      animations: "disabled",
    });
  });

  test("slides a man's panel over the field as board 10, and the field keeps its width", async ({
    page,
  }, testInfo) => {
    await openEditor(page);
    const before = await fieldWidth(page);

    await tapMan(page, "y");
    const panel = inspector(page);
    await expect(
      panel.getByRole("heading", { name: "Tight end", exact: true }),
    ).toBeVisible();
    expect(await fieldWidth(page)).toBe(before);
    // The panel stands over the field's right side, on top of it.
    const panelBox = await box(panel);
    const fieldBox = await box(field(page));
    expect(Math.round(panelBox.width)).toBe(320);
    expect(panelBox.x).toBeLessThan(fieldBox.x + fieldBox.width);
    expect(Math.round(panelBox.x + panelBox.width)).toBe(834);
    const under = { x: panelBox.x + 40, y: fieldBox.y + fieldBox.height / 2 };
    expect(under.x).toBeLessThan(fieldBox.x + fieldBox.width);
    expect(await onTop(page, panel, under.x, under.y)).toBe(true);

    await pinFonts(page);
    await boardShot(page, "shell-ipad-board-10.png");
    await page.screenshot({
      path: testInfo.outputPath("ipad-upright-panel.png"),
      animations: "disabled",
    });

    // A tap on the open grass, past the panel, puts it away.
    await page.touchscreen.tap(fieldBox.x + 40, fieldBox.y + 120);
    await expect(panel).toHaveCount(0);
    expect(await fieldWidth(page)).toBe(before);
  });

  test("opens the sidebar as a drawer over the field, as board 68 draws it", async ({
    page,
  }, testInfo) => {
    await openEditor(page);
    const before = await fieldWidth(page);

    await page
      .getByRole("navigation", { name: "Drawing tools" })
      .getByRole("button", { name: "Show the sidebar" })
      .tap();
    const drawer = sidebar(page);
    await expect(drawer).toBeVisible();
    await expect(
      drawer.locator("[data-play][aria-current=page]"),
    ).toHaveAccessibleName(new RegExp(`^${PLAY}, `));

    // The drawer covers the field's left side, on top of it, and the field
    // keeps its width under it.
    const drawerBox = await box(drawer);
    const fieldBox = await box(field(page));
    expect(Math.round(drawerBox.x)).toBe(0);
    expect(Math.round(drawerBox.y)).toBe(0);
    expect(Math.round(drawerBox.height)).toBe(1194);
    expect(drawerBox.x + drawerBox.width).toBeGreaterThan(fieldBox.x + 200);
    const under = { x: fieldBox.x + 100, y: fieldBox.y + fieldBox.height / 2 };
    expect(await onTop(page, drawer, under.x, under.y)).toBe(true);
    expect(await fieldWidth(page)).toBe(before);

    await pinFonts(page);
    await boardShot(page, "shell-ipad-board-68.png");
    await page.screenshot({
      path: testInfo.outputPath("ipad-upright-drawer.png"),
      animations: "disabled",
    });

    // Its close mark puts it away.
    await drawer.getByRole("button", { name: "Close the sidebar" }).tap();
    await expect(sidebar(page)).toHaveCount(0);

    // So does a tap on the field beside it.
    await page
      .getByRole("navigation", { name: "Drawing tools" })
      .getByRole("button", { name: "Show the sidebar" })
      .tap();
    await expect(drawer).toBeVisible();
    await page.touchscreen.tap(800, 600);
    await expect(sidebar(page)).toHaveCount(0);
    expect(await fieldWidth(page)).toBe(before);
  });
});

test.describe("sideways", () => {
  test("docks the sidebar, the rail and a man's panel together as board 14", async ({
    page,
  }, testInfo) => {
    await openEditor(page);
    await expect(sidebar(page)).toBeVisible();
    await tapMan(page, "y");
    const panel = inspector(page);
    await expect(
      panel.getByRole("heading", { name: "Tight end", exact: true }),
    ).toBeVisible();
    expect(Math.round((await box(sidebar(page))).width)).toBe(300);
    expect(Math.round((await box(panel)).width)).toBe(320);
    // Docked, the panel stands beside the field and not over it.
    const fieldBox = await box(field(page));
    expect((await box(panel)).x).toBeGreaterThanOrEqual(
      fieldBox.x + fieldBox.width,
    );

    await pinFonts(page);
    await boardShot(page, "shell-ipad-board-14.png");
    await page.screenshot({
      path: testInfo.outputPath("ipad-sideways-panel.png"),
      animations: "disabled",
    });
  });

  test("gives every target under a finger 44 px: the tab's close mark, the avatar, the panels, the sidebar, the eye toggles and the swatches", async ({
    page,
  }, testInfo) => {
    await openEditor(page);
    const targets: { name: string; width: number; height: number }[] = [];
    const measure = async (name: string, target: Locator) => {
      const { width, height } = await box(target);
      targets.push({ name, width, height });
    };

    const bar = tabBar(page);
    await measure(
      "close mark",
      bar.getByRole("button", { name: `Close ${PLAY}` }),
    );
    await measure("avatar", bar.getByRole("button", { name: "Account" }));

    for (const name of ["Play details", "Playback bar", "Inspector"]) {
      await measure(name, bar.getByRole("button", { name, exact: true }));
    }
    for (const name of ["Filter plays", "New play", "Settings"]) {
      await measure(
        name,
        sidebar(page).getByRole("button", { name, exact: true }),
      );
    }

    const details = await openFieldControls(page);
    const eyes = details
      .getByRole("region", { name: "Show on field" })
      .locator("button[aria-pressed]");
    await expect(eyes.first()).toBeVisible();
    for (const eye of await eyes.all()) {
      await measure(`eye ${(await eye.textContent()) ?? ""}`, eye);
    }

    // The list of eyes covers part of the field; put the card away first.
    await bar.getByRole("button", { name: "Play details" }).tap();
    await expect(details).toHaveCount(0);
    await tapMan(page, "y");
    await openFold(inspector(page), "Appearance");
    const swatches = inspector(page)
      .getByRole("group", { name: "Color" })
      .getByRole("button");
    await expect(swatches.first()).toBeVisible();
    for (const swatch of await swatches.all()) {
      await measure(
        `swatch ${(await swatch.getAttribute("aria-label")) ?? ""}`,
        swatch,
      );
    }

    expect(targets.length).toBeGreaterThanOrEqual(8);
    for (const target of targets) {
      expect
        .soft(Math.round(target.width), `${target.name} width`)
        .toBeGreaterThanOrEqual(TOUCH_TARGET);
      expect
        .soft(Math.round(target.height), `${target.name} height`)
        .toBeGreaterThanOrEqual(TOUCH_TARGET);
    }
    await testInfo.attach("targets.json", {
      body: JSON.stringify(targets, null, 2),
      contentType: "application/json",
    });
    await page.screenshot({
      path: testInfo.outputPath("ipad-touch-targets.png"),
      animations: "disabled",
    });
  });
});
