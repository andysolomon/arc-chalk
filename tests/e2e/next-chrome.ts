import { expect, type Locator, type Page } from "@playwright/test";

import {
  chooseWorkspaceView,
  openSettings,
  openViewAndLibrary,
  shellUnderTest,
} from "./fixtures";

/**
 * Shell-aware ways to reach the chrome, for the chrome, layout, menu and
 * settings specs that run in both shells (W-000029). Today's shell keeps
 * these in its header, its sidebar's foot and its View & library fold. The
 * new shell (#280) keeps them in its tab bar, its app menu and its
 * sidebar's two pages.
 */

/** The new shell's tab bar. */
export const tabBar = (page: Page): Locator =>
  page.getByRole("banner", { name: "Tab bar" });

/** The sidebar, in either shell. */
export const sidebar = (page: Page): Locator =>
  page.getByRole("navigation", { name: "Sidebar", exact: true });

/** Opens one of the new shell's menus in the tab bar and returns it. */
export async function openTabBarMenu(
  page: Page,
  name: "Menu" | "New play" | "Account",
): Promise<Locator> {
  await tabBar(page).getByRole("button", { name, exact: true }).click();
  const menu = page.getByRole("menu", { name, exact: true });
  await expect(menu).toBeVisible();
  return menu;
}

/**
 * Settings, from where the shell under test keeps it: the gear at the
 * sidebar's foot in today's shell, the app menu's Settings item in the new
 * one, which every page has on a desk or an iPad. On a phone the new
 * shell's Menu opens the sidebar's drawer instead.
 */
export async function openSettingsDialog(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") return openSettings(page);
  const menu = await openTabBarMenu(page, "Menu");
  await menu.getByRole("menuitem", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  return settings;
}

/** Settings opened on one of its pages, such as "Appearance". */
export async function openSettingsPage(
  page: Page,
  name: "Appearance" | "Account" | "History" | "Print & export" | "Field",
): Promise<Locator> {
  const settings = await openSettingsDialog(page);
  await settings.getByRole("tab", { name, exact: true }).click();
  return settings;
}

/**
 * A theme under Settings, Appearance. Today's shell draws a group named
 * "Theme" of pressed buttons. The new shell draws "Chrome theme" as radios.
 */
export function themeChoice(
  settings: Locator,
  name: "System" | "Light" | "Dark",
): Locator {
  return shellUnderTest === "old"
    ? settings
        .getByRole("group", { name: "Theme" })
        .getByRole("button", { name, exact: true })
    : settings
        .getByRole("radiogroup", { name: "Chrome theme" })
        .getByRole("radio", { name, exact: true });
}

/**
 * A field ground under Settings, Appearance. Today's shell draws a group
 * named "Field" of pressed buttons. The new shell draws radios under "Field
 * ground in Dark mode".
 */
export function fieldChoice(
  settings: Locator,
  name: "Match theme" | "Paper",
): Locator {
  return shellUnderTest === "old"
    ? settings
        .getByRole("group", { name: "Field" })
        .getByRole("button", { name, exact: true })
    : settings.getByRole("radio", { name, exact: true });
}

/**
 * Picks a field ground. The new shell draws each as a card over a hidden
 * radio, so the press lands on the card's name.
 */
export async function pickField(
  settings: Locator,
  name: "Match theme" | "Paper",
): Promise<void> {
  if (shellUnderTest === "old") {
    await fieldChoice(settings, name).click();
    return;
  }
  await settings
    .getByRole("radiogroup", { name: "Field ground in Dark mode" })
    .getByText(name, { exact: true })
    .click();
}

/** Whether a theme or a field ground is the one picked. */
export async function expectChosen(
  choice: Locator,
  chosen = true,
): Promise<void> {
  if (shellUnderTest === "old") {
    await expect(choice).toHaveAttribute("aria-pressed", String(chosen));
  } else if (chosen) {
    await expect(choice).toBeChecked();
  } else {
    await expect(choice).not.toBeChecked();
  }
}

/**
 * Shows the sidebar's controls for what the field shows. Today's shell
 * folds them under View & library. The new shell keeps them on the
 * sidebar's Field page.
 */
export async function openFieldControls(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") return openViewAndLibrary(page);
  const side = sidebar(page);
  await side.getByRole("radio", { name: "Field", exact: true }).click();
  await expect(
    side.getByRole("region", { name: "Show on field" }),
  ).toBeVisible();
  return side;
}

/**
 * Shows the sidebar's Library row. Today's shell folds it under View &
 * library. The new shell keeps it on the sidebar's Play page.
 */
export async function openLibraryControls(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") return openViewAndLibrary(page);
  const side = sidebar(page);
  await side.getByRole("radio", { name: "Play", exact: true }).click();
  await expect(side.getByRole("button", { name: /^Library/ })).toBeVisible();
  return side;
}

/**
 * One of the sidebar's rows by its id, such as "shadow" or "ball": the
 * button that opens it. Each shell marks the row's wrapper with
 * `data-row`, and its button is the wrapper's first child.
 */
export function sidebarRow(page: Page, id: string): Locator {
  return sidebar(page).locator(`[data-row="${id}"] > button`).first();
}

/** The control an open sidebar row shows beside it. */
export function sidebarPopover(page: Page, id: string): Locator {
  return sidebar(page).locator(`[data-row="${id}"] .sidebar-popover`);
}

/**
 * The Versions panel. Today's shell opens it under the header's Versions.
 * The new shell opens it beside the app menu, as a dialog named Versions.
 */
export function versionsPanel(page: Page): Locator {
  return shellUnderTest === "old"
    ? page.locator(".menu-versions .menu-panel")
    : page.getByRole("dialog", { name: "Versions" });
}

/** Opens Versions from the header, or from the new shell's app menu. */
export async function openVersions(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") {
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Versions", exact: true })
      .click();
  } else {
    const menu = await openTabBarMenu(page, "Menu");
    await menu.getByRole("menuitem", { name: "Versions…" }).click();
  }
  const panel = versionsPanel(page);
  await expect(panel).toBeVisible();
  return panel;
}

/**
 * A command in the open command palette. Today's palette lists buttons. The
 * new shell's lists menu items.
 */
export function paletteCommand(page: Page, name: string): Locator {
  return page
    .getByRole("dialog", { name: "Command palette" })
    .getByRole(shellUnderTest === "old" ? "button" : "menuitem", { name });
}

/** Opens the new shell's Share panel from its tab bar and returns it. */
export async function openSharePanel(page: Page): Promise<Locator> {
  await tabBar(page)
    .getByRole("button", { name: "Share", exact: true })
    .click();
  const panel = page.getByRole("dialog", { name: "Share" });
  await expect(panel).toBeVisible();
  return panel;
}

/**
 * Present: the header's Present in today's shell, the Share panel's
 * Present in the new one. Returns the Present region.
 */
export async function openPresent(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") {
    await page.getByRole("button", { name: "Present" }).click();
  } else {
    const share = await openSharePanel(page);
    await share
      .getByRole("menu", { name: "Present, print and export" })
      .getByRole("menuitem", { name: "Present" })
      .click();
  }
  const present = page.getByRole("region", { name: "Present" });
  await expect(present).toBeVisible();
  return present;
}

/**
 * Back to the editor from Playbooks or Game Plans: today's Editor view, or
 * the open Play's tab in the new shell. Off the editor no tab is marked
 * current, so the tab is found by the Play's name, or is the first tab
 * when no name is given.
 */
export async function backToEditor(page: Page, name?: string): Promise<void> {
  if (shellUnderTest === "old") {
    await chooseWorkspaceView(page, "Editor");
    return;
  }
  const tabs = tabBar(page).getByRole("navigation", { name: "Open Plays" });
  await (
    name === undefined
      ? tabs.locator(".next-tab-open").first()
      : tabs.getByRole("button", { name, exact: true })
  ).click();
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible();
}

/**
 * Shows the new shell's sidebar where it is not docked: upright on an iPad
 * the rail's first tile opens it as a drawer, and on a phone the phone
 * bar's Menu does. Where it is docked this only checks it is there.
 */
export async function showNextSidebar(page: Page): Promise<Locator> {
  // The editor has drawn once its field is up.
  await expect(
    page.getByRole("img", { name: /football play$/ }).first(),
  ).toBeVisible({ timeout: 30_000 });
  const side = sidebar(page);
  if (await side.isVisible()) return side;
  const tile = page
    .getByRole("navigation", { name: "Drawing tools" })
    .getByRole("button", { name: "Show the sidebar" });
  if (await tile.isVisible()) await tile.click();
  else
    await tabBar(page)
      .getByRole("button", { name: "Menu", exact: true })
      .click();
  await expect(side).toBeVisible();
  return side;
}

/**
 * Playbooks at any width: today's Workspace views, or the new shell's tab
 * bar, which on a phone keeps Playbooks in the sidebar's drawer.
 */
export async function toPlaybooksPage(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") {
    await chooseWorkspaceView(page, "Playbooks");
    return page.getByRole("main", { name: "Playbooks" });
  }
  // The shell has drawn once the tab bar is up.
  await expect(tabBar(page)).toBeVisible({ timeout: 30_000 });
  await expect(
    tabBar(page).getByRole("button", { name: "Menu", exact: true }),
  ).toBeVisible();
  const destination = tabBar(page).getByRole("button", {
    name: "Playbooks",
    exact: true,
  });
  if (await destination.isVisible()) {
    await destination.click();
  } else {
    const side = await showNextSidebar(page);
    await side.getByRole("button", { name: "Playbooks", exact: true }).click();
  }
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/**
 * Undo or Redo where the shell under test keeps it: the header's buttons in
 * today's shell, the app menu's first two items in the new one. Each says
 * what it would do, such as "Undo Rename Play", or "Nothing to undo".
 */
export function historyCommand(page: Page, which: "Undo" | "Redo") {
  if (shellUnderTest === "old") {
    const button = page.getByRole("button", { name: which });
    return {
      click: () => button.click(),
      expectTitle: (title: string) =>
        expect(button).toHaveAttribute("title", title),
      expectNothing: () => expect(button).toBeDisabled(),
      expectSomething: () => expect(button).toBeEnabled(),
    };
  }
  const menu = tabBar(page).getByRole("button", { name: "Menu", exact: true });
  const item = page.locator(
    `[role="menuitem"][data-command="${which.toLowerCase()}"]`,
  );
  /** Opens the app menu, reads the item, and closes the menu with Escape. */
  const read = async () => {
    await menu.click();
    await expect(item).toBeVisible();
    const title = await item.getAttribute("aria-label");
    const disabled = (await item.getAttribute("aria-disabled")) === "true";
    await page.keyboard.press("Escape");
    await expect(item).toBeHidden();
    return { title, disabled };
  };
  return {
    click: async () => {
      await menu.click();
      await item.click();
      await expect(item).toBeHidden();
    },
    expectTitle: (title: string) =>
      expect.poll(async () => (await read()).title).toBe(title),
    expectNothing: () =>
      expect.poll(async () => (await read()).disabled).toBe(true),
    expectSomething: () =>
      expect.poll(async () => (await read()).disabled).toBe(false),
  };
}

/** Runs a row of the new shell's Zoom menu, such as "Zoom in". */
export async function zoomMenu(page: Page, row: string): Promise<void> {
  await tabBar(page)
    .getByRole("button", { name: /^Zoom, \d+%$/ })
    .click();
  const menu = page.getByRole("menu", { name: "Zoom" });
  await menu.getByRole("menuitem", { name: row }).click();
  await expect(menu).toBeHidden();
}
