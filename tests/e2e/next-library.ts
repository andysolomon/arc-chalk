import type { Locator, Page } from "@playwright/test";

import { expect, openGamePlans } from "./fixtures";
import { choosePlaybooks } from "./next-chrome";

/**
 * Ways into the library through the tab bar. Each helper returns the page
 * it opened.
 */

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });

/** Opens Playbooks from the app menu. */
export async function toPlaybooks(page: Page): Promise<Locator> {
  await choosePlaybooks(page);
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

/** Opens Game Plans from the tab bar (`openGamePlans` in fixtures.ts). */
export async function toGamePlans(page: Page): Promise<Locator> {
  return openGamePlans(page);
}

/**
 * Opens a Play of the open book by name: a card on the Playbooks page,
 * found by a search.
 */
export async function openPlayByName(page: Page, name: string): Promise<void> {
  const main = await toPlaybooks(page);
  await main.getByRole("searchbox", { name: "Search plays" }).fill(name);
  await main
    .locator(".pb-card")
    .filter({ has: page.getByText(name, { exact: true }) })
    .getByRole("button", { name: new RegExp(`^${escape(name)}`) })
    .first()
    .click();
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible();
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Names the open Play with a double click on its tab. */
export async function renameOpenPlay(page: Page, name: string): Promise<void> {
  const tabs = tabBar(page).getByRole("navigation", { name: "Open Plays" });
  await tabs.locator("[aria-current=page] .next-tab-open").dblclick();
  const field = tabs.getByRole("textbox", { name: "Play name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible();
}

/** The Playbooks page. */
const nextMain = (page: Page) => page.getByRole("main", { name: "Playbooks" });

/**
 * Opens a place in the library list: its sidebar on a desk, its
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

/** The shelf, from the library list's "Playbooks". */
export async function toNextShelf(page: Page): Promise<Locator> {
  if (!(await nextMain(page).isVisible())) await toPlaybooks(page);
  await chooseInLibrary(page, "Playbooks on this device");
  const shelf = nextMain(page).getByRole("region", { name: "Shelf" });
  await expect(shelf).toBeVisible();
  return shelf;
}

/** A book's card on the shelf. */
export const nextShelfCard = (shelf: Locator, name: string): Locator =>
  shelf.locator(".pb-book").filter({
    has: shelf.page().getByText(name, { exact: true }),
  });

/** The names on the shelf, archived books aside. */
export const nextShelfNames = (shelf: Locator): Locator =>
  shelf.locator(".pb-books").first().locator(".pb-book .pb-card-name");

/** Picks one of a book's actions from its menu on the shelf. */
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

/** The Playbooks heading and the line under it. */
export const nextTitle = (page: Page): Locator =>
  nextMain(page).getByRole("heading", { level: 1 });
export const nextSubtitle = (page: Page): Locator =>
  nextMain(page).locator(".pb-title-sub");

/** The names of the Plays the Playbooks page shows, in order. */
export const nextPlayNames = (page: Page): Locator =>
  nextMain(page).locator(".pb-scroll [data-play-id] .pb-card-name");

/** Picks one of a Play's actions from its card's menu. */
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

/**
 * The Plays page's filters, shown. They sit behind one "Filter" button; the
 * Sort beside it is always out.
 */
export async function openPlayFilters(main: Locator): Promise<Locator> {
  const filters = main.getByRole("group", { name: "Filter plays" });
  const toggle = filters.getByRole("button", { name: /^Filter\b/ }).first();
  if ((await toggle.getAttribute("aria-expanded")) !== "true") {
    await toggle.click();
  }
  await expect(filters.getByRole("button", { name: "Unit" })).toBeVisible();
  return filters;
}

/** Picks a choice from one of the Playbooks page's filter chips. */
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

/**
 * What is drawn of the button in a card's corner. Under a finger that is a box
 * in the middle of a 44 px target; under a mouse it is the whole button.
 */
export const drawnCorner = (
  card: Locator,
): Promise<{
  readonly left: number;
  readonly bottom: number;
  readonly target: number;
}> =>
  card.locator(".pb-card-more").evaluate((button) => {
    const { left, bottom, width } = button.getBoundingClientRect();
    const drawn =
      Number.parseFloat(getComputedStyle(button, "::before").width) || width;
    const inset = (width - drawn) / 2;
    return { left: left + inset, bottom: bottom - inset, target: width };
  });

/** The men of a set's picture its card's button covers or its frame cuts. */
export async function hiddenMen(card: Locator): Promise<number[]> {
  const corner = await drawnCorner(card);
  return card.locator(".pb-set-thumb svg").evaluate((art, { left, bottom }) => {
    const frame = art.getBoundingClientRect();
    return [...art.querySelectorAll(".pb-set-man")].flatMap((man, at) => {
      const box = man.getBoundingClientRect();
      const cut = box.top < frame.top || box.bottom > frame.bottom;
      return cut || (box.right > left && box.top < bottom) ? [at] : [];
    });
  }, corner);
}

/**
 * How far a Play card's button stands clear of its art, in pixels. The art is
 * drawn 7 units in from the sides of a 160 by 90 frame, whole and centred.
 */
export async function artClearance(card: Locator): Promise<number> {
  const { left } = await drawnCorner(card);
  const thumb = (await card.locator(".pb-card-thumb").boundingBox())!;
  const scale = Math.min(thumb.width / 160, thumb.height / 90);
  return left - (thumb.x + thumb.width / 2 + (80 - 7) * scale);
}
