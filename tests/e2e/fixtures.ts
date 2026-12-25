import { test as base, expect, type Page } from "@playwright/test";
import { choosePlaybooks } from "./next-chrome";

/**
 * Interaction and parity shells still exercise the Stick family. Product boot
 * is blank; these fixtures opt into the starter seed before the runtime opens,
 * and pin the season off.
 */
export const test = base.extend<{
  /**
   * A phone opens on its list of Plays (ADR 0096), and a tab that was on a
   * Play loads again on it. Most phone specs are about a Play, so their tab
   * starts as one that was. A spec about the list turns this off.
   */
  phoneStartsInPlay: boolean;
}>({
  phoneStartsInPlay: [true, { option: true }],
  page: async ({ page, phoneStartsInPlay }, use) => {
    await page.addInitScript((inPlay) => {
      try {
        if (inPlay && sessionStorage.getItem("chalk.phoneScreen") === null) {
          sessionStorage.setItem("chalk.phoneScreen", "play");
        }
        sessionStorage.setItem("chalk.seedStarter", "1");
        // Thanksgiving week tints the shell (ADR 0082); pin it off so a run
        // in late November checks the same colours as any other day.
        sessionStorage.setItem("chalk.season", "none");
      } catch {
        // Without session storage the seeded URL below still works.
      }
    }, phoneStartsInPlay);
    await use(page);
  },
});

export { expect };

/** Opens the editor with the Stick starter Playbook on a clean device. */
export async function openSeededEditor(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // A clean device is cleared once, by the page itself: the script runs
    // again in every frame the page opens, and the Print preview is one,
    // so without the guard opening a preview would delete the library
    // under the app (issue #156).
    if (window !== window.top) return;
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    try {
      sessionStorage.setItem("chalk.seedStarter", "1");
    } catch {
      // Fall through to the query string.
    }
  });
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
}

/**
 * Opens the editor with a blank canvas and an empty library. A new device
 * opens Formations over its first Play; `firstStep: "keep"` leaves it up.
 */
export async function openBlankEditor(
  page: Page,
  { firstStep = "close" }: { readonly firstStep?: "close" | "keep" } = {},
): Promise<void> {
  await page.addInitScript(() => {
    // Top frame only, for the reason openSeededEditor gives.
    if (window !== window.top) return;
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    try {
      sessionStorage.removeItem("chalk.seedStarter");
    } catch {
      // Ignore.
    }
  });
  await page.goto("/");
  // A phone names the play in its drawer, not its header, so wait on the
  // field, which every screen draws.
  await expect(
    page.getByRole("img", { name: "Untitled play football play" }),
  ).toBeVisible({ timeout: 30_000 });
  if (firstStep === "close") await closeFirstStep(page);
}

/**
 * Puts away the Formations browser a new device opens over its first Play,
 * for a test that starts from a bare canvas.
 */
export async function closeFirstStep(page: Page): Promise<void> {
  const formations = page.getByRole("dialog", { name: "Formations" });
  await expect(formations).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(formations).toBeHidden();
}

/**
 * The open Play's name field. A wide header carries it; a phone's header
 * names only the unit, and the name heads the drawer's This play, so this
 * opens the drawer when it has to. `closePlayName` puts the drawer away.
 */
export async function playNameField(page: Page) {
  const header = page
    .getByRole("banner")
    .getByRole("textbox", { name: "Play name" });
  if (await header.isVisible()) return header;
  const sidebar = page.getByRole("navigation", { name: "Sidebar" });
  if (!(await sidebar.isVisible())) {
    await page.getByRole("button", { name: "Open the sidebar" }).click();
  }
  const field = sidebar.getByRole("textbox", { name: "Play name" });
  await expect(field).toBeVisible();
  return field;
}

/** Puts a phone's drawer away, if `playNameField` opened it. */
export async function closePlayName(page: Page): Promise<void> {
  const close = page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: "Close the sidebar" });
  if (!(await close.isVisible())) return;
  await close.click();
  await expect(page.getByRole("navigation", { name: "Sidebar" })).toBeHidden();
}

/**
 * Holds the clock two weeks past the starter Plays' edit time. The sidebar
 * says how long ago each Play was edited (ADR 0094), so a picture that
 * shows it needs the same "now" on every run. Timers still run.
 */
export async function pinClock(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date("2026-08-20T12:00:00Z"));
}

/** The tab bar across the top of the app. */
const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });

/** Opens Game Plans from the tab bar. */
export async function openGamePlans(page: Page) {
  await tabBar(page)
    .getByRole("button", { name: "Game Plans", exact: true })
    .click();
  const main = page.getByRole("main", { name: "Game Plans" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/** Settings is the gear at the sidebar's foot (ADR 0074). */
export async function openSettings(page: Page) {
  await page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  return settings;
}

/**
 * A blank play from the tab bar's New play menu. A new play opens on the
 * browser for its unit (ADR 0077); this closes it unpicked, leaving the
 * blank field these specs start from.
 */
export async function startNewPlay(
  page: Page,
  unit: "offensive" | "defensive",
): Promise<void> {
  await page
    .getByRole("banner")
    .getByRole("button", { name: "New play", exact: true })
    .click();
  await page
    .getByRole("menu", { name: "New play" })
    .getByRole("menuitem", {
      name: unit === "offensive" ? "Offensive Play" : "Defensive Play",
    })
    .click();
  await closeNewPlayBrowser(page, unit);
}

/** Closes the browser a new play opens on, with nothing picked (ADR 0077). */
export async function closeNewPlayBrowser(
  page: Page,
  unit: "offensive" | "defensive",
): Promise<void> {
  const browser = page.getByRole("dialog", {
    name: unit === "offensive" ? "Formations" : "Defenses",
  });
  await expect(browser).toBeVisible();
  await browser.getByTitle("Close — esc").click();
  await expect(browser).toBeHidden();
}

/**
 * Opens Playbooks from the app menu, or goes back to the editor through the
 * open Play's tab, or with Escape from another screen.
 */
export async function chooseWorkspaceView(
  page: Page,
  label: "Editor" | "Playbooks",
) {
  if (label === "Playbooks") {
    await choosePlaybooks(page);
    await expect(page.getByRole("main", { name: "Playbooks" })).toBeVisible({
      timeout: 30_000,
    });
    return;
  }
  // Off the editor no tab is marked current, and the tabs kept from before a
  // reload may be other Plays. Escape goes back to the open one.
  const tabs = tabBar(page).getByRole("navigation", { name: "Open Plays" });
  const current = tabs.locator("[aria-current=page] .next-tab-open");
  if ((await current.count()) > 0) await current.click();
  else await page.keyboard.press("Escape");
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible();
}

/** Undo or Redo in the phone's bar. */
export function headerCommand(page: Page, name: "Undo" | "Redo") {
  return page.getByRole("banner").getByRole("button", { name, exact: true });
}

/**
 * Undo, the app menu's first item. It says what it would undo: "Undo Move
 * Player", or "Nothing to undo".
 */
export function undoCommand(page: Page) {
  const menu = tabBar(page).getByRole("button", { name: "Menu", exact: true });
  const item = page.locator('[role="menuitem"][data-command="undo"]');
  /**
   * Opens the app menu, reads Undo, and closes the menu with Escape. The
   * menu keeps the key, so the field's selection stays as it was.
   */
  const read = async () => {
    await menu.click();
    await expect(item).toBeVisible();
    const title = await item.getAttribute("aria-label");
    const disabled = await item.getAttribute("aria-disabled");
    await page.keyboard.press("Escape");
    await expect(item).toBeHidden();
    return { title, disabled: disabled === "true" };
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
  };
}

/** The tab bar's word that the open Play is stored on this device. */
export function savedOnDevice(page: Page) {
  return tabBar(page).getByRole("status", { name: "Saved" });
}
