import type { Locator, Page } from "@playwright/test";

import { expect, openGamePlans, shellUnderTest } from "./fixtures";

/**
 * Shell-aware ways into the library, for the specs that run in both shells
 * (W-000029). Today's shell reaches Playbooks and Game plans through its
 * header's Workspace views; the new shell (#280) through its tab bar. Each
 * helper returns the page it opened.
 */

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });

/** Playbooks: today's destination, or the new shell's page. */
export async function toPlaybooks(page: Page): Promise<Locator> {
  if (shellUnderTest === "next") {
    await tabBar(page)
      .getByRole("button", { name: "Playbooks", exact: true })
      .click();
    const main = page.getByRole("main", { name: "Playbooks" });
    await expect(main).toBeVisible({ timeout: 30_000 });
    return main;
  }
  await page
    .getByRole("navigation", { name: "Workspace views" })
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible();
  return main;
}

/**
 * Game plans: today's book page (`openGamePlans` in fixtures.ts), or the new
 * shell's Game Plans page from its tab bar.
 */
export async function toGamePlans(page: Page): Promise<Locator> {
  return openGamePlans(page);
}

/**
 * Back to the editor: today's Workspace views, or the open Play's tab in the
 * new shell's tab bar.
 */
export async function toEditor(page: Page): Promise<void> {
  if (shellUnderTest === "next") {
    await tabBar(page)
      .getByRole("navigation", { name: "Open Plays" })
      .locator("[aria-current=page] .next-tab-open")
      .click();
  } else {
    await page
      .getByRole("navigation", { name: "Workspace views" })
      .getByRole("button", { name: "Editor", exact: true })
      .click();
  }
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible();
}

/**
 * Opens a Play of the open book by name: today's sidebar Library, or a card
 * on the new shell's Playbooks page, found by a search.
 */
export async function openPlayByName(page: Page, name: string): Promise<void> {
  if (shellUnderTest === "next") {
    const main = await toPlaybooks(page);
    await main.getByRole("searchbox", { name: "Search plays" }).fill(name);
    await main
      .locator(".pb-card")
      .filter({ has: page.getByText(name, { exact: true }) })
      .getByRole("button", { name: new RegExp(`^${escape(name)}`) })
      .first()
      .click();
  } else {
    const sidebar = page.getByRole("navigation", { name: "Sidebar" });
    const fold = sidebar.getByRole("button", { name: "View & library" });
    if ((await fold.getAttribute("aria-expanded")) !== "true") {
      await fold.click();
    }
    await page.getByRole("button", { name: /^Library/ }).click();
    await page.getByRole("button", { name: "Browse Playbook" }).click();
    const book = page.getByRole("dialog", { name: "Playbook" });
    await book.getByLabel("Search plays").fill(name);
    await book.getByText(name, { exact: true }).click();
  }
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible();
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Names the open Play: today's header field, or a double-click on its tab
 * in the new shell's tab bar.
 */
export async function renameOpenPlay(page: Page, name: string): Promise<void> {
  if (shellUnderTest === "next") {
    const tabs = tabBar(page).getByRole("navigation", { name: "Open Plays" });
    await tabs.locator("[aria-current=page] .next-tab-open").dblclick();
    const field = tabs.getByRole("textbox", { name: "Play name" });
    await field.fill(name);
    await field.press("Enter");
  } else {
    const field = page.getByRole("textbox", { name: "Play name" });
    await field.fill(name);
    await field.press("Enter");
  }
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible();
}

/** The new shell's Playbooks page. */
const nextMain = (page: Page) => page.getByRole("main", { name: "Playbooks" });

/**
 * Opens a place in the new shell's library list: its sidebar on a desk, its
 * drawer on an iPad or a phone. `name` is a row's name, or "Playbooks on
 * this device" for the shelf.
 */
export async function chooseInLibrary(page: Page, name: string | RegExp) {
  const list = page.getByRole("navigation", { name: "Library" });
  if (await list.isVisible()) {
    await list.getByRole("button", { name }).first().click();
    return;
  }
  await nextMain(page)
    .getByRole("button", { name: "Library", exact: true })
    .click();
  const drawer = page.getByRole("dialog", { name: "Library" });
  await drawer.getByRole("button", { name }).first().click();
  await expect(drawer).toBeHidden();
}

/** The new shell's shelf, from the library list's "Playbooks". */
export async function toNextShelf(page: Page): Promise<Locator> {
  if (!(await nextMain(page).isVisible())) await toPlaybooks(page);
  await chooseInLibrary(page, "Playbooks on this device");
  const shelf = nextMain(page).getByRole("region", { name: "Shelf" });
  await expect(shelf).toBeVisible();
  return shelf;
}

/** A book's card on the new shell's shelf. */
export const nextShelfCard = (shelf: Locator, name: string): Locator =>
  shelf.locator(".pb-book").filter({
    has: shelf.page().getByText(name, { exact: true }),
  });

/** The names on the new shell's shelf, archived books aside. */
export const nextShelfNames = (shelf: Locator): Locator =>
  shelf.locator(".pb-books").first().locator(".pb-book .pb-card-name");

/** Picks one of a book's actions from its menu on the new shell's shelf. */
export async function nextShelfAction(
  shelf: Locator,
  book: string,
  action: string,
): Promise<void> {
  await shelf
    .getByRole("button", { name: `Actions for ${book}`, exact: true })
    .click();
  await shelf
    .page()
    .getByRole("menu", { name: `Actions for ${book}`, exact: true })
    .getByRole("menuitem", { name: action, exact: true })
    .click();
}

/** The new shell's Playbooks heading and the line under it. */
export const nextTitle = (page: Page): Locator =>
  nextMain(page).getByRole("heading", { level: 1 });
export const nextSubtitle = (page: Page): Locator =>
  nextMain(page).locator(".pb-title-sub");

/** The names of the Plays the new shell's Playbooks page shows, in order. */
export const nextPlayNames = (page: Page): Locator =>
  nextMain(page).locator(".pb-scroll [data-play-id] .pb-card-name");

/** Picks one of a Play's actions from its card's menu in the new shell. */
export async function nextPlayAction(
  page: Page,
  play: string,
  action: string,
): Promise<void> {
  await nextMain(page)
    .getByRole("button", { name: `Actions for ${play}`, exact: true })
    .first()
    .click();
  await page
    .getByRole("menu", { name: `Actions for ${play}`, exact: true })
    .getByRole("menuitem", { name: action, exact: true })
    .click();
}

/** Picks a choice from one of the new shell's filter chips. */
export async function nextPick(
  group: Locator,
  chip: string,
  option: string | RegExp,
): Promise<void> {
  await group.getByRole("button", { name: chip }).first().click();
  await group
    .page()
    .getByRole("dialog", { name: `Filter ${chip.toLowerCase()}` })
    .getByRole("option", { name: option })
    .first()
    .click();
}
