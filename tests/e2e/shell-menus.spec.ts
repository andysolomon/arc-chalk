import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { playDetails } from "./next-chrome";

/**
 * W-000016 (#290): the menus, the Share panel, Zoom and the command palette
 * in the new shell, drawn from boards 25 and 26 of the Paper kit. The app
 * menu holds "Versions…"; Share opens one panel with the Share Link first,
 * then Present, Print and the exports; ⌘. turns on Focus mode and ⌘K opens
 * the palette over it, where typing finds a command and Enter runs it.
 *
 * Ends on shell-menus-board-25.png, the four menus and the Share panel each
 * captured open and laid side by side as board 25 lays them out at
 * 1440×820, and on shell-palette-board-26.png, the palette over Focus mode
 * at board 26's 1440×960. Every run starts from the Stick starter Playbook
 * in the dark theme, on a device with no account.
 */
test.use({ viewport: { width: 1440, height: 820 } });

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;
const shot = {
  animations: "disabled" as const,
  caret: "hide" as const,
  maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
};

const PLAY = "Stick — Thunder";

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });
const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });
const palette = (page: Page) =>
  page.getByRole("dialog", { name: "Command palette" });
const focusNote = (page: Page) =>
  page.getByRole("button", { name: "Focus mode. Show both panels" });

async function openEditor(page: Page): Promise<void> {
  // A clean device, in the dark theme the boards are drawn in, once per
  // test; a reload keeps its Plays.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("shellMenus.cleared")) return;
    sessionStorage.setItem("shellMenus.cleared", "1");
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

/** Geist is not bundled, so a picture pins a font both Linux machines have. */
async function pinFonts(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }
      *, *::before, *::after { font-family: "Liberation Sans", sans-serif !important; }
      code, kbd, .kit-keys, .nm-keys { font-family: "Liberation Mono", monospace !important; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
}

/** The words of each row a menu holds, in order. */
async function rowNames(menu: Locator): Promise<string[]> {
  return menu
    .getByRole("menuitem")
    .evaluateAll((rows) =>
      rows.map(
        (row) =>
          row.querySelector('[slot="label"]')?.textContent?.trim() ??
          row.textContent?.trim() ??
          "",
      ),
    );
}

interface Column {
  readonly title: string;
  readonly where: string;
  readonly png: string;
  readonly width: number;
}

/**
 * The trigger and what it opened, as one column of board 25: the stretch of
 * the tab bar the trigger sits in, and the open popover under it.
 */
async function captureColumn(
  page: Page,
  trigger: Locator,
  popover: Locator,
  title: string,
  where: string,
): Promise<Column> {
  const a = await trigger.boundingBox();
  const b = await popover.boundingBox();
  if (!a || !b) throw new Error(`${title} has no box`);
  // The popover's width, and a margin of its shadow; the trigger sits
  // above it, inside that stretch of the tab bar.
  expect(a.x).toBeGreaterThanOrEqual(b.x - 6);
  expect(a.x + a.width).toBeLessThanOrEqual(b.x + b.width + 6);
  const x = Math.max(0, b.x - 6);
  const clip = {
    x,
    y: 0,
    width: Math.min(1440, b.x + b.width + 6) - x,
    height: Math.min(820, b.y + b.height + 16),
  };
  // Off every row, so the picture shows the menu at rest.
  await page.mouse.move(720, 810);
  const png = await page.screenshot({ clip, animations: "disabled" });
  return { title, where, png: png.toString("base64"), width: clip.width };
}

test("draws the app menu, New Play, Zoom and the account menus as board 25 does", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 25 baseline is drawn in Chromium.",
  );
  await openEditor(page);
  await pinFonts(page);
  const bar = tabBar(page);
  const columns: Column[] = [];

  const menus: {
    trigger: Locator;
    name: string;
    title: string;
    where: string;
    rows: string[];
  }[] = [
    {
      trigger: bar.getByRole("button", { name: "Menu", exact: true }),
      name: "Menu",
      title: "App menu",
      where: "The menu button, at the left of the tab bar",
      rows: [
        "Undo",
        "Redo",
        "Reset positions",
        "Snapshots…",
        "Playbooks",
        "Command palette",
        "Focus mode",
        "Minimize UI to rail",
        "Settings",
        "Shortcuts",
        "Demo",
      ],
    },
    {
      trigger: bar.getByRole("button", { name: "New play", exact: true }),
      name: "New play",
      title: "New Play",
      where: "The + after the last tab",
      rows: ["Offensive Play", "Defensive Play", "Duplicate this Play"],
    },
    {
      trigger: bar.getByRole("button", { name: /^Zoom, \d+%$/ }),
      name: "Zoom",
      title: "Zoom",
      where: "The percentage, at the right of the tab bar",
      rows: [
        "Zoom in",
        "Zoom out",
        "Zoom to fit",
        "Zoom to selection",
        "Snap to grid",
        "Center on the ball",
      ],
    },
    {
      trigger: bar.getByRole("button", { name: "Account", exact: true }),
      name: "Account",
      title: "Account",
      where: "The avatar, at the right end of the tab bar",
      rows: ["Account", "Back up Playbooks…"],
    },
  ];

  for (const menu of menus) {
    await menu.trigger.click();
    const open = page.getByRole("menu", { name: menu.name });
    await expect(open).toBeVisible();
    expect(await rowNames(open)).toEqual(menu.rows);
    // Every row is 28 px; a menu is 240 px wide.
    for (const row of await open.getByRole("menuitem").all()) {
      expect((await row.boundingBox())?.height).toBe(28);
    }
    const popover = open.locator("xpath=ancestor::*[@data-trigger]").first();
    expect((await popover.boundingBox())?.width).toBe(240);
    columns.push(
      await captureColumn(page, menu.trigger, popover, menu.title, menu.where),
    );
    await page.keyboard.press("Escape");
    await expect(open).toHaveCount(0);
    await expect(menu.trigger).toBeFocused();
  }

  // The Share panel, board 25's last column.
  const share = bar.getByRole("button", { name: "Share", exact: true });
  await share.click();
  const panel = page.getByRole("dialog", { name: "Share" });
  await expect(panel).toBeVisible();
  columns.push(
    await captureColumn(
      page,
      share,
      panel.locator("xpath=ancestor::*[@data-trigger]").first(),
      "Share",
      "Share, in the tab bar. One panel: the link, an image and a Film Reference, then Present, Print and the exports.",
    ),
  );
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  // One picture of every menu, laid out as board 25 lays them out.
  const esc = (text: string) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  await page.setContent(`<!doctype html>
    <body style="margin:0;width:1440px;height:820px;padding:24px 20px;background:#0f0f10;color:#ececef;font-family:'Liberation Sans',sans-serif;box-sizing:border-box;overflow:hidden;">
      <div style="font-size:15px;font-weight:600;">Menus</div>
      <div style="margin-top:4px;font-size:12px;color:#9c9ca4;">Four menus and the Share panel, each captured open in the new shell.</div>
      <div style="display:flex;gap:8px;align-items:flex-start;margin-top:22px;">
        ${columns
          .map(
            (
              column,
            ) => `<div style="flex:none;display:flex;flex-direction:column;gap:10px;width:${column.width}px;">
              <div style="display:flex;flex-direction:column;gap:2px;">
                <span style="font-size:13px;font-weight:600;">${esc(column.title)}</span>
                <span style="font-size:11px;color:#9c9ca4;">${esc(column.where)}</span>
              </div>
              <img alt="${esc(column.title)}" src="data:image/png;base64,${column.png}" style="display:block;border-radius:8px;">
            </div>`,
          )
          .join("")}
      </div>
    </body>`);
  await expect(page.locator("img")).toHaveCount(5);
  await page.evaluate(async () => {
    await Promise.all(
      [...document.images].map((image) => image.decode().catch(() => {})),
    );
  });
  await expect(page).toHaveScreenshot("shell-menus-board-25.png", shot);
});

test("opens one Share panel: the Share Link first, then Present, Print and the exports", async ({
  page,
}) => {
  await openEditor(page);
  await tabBar(page)
    .getByRole("button", { name: "Share", exact: true })
    .click();
  const panel = page.getByRole("dialog", { name: "Share" });
  await expect(panel).toBeVisible();

  // The panel's sections, top to bottom.
  const link = panel.getByRole("region", { name: "Share Link" });
  const outputs = panel.getByRole("menu", {
    name: "Present, print and export",
  });
  await expect(link).toBeVisible();
  await expect(outputs).toBeVisible();
  expect(await rowNames(outputs)).toEqual([
    "Present",
    "Print…",
    "Export PNG",
    "Export SVG",
  ]);
  const tops = await Promise.all(
    [
      link.getByRole("heading", { name: "Share Link" }),
      ...(await outputs.getByRole("menuitem").all()),
    ].map(async (part) => (await part.boundingBox())?.y ?? 0),
  );
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  // Without an account there is nothing to publish to, and the panel says so.
  await expect(link).toContainText("Sharing needs an account.");

  // Present, from the panel, plays the open Play full-window.
  await outputs.getByRole("menuitem", { name: "Present" }).click();
  await expect(page.getByRole("region", { name: "Present" })).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test("keeps Snapshots… in the app menu, where a Snapshot is taken and listed", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const menu = tabBar(page).getByRole("button", { name: "Menu", exact: true });
  await menu.click();
  const app = page.getByRole("menu", { name: "Menu" });
  const versions = app.getByRole("menuitem", { name: "Snapshots…" });
  await expect(versions).toBeVisible();
  await versions.click();

  const panel = page.getByRole("dialog", { name: "Snapshots" });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("No snapshots yet.");
  await panel.getByRole("button", { name: "Snapshot" }).click();
  const name = panel.getByRole("textbox", { name: "Snapshot name" });
  await expect(name).toBeFocused();
  await name.fill("Before the shift");
  await page.keyboard.press("Enter");
  await expect(
    panel
      .getByRole("list", { name: "Snapshots" })
      .getByText("Before the shift"),
  ).toBeVisible();
  await panel.screenshot({ path: testInfo.outputPath("versions.png") });

  // ⌘S puts it away and brings it back.
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.keyboard.press("Control+s");
  await expect(panel).toBeVisible();
});

test('copies the Play from "Duplicate this Play" and names a Variation from "Save as variation"', async ({
  page,
}) => {
  await openEditor(page);
  const bar = tabBar(page);
  const name = playDetails(page).getByRole("textbox", {
    name: "Variation name",
  });

  // A copy opens at once, with no name to type.
  await bar.getByRole("button", { name: "New play", exact: true }).click();
  await page
    .getByRole("menu", { name: "New play" })
    .getByRole("menuitem", { name: "Duplicate this Play" })
    .click();
  await expect(
    page.getByRole("img", { name: "Stick — Thunder copy football play" }),
  ).toBeVisible();
  await expect(name).toHaveCount(0);

  // The closing popover gives focus back, and the name field keeps it.
  await bar.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Snapshots…" }).click();
  await page
    .getByRole("dialog", { name: "Snapshots" })
    .getByRole("button", { name: "Save as variation" })
    .click();
  await expect(name).toBeFocused();
});

test("opens the command palette over Focus mode and runs the command typed, as board 26 draws it", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 26 baseline is drawn in Chromium.",
  );
  await page.setViewportSize({ width: 1440, height: 960 });
  await openEditor(page);

  // ⌘. turns on Focus mode: the tab bar, the sidebar and the tools go away,
  // and a note in the corner says how to bring them back.
  await page.keyboard.press("Control+Period");
  await expect(focusNote(page)).toBeVisible();
  await expect(tabBar(page)).toHaveCount(0);
  await expect(sidebar(page)).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Drawing tools" }),
  ).toHaveCount(0);

  await page.keyboard.press("Control+k");
  await expect(palette(page)).toBeVisible();
  await page.keyboard.type("tri");
  const commands = palette(page).getByRole("menu", { name: "Commands" });
  await expect(commands.getByRole("menuitem").first()).toHaveAccessibleName(
    "Gun Trips Right",
  );
  await expect(commands.getByText("Formations", { exact: true })).toBeVisible();
  await expect(commands.getByText("Plays", { exact: true })).toBeVisible();
  await expect(commands.getByText("Actions", { exact: true })).toBeVisible();

  await pinFonts(page);
  await page.mouse.move(0, 959);
  await expect(page).toHaveScreenshot("shell-palette-board-26.png", shot);

  // The keys went to the palette, and none of them reached the field: "t"
  // did not pick the Text tool.
  await page.keyboard.press("Control+a");
  await page.keyboard.type("both panels");
  await expect(commands.getByRole("menuitem")).toHaveCount(1);
  await expect(commands.getByRole("menuitem")).toHaveAccessibleName(
    "Show both panels",
  );
  await page.keyboard.press("Enter");

  // The command ran: the palette is gone and both panels are back.
  await expect(palette(page)).toHaveCount(0);
  await expect(focusNote(page)).toHaveCount(0);
  await expect(tabBar(page)).toBeVisible();
  await expect(sidebar(page)).toBeVisible();
  const tools = page.getByRole("navigation", { name: "Drawing tools" });
  await expect(tools).toBeVisible();
  await expect(tools.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect(tools.locator('[aria-pressed="true"]')).toHaveAccessibleName(
    /Select/,
  );
});

test("shows a row that says nothing matched when the palette finds no command", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await page.keyboard.press("Control+k");
  await expect(palette(page)).toBeVisible();
  await page.keyboard.type("zzqx");

  // The list holds one row, and it is the one that says nothing matched.
  const commands = palette(page).getByRole("menu", { name: "Commands" });
  const noMatch = commands.getByRole("status");
  await expect(noMatch).toHaveText('No command matches "zzqx"');
  await expect(
    commands.getByRole("menuitem").filter({ hasNot: page.getByRole("status") }),
  ).toHaveCount(0);
  await palette(page).screenshot({
    path: testInfo.outputPath("palette-no-match.png"),
    animations: "disabled",
  });

  // Enter runs nothing, and Escape puts the palette away.
  await page.keyboard.press("Enter");
  await expect(palette(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette(page)).toHaveCount(0);
});
