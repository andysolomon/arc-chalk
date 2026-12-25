import type { PlayDocument } from "@chalk/domain";
import { expect, type Locator, type Page } from "@playwright/test";

import { undoCommand } from "./fixtures";

/**
 * Shared by the inspector, selection and line specs. Each helper finds a
 * part of the inspector's panels (W-000015) or the tab bar.
 */

export const inspector = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Play inspector" });

/**
 * A man's panel: a region named for his letter, "Z panel", whose first
 * section is named "Player". With no letter given, it is whichever man's
 * panel is open.
 */
export function manPanel(page: Page, letter?: string): Locator {
  const panels = inspector(page).getByRole("region", {
    name: letter === undefined ? / panel$/ : `${letter} panel`,
    exact: letter !== undefined,
  });
  return panels.filter({
    has: page.getByRole("region", { name: "Player", exact: true }),
  });
}

/**
 * A line's panel: a region named for the line, "X · Route panel", whose
 * first section is named "Line".
 */
export function linePanel(page: Page): Locator {
  return inspector(page)
    .getByRole("region", { name: / panel$/ })
    .filter({ has: page.getByRole("region", { name: "Line", exact: true }) });
}

/**
 * Opens the three dots at the head of the open panel. A man's hold his letter,
 * shape and color, and the ways to flip, move or clear him. While they are
 * open, the rest of the page is out of reach of a role query.
 */
export async function openPanelMore(page: Page): Promise<Locator> {
  await inspector(page)
    .getByRole("button", { name: /^More for / })
    .click();
  const more = page.getByRole("dialog", { name: /^More for / });
  await expect(more).toBeVisible();
  return more;
}

/** Does one of the things in the panel's three dots, which close on it. */
export async function runPanelMore(page: Page, name: string): Promise<void> {
  const more = await openPanelMore(page);
  await more.getByRole("button", { name, exact: true }).click();
  await expect(more).toBeHidden();
}

/**
 * The button that draws a line off the picked man: "Draw route", "Draw
 * motion" or "Draw block". Each is at the foot of its own row.
 */
export function drawLine(
  page: Page,
  kind: "route" | "motion" | "block",
): Locator {
  return inspector(page).getByRole("button", {
    name: `Draw ${kind}`,
    exact: true,
  });
}

/**
 * Starts a line off the picked man, opening the row its button is in: a man
 * with an assignment on him has them folded. The quarterback's route is
 * in his Call row.
 */
export async function startLine(
  page: Page,
  kind: "route" | "motion" | "block",
): Promise<void> {
  await openFold(
    inspector(page),
    { route: /^(Route|Call)$/, motion: "Motion", block: "Block" }[kind],
  );
  await drawLine(page, kind).click();
}

/**
 * Checks whether a line in hand is drawn free or break by break, by the
 * capsule's Free draw check box.
 */
export async function expectFreeDraw(page: Page, on: boolean): Promise<void> {
  const box = page
    .getByRole("group", { name: "Route in hand" })
    .getByRole("checkbox", { name: "Free draw" });
  if (on) await expect(box).toBeChecked();
  else await expect(box).not.toBeChecked();
}

/**
 * The button that forks a choice off the picked route, "Add choice
 * branch". It says why it is off once a break has all three.
 */
export function addChoiceButton(page: Page): Locator {
  return inspector(page).getByRole("button", {
    name: /^Add choice branch$|choices is the most one break takes$/,
  });
}

/** Gives the picked man an alternate route from his Route row. */
export async function addAlternateRoute(page: Page): Promise<void> {
  await openFold(inspector(page), "Route");
  await inspector(page)
    .getByRole("button", { name: "Add alternate route" })
    .click();
}

/**
 * The names of the picked receiver's lines under Assignment, each a button
 * that opens the line.
 */
export function hisRouteNames(page: Page): Locator {
  return inspector(page)
    .getByRole("region", { name: "Assignment", exact: true })
    .getByRole("button", { name: /^Edit / });
}

/** Whether the open line panel is the one named `title`, such as "Alternate 1". */
export function linePanelNamed(page: Page, title: string): Locator {
  return inspector(page).getByRole("heading", {
    level: 2,
    name: new RegExp(`· ${title}$`),
  });
}

/**
 * A call in one of the picked man's grids, such as "Go" in "Quick routes".
 * Each grid is a group named for it.
 */
export function quickCallButton(
  page: Page,
  grid: string,
  name: string,
): Locator {
  return inspector(page)
    .getByRole("group", { name: grid, exact: true })
    .getByRole("button", { name, exact: true });
}

/**
 * Opens one of a panel's rows that fold, such as "Route", if it is closed. A
 * line's rows remember how the Coach left them on the device. A man's start
 * over each time he is picked.
 */
export async function openFold(
  scope: Locator,
  title: string | RegExp,
): Promise<void> {
  const row = scope.getByRole("button", { name: title, exact: true });
  if ((await row.getAttribute("aria-expanded")) !== "true") await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "true");
}

/**
 * What the field says once a step is done. The tab bar has a save status
 * and the line panel says the speed in an output, so the toast is the
 * status inside the main region.
 */
export function toast(page: Page): Locator {
  return page.getByRole("main").getByRole("status");
}

const openPlays = (page: Page) =>
  page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("navigation", { name: "Open Plays" });

/** The open Play's tab. */
const openTab = (page: Page) => openPlays(page).locator("[aria-current=page]");

/**
 * Names the open Play: a double click on its tab, then typing into it. A
 * phone's bar has no tabs and renames from its heading.
 */
export async function renamePlay(page: Page, name: string): Promise<void> {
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

/** Checks the open Play's name on its tab. */
export async function expectPlayName(page: Page, name: string): Promise<void> {
  await expect(
    openTab(page).getByRole("button", { name, exact: true }),
  ).toBeVisible();
}

/** Reads the open Play's name, from a phone's bar where there is one. */
export async function readPlayName(page: Page): Promise<string> {
  // A phone's bar has no tabs. It heads itself with the open Play's name.
  const phoneTitle = page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("heading", { level: 1 });
  if (await phoneTitle.isVisible())
    return (await phoneTitle.innerText()).trim();
  return (await openTab(page).getByRole("button").first().innerText()).trim();
}

/** The open Play as this device stored it, found by its tab's name. */
export async function storedPlay(page: Page): Promise<PlayDocument> {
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
 * Starts a Play for `unit` from the tab bar's New play menu and leaves the
 * browser it opens on showing.
 */
export async function newPlayInBrowser(
  page: Page,
  unit: "offensive" | "defensive",
): Promise<Locator> {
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
  const browser = page.getByRole("dialog", {
    name: unit === "offensive" ? "Formations" : "Defenses",
  });
  await expect(browser).toBeVisible();
  return browser;
}

/**
 * Runs Undo or Redo, the app menu's first two items, by the words it
 * carries, such as "Undo Edit route".
 */
export async function runHistory(page: Page, title: string): Promise<void> {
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

/** Presses Undo, the app menu's first item. */
export async function pressUndo(page: Page): Promise<void> {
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
  const browser = await newPlayInBrowser(page, "offensive");
  await browser.getByText("Gun Trips Right", { exact: true }).click();
  await expect(browser).toBeHidden();
  await renamePlay(page, name);
  await (await conceptRow(page)).click();
  await page
    .getByRole("dialog", { name: "Concepts" })
    .getByRole("button", { name: /^Mesh/ })
    .first()
    .click();
  await expect(
    inspector(page).getByRole("button", { name: "H: DIG — Slot" }),
  ).toBeVisible();
}

/**
 * A set put on picks every man in it, so the inspector shows their
 * Selection panel in place of the play call and the roster. Escape puts
 * the pick down.
 */
export async function putDownSet(page: Page): Promise<void> {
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

/** The buttons in one of the picked defender's grids, each a group in his panel. */
export function assignmentGrid(
  page: Page,
  grid: "Quick assignments" | "Other assignments",
): Locator {
  return inspector(page)
    .getByRole("group", { name: grid, exact: true })
    .getByRole("button");
}

/** The row that folds and unfolds the picked defender's Other assignments. */
export function otherAssignmentsToggle(page: Page): Locator {
  return inspector(page).getByRole("button", {
    name: "Other assignments",
    exact: true,
  });
}

/**
 * The list of the picked defender's lines, under his Assignment section.
 */
export async function hisAssignments(page: Page): Promise<Locator> {
  const section = inspector(page).getByRole("region", {
    name: "Assignment",
    exact: true,
  });
  await expect(section).toBeVisible();
  return section
    .getByRole("list")
    .filter({ has: page.getByRole("button", { name: /^Edit / }) })
    .first();
}
