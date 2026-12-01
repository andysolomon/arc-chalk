import type { Page, ViewportSize } from "@playwright/test";

import {
  expect,
  openSeededEditor,
  openSettings,
  shellUnderTest,
  test,
} from "./fixtures";
import { openSettingsDialog } from "./next-chrome";

/**
 * The Settings dialog: its tabs split into what belongs to this play and
 * what holds everywhere, each with an icon; the head says what the open tab
 * changes; Print & export picks a Page from pictures of each and a Type from
 * named options with what each one means. The choices hold when the dialog
 * is put away and opened again. The test ends with a screenshot of the
 * Print & export tab.
 */
test("Settings groups its tabs and picks Page and Type from labeled choices", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1280, height: 860 });
  await openSeededEditor(page);

  const settings = await openSettingsDialog(page);
  const tabs = settings.getByRole("tab");
  if (shellUnderTest === "old") {
    await expect(tabs).toHaveText([
      "Field",
      "Print & export",
      "History",
      "Playbook",
      "Appearance",
      "Account",
      "About",
    ]);
    await expect(
      settings.getByText("This play", { exact: true }),
    ).toBeVisible();
    await expect(settings.getByText("General", { exact: true })).toBeVisible();
  } else {
    // The new shell lists its pages in board 09's order, each tab named by
    // its page. That order sets Playbook and History between the Play's own
    // pages, so the board heads no "This play" and "General" groups.
    const names = await tabs.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("aria-label")),
    );
    expect(names).toEqual([
      "Field",
      "Playbook",
      "History",
      "Print & export",
      "Appearance",
      "Account",
      "About",
    ]);
  }

  // The head names the tab and says what it changes, not what it is set to.
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText("Field");
  await expect(
    settings.getByText("The hash marks this play is drawn on."),
  ).toBeVisible();

  // History with nothing named says how to get something there.
  await settings.getByRole("tab", { name: "History" }).click();
  await expect(settings.getByText("No snapshots yet")).toBeVisible();

  await settings.getByRole("tab", { name: "Print & export" }).click();
  await expect(
    settings.getByRole("tab", { name: "Print & export" }),
  ).toHaveAttribute("aria-selected", "true");
  const page_ = settings.getByRole("region", { name: "Page" });
  const type = settings.getByRole("region", { name: "Type" });
  await expect(page_.getByRole("button")).toHaveCount(5);
  await expect(type.getByRole("button")).toHaveCount(3);

  await page_.getByRole("button", { name: "Half field" }).click();
  await expect(
    page_.getByRole("button", { name: "Half field" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page_.getByRole("button", { name: "Full field" }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-field-yard-line]")).toHaveCount(7);

  const player = type.getByRole("button", { name: "Player", exact: true });
  await expect(player).toHaveAccessibleDescription(
    "Bigger type, assignments only — what a player reads across a room.",
  );
  await player.click();
  await expect(player).toHaveAttribute("aria-pressed", "true");
  await expect(
    type.getByRole("button", { name: "Coach", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");

  // Put away and opened again, the dialog keeps the tab and both choices.
  await settings.getByRole("button", { name: "Close" }).click();
  await expect(settings).toHaveCount(0);
  const again = await openSettingsDialog(page);
  await expect(again.getByRole("heading", { level: 2 })).toHaveText(
    "Print & export",
  );
  await expect(
    again.getByRole("button", { name: "Half field" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    again.getByRole("button", { name: "Player", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await again.screenshot({
    path: testInfo.outputPath("settings-print-export.png"),
  });
});

/*
 * W-000023 (#297): the new shell's Settings, behind `?shell=next`. It is a
 * dialog over the editor at 1440 × 960 (board 09) and a full page at
 * 390 × 844 (board 23). Theme and field ground are set under Appearance,
 * and both reach the field. Each test ends on a baseline of its board.
 */

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

/** The new shell's dark field: the kit's field colour (board 02). */
const DARK_FIELD = "rgb(20, 20, 21)";

const fieldFill = (page: Page) =>
  page
    .locator(".field-paper")
    .first()
    .evaluate((node) => getComputedStyle(node).fill);

const rootData = (page: Page, key: "theme" | "field") =>
  page.evaluate((name) => document.documentElement.dataset[name], key);

async function openNextShell(page: Page, viewport: ViewportSize) {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize(viewport);
  await page.addInitScript(() => {
    if (window !== window.top) return;
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
  await page.goto("/?shell=next&seed=starter");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
}

/** Geist is not bundled, so a baseline pins a font both Linux machines have. */
async function pinFonts(page: Page) {
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
}

test("the new shell's Settings sets the theme and the field ground under Appearance, and matches board 09", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 09 baseline is drawn in Chromium.",
  );
  await openNextShell(page, { width: 1440, height: 960 });
  expect(await fieldFill(page)).toBe(DARK_FIELD);

  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Appearance" }).click();
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
    "Appearance",
  );
  await expect(settings.getByRole("tab", { name: "Appearance" })).toHaveText(
    /System$/,
  );
  const theme = settings.getByRole("radiogroup", { name: "Chrome theme" });
  const ground = settings.getByRole("radiogroup", {
    name: "Field ground in Dark mode",
  });
  await expect(theme.getByRole("radio", { name: "System" })).toBeChecked();
  await expect(
    ground.getByRole("radio", { name: "Match theme" }),
  ).toBeChecked();

  // Paper keeps the field white under the dark chrome.
  // A ground card is a radio drawn over its hidden input.
  await ground.getByText("Paper", { exact: true }).click();
  await expect(ground.getByRole("radio", { name: "Paper" })).toBeChecked();
  await expect.poll(() => rootData(page, "field")).toBe("paper");
  await expect.poll(() => fieldFill(page)).toBe("rgb(255, 255, 255)");

  // Light turns the chrome light; Dark brings it back, and the field stays on paper.
  await theme.getByRole("radio", { name: "Light" }).click();
  await expect.poll(() => rootData(page, "theme")).toBe("light");
  await expect(settings.getByRole("tab", { name: "Appearance" })).toHaveText(
    /Light$/,
  );
  await theme.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(() => rootData(page, "theme")).toBe("dark");
  await expect.poll(() => fieldFill(page)).toBe("rgb(255, 255, 255)");

  // Match theme darkens the field with the chrome.
  await ground.getByText("Match theme", { exact: true }).click();
  await expect.poll(() => rootData(page, "field")).toBeUndefined();
  await expect.poll(() => fieldFill(page)).toBe(DARK_FIELD);

  // Put away and opened again, it keeps the page and both choices.
  await settings.getByRole("button", { name: "Close" }).click();
  await expect(settings).toHaveCount(0);
  const again = await openSettings(page);
  await expect(again.getByRole("heading", { level: 2 })).toHaveText(
    "Appearance",
  );
  await expect(again.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(again.getByRole("radio", { name: "Match theme" })).toBeChecked();

  await pinFonts(page);
  await expect(page).toHaveScreenshot("settings-dialog-board-09.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
});

test("the new shell's Settings is a full page at 390 px, and matches board 23", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 23 baseline is drawn in Chromium.",
  );
  await openNextShell(page, { width: 390, height: 844 });

  // The new tab bar has no menu yet, so Settings opens from the palette.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("Settings");
  await page.keyboard.press("Enter");
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  await expect(settings).toHaveJSProperty("offsetWidth", 390);
  await expect(settings).toHaveJSProperty("offsetHeight", 844);

  // Appearance opens first, with the other pages listed under it.
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
    "Appearance",
  );
  const more = settings.getByRole("navigation", { name: "More settings" });
  await expect(more.getByRole("button")).toHaveText([
    /^Field/,
    /^Playbook/,
    /^History/,
    /^Print & export/,
    /^Account/,
    /^About/,
  ]);

  // A page from the list opens on its own; Back returns to the list.
  await more.getByRole("button", { name: "History" }).click();
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
    "History",
  );
  await expect(settings.getByText("No snapshots yet")).toBeVisible();
  await settings.getByRole("button", { name: "Back", exact: true }).click();
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
    "Appearance",
  );

  // The page is drawn for a finger: each control is 44 px.
  await expect(
    settings.getByRole("radiogroup", { name: "Chrome theme" }),
  ).toHaveJSProperty("offsetHeight", 44);
  await settings.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(() => rootData(page, "theme")).toBe("dark");

  await pinFonts(page);
  await expect(page).toHaveScreenshot("settings-page-board-23.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });

  await settings.getByRole("button", { name: "Done" }).click();
  await expect(settings).toHaveCount(0);
});
