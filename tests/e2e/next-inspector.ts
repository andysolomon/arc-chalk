import type { PlayDocument } from "@chalk/domain";
import { expect, type Locator, type Page } from "@playwright/test";

import { savedPlay } from "./defense-helpers";
import { shellUnderTest, undoCommand } from "./fixtures";

/**
 * Shared by the inspector, selection and line specs, which run in both
 * shells (W-000029). Each helper finds the same thing in today's shell and
 * in the new one (#280), where the inspector's panels (W-000015) and the
 * tab bar name things differently.
 */

/** Today's locator in today's shell, the new shell's in the new one. */
export function inShell<T>(old: T, next: T): T {
  return shellUnderTest === "old" ? old : next;
}

export const inspector = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Play inspector" });

/**
 * A man's panel. Today's shell heads it with `.player-heading`. The new
 * shell draws it as a region named for his letter, "Z panel", whose first
 * section is named "Player". With no letter given, it is whichever man's
 * panel is open.
 */
export function manPanel(page: Page, letter?: string): Locator {
  if (shellUnderTest === "old") {
    return page.locator(".player-heading");
  }
  const panels = inspector(page).getByRole("region", {
    name: letter === undefined ? / panel$/ : `${letter} panel`,
    exact: letter !== undefined,
  });
  return panels.filter({
    has: page.getByRole("region", { name: "Player", exact: true }),
  });
}

/**
 * A line's panel. Today's shell heads it with the line's kind in
 * `.label-heading`. The new shell draws it as a region named for the line,
 * "X · Route panel", whose first section is named "Line".
 */
export function linePanel(page: Page, kind = "Route"): Locator {
  if (shellUnderTest === "old") {
    return page.locator(".label-heading").getByText(kind, { exact: true });
  }
  return inspector(page)
    .getByRole("region", { name: / panel$/ })
    .filter({ has: page.getByRole("region", { name: "Line", exact: true }) });
}

/**
 * The new shell's way to draw a line off the picked man: "Draw route",
 * "Draw motion" or "Draw block" in his panel's Draw section. Today's shell
 * names the same buttons "Route", "Motion" and "Block".
 */
export function drawLine(
  page: Page,
  kind: "route" | "motion" | "block",
): Locator {
  return inspector(page)
    .getByRole("region", { name: "Draw", exact: true })
    .getByRole("button", { name: `Draw ${kind}`, exact: true });
}

/**
 * Checks whether a line in hand is drawn free or break by break. Today's
 * bar presses "Free draw" or "Breaks". The new shell's capsule ticks its
 * Free draw check box.
 */
export async function expectFreeDraw(page: Page, on: boolean): Promise<void> {
  const bar = page.getByRole("group", { name: "Route in hand" });
  if (shellUnderTest === "old") {
    await expect(
      bar.getByRole("button", { name: on ? "Free draw" : "Breaks" }),
    ).toHaveAttribute("aria-pressed", "true");
    return;
  }
  const box = bar.getByRole("checkbox", { name: "Free draw" });
  if (on) await expect(box).toBeChecked();
  else await expect(box).not.toBeChecked();
}

/**
 * The button that forks a choice off the picked route. Today's shell names
 * it "+ Choice at the end". The new shell names it "Add choice branch" and
 * says why once a break has all three.
 */
export function addChoiceButton(page: Page): Locator {
  return shellUnderTest === "old"
    ? page.getByRole("button", { name: "+ Choice at the end" })
    : inspector(page).getByRole("button", {
        name: /^Add choice branch$|choices is the most one break takes$/,
      });
}

/**
 * Gives the picked man an alternate route from his panel. The new shell
 * keeps it in his Alternate route row.
 */
export async function addAlternateRoute(page: Page): Promise<void> {
  if (shellUnderTest === "old") {
    await page.getByRole("button", { name: "+ Alternate route" }).click();
    return;
  }
  await openFold(inspector(page), "Alternate route");
  await inspector(page)
    .getByRole("button", { name: "Add alternate route" })
    .click();
}

/**
 * The names of the picked receiver's routes in his panel, one per row.
 * Today's shell lists them as `.line-row`s. The new shell lists them in
 * his Alternate route row, each a button that opens the line.
 */
export async function hisRouteNames(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") return page.locator(".line-row .line-name");
  await openFold(inspector(page), "Alternate route");
  return inspector(page)
    .getByRole("group", { name: "Alternate route" })
    .getByRole("button", { name: /^Edit / });
}

/** Whether the open line panel is the one named `title`, such as "Alternate 1". */
export function linePanelNamed(page: Page, title: string): Locator {
  if (shellUnderTest === "old") {
    return page.locator(".label-heading").getByText(title, { exact: true });
  }
  return inspector(page).getByRole("heading", {
    level: 2,
    name: new RegExp(`· ${title}$`),
  });
}

/**
 * A call in one of the picked man's grids, such as "Go" in "Quick routes".
 * Today's shell heads each grid with `.section-heading`. The new shell
 * names each grid as a group.
 */
export function quickCallButton(
  page: Page,
  grid: string,
  name: string,
): Locator {
  if (shellUnderTest === "old") {
    return page
      .locator(".section-heading", { hasText: grid })
      .locator("xpath=following-sibling::div[1]")
      .getByRole("button", { name, exact: true });
  }
  return inspector(page)
    .getByRole("group", { name: grid, exact: true })
    .getByRole("button", { name, exact: true });
}

/**
 * Opens one of a new-shell panel's "+" rows, such as "Alternate route", if
 * it is closed. A row remembers how the Coach left it on the device.
 */
export async function openFold(scope: Locator, title: string): Promise<void> {
  const row = scope.getByRole("button", { name: title, exact: true });
  if ((await row.getAttribute("aria-expanded")) !== "true") await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "true");
}

/**
 * In the new shell, opens the "+" row that holds what today's shell shows
 * without one. In today's shell it does nothing.
 */
export async function openNextFold(
  scope: Locator,
  title: string,
): Promise<void> {
  if (shellUnderTest === "next") await openFold(scope, title);
}

/**
 * What the field says once a step is done. The new shell's tab bar has a
 * save status and its line panel says the speed in an output, so the
 * toast is the status inside the main region.
 */
export function toast(page: Page): Locator {
  return shellUnderTest === "old"
    ? page.getByRole("status")
    : page.getByRole("main").getByRole("status");
}

const openPlays = (page: Page) =>
  page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("navigation", { name: "Open Plays" });

/** The open Play's tab in the new shell. */
const openTab = (page: Page) => openPlays(page).locator("[aria-current=page]");

/**
 * Names the open Play. Today's shell types into the header's field. The
 * new shell types into the open tab after a double click on it.
 */
export async function renamePlay(page: Page, name: string): Promise<void> {
  if (shellUnderTest === "old") {
    const field = page.getByRole("textbox", { name: "Play name" });
    await field.fill(name);
    await field.press("Enter");
    return;
  }
  // A phone's bar heads itself with the name, and a tap on it renames.
  const phoneTitle = page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("heading", { level: 1 });
  if (await phoneTitle.isVisible()) {
    await phoneTitle.getByRole("button").click();
    const field = page
      .getByRole("banner", { name: "Tab bar" })
      .getByRole("textbox", { name: "Play name" });
    await field.fill(name);
    await field.press("Enter");
    await expect(phoneTitle).toHaveText(name);
    return;
  }
  await openTab(page).getByRole("button").first().dblclick();
  const field = openPlays(page).getByRole("textbox", { name: "Play name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(
    openTab(page).getByRole("button", { name, exact: true }),
  ).toBeVisible();
}

/** Checks the open Play's name, in the header's field or on its tab. */
export async function expectPlayName(page: Page, name: string): Promise<void> {
  if (shellUnderTest === "old") {
    await expect(page.getByRole("textbox", { name: "Play name" })).toHaveValue(
      name,
    );
    return;
  }
  await expect(
    openTab(page).getByRole("button", { name, exact: true }),
  ).toBeVisible();
}

/** Reads the open Play's name, from a phone's bar where there is one. */
export async function readPlayName(page: Page): Promise<string> {
  if (shellUnderTest === "old") {
    return page.getByRole("textbox", { name: "Play name" }).inputValue();
  }
  // A phone's bar has no tabs. It heads itself with the open Play's name.
  const phoneTitle = page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("heading", { level: 1 });
  if (await phoneTitle.isVisible())
    return (await phoneTitle.innerText()).trim();
  return (await openTab(page).getByRole("button").first().innerText()).trim();
}

/**
 * The open Play as this device stored it. Today's shell reads its name
 * from the header with defense-helpers' `savedPlay`. The new shell reads
 * it from the open tab.
 */
export async function storedPlay(page: Page): Promise<PlayDocument> {
  if (shellUnderTest === "old") return savedPlay(page);
  const name = await readPlayName(page);
  return page.evaluate(
    (name) =>
      new Promise<PlayDocument>((resolve, reject) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () => reject(new Error("No device database."));
        open.onsuccess = () => {
          const db = open.result;
          const read = db
            .transaction("plays", "readonly")
            .objectStore("plays")
            .getAll();
          read.onerror = () => {
            db.close();
            reject(new Error("Could not read the stored Plays."));
          };
          read.onsuccess = () => {
            db.close();
            const rows = read.result as { document: PlayDocument }[];
            const row = rows.find(({ document }) => document.name === name);
            if (row) resolve(row.document);
            else reject(new Error(`No stored Play named ${name}.`));
          };
        };
      }),
    name,
  );
}

/**
 * Starts a Play for `unit` and leaves the browser it opens on showing.
 * Today's shell has a group of new-play buttons under the header's New
 * play. The new shell's "+" opens a menu.
 */
export async function newPlayInBrowser(
  page: Page,
  unit: "offensive" | "defensive",
): Promise<Locator> {
  await page
    .getByRole("banner")
    .getByRole("button", { name: "New play", exact: true })
    .click();
  if (shellUnderTest === "old") {
    await page
      .getByRole("group", { name: "New play" })
      .getByRole("button", { name: new RegExp(`^New ${unit} play`) })
      .click();
  } else {
    await page
      .getByRole("menu", { name: "New play" })
      .getByRole("menuitem", {
        name: unit === "offensive" ? "Offensive Play" : "Defensive Play",
      })
      .click();
  }
  const browser = page.getByRole("dialog", {
    name: unit === "offensive" ? "Formations" : "Defenses",
  });
  await expect(browser).toBeVisible();
  return browser;
}

/**
 * Runs Undo or Redo by the words it carries, such as "Undo Edit route".
 * Today's shell keeps them as the header buttons' titles. The new shell
 * keeps them as the app menu's first two items.
 */
export async function runHistory(page: Page, title: string): Promise<void> {
  if (shellUnderTest === "old") {
    await page.getByTitle(title).click();
    return;
  }
  await page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("button", { name: "Menu", exact: true })
    .click();
  // The item is named by its label, and its aria-label holds the words.
  const command = title.startsWith("Undo") ? "undo" : "redo";
  const item = page.locator(`[role="menuitem"][data-command="${command}"]`);
  await expect(item).toHaveAttribute("aria-label", title);
  await item.click();
  await expect(item).toBeHidden();
}

/**
 * Presses Undo. Today's shell has a button for it in the header. The new
 * shell has it as the app menu's first item.
 */
export async function pressUndo(page: Page): Promise<void> {
  if (shellUnderTest === "old") {
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Undo", exact: true })
      .click();
    return;
  }
  await undoCommand(page).click();
}

/**
 * A new offensive Play named `name`, lined up in Gun Trips Right and
 * running Mesh, with nothing picked.
 */
export async function meshFromGunTripsRight(
  page: Page,
  name: string,
): Promise<void> {
  if (shellUnderTest === "old") {
    await page
      .getByRole("button", { name: "More actions", exact: true })
      .click();
    await page.getByRole("banner").locator("button.new-play").click();
    const field = page.getByRole("textbox", { name: "Play name" });
    await field.fill(name);
    await field.press("Enter");
    await page.getByTitle("Browse formations — ⇧⌘F").click();
    await page
      .getByRole("dialog", { name: "Formations" })
      .getByText("Gun Trips Right", { exact: true })
      .click();
  } else {
    const browser = await newPlayInBrowser(page, "offensive");
    await browser.getByText("Gun Trips Right", { exact: true }).click();
    await expect(browser).toBeHidden();
    await renamePlay(page, name);
  }
  await (await conceptRow(page)).click();
  await page
    .getByRole("dialog", { name: "Concepts and line calls" })
    .getByRole("button", { name: /^Mesh/ })
    .first()
    .click();
  await expect(
    inspector(page).getByRole("button", { name: "H: DIG — Slot" }),
  ).toBeVisible();
}

/**
 * In the new shell a set put on picks every man in it, so the inspector
 * shows their Selection panel where today's shell shows the play call and
 * the roster. Escape puts the pick down. In today's shell it does nothing.
 */
export async function putDownSet(page: Page): Promise<void> {
  if (shellUnderTest === "old") return;
  const group = inspector(page).getByRole("region", {
    name: "Selection panel",
  });
  // The panel follows the set onto the field a moment after its browser
  // closes, so it is given a second to show.
  const shown = await group
    .waitFor({ state: "visible", timeout: 1_000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;
  await page.keyboard.press("Escape");
  await expect(group).toBeHidden();
}

/** The idle inspector's Concept row, with any set put down first. */
export async function conceptRow(page: Page): Promise<Locator> {
  await putDownSet(page);
  return inspector(page).getByRole("button", { name: /Concept ›/ });
}

/**
 * The buttons in one of the picked defender's grids. Today's shell heads
 * Quick assignments with `.section-heading` and keeps Other assignments
 * in a `.button-grid` inside its fold. The new shell names each grid as a
 * group in his panel.
 */
export function assignmentGrid(
  page: Page,
  grid: "Quick assignments" | "Other assignments",
): Locator {
  if (shellUnderTest === "old") {
    return grid === "Quick assignments"
      ? page
          .locator(".section-heading", { hasText: grid })
          .locator("xpath=following-sibling::div[1]")
          .getByRole("button")
      : page
          .locator('[data-disclosure="player-other-assignments"]')
          .locator(".button-grid")
          .getByRole("button");
  }
  return inspector(page)
    .getByRole("group", { name: grid, exact: true })
    .getByRole("button");
}

/** The row that folds and unfolds the picked defender's Other assignments. */
export function otherAssignmentsToggle(page: Page): Locator {
  return shellUnderTest === "old"
    ? page
        .locator('[data-disclosure="player-other-assignments"]')
        .getByRole("button", { name: "Other assignments" })
    : inspector(page).getByRole("button", {
        name: "Other assignments",
        exact: true,
      });
}

/**
 * The picked man's whole panel, for a screenshot. Today's shell draws it
 * as `.player-inspector`. The new shell draws it as his region.
 */
export function manPanelShot(page: Page): Locator {
  return shellUnderTest === "old"
    ? page.locator(".player-inspector")
    : manPanel(page);
}

/**
 * The list of the picked defender's lines in his panel. Today's shell
 * lists them in his first `.line-list`. The new shell lists them under
 * his Assignment row, which is opened to show them.
 */
export async function hisAssignments(page: Page): Promise<Locator> {
  if (shellUnderTest === "old") {
    return page.locator(".player-inspector .line-list").first();
  }
  await openFold(inspector(page), "Assignment");
  return inspector(page)
    .getByRole("list")
    .filter({ has: page.getByRole("button", { name: /^Edit / }) })
    .first();
}
