import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Ways to reach the chrome, for the chrome, layout, menu and settings
 * specs: the tab bar, its app menu, the sidebar's list of Plays and the
 * open Play's settings (ADR 0094).
 */

/** The tab bar across the top of the app. */ export const tabBar = (
  page: Page,
): Locator => page.getByRole("banner", { name: "Tab bar" });

/** The sidebar. */
export const sidebar = (page: Page): Locator =>
  page.getByRole("navigation", { name: "Sidebar", exact: true });

/** What this device has stored about its panels and its list. */
export const storedChrome = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () => reject(open.error ?? new Error("No database"));
        open.onsuccess = () => {
          const db = open.result;
          const read = db
            .transaction("preferences", "readonly")
            .objectStore("preferences")
            .get("chrome.v1");
          read.onsuccess = () => {
            db.close();
            resolve((read.result as { value: unknown } | undefined)?.value);
          };
          read.onerror = () => {
            db.close();
            reject(read.error ?? new Error("No preference"));
          };
        };
      }),
  );

/** Opens one of the tab bar's menus and returns it. */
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
 * Playbooks, from the app menu (ADR 0095). A phone has a Playbooks button on
 * its list of Plays instead (ADR 0096).
 */
export async function choosePlaybooks(page: Page): Promise<void> {
  const menu = await openTabBarMenu(page, "Menu");
  await menu.getByRole("menuitem", { name: "Playbooks", exact: true }).click();
}

/**
 * Settings, from the app menu's Settings item, which every page has on a
 * desk or an iPad. A phone has Settings at the foot of its list of Plays.
 */
export async function openSettingsDialog(page: Page): Promise<Locator> {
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

/** A theme under Settings, Appearance: a radio under "Chrome theme". */
export function themeChoice(
  settings: Locator,
  name: "System" | "Light" | "Dark",
): Locator {
  return settings
    .getByRole("radiogroup", { name: "Chrome theme" })
    .getByRole("radio", { name, exact: true });
}

/**
 * A field ground under Settings, Appearance: a radio under "Field ground
 * in Dark mode".
 */
export function fieldChoice(
  settings: Locator,
  name: "Match theme" | "Paper",
): Locator {
  return settings.getByRole("radio", { name, exact: true });
}

/**
 * Picks a field ground. Each is a card over a hidden radio, so the press
 * lands on the card's name.
 */
export async function pickField(
  settings: Locator,
  name: "Match theme" | "Paper",
): Promise<void> {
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
  if (chosen) {
    await expect(choice).toBeChecked();
  } else {
    await expect(choice).not.toBeChecked();
  }
}

/**
 * The open Play's settings: the Play details card on a desk or an iPad, and
 * a drawer on a phone, which More opens (ADR 0096).
 */
export const playDetails = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Play details" });

/** One of the panels' buttons at the tab bar's right end (ADR 0094). */
export const panelButton = (
  page: Page,
  name: "Play details" | "Playback bar" | "Inspector",
): Locator =>
  tabBar(page)
    .getByRole("group", { name: "Panels" })
    .getByRole("button", { name, exact: true });

/**
 * Shows the open Play's settings. On a phone they have to be open already,
 * from More.
 */
export async function openPlayDetails(page: Page): Promise<Locator> {
  const details = playDetails(page);
  const button = panelButton(page, "Play details");
  // The editor has drawn once its field is up.
  await expect(
    page.getByRole("img", { name: /football play$/ }).first(),
  ).toBeVisible({ timeout: 30_000 });
  // A reload puts back the panels the device remembers a moment after it
  // draws, which can undo a press made before that. So press until it holds.
  await expect(async () => {
    if (
      (await button.isVisible()) &&
      (await button.getAttribute("aria-pressed")) !== "true"
    ) {
      await button.click();
    }
    await expect(details).toBeVisible({ timeout: 1_000 });
  }).toPass();
  return details;
}

/** Puts Play details away, so the men under the card can be reached. */
export async function closePlayDetails(page: Page): Promise<void> {
  const button = panelButton(page, "Play details");
  if ((await button.getAttribute("aria-pressed")) === "true") {
    await button.click();
  }
  await expect(playDetails(page)).toHaveCount(0);
}

/** Shows the controls for what the field shows. */
export async function openFieldControls(page: Page): Promise<Locator> {
  const details = await openPlayDetails(page);
  const layers = details.getByRole("region", { name: "Show on field" });
  if (!(await layers.isVisible())) {
    await settingRow(page, "show-on-field").click();
  }
  await expect(layers).toBeVisible();
  return details;
}

/** Shows the Library row. */
export async function openLibraryControls(page: Page): Promise<Locator> {
  const details = await openPlayDetails(page);
  await expect(details.getByRole("button", { name: /^Library/ })).toBeVisible();
  return details;
}

/**
 * One of the open Play's settings by its id, such as "shadow" or "ball": the
 * button that opens it. The row's wrapper carries `data-row`, and its button
 * is the wrapper's first child.
 */
export function settingRow(page: Page, id: string): Locator {
  return playDetails(page).locator(`[data-row="${id}"] > button`).first();
}

/** The control an open setting shows beside its row. */
export function settingPopover(page: Page, id: string): Locator {
  return playDetails(page).locator(`[data-row="${id}"] .sidebar-popover`);
}

/** The Formations browser, from the rail's button on an offensive Play. */
export async function openFormations(page: Page): Promise<Locator> {
  await page
    .getByRole("navigation", { name: "Drawing tools" })
    .getByRole("button", { name: "Add or change the formation — ⇧⌘F" })
    .click();
  const formations = page.getByRole("dialog", { name: "Formations" });
  await expect(formations).toBeVisible();
  return formations;
}

/** The Snapshots panel, a dialog beside the app menu. */
export function versionsPanel(page: Page): Locator {
  return page.getByRole("dialog", { name: "Snapshots" });
}

/** Opens Snapshots from the app menu. */
export async function openVersions(page: Page): Promise<Locator> {
  const menu = await openTabBarMenu(page, "Menu");
  await menu.getByRole("menuitem", { name: "Snapshots…" }).click();
  const panel = versionsPanel(page);
  await expect(panel).toBeVisible();
  return panel;
}

/** A command in the open command palette, listed as a menu item. */
export function paletteCommand(page: Page, name: string): Locator {
  return page
    .getByRole("dialog", { name: "Command palette" })
    .getByRole("menuitem", { name });
}

/** Opens the Share panel from the tab bar and returns it. */
export async function openSharePanel(page: Page): Promise<Locator> {
  await tabBar(page)
    .getByRole("button", { name: "Share", exact: true })
    .click();
  const panel = page.getByRole("dialog", { name: "Share" });
  await expect(panel).toBeVisible();
  return panel;
}

/** Present, from the Share panel. Returns the Present region. */
export async function openPresent(page: Page): Promise<Locator> {
  const share = await openSharePanel(page);
  await share
    .getByRole("menu", { name: "Present, print and export" })
    .getByRole("menuitem", { name: "Present" })
    .click();
  const present = page.getByRole("region", { name: "Present" });
  await expect(present).toBeVisible();
  return present;
}

/**
 * Back to the editor from Playbooks or Game Plans through the open Play's
 * tab. Off the editor no tab is marked current, so the tab is found by the
 * Play's name, or is the first tab when no name is given.
 */
export async function backToEditor(page: Page, name?: string): Promise<void> {
  const tabs = tabBar(page).getByRole("navigation", { name: "Open Plays" });
  await (
    name === undefined
      ? tabs.locator(".next-tab-open").first()
      : tabs.getByRole("button", { name, exact: true })
  ).click();
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible();
}

/**
 * Shows the sidebar where it is not docked: upright on an iPad
 * the rail's first tile opens it as a drawer. Where it is docked this only checks it is there.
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
  await tile.click();
  await expect(side).toBeVisible();
  return side;
}

/**
 * Playbooks at any width: from the app menu, or in a phone's editor from the
 * list of Plays.
 */
export async function toPlaybooksPage(page: Page): Promise<Locator> {
  // The shell has drawn once the tab bar is up.
  await expect(tabBar(page)).toBeVisible({ timeout: 30_000 });
  const menu = tabBar(page).getByRole("button", { name: "Menu", exact: true });
  const back = tabBar(page).getByRole("button", { name: "Back to plays" });
  await expect(menu.or(back).first()).toBeVisible();
  // A phone's other pages have both, and an open Play only the way back.
  const inPlay = !(await menu.isVisible());
  await (inPlay ? back : menu).click();
  await (
    inPlay
      ? page
          .getByRole("main", { name: "Plays", exact: true })
          .getByRole("button", { name: "Playbooks", exact: true })
      : page
          .getByRole("menu", { name: "Menu", exact: true })
          .getByRole("menuitem", { name: "Playbooks", exact: true })
  ).click();
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/**
 * Undo or Redo, the app menu's first two items. Each says what it would
 * do, such as "Undo Rename Play", or "Nothing to undo".
 */
export function historyCommand(page: Page, which: "Undo" | "Redo") {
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

/** Runs a row of the tab bar's Zoom menu, such as "Zoom in". */
export async function zoomMenu(page: Page, row: string): Promise<void> {
  await tabBar(page)
    .getByRole("button", { name: /^Zoom, \d+%$/ })
    .click();
  const menu = page.getByRole("menu", { name: "Zoom" });
  await menu.getByRole("menuitem", { name: row }).click();
  await expect(menu).toBeHidden();
}
