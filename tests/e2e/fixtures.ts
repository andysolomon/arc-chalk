import { test as base, expect, type Page } from "@playwright/test";

/**
 * Interaction and parity shells still exercise the Stick family. Product boot
 * is blank; these fixtures opt into the starter seed before the runtime opens,
 * and pin the season off.
 */
/**
 * `CHALK_E2E_SHELL=next` runs a spec in the new shell (#280): every page the
 * spec opens gets `?shell=next`. Without it, specs run in today's shell.
 */
export const shellUnderTest: "old" | "next" =
  process.env.CHALK_E2E_SHELL === "next" ? "next" : "old";

/** `url` with `?shell=next` when the specs run in the new shell. */
export function inShellUnderTest(url: string): string {
  if (shellUnderTest === "old") return url;
  const [path = "", hash] = url.split("#");
  // A spec that names its shell keeps it.
  if (/[?&]shell=/.test(path)) return url;
  const joined = `${path}${path.includes("?") ? "&" : "?"}shell=next`;
  return hash === undefined ? joined : `${joined}#${hash}`;
}

export const test = base.extend({
  page: async ({ page }, use) => {
    if (shellUnderTest === "next") {
      const goto = page.goto.bind(page);
      page.goto = (url, options) => goto(inShellUnderTest(url), options);
    }
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("chalk.seedStarter", "1");
        // Thanksgiving week tints the shell (ADR 0082); pin it off so a run
        // in late November checks the same colours as any other day.
        sessionStorage.setItem("chalk.season", "none");
      } catch {
        // Without session storage the seeded URL below still works.
      }
    });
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

/** Opens the editor with a blank canvas and an empty library. */
export async function openBlankEditor(page: Page): Promise<void> {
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

/** The new shell's tab bar (#280). */
const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });

/**
 * Whether the page draws the new shell. A spec may open today's shell on
 * purpose in a new-shell run, so this asks the page, not `shellUnderTest`.
 */
async function inNewShell(page: Page): Promise<boolean> {
  await expect(page.getByRole("banner").first()).toBeVisible();
  return tabBar(page).isVisible();
}

/**
 * Game plans have one way in (ADR 0074): the header's Playbooks tab, then the
 * open book's Game plans page. The new shell (#280) puts Game Plans on its
 * tab bar.
 */
export async function openGamePlans(page: Page) {
  if (await inNewShell(page)) {
    await tabBar(page)
      .getByRole("button", { name: "Game Plans", exact: true })
      .click();
    const main = page.getByRole("main", { name: "Game Plans" });
    await expect(main).toBeVisible({ timeout: 30_000 });
    return main;
  }
  await page
    .getByRole("navigation", { name: "Workspace views" })
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Book pages" })
    .getByRole("button", { name: "Game plans", exact: true })
    .click();
  const workspace = page.getByRole("region", { name: "Game plans" });
  await expect(workspace).toBeVisible();
  return workspace;
}

/**
 * Show on field and the Library fold away under the sidebar's View & library
 * heading (ADR 0074); this opens it if it is closed.
 */
export async function openViewAndLibrary(page: Page) {
  const sidebar = page.getByRole("navigation", { name: "Sidebar" });
  const fold = sidebar.getByRole("button", { name: "View & library" });
  if ((await fold.getAttribute("aria-expanded")) !== "true") {
    await fold.click();
  }
  await expect(fold).toHaveAttribute("aria-expanded", "true");
  return sidebar;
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
 * A blank play from the header's New play menu — its one home (ADR 0074): a
 * button on a wide header, a plus on a phone's, and in More only on the
 * compact tablet header, which has no room for either. A new play opens on the browser for its unit (ADR 0077); this closes it
 * unpicked, leaving the blank field these specs start from.
 */
export async function startNewPlay(
  page: Page,
  unit: "offensive" | "defensive",
): Promise<void> {
  await page
    .getByRole("banner")
    .getByRole("button", { name: "New play", exact: true })
    .click();
  if (shellUnderTest === "next") {
    // The new shell's "+" opens board 25's New Play menu.
    await page
      .getByRole("menu", { name: "New play" })
      .getByRole("menuitem", {
        name: unit === "offensive" ? "Offensive Play" : "Defensive Play",
      })
      .click();
  } else {
    await page
      .getByRole("group", { name: "New play" })
      .getByRole("button", { name: new RegExp(`^New ${unit} play`) })
      .click();
  }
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
 * Switch destinations through tabs or the narrow header's view picker. The
 * new shell (#280) opens Playbooks from its tab bar and goes back to the
 * editor through the open Play's tab.
 */
export async function chooseWorkspaceView(
  page: Page,
  label: "Editor" | "Playbooks",
) {
  if (await inNewShell(page)) {
    if (label === "Playbooks") {
      await tabBar(page)
        .getByRole("button", { name: "Playbooks", exact: true })
        .click();
      await expect(page.getByRole("main", { name: "Playbooks" })).toBeVisible({
        timeout: 30_000,
      });
    } else {
      // Off the editor no tab is marked current, so take the first one.
      const tabs = tabBar(page).getByRole("navigation", { name: "Open Plays" });
      const current = tabs.locator("[aria-current=page] .next-tab-open");
      await (
        (await current.count()) > 0
          ? current
          : tabs.locator(".next-tab-open").first()
      ).click();
      await expect(
        page.getByRole("img", { name: /football play$/ }),
      ).toBeVisible();
    }
    return;
  }
  const nav = page.getByRole("navigation", { name: "Workspace views" });
  const picker = nav.getByRole("combobox", { name: "Workspace view" });
  await expect(nav).toBeVisible();
  if (await picker.isVisible()) {
    await picker.selectOption({ label });
  } else {
    await nav.getByRole("button", { name: label, exact: true }).click();
  }
}

/** The command's single visible home is either the row or More. */
export async function headerCommand(
  page: Page,
  name: "Undo" | "Redo" | "Play type",
) {
  const header = page.getByRole("banner");
  const command = header.getByRole("button", { name, exact: true });
  if (!(await command.isVisible())) {
    await header
      .getByRole("button", { name: "More actions", exact: true })
      .click();
  }
  return command;
}

/**
 * Undo where the shell under test keeps it: the header's button in today's
 * shell, the app menu's first item in the new one (#280). Each says what it
 * would undo: "Undo Move Player", or "Nothing to undo".
 */
export function undoCommand(page: Page) {
  if (shellUnderTest === "old") {
    const button = page.getByRole("button", { name: "Undo" });
    return {
      click: () => button.click(),
      expectTitle: (title: string) =>
        expect(button).toHaveAttribute("title", title),
      expectNothing: () => expect(button).toBeDisabled(),
    };
  }
  const menu = page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("button", { name: "Menu", exact: true });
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

/** The word that the open Play is stored on this device. */
export function savedOnDevice(page: Page) {
  return shellUnderTest === "old"
    ? page.getByRole("button", { name: "Saved on this device" })
    : page
        .getByRole("banner", { name: "Tab bar" })
        .getByRole("status", { name: "Saved" });
}
