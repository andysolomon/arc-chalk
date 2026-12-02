import type { Locator, Page } from "@playwright/test";

import { chooseWorkspaceView, expect, shellUnderTest, test } from "./fixtures";
import {
  chooseInLibrary,
  nextPick,
  nextPlayAction,
  nextPlayNames,
  nextShelfCard,
  nextSubtitle,
  toNextShelf,
} from "./next-library";
import { phonePlaybooks } from "./next-phone";

/**
 * Organizing a library on a phone (issue #166): a book's actions and a
 * Play's rise from the bottom as sheets a thumb can reach; a new book starts
 * empty with a start for either side; a Play is copied into another book;
 * and the install order is set with Move earlier, since a finger cannot
 * count on dragging. Every card on the shelf counts its offense and defense.
 * Each run ends with a screenshot of the shelf in the test's output folder.
 */
const VIEWPORTS = [
  { name: "360×800", width: 360, height: 800 },
  { name: "390×844", width: 390, height: 844 },
];

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  expect(rect, await locator.evaluate((node) => node.outerHTML)).not.toBeNull();
  return rect!;
};

const noRootOverflow = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);

/** A sheet sits on the bottom edge, full width, its buttons a thumb's size. */
const expectBottomSheet = async (page: Page, sheet: Locator) => {
  const viewport = page.viewportSize()!;
  const rect = await box(sheet);
  expect(Math.round(rect.y + rect.height)).toBe(viewport.height);
  expect(Math.round(rect.width)).toBe(viewport.width);
  // Today's sheets hold buttons; the new shell's hold a menu's items.
  const controls = sheet.getByRole("button").or(sheet.getByRole("menuitem"));
  for (const control of await controls.all()) {
    if (!(await control.isVisible())) continue;
    expect((await box(control)).height).toBeGreaterThanOrEqual(44);
  }
};

const playNames = (page: Page) =>
  page.locator(".playbook-scroll [data-play-id] .playbook-text strong");

for (const viewport of VIEWPORTS) {
  test.describe(`phone library at ${viewport.name}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });

    test("organizes books and plays from sheets a thumb can reach", async ({
      page,
    }, testInfo) => {
      if (shellUnderTest === "next") {
        await organizeInNewShell(
          page,
          testInfo.outputPath("phone-playbook-library-shelf.png"),
        );
        return;
      }
      await page.goto("/");
      await expect(page.locator("header.topbar.phone-topbar")).toBeVisible();
      const pages = page.getByRole("navigation", { name: "Playbooks pages" });
      await chooseWorkspaceView(page, "Playbooks");
      await expect(pages).toBeVisible();

      // Install order, set one step at a time from a Play's sheet.
      await page
        .getByRole("combobox", { name: "Sort plays" })
        .selectOption("order");
      await expect(playNames(page).first()).toHaveText("Cover 3 — Fire Zone");
      await page
        .getByRole("button", {
          name: "Actions for Four Verticals",
          exact: true,
        })
        .tap();
      let sheet = page.getByRole("dialog", { name: "Four Verticals" });
      await expectBottomSheet(page, sheet);
      await sheet.getByRole("button", { name: "Move earlier" }).tap();
      await expect(playNames(page).first()).toHaveText("Four Verticals");
      await sheet.getByRole("button", { name: "Cancel" }).tap();
      await expect(sheet).toBeHidden();

      // A new book starts empty, with a start for either side.
      await page
        .locator(".book-head")
        .getByRole("button", { name: "Playbooks" })
        .tap();
      const shelf = page.getByRole("region", { name: "Playbooks" });
      await shelf
        .getByRole("textbox", { name: "New playbook name" })
        .fill("Red Zone");
      await shelf.getByRole("button", { name: "Save", exact: true }).tap();
      await expect(page.locator(".book-title span")).toHaveText("0 plays");
      for (const side of ["New offensive play", "New defensive play"]) {
        const start = page.getByRole("button", { name: side });
        expect((await box(start)).height).toBeGreaterThanOrEqual(44);
      }

      // A Play of the starter book is copied into it from the Plays page.
      await pages.getByRole("button", { name: "Plays", exact: true }).tap();
      await page
        .getByRole("button", {
          name: "Actions for Four Verticals",
          exact: true,
        })
        .tap();
      sheet = page.getByRole("dialog", { name: "Four Verticals" });
      await sheet.getByRole("button", { name: "Copy to…" }).tap();
      await expectBottomSheet(page, sheet);
      await sheet
        .getByRole("group", { name: "Copy to" })
        .getByRole("button", { name: /^Red Zone/ })
        .tap();
      await expect(
        page.getByRole("status").filter({ hasText: "copied" }),
      ).toHaveText("Four Verticals copied to Red Zone.");

      // Every card counts its units; a book's actions are a sheet too.
      await pages.getByRole("button", { name: "Playbooks", exact: true }).tap();
      await page
        .locator(".book-head")
        .getByRole("button", { name: "Playbooks" })
        .tap();
      const units = (name: string) =>
        shelf
          .locator(".shelf-card")
          .filter({ has: page.getByText(name, { exact: true }) })
          .locator(".shelf-units");
      await expect(units("Red Zone")).toHaveText(
        "1 play · 1 offense · 0 defense",
      );
      await expect(units("Chalk Starter Playbook")).toHaveText(
        "8 plays · 7 offense · 1 defense",
      );
      await shelf
        .getByRole("button", { name: "Actions for Red Zone", exact: true })
        .tap();
      sheet = page.getByRole("dialog", { name: "Red Zone", exact: true });
      await expectBottomSheet(page, sheet);
      await sheet.getByRole("button", { name: "Duplicate" }).tap();
      await expect(units("Red Zone copy")).toHaveText(
        "1 play · 1 offense · 0 defense",
      );
      await noRootOverflow(page);
      await page.screenshot({
        path: testInfo.outputPath("phone-playbook-library-shelf.png"),
        // "Edited 3 days ago" reads the clock; masked, a rerun draws the same.
        mask: [page.locator(".shelf-line:not(.shelf-units)")],
        fullPage: true,
      });
    });
  });
}

/**
 * The same organizing in the new shell: a Play's menu and a
 * book's rise from the bottom as sheets, its Copy to opens a sheet of the
 * other books, and a book's own page sorts by its Install order.
 */
async function organizeInNewShell(page: Page, shot: string) {
  await page.goto("/");
  const main = await phonePlaybooks(page);

  // Install order, set one step at a time from a Play's menu.
  await chooseInLibrary(page, /^Chalk Starter Playbook/);
  await nextPick(
    main.getByRole("group", { name: "Filter plays" }),
    "Sort",
    "Install order",
  );
  await expect(nextPlayNames(page).first()).toHaveText("Cover 3 — Fire Zone");
  await main
    .getByRole("button", { name: "Actions for Four Verticals", exact: true })
    .tap();
  let sheet = page.getByRole("dialog", { name: "Four Verticals" });
  await expectBottomSheet(page, sheet);
  await sheet.getByRole("menuitem", { name: "Move earlier" }).tap();
  await expect(sheet).toBeHidden();
  await expect(nextPlayNames(page).first()).toHaveText("Four Verticals");

  // A new book starts empty, with a start for either side.
  let shelf = await toNextShelf(page);
  await shelf
    .getByRole("textbox", { name: "New playbook name" })
    .fill("Red Zone");
  await shelf.getByRole("button", { name: "Save", exact: true }).tap();
  await expect(nextSubtitle(page)).toHaveText("0 plays");
  await main
    .locator(".pb-empty")
    .getByRole("button", { name: "+ New play" })
    .tap();
  for (const side of ["Offensive Play", "Defensive Play"]) {
    const start = page.getByRole("menuitem", { name: side });
    expect((await box(start)).height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press("Escape");

  // A Play of the starter book is copied into it from All Plays.
  await chooseInLibrary(page, /^All Plays/);
  await nextPlayAction(page, "Four Verticals", "Copy to…");
  sheet = page.getByRole("dialog", { name: "Copy “Four Verticals” to…" });
  await expectBottomSheet(page, sheet);
  await sheet
    .getByRole("group", { name: "Copy to" })
    .getByRole("button", { name: /^Red Zone/ })
    .tap();
  await expect(
    main.getByRole("status").filter({ hasText: "copied" }),
  ).toHaveText("Four Verticals copied to Red Zone.");

  // Every card counts its units; a book's actions are a sheet too.
  shelf = await toNextShelf(page);
  const units = (name: string) =>
    nextShelfCard(shelf, name).locator(".pb-book-units");
  await expect(units("Red Zone")).toHaveText("1 play · 1 offense · 0 defense");
  await expect(units("Chalk Starter Playbook")).toHaveText(
    "8 plays · 7 offense · 1 defense",
  );
  await shelf
    .getByRole("button", { name: "Actions for Red Zone", exact: true })
    .tap();
  sheet = page.getByRole("dialog", { name: "Red Zone", exact: true });
  await expectBottomSheet(page, sheet);
  await sheet.getByRole("menuitem", { name: "Duplicate" }).tap();
  await expect(units("Red Zone copy")).toHaveText(
    "1 play · 1 offense · 0 defense",
  );
  await noRootOverflow(page);
  await page.screenshot({
    path: shot,
    // "Edited 3 days ago" reads the clock; masked, a rerun draws the same.
    mask: [page.locator(".pb-book-when")],
    fullPage: true,
  });
}
