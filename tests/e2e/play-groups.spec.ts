import type { Locator, Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import { showNextSidebar } from "./next-chrome";

/**
 * A Play group (ADR 0098): Plays of one Playbook that the list of Plays
 * shows together under a heading. "Add to group…" in a row's "⋯" opens a
 * dialog that puts its Play in a new group or one the book has (ADR 0117).
 * "Remove from group" takes it out. A press on the heading
 * folds the group, and the heading's "⋯" names it again or ends it. A group
 * with no Play left is gone. The device keeps the groups and which are
 * folded.
 *
 * Ends on play-groups.png, a group of two Plays over the rest of the list,
 * on play-groups-folded.png, the group folded, and on add-to-group.png, the
 * dialog with two groups to pick from. Every run starts from
 * the Stick starter Playbook with the clock pinned.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const PLAY = "Stick — Thunder";
const BOOK = "Chalk Starter Playbook";

const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });
const rows = (page: Page) => sidebar(page).locator("[data-play]");
const row = (page: Page, name: string) =>
  sidebar(page).locator(`[data-play][title="${name}"]`);
const heading = (page: Page, name: string) =>
  sidebar(page)
    .locator(".next-group-head")
    .filter({ has: page.getByText(name, { exact: true }) });

/** What the list shows, top to bottom: a heading as "# name", a Play by name. */
const listed = (page: Page) =>
  sidebar(page)
    .locator("[data-play], .next-group-head")
    .evaluateAll((all) =>
      all
        .map((node) => ({
          top: node.getBoundingClientRect().top,
          name: node.matches(".next-group-head")
            ? `# ${node.querySelector(".next-group-title")?.textContent ?? ""}`
            : (node.getAttribute("title") ?? ""),
        }))
        .sort((left, right) => left.top - right.top)
        .map(({ name }) => name),
    );

/** The groups this device has stored as folded. */
const storedFolds = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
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
            const chrome = (
              read.result as
                { value?: { closedGroups?: readonly string[] } } | undefined
            )?.value;
            resolve(chrome?.closedGroups?.length ?? 0);
          };
          read.onerror = () => {
            db.close();
            reject(read.error ?? new Error("No preference"));
          };
        };
      }),
  );

async function openEditor(page: Page): Promise<void> {
  await pinClock(page);
  // A clean device once per test; a reload keeps its Plays and its groups.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("playGroups.cleared")) return;
    sessionStorage.setItem("playGroups.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await showNextSidebar(page);
  await expect(rows(page)).toHaveCount(8);
}

/** Opens a row's "⋯". Under a mouse it shows on the row in hand. */
async function more(page: Page, name: string): Promise<Locator> {
  await row(page, name).hover();
  await sidebar(page)
    .getByRole("button", { name: `More for ${name}`, exact: true })
    .click();
  return page.getByRole("menu", { name: `More for ${name}`, exact: true });
}

async function nameGroup(page: Page, name: string): Promise<void> {
  const form = page.getByRole("form", { name: "Rename group" });
  await form.getByRole("textbox", { name: "Rename group" }).fill(name);
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
}

/** "Add to group…" in a row's "⋯", and the dialog it opens. */
async function askGroup(page: Page, play: string): Promise<Locator> {
  const menu = await more(page, play);
  await menu.getByRole("menuitem", { name: "Add to group…" }).click();
  return page.getByRole("dialog", { name: "Add to group" });
}

async function startGroup(
  page: Page,
  play: string,
  name: string,
): Promise<void> {
  const dialog = await askGroup(page, play);
  await expect(
    dialog.getByRole("button", { name: "Create group" }),
  ).toBeDisabled();
  await dialog.getByRole("textbox", { name: "Group name" }).fill(name);
  await dialog.getByRole("button", { name: "Create group" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(heading(page, name)).toBeVisible();
}

async function addToGroup(
  page: Page,
  play: string,
  name: string,
): Promise<void> {
  const dialog = await askGroup(page, play);
  await dialog.getByRole("button", { name, exact: true }).click();
  await expect(row(page, play)).toHaveAttribute("data-member", "true");
}

test("puts Plays in a group under a heading, folds it, and keeps both over a reload", async ({
  page,
}, testInfo) => {
  // An iPad's rows are taller, for a finger.
  const touch = testInfo.project.name === "webkit-ipad";
  await openEditor(page);

  await startGroup(page, "Four Verticals", "Red zone");
  await expect(heading(page, "Red zone")).toHaveAccessibleName(
    "Red zone, group of 1 play",
  );
  await expect(row(page, "Four Verticals")).toHaveAccessibleName(
    `Four Verticals, ${BOOK}, in Red zone, edited 14 days ago`,
  );

  // Groups stay at the top of the list, above ungrouped Plays.
  await addToGroup(page, "Outside Zone — Pull", "Red zone");
  await expect(heading(page, "Red zone")).toHaveAccessibleName(
    "Red zone, group of 2 plays",
  );
  const order = await listed(page);
  expect(order.slice(0, 3)).toEqual([
    "# Red zone",
    "Four Verticals",
    "Outside Zone — Pull",
  ]);
  expect(order).toHaveLength(9);

  // The heading is one line; Plays under it keep their two-line height,
  // Playbook badge, unit letter, and type and formation line.
  expect((await heading(page, "Red zone").boundingBox())?.height).toBe(
    touch ? 42 : 30,
  );
  const member = row(page, "Four Verticals");
  expect((await member.boundingBox())?.height).toBe(touch ? 54 : 46);
  expect((await row(page, PLAY).boundingBox())?.height).toBe(touch ? 54 : 46);
  await expect(member.locator(".next-badge")).toBeVisible();
  await expect(member.locator(".unit-letter")).toBeVisible();
  await expect(member.locator(".next-play-about")).toContainText("Pass");
  await page.mouse.move(700, 500);
  await page.screenshot({ path: testInfo.outputPath("play-groups.png") });

  // A press on the heading folds the group away, and the device keeps it so.
  await heading(page, "Red zone").click();
  await expect(heading(page, "Red zone")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(rows(page)).toHaveCount(6);
  // The fold is written a moment after the press; the reload waits for it.
  await expect.poll(() => storedFolds(page)).toBe(1);
  await page.reload();
  await showNextSidebar(page);
  await expect(heading(page, "Red zone")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(rows(page)).toHaveCount(6);
  await page.mouse.move(700, 500);
  await page.screenshot({
    path: testInfo.outputPath("play-groups-folded.png"),
  });

  // The open Play keeps its row in a folded group.
  await heading(page, "Red zone").click();
  await row(page, "Four Verticals").click();
  await expect(
    page.getByRole("img", { name: "Four Verticals football play" }),
  ).toBeVisible();
  await heading(page, "Red zone").click();
  await expect(rows(page)).toHaveCount(7);
  await expect(row(page, "Four Verticals")).toHaveAttribute(
    "aria-current",
    "page",
  );

  // Editing an ungrouped Play moves it to the top of the ungrouped Plays,
  // while the group stays at the top of the list.
  await heading(page, "Red zone").click();
  await row(page, PLAY).click();
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible();
  await page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: /^Y/ })
    .first()
    .press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(row(page, PLAY).locator(".next-play-time")).toHaveText("now");
  const afterEdit = await listed(page);
  expect(afterEdit.slice(0, 4)).toEqual([
    "# Red zone",
    "Four Verticals",
    "Outside Zone — Pull",
    PLAY,
  ]);
});

test("names a group again, takes a Play out, and ends a group", async ({
  page,
}) => {
  await openEditor(page);
  await startGroup(page, "Four Verticals", "Red zone");
  await addToGroup(page, "Outside Zone — Pull", "Red zone");

  await sidebar(page)
    .getByRole("button", { name: "More for the group Red zone" })
    .click();
  await page
    .getByRole("menu", { name: "More for the group Red zone" })
    .getByRole("menuitem", { name: "Rename group…" })
    .click();
  await nameGroup(page, "Goal line");
  await expect(heading(page, "Goal line")).toHaveAccessibleName(
    "Goal line, group of 2 plays",
  );
  await expect(heading(page, "Red zone")).toHaveCount(0);

  // Taking out every Play ends the group.
  const leave = async (play: string) => {
    const menu = await more(page, play);
    await menu.getByRole("menuitem", { name: "Remove from group" }).click();
    await expect(row(page, play)).not.toHaveAttribute("data-member", "true");
  };
  await leave("Four Verticals");
  await expect(heading(page, "Goal line")).toHaveAccessibleName(
    "Goal line, group of 1 play",
  );
  await leave("Outside Zone — Pull");
  await expect(sidebar(page).locator(".next-group-head")).toHaveCount(0);
  await expect(rows(page)).toHaveCount(8);

  // "Ungroup plays" ends a group and leaves its Plays in the list.
  await startGroup(page, "Four Verticals", "Third down");
  await addToGroup(page, "Cover 3 — Fire Zone", "Third down");
  await sidebar(page)
    .getByRole("button", { name: "More for the group Third down" })
    .click();
  await page.getByRole("menuitem", { name: "Ungroup plays" }).click();
  await expect(sidebar(page).locator(".next-group-head")).toHaveCount(0);
  await expect(rows(page)).toHaveCount(8);
  await expect(sidebar(page).locator("[data-play][data-member]")).toHaveCount(
    0,
  );
});

test("moves a Play from one group to another, and a search lists Plays out of their groups", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await startGroup(page, "Four Verticals", "Red zone");
  await startGroup(page, "Outside Zone — Pull", "Third down");

  // A Play is in one group: joining another leaves the first, which goes
  // with its last Play. A right click opens the same menu as "⋯".
  await row(page, "Four Verticals").click({ button: "right" });
  await page
    .getByRole("menu", { name: "More for Four Verticals" })
    .getByRole("menuitem", { name: "Add to group…" })
    .click();
  const pick = page.getByRole("dialog", { name: "Add to group" });
  await expect(
    pick.getByRole("button", { name: "Red zone", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await expect(pick.getByRole("textbox")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("add-to-group.png") });
  await pick.getByRole("button", { name: "Third down", exact: true }).click();
  await expect(heading(page, "Red zone")).toHaveCount(0);
  await expect(heading(page, "Third down")).toHaveAccessibleName(
    "Third down, group of 2 plays",
  );

  // A group's name is taken in its book, and typing it finds the group.
  // Escape closes the dialog with nothing done.
  const dialog = await askGroup(page, PLAY);
  const name = dialog.getByRole("textbox", { name: "Group name" });
  await name.fill("zzz");
  await expect(dialog.getByRole("group", { name: "Groups" })).toHaveCount(0);
  await name.fill("third down");
  await expect(
    dialog.getByRole("button", { name: "Create group" }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole("button", { name: "Third down", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(row(page, PLAY)).not.toHaveAttribute("data-member", "true");

  await sidebar(page)
    .getByRole("searchbox", { name: "Search plays" })
    .fill("Verticals");
  await expect(rows(page)).toHaveCount(1);
  await expect(sidebar(page).locator(".next-group-head")).toHaveCount(0);
  await expect(row(page, "Four Verticals")).not.toHaveAttribute(
    "data-member",
    "true",
  );
});
