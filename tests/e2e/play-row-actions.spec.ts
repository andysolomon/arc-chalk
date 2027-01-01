import type { Locator, Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import { showNextSidebar } from "./next-chrome";

/**
 * What a row's "⋯" does to its Play (ADR 0117): "Duplicate" copies it into
 * the same Playbook and Play group, "Archive" puts it under "Archived" at the
 * end of the list, and "Delete…" asks first and sends it to the Trash. Each
 * says so with an Undo; `phone-play-swipe.spec.ts` takes back an archive. The
 * open Play stays open unless it is the one deleted.
 *
 * "Add to playbook…" opens a dialog that copies the Play into a new Playbook
 * or one on the shelf.
 *
 * Ends on play-row-menu.png, the menu open on a row, on
 * add-to-playbook.png, the dialog with a Playbook to pick, and on
 * play-archived.png, "Archived" unfolded. Every run starts from the Stick
 * starter Playbook with the clock pinned.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const PLAY = "Stick — Thunder";
const OTHER = "Four Verticals";

const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });
const rows = (page: Page) => sidebar(page).locator("[data-play]");
const row = (page: Page, name: string) =>
  sidebar(page).locator(`[data-play][title="${name}"]`);
const archived = (page: Page) =>
  sidebar(page).getByRole("button", { name: /^Archived, / });
const field = (page: Page, name: string) =>
  page.getByRole("img", { name: `${name} football play` });
const toast = (page: Page, words: string) =>
  page.getByRole("status").filter({ hasText: words });

async function openEditor(page: Page): Promise<void> {
  await pinClock(page);
  await page.goto("/?seed=starter");
  await expect(field(page, PLAY)).toBeVisible({ timeout: 30_000 });
  await showNextSidebar(page);
  await expect(rows(page)).toHaveCount(8);
}

async function more(page: Page, name: string): Promise<Locator> {
  await row(page, name).hover();
  await sidebar(page)
    .getByRole("button", { name: `More for ${name}`, exact: true })
    .click();
  return page.getByRole("menu", { name: `More for ${name}`, exact: true });
}

async function choose(page: Page, name: string, item: string): Promise<void> {
  await (
    await more(page, name)
  )
    .getByRole("menuitem", { name: item, exact: true })
    .click();
}

const undo = (page: Page, words: string) =>
  toast(page, words).getByRole("button", { name: "Undo" }).click();

test("duplicates a Play beside itself, in its group, and takes the copy back", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const menu = await more(page, OTHER);
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Add to group…",
    "Add to playbook…",
    "Duplicate",
    "Archive",
    "Delete…",
  ]);
  await page.screenshot({ path: testInfo.outputPath("play-row-menu.png") });
  await menu.getByRole("menuitem", { name: "Duplicate" }).click();

  // The copy is in the list, and the Play on the field is still the one
  // the Coach had open.
  await expect(row(page, `${OTHER} copy`)).toBeVisible();
  await expect(rows(page)).toHaveCount(9);
  await expect(row(page, PLAY)).toHaveAttribute("aria-current", "page");
  await undo(page, `${OTHER} copy — copy made`);
  await expect(rows(page)).toHaveCount(8);
  await expect(row(page, `${OTHER} copy`)).toHaveCount(0);

  // A Play in a group is copied into the group, and a second copy is numbered.
  await choose(page, OTHER, "Add to group…");
  const group = page.getByRole("dialog", { name: "Add to group" });
  await group.getByRole("textbox", { name: "Group name" }).fill("Red zone");
  await group.getByRole("button", { name: "Create group" }).click();
  await expect(row(page, OTHER)).toHaveAttribute("data-member", "true");
  await choose(page, OTHER, "Duplicate");
  await expect(row(page, `${OTHER} copy`)).toHaveAttribute(
    "data-member",
    "true",
  );
  await choose(page, OTHER, "Duplicate");
  await expect(row(page, `${OTHER} copy 2`)).toHaveAttribute(
    "data-member",
    "true",
  );

  // A copy opens as its own Play, with the original's men on it.
  await row(page, `${OTHER} copy`).click();
  await expect(field(page, `${OTHER} copy`)).toBeVisible();
  await expect(page.locator("[data-scene-player]").first()).toBeVisible();
});

test("archives a Play under Archived, keeps it there over a reload, and restores it", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await expect(archived(page)).toHaveCount(0);
  await choose(page, OTHER, "Archive");
  await expect(row(page, OTHER)).toHaveCount(0);
  await expect(archived(page)).toHaveAccessibleName("Archived, 1 play");
  await expect(archived(page)).toHaveAttribute("aria-expanded", "false");

  await page.reload();
  await showNextSidebar(page);
  await expect(archived(page)).toHaveAccessibleName("Archived, 1 play");
  await expect(rows(page)).toHaveCount(7);

  // A search still finds it, and "Archived" unfolds over it.
  const search = sidebar(page).getByRole("searchbox", { name: "Search plays" });
  await search.fill("Verticals");
  await expect(row(page, OTHER)).toHaveAccessibleName(/, archived, /);
  await search.fill("");
  await archived(page).click();
  await expect(row(page, OTHER)).toHaveAttribute("data-archived", "true");
  await page.mouse.move(700, 500);
  await page.screenshot({ path: testInfo.outputPath("play-archived.png") });

  const menu = await more(page, OTHER);
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Add to playbook…",
    "Duplicate",
    "Restore",
    "Delete…",
  ]);
  await menu.getByRole("menuitem", { name: "Restore" }).click();
  await expect(toast(page, `${OTHER} — back in the list`)).toBeVisible();
  await expect(archived(page)).toHaveCount(0);
  await expect(row(page, OTHER)).not.toHaveAttribute("data-archived", "true");
});

test("asks before it deletes a Play, brings it back, and opens another when the open one goes", async ({
  page,
}) => {
  await openEditor(page);
  await choose(page, OTHER, "Delete…");
  const ask = page.getByRole("alertdialog", { name: `Delete "${OTHER}"?` });
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toHaveCount(0);
  await expect(rows(page)).toHaveCount(8);

  await choose(page, OTHER, "Delete…");
  await ask.getByRole("button", { name: "Delete play" }).click();
  await expect(row(page, OTHER)).toHaveCount(0);
  await expect(field(page, PLAY)).toBeVisible();
  await undo(page, `${OTHER} — deleted`);
  await expect(row(page, OTHER)).toBeVisible();

  await row(page, OTHER).click();
  await expect(field(page, OTHER)).toBeVisible();
  await choose(page, OTHER, "Delete…");
  await ask.getByRole("button", { name: "Delete play" }).click();
  await expect(rows(page)).toHaveCount(7);
  await expect(field(page, OTHER)).toHaveCount(0);
  await expect(sidebar(page).locator("[aria-current=page]")).toHaveCount(1);
});

async function showBook(page: Page, name: string): Promise<void> {
  await sidebar(page).getByRole("button", { name: "Filter plays" }).click();
  await page
    .getByRole("dialog", { name: "Filter plays" })
    .getByRole("menuitemradio", { name, exact: true })
    .click();
}

test("adds a Play to a new Playbook, takes it back, and picks a Playbook from the list", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await choose(page, OTHER, "Add to playbook…");
  const dialog = page.getByRole("dialog", { name: "Add to playbook" });
  const name = dialog.getByRole("textbox", { name: "Playbook name" });
  const create = dialog.getByRole("button", { name: "Create playbook" });
  await expect(create).toBeDisabled();

  // The Play's own Playbook is not in the list, and its name is still taken.
  await expect(dialog.getByRole("group", { name: "Playbooks" })).toHaveCount(0);
  await name.fill("chalk starter playbook");
  await expect(dialog).toContainText(
    "Chalk Starter Playbook is already on this device.",
  );
  await expect(create).toBeDisabled();
  await name.fill("Red Zone");
  await name.press("Enter");
  await expect(toast(page, `${OTHER} — added to Red Zone`)).toBeVisible();

  // The original stays, and the new Playbook has a Play of its own.
  await expect(row(page, OTHER)).toHaveCount(2);
  await undo(page, `${OTHER} — added to Red Zone`);
  await expect(row(page, OTHER)).toHaveCount(1);
  await showBook(page, "Red Zone");
  await expect(rows(page)).toHaveCount(0);
  await showBook(page, "Chalk Starter Playbook");
  await expect(rows(page)).toHaveCount(8);

  await choose(page, OTHER, "Add to playbook…");
  const pick = dialog.getByRole("button", { name: /^Red Zone/ });
  await expect(pick).toContainText("0 plays");
  await page.screenshot({ path: testInfo.outputPath("add-to-playbook.png") });
  await pick.click();
  await expect(dialog).toHaveCount(0);
  await showBook(page, "Red Zone");
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, OTHER)).toBeVisible();
});
