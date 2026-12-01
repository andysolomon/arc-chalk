import type { Locator, Page } from "@playwright/test";

import { chooseWorkspaceView, expect, shellUnderTest, test } from "./fixtures";
import { phonePlaybooks } from "./next-phone";

/**
 * The Playbooks destination on a phone (ADR 0060): three pages across one
 * row, the book's plays as a list a finger can read, and every filter a
 * sheet up from the bottom with a line to narrow it by.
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

const openPlaybooks = async (page: Page) => {
  await page.goto("/");
  await expect(page.locator("header.topbar.phone-topbar")).toBeVisible();
  await chooseWorkspaceView(page, "Playbooks");
  const pages = page.getByRole("navigation", { name: "Playbooks pages" });
  await expect(pages).toBeVisible();
  return pages;
};

for (const viewport of VIEWPORTS) {
  test.describe(`phone playbooks at ${viewport.name}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });

    test("puts the three pages on one row and lists the book's plays", async ({
      page,
    }, testInfo) => {
      test.skip(
        shellUnderTest === "next",
        "Today's three Playbooks pages and its List and Cards layouts; the new-shell test below that matches board 18 covers the phone's search row, filter row and one column of cards",
      );
      const pages = await openPlaybooks(page);
      const tabs = pages.getByRole("button");
      await expect(tabs).toHaveCount(3);
      const rows = new Set<number>();
      for (const tab of await tabs.all()) {
        const rect = await box(tab);
        expect(rect.height).toBeGreaterThanOrEqual(44);
        rows.add(Math.round(rect.y));
      }
      expect(rows.size).toBe(1);

      // A phone lists by default; cards are one tap away.
      const scroller = page.locator(".playbook-scroll");
      await expect(scroller).toHaveAttribute("data-layout", "list");
      await page
        .getByRole("group", { name: "Layout" })
        .getByRole("button", { name: "Cards" })
        .tap();
      await expect(scroller).toHaveAttribute("data-layout", "grid");
      await expect(scroller).toHaveAttribute("data-grid-columns", "1");
      await page
        .getByRole("group", { name: "Layout" })
        .getByRole("button", { name: "List" })
        .tap();
      await expect(scroller).toHaveAttribute("data-layout", "list");
      await noRootOverflow(page);
      await page.screenshot({
        path: testInfo.outputPath("phone-playbooks-book.png"),
        fullPage: true,
      });
    });

    test("opens a filter as a sheet from the bottom", async ({
      page,
    }, testInfo) => {
      if (shellUnderTest === "next") {
        // The new shell's Playbooks opens on every Play.
        await page.goto("/");
        await phonePlaybooks(page);
      } else {
        const pages = await openPlaybooks(page);
        await pages.getByRole("button", { name: "Plays", exact: true }).tap();
      }
      const filters = page.getByRole("group", { name: "Filter plays" });
      const personnel = filters.getByRole("button", { name: "Personnel" });
      await personnel.scrollIntoViewIfNeeded();
      await personnel.tap();
      const sheet = page.getByRole("dialog", { name: "Filter personnel" });
      await expect(sheet).toBeVisible();
      const rect = await box(sheet);
      expect(rect.x).toBeLessThanOrEqual(0.5);
      expect(rect.width).toBeGreaterThanOrEqual(viewport.width - 1);
      expect(rect.y + rect.height).toBeGreaterThanOrEqual(viewport.height - 1);
      const all = sheet.getByRole("option", { name: "All" });
      await expect(all).toHaveAttribute("aria-selected", "true");
      expect((await box(all)).height).toBeGreaterThanOrEqual(44);
      await page.screenshot({
        path: testInfo.outputPath("phone-personnel-sheet.png"),
        fullPage: false,
      });
      const first = sheet.getByRole("option").nth(1);
      const label =
        (await first
          .locator(
            shellUnderTest === "next" ? ".pb-choice-name" : ".choice-name",
          )
          .textContent()) ?? "";
      await first.tap();
      await expect(sheet).toBeHidden();
      await expect(
        filters.getByRole("button", { name: /^Personnel: / }),
      ).toBeVisible();
      expect(label.length).toBeGreaterThan(0);
      await noRootOverflow(page);
    });

    test("lays the Formations page out two across with its filters on one line", async ({
      page,
    }, testInfo) => {
      if (shellUnderTest === "next") {
        await formationsInNewShell(
          page,
          testInfo.outputPath("phone-formations.png"),
        );
        return;
      }
      const pages = await openPlaybooks(page);
      await pages
        .getByRole("button", { name: "Formations", exact: true })
        .tap();
      const formations = page.getByRole("region", { name: "Formations" });
      await expect(formations).toBeVisible();
      const cards = formations.locator(".formation-card");
      await expect(cards.first()).toBeVisible();
      const first = await box(cards.nth(0));
      const second = await box(cards.nth(1));
      expect(Math.abs(first.y - second.y)).toBeLessThan(12);
      expect(first.width).toBeGreaterThanOrEqual(140);
      expect(second.x).toBeGreaterThan(first.x + first.width / 2);
      const third = await box(cards.nth(2));
      expect(third.y).toBeGreaterThan(first.y + first.height / 2);
      const filters = formations.getByRole("group", {
        name: "Filter formations",
      });
      const chipRows = new Set<number>();
      for (const chip of await filters.getByRole("button").all()) {
        chipRows.add(Math.round((await box(chip)).y));
      }
      expect(chipRows.size).toBe(1);
      await noRootOverflow(page);
      await page.screenshot({
        path: testInfo.outputPath("phone-formations.png"),
        fullPage: true,
      });
    });
  });
}

/**
 * The new shell's Formations page (#280, W-000021), from the Library list
 * on the Playbooks page: two cards across and its filters on one row.
 */
async function formationsInNewShell(page: Page, shot: string) {
  await page.goto("/");
  const main = await phonePlaybooks(page);
  await main.getByRole("button", { name: "Library", exact: true }).tap();
  await page
    .getByRole("dialog", { name: "Library" })
    .getByRole("button", { name: /^Formations/ })
    .tap();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Formations",
  );
  const cards = main.locator(".pb-card");
  await expect(cards.first()).toBeVisible();
  const first = await box(cards.nth(0));
  const second = await box(cards.nth(1));
  expect(Math.abs(first.y - second.y)).toBeLessThan(12);
  expect(first.width).toBeGreaterThanOrEqual(140);
  expect(second.x).toBeGreaterThan(first.x + first.width / 2);
  const third = await box(cards.nth(2));
  expect(third.y).toBeGreaterThan(first.y + first.height / 2);
  const filters = main.getByRole("group", { name: "Filter formations" });
  const chipRows = new Set<number>();
  for (const chip of await filters.getByRole("button").all()) {
    chipRows.add(Math.round((await box(chip)).y));
  }
  expect(chipRows.size).toBe(1);
  await noRootOverflow(page);
  await page.screenshot({ path: shot });
}

/**
 * Playbooks in the new shell on an iPhone (#280, W-000019), drawn from the
 * Paper kit's board 18 at 390×844: search and "+ New" on one row, the
 * filters in a row that scrolls, and the cards in one column. A card's
 * menu asks before it deletes the Play. W-000021: the library button opens
 * the library list, and a card's menu picks Plays to move in one step that
 * the toast's Undo takes back.
 */
test.describe("phone playbooks in the new shell at 390×844", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });

  test("matches board 18, and a card's menu asks before it deletes", async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      if (window !== window.top) return;
      if (localStorage.getItem("w19.cleared") !== "1") {
        localStorage.clear();
        indexedDB.deleteDatabase("chalk-production-beta");
        localStorage.setItem("w19.cleared", "1");
      }
      localStorage.setItem("chalk.theme", "dark");
    });
    await page.goto("/?shell=next&seed=starter&page=playbooks");
    const main = page.getByRole("main", { name: "Playbooks" });
    await expect(main).toBeVisible({ timeout: 30_000 });
    const scroller = main.locator(".pb-scroll");
    await expect(scroller).toHaveAttribute("data-columns", "1");
    await expect(scroller).toHaveAttribute("data-count", "8");

    // Search and "+ New" share a row, every control takes a finger.
    const search = await box(main.locator(".pb-search"));
    const add = await box(main.getByRole("button", { name: "+ New" }));
    expect(Math.abs(search.y - add.y)).toBeLessThan(1);
    expect(search.height).toBeGreaterThanOrEqual(44);
    expect(add.height).toBeGreaterThanOrEqual(44);
    // The filters keep one row and scroll inside it.
    const filters = main.getByRole("group", { name: "Filter plays" });
    const rows = new Set<number>();
    for (const chip of await filters.getByRole("button").all()) {
      rows.add(Math.round((await box(chip)).y));
    }
    expect(rows.size).toBe(1);
    await noRootOverflow(page);

    // Every card in view has its diagram before the picture.
    const cards = main.locator(".pb-card");
    const visible = await cards.count();
    await expect(main.locator(".pb-card-thumb img")).toHaveCount(visible, {
      timeout: 15_000,
    });
    for (const image of await main.locator(".pb-card-thumb img").all()) {
      await expect
        .poll(() => image.evaluate((node: HTMLImageElement) => node.complete))
        .toBe(true);
    }
    if (testInfo.project.name === "phone-chromium") {
      // Geist is not bundled, so the picture pins a font both machines have.
      await page.addStyleTag({
        content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
      });
      await page.evaluate(async () => document.fonts.ready);
      await expect(page).toHaveScreenshot("next-phone-playbooks-390x844.png", {
        animations: "disabled",
        caret: "hide",
        // "116 days ago" reads the clock; masked, a rerun draws the same.
        mask: [page.locator(".pb-card-when")],
        maxDiffPixelRatio: process.env.CI ? 0.02 : 0,
      });
    }

    const card = cards.filter({
      has: page.getByText("Four Verticals", { exact: true }),
    });
    await card
      .getByRole("button", { name: "Actions for Four Verticals" })
      .tap();
    await page.getByRole("menuitem", { name: "Delete…" }).tap();
    const confirm = page.getByRole("alertdialog", {
      name: 'Delete "Four Verticals"?',
    });
    await expect(confirm).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("next-phone-playbooks-delete-asks.png"),
      mask: [page.locator(".pb-card-when")],
    });
    await confirm.getByRole("button", { name: "Cancel" }).tap();
    await expect(confirm).toBeHidden();
    await expect(card).toHaveCount(1);
  });

  test("picks Plays from a card's menu, moves them, and Undo puts them back", async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      if (window !== window.top) return;
      if (localStorage.getItem("w21.cleared") !== "1") {
        localStorage.clear();
        indexedDB.deleteDatabase("chalk-production-beta");
        localStorage.setItem("w21.cleared", "1");
      }
      localStorage.setItem("chalk.theme", "dark");
    });
    await page.goto("/?shell=next&seed=starter&page=playbooks");
    const main = page.getByRole("main", { name: "Playbooks" });
    await expect(main.locator(".pb-scroll")).toHaveAttribute(
      "data-count",
      "8",
      { timeout: 30_000 },
    );
    // A second book, "Red Zone", written as the shelf keeps one.
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(new Error("No device database."));
      });
      const store = db
        .transaction("playbooks", "readwrite")
        .objectStore("playbooks");
      const read = store.getAll();
      await new Promise((resolve) => (read.onsuccess = resolve));
      const [starter] = read.result as Record<string, unknown>[];
      store.put({
        ...starter,
        id: "playbook_red_zone",
        name: "Red Zone",
        playOrder: [],
      });
      await new Promise((resolve) => (store.transaction.oncomplete = resolve));
      db.close();
    });
    await page.reload();
    await expect(main.locator(".pb-scroll")).toHaveAttribute(
      "data-count",
      "8",
      { timeout: 30_000 },
    );

    const counts = async () => {
      await main.getByRole("button", { name: "Library" }).tap();
      const drawer = page.getByRole("dialog", { name: "Library" });
      const count = (name: string) =>
        drawer
          .locator(".pb-library-row")
          .filter({ has: page.getByText(name, { exact: true }) })
          .locator(".pb-library-count")
          .innerText();
      await expect(drawer.locator(".pb-library-row")).toHaveCount(5);
      const read = [
        await count("Chalk Starter Playbook"),
        await count("Red Zone"),
      ];
      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
      return read;
    };
    expect(await counts()).toEqual(["8", "0"]);

    const cards = main.locator(".pb-card");
    const names = [
      await cards.nth(0).locator(".pb-card-name").innerText(),
      await cards.nth(1).locator(".pb-card-name").innerText(),
    ];
    await cards
      .nth(0)
      .getByRole("button", { name: `Actions for ${names[0]}` })
      .tap();
    await page.getByRole("menuitem", { name: "Select" }).tap();
    await cards.nth(1).locator(".pb-card-open").tap();
    const capsule = page.getByRole("toolbar", { name: "Selected plays" });
    await expect(capsule).toContainText("2 selected");
    await capsule.getByRole("button", { name: "Move to" }).tap();
    await page.getByRole("menuitem", { name: /^Red Zone/ }).tap();
    const toast = main.locator(".pb-toast");
    await expect(toast.getByRole("status")).toHaveText(
      "2 plays moved to Red Zone",
    );
    await page.screenshot({
      path: testInfo.outputPath("phone-playbooks-moved.png"),
      mask: [page.locator(".pb-card-when")],
    });
    await expect(main.locator(".pb-scroll")).toHaveAttribute("data-count", "8");
    expect(await counts()).toEqual(["6", "2"]);

    await toast.getByRole("button", { name: "Undo" }).tap();
    await expect(toast).toBeHidden();
    expect(await counts()).toEqual(["8", "0"]);
    for (const name of names) {
      await expect(
        cards.filter({ has: page.getByText(name, { exact: true }) }),
      ).toHaveCount(1);
    }
    await page.screenshot({
      path: testInfo.outputPath("phone-playbooks-move-undone.png"),
      mask: [page.locator(".pb-card-when")],
    });
  });
});
