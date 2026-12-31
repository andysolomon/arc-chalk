import type { Locator, Page } from "@playwright/test";

import {
  chooseWorkspaceView,
  expect,
  openSeededEditor,
  test,
} from "./fixtures";
import {
  chooseInLibrary,
  nextPick,
  nextPlayAction,
  nextPlayNames,
  nextShelfAction,
  nextShelfCard,
  nextShelfNames,
  nextSubtitle,
  nextTitle,
  openPlayFilters,
  renameOpenPlay,
  toNextShelf,
  toPlaybooks,
} from "./next-library";
import { choosePlaybooks } from "./next-chrome";

/**
 * Organizing a real library (issue #166), the way a Coach reorganizes over a
 * season: a new defensive book starts empty and asks which side its first
 * Play is for; a front built on the field is saved under Mine in the
 * Defenses book and put on the next Play in one pick; Plays are copied and
 * moved between books with their Concept; a book's Plays are put in install
 * order, which its full-playbook export reads in; and the shelf renames,
 * duplicates, archives, deletes and sorts books, with every card counting
 * its offense and defense. The shelf opens from the library list's
 * "Playbooks", a Play's Copy to, Move to, Move earlier and Move later are in
 * its card's menu, and a book's Install order is a Sort on its own page. The
 * test ends with a screenshot of the shelf.
 */

const openDefenses = async (page: Page) => {
  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses" });
  await expect(browser).toBeVisible();
  return browser;
};

test("organizes a library: empty books, saved fronts, copy and move, install order, and the shelf", async ({
  page: first,
}, testInfo) => {
  test.setTimeout(90_000);
  let page = first;
  await openSeededEditor(page);
  let shelf = await toNextShelf(page);

  // Every card counts its units, whichever book is open.
  await expect(
    nextShelfCard(shelf, "Chalk Starter Playbook").locator(".pb-book-units"),
  ).toHaveText("8 plays · 7 offense · 1 defense");

  // A new book starts empty, with a start for either side.
  await shelf
    .getByRole("textbox", { name: "New playbook name" })
    .fill("4-3 Base Defense");
  await shelf.getByRole("button", { name: "Save", exact: true }).click();
  await expect(nextTitle(page)).toHaveText("4-3 Base Defense");
  await expect(nextSubtitle(page)).toHaveText("0 plays");
  const main = page.getByRole("main", { name: "Playbooks" });
  const empty = main.locator(".pb-empty");
  await expect(empty).toContainText("No Plays yet");
  await empty.getByRole("button", { name: "+ New play" }).click();
  await page
    .getByRole("menu", { name: "New play" })
    .getByRole("menuitem", { name: "Defensive Play" })
    .click();

  // A front built on the field is saved under Mine…
  await saveAFront(page, (name) => renameOpenPlay(page, name));

  // …and is one pick away on the next Play.
  await toPlaybooks(page);
  await main.getByRole("button", { name: "+ New play" }).click();
  await page
    .getByRole("menu", { name: "New play" })
    .getByRole("menuitem", { name: "Defensive Play" })
    .click();
  await expect(page.getByRole("dialog", { name: "Defenses" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Defenses" })).toBeHidden();
  await renameOpenPlay(page, "Goal Line Pinch");
  await pickTheFront(page);

  // Plays are copied and moved between books from All Plays.
  await toPlaybooks(page);
  await chooseInLibrary(page, /^All Plays/);
  await nextPlayAction(page, "Stick — Thunder", "Copy to…");
  await page
    .getByRole("group", { name: "Copy to" })
    .getByRole("button", { name: /^4-3 Base Defense/ })
    .click();
  await expect(
    main.getByRole("status").filter({ hasText: "copied" }),
  ).toHaveText("Stick — Thunder copied to 4-3 Base Defense.");
  await nextPlayAction(page, "Cover 3 — Fire Zone", "Move to…");
  await page
    .getByRole("group", { name: "Move to" })
    .getByRole("button", { name: /^4-3 Base Defense/ })
    .click();
  await expect(
    main.getByRole("status").filter({ hasText: "moved" }),
  ).toHaveText("Cover 3 — Fire Zone moved to 4-3 Base Defense.");

  // The copy kept its Concept: the book it landed in now holds Stick.
  await chooseInLibrary(page, /^4-3 Base Defense/);
  await expect(nextSubtitle(page)).toHaveText("4 plays");
  const filters = await openPlayFilters(main);
  await filters.getByRole("button", { name: "Advanced" }).click();
  await main
    .getByRole("group", { name: "More filters" })
    .getByRole("button", { name: /^Concept/ })
    .click();
  await expect(page.getByRole("option", { name: /^Stick\b/ })).toBeVisible();
  await page.keyboard.press("Escape");

  // The book's own page puts its Plays in install order.
  await main
    .getByRole("radiogroup", { name: "Layout" })
    .getByRole("radio", { name: "List" })
    .click();
  await nextPick(filters, "Sort", "Install order");
  await expect(nextPlayNames(page)).toHaveText([
    "Base Cover 3",
    "Cover 3 — Fire Zone",
    "Goal Line Pinch",
    "Stick — Thunder",
  ]);
  await nextPlayAction(page, "Goal Line Pinch", "Move earlier");
  await expect(nextPlayNames(page)).toHaveText([
    "Base Cover 3",
    "Goal Line Pinch",
    "Cover 3 — Fire Zone",
    "Stick — Thunder",
  ]);
  // A card drags into place, where the browser can drag natively.
  if (testInfo.project.name === "chromium") {
    await main
      .locator("[data-play-id]", { hasText: "Stick — Thunder" })
      .dragTo(main.locator("[data-play-id]", { hasText: "Base Cover 3" }), {
        targetPosition: { x: 20, y: 4 },
      });
  } else {
    for (let step = 0; step < 3; step += 1) {
      await nextPlayAction(page, "Stick — Thunder", "Move earlier");
    }
  }
  const installed = [
    "Stick — Thunder",
    "Base Cover 3",
    "Goal Line Pinch",
    "Cover 3 — Fire Zone",
  ];
  await expect(nextPlayNames(page)).toHaveText(installed);
  // The last step's save lands before the tab closes.
  await expect
    .poll(() => storedOrderOfShown(page))
    .toEqual(await shownIds(page));

  // The order is kept with the book, and its full-playbook print reads in it.
  page = await reopenNext(page);
  await toPlaybooks(page);
  await chooseInLibrary(page, /^4-3 Base Defense/);
  // The sort is kept on the device too, so the book reopens in that order
  // without asking for it again.
  await expect(
    page
      .getByRole("main", { name: "Playbooks" })
      .getByRole("group", { name: "Filter plays" })
      .getByRole("button", { name: /Sort/ })
      .first(),
  ).toContainText("Install order");
  await expect(nextPlayNames(page)).toHaveText(installed);
  await chooseWorkspaceView(page, "Editor");
  await page.keyboard.press("ControlOrMeta+k");
  await page
    .getByRole("dialog", { name: "Command palette" })
    .getByRole("textbox", { name: "Command palette" })
    .fill("print preview");
  await page.keyboard.press("Enter");
  const output = page.getByRole("region", { name: "Print & export" });
  await output
    .getByRole("radiogroup", { name: "Source" })
    .getByText("Full playbook", { exact: true })
    .click();
  await output
    .getByRole("radiogroup", { name: "Format" })
    .getByText("Binder playbook", { exact: true })
    .click();
  await expect(
    output.getByRole("region", { name: "What prints" }),
  ).toContainText(/4-3 Base Defense · (\w+ · )?4 plays · in install order/);
  await page.keyboard.press("Escape");

  // The shelf: rename, duplicate, archive and restore, delete, and sort.
  shelf = await toNextShelf(page);
  await expect(
    nextShelfCard(shelf, "4-3 Base Defense").locator(".pb-book-units"),
  ).toHaveText("4 plays · 1 offense · 3 defense");
  await expect(
    nextShelfCard(shelf, "Chalk Starter Playbook").locator(".pb-book-units"),
  ).toHaveText("7 plays · 7 offense · 0 defense");
  await nextShelfAction(shelf, "Chalk Starter Playbook", "Rename…");
  const renameField = page
    .getByRole("dialog", { name: "Rename “Chalk Starter Playbook”" })
    .getByRole("textbox", { name: "Playbook name" });
  await renameField.fill("4-3 base defense");
  await expect(renameField).toHaveAttribute("aria-invalid", "true");
  await renameField.fill("Base Offense");
  await renameField.press("Enter");
  await expect(nextShelfCard(shelf, "Base Offense")).toHaveCount(1);

  await nextShelfAction(shelf, "4-3 Base Defense", "Duplicate");
  await expect(
    page
      .getByRole("main", { name: "Playbooks" })
      .getByRole("status")
      .filter({ hasText: "a copy of" }),
  ).toHaveText(
    "4-3 Base Defense copy — a copy of 4-3 Base Defense, on the shelf.",
  );
  await expect(
    nextShelfCard(shelf, "4-3 Base Defense copy").locator(".pb-book-units"),
  ).toHaveText("4 plays · 1 offense · 3 defense");

  // The open book is put away by opening the next one first.
  await nextShelfAction(shelf, "4-3 Base Defense", "Archive");
  const archived = shelf.getByRole("region", { name: "Archived playbooks" });
  await expect(
    archived.getByRole("button", { name: /Archived/ }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(nextShelfCard(shelf, "4-3 Base Defense")).toHaveCount(0);
  await expect(shelf.locator(".pb-book[data-open] .pb-card-name")).toHaveText(
    "4-3 Base Defense copy",
  );
  await archived.getByRole("button", { name: /Archived/ }).click();
  await archived
    .getByRole("button", { name: "Restore 4-3 Base Defense" })
    .click();
  await expect(
    shelf.getByRole("region", { name: "Archived playbooks" }),
  ).toHaveCount(0);

  await nextShelfAction(shelf, "Base Offense", "Delete…");
  const confirm = page.getByRole("alertdialog", {
    name: "Delete “Base Offense”?",
  });
  await expect(confirm).toContainText(
    "Its 7 plays go to the Trash, and its game plans and saved sets are removed with it.",
  );
  await confirm.getByRole("button", { name: "Keep it" }).click();
  await expect(confirm).toBeHidden();
  await nextShelfAction(shelf, "Base Offense", "Delete…");
  await confirm.getByRole("button", { name: "Delete playbook" }).click();
  await expect(nextShelfCard(shelf, "Base Offense")).toHaveCount(0);

  await nextPick(
    shelf.getByRole("group", { name: "Sort playbooks" }),
    "Sort",
    "Name",
  );
  await expect(nextShelfNames(shelf)).toHaveText([
    "4-3 Base Defense",
    "4-3 Base Defense copy",
  ]);

  // Chalk opened again keeps the shelf's sort and the saved front. The list
  // sorts before the choice is written, so closing the tab at once loses it.
  await expect.poll(() => storedShelfSort(page)).toBe("name");
  page = await reopenNext(page);
  shelf = await toNextShelf(page);
  await expect(
    shelf
      .getByRole("group", { name: "Sort playbooks" })
      .getByRole("button", { name: "Sort: Name" }),
  ).toBeVisible();
  await expect(nextShelfNames(shelf)).toHaveText([
    "4-3 Base Defense",
    "4-3 Base Defense copy",
  ]);
  await page.screenshot({
    path: testInfo.outputPath("playbook-library-shelf.png"),
    // "Edited 3 days ago" reads the clock; masked, a rerun draws the same.
    mask: [page.locator(".pb-book-when")],
    fullPage: true,
  });
});

/**
 * A defensive front built on the field and saved under Mine, then put on
 * the next Play in one pick, from the editor's Defenses browser. `name`
 * names the Play on the field.
 */
const saveAFront = async (
  page: Page,
  name: (text: string) => Promise<void>,
) => {
  let defenses = await openDefenses(page);
  await expect(defenses.getByRole("tab", { name: "Mine" })).toBeVisible();
  await defenses
    .getByRole("textbox", { name: "Search defenses" })
    .fill("4-3 Cover 3");
  await defenses.getByText("4-3 Cover 3", { exact: true }).click();
  await expect(defenses).toBeHidden();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await name("Base Cover 3");
  const defender = await page
    .locator("[data-scene-player]")
    .first()
    .boundingBox();
  if (!defender) throw new Error("No defender on the field.");
  const from = {
    x: defender.x + defender.width / 2,
    y: defender.y + defender.height / 2,
  };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 30, from.y + 20, { steps: 4 });
  await page.mouse.move(from.x + 60, from.y + 40, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press("Escape");
  defenses = await openDefenses(page);
  await defenses
    .getByRole("textbox", { name: "Save the defense on the field as" })
    .fill("Goal Line 6-2");
  await defenses.getByRole("button", { name: "Save", exact: true }).click();
  await expect(defenses.getByRole("tab", { name: "Mine" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const mine = defenses.locator(".browser-card");
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText("Goal Line 6-2");
  await expect(mine).toContainText("11 men");
  await page.keyboard.press("Escape");
};

/** Puts the saved front on the Play on the field, from Mine. */
const pickTheFront = async (page: Page) => {
  let defenses = await openDefenses(page);
  await defenses.getByRole("tab", { name: "Mine" }).click();
  await defenses
    .getByRole("button", { name: "Goal Line 6-2", exact: true })
    .click();
  await expect(defenses).toBeHidden();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  defenses = await openDefenses(page);
  await defenses.getByRole("tab", { name: "Mine" }).click();
  await expect(defenses.locator(".browser-card.on-field")).toContainText(
    "Goal Line 6-2",
  );
  await page.keyboard.press("Escape");
};

/**
 * Chalk opened again on this device, in a new tab: the fixture's page wipes
 * the device each time it loads, so a reload would start over.
 */
/** The open book's Plays, as their cards stand on its page. */
const shownIds = (page: Page): Promise<(string | null)[]> =>
  page
    .getByRole("main", { name: "Playbooks" })
    .locator(".pb-scroll [data-play-id]")
    .evaluateAll((cards) =>
      cards.map((card) => card.getAttribute("data-play-id")),
    );

/**
 * The install order stored on the device for the book that holds the cards
 * shown, read from IndexedDB, narrowed to those cards.
 */
const storedOrderOfShown = async (page: Page): Promise<string[]> => {
  const shown = await shownIds(page);
  return page.evaluate(
    (ids) =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () => reject(open.error ?? new Error("No database"));
        open.onsuccess = () => {
          const db = open.result;
          const read = db
            .transaction("playbooks", "readonly")
            .objectStore("playbooks")
            .getAll();
          read.onerror = () => {
            db.close();
            reject(read.error ?? new Error("No playbooks"));
          };
          read.onsuccess = () => {
            db.close();
            const books = read.result as { playOrder?: string[] }[];
            const book = books.find((entry) =>
              ids.every((id) => id && entry.playOrder?.includes(id)),
            );
            resolve((book?.playOrder ?? []).filter((id) => ids.includes(id)));
          };
        };
      }),
    shown,
  );
};

const storedShelfSort = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const opening = indexedDB.open("chalk-production-beta");
        opening.onerror = () => reject(opening.error!);
        opening.onsuccess = () => {
          const database = opening.result;
          const reading = database
            .transaction("preferences")
            .objectStore("preferences")
            .get("library.shelfSort.v1");
          reading.onerror = () => reject(reading.error!);
          reading.onsuccess = () => {
            database.close();
            resolve((reading.result as { value?: unknown } | undefined)?.value);
          };
        };
      }),
  );

const reopenNext = async (page: Page): Promise<Page> => {
  const context = page.context();
  const size = page.viewportSize();
  await page.close();
  const again = await context.newPage();
  if (size) await again.setViewportSize(size);
  await again.goto("/");
  await expect(again.getByRole("img", { name: /football play$/ })).toBeVisible({
    timeout: 30_000,
  });
  return again;
};

/**
 * The Playbooks page (W-000019), drawn from the Paper kit's
 * boards 07 at 1440×960 and 19 at 834×1194. The app menu's "Playbooks"
 * opens it from the editor, as the command palette's "Playbooks" does.
 * The cards sit on a virtual grid, a search with no match says so, and
 * deleting a Play from its card's menu asks first.
 */
const DATABASE = "chalk-production-beta";
const CI_RASTERIZATION_DELTA = 0.02;

/**
 * The starter book on a clean device, in the dark theme the boards draw.
 * The device is cleared once, so a reload keeps what a test wrote.
 */
const openNextPlaybooks = async (page: Page) => {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (localStorage.getItem("w19.cleared") !== "1") {
      localStorage.clear();
      indexedDB.deleteDatabase("chalk-production-beta");
      localStorage.setItem("w19.cleared", "1");
    }
    localStorage.setItem("chalk.theme", "dark");
  });
  return toNextPlaybooks(page);
};

/** The editor on "Stick — Thunder", then the app menu's "Playbooks". */
const toNextPlaybooks = async (page: Page, cards = 8) => {
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await choosePlaybooks(page);
  return nextPlaybooksShown(page, cards);
};

/** The page, once its cards and every card's diagram are drawn. */
const nextPlaybooksShown = async (page: Page, cards: number) => {
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  await expect(main.locator(".pb-card")).toHaveCount(cards);
  await expect(main.locator(".pb-card-thumb img")).toHaveCount(cards, {
    timeout: 15_000,
  });
  for (const image of await main.locator(".pb-card-thumb img").all()) {
    await expect
      .poll(() => image.evaluate((node: HTMLImageElement) => node.complete))
      .toBe(true);
  }
  return main;
};

/** Geist is not bundled, so a baseline pins a font both Linux machines have. */
const pinFonts = (page: Page) =>
  page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });

const nextCard = (main: Locator, name: string) =>
  main.locator(".pb-card").filter({
    has: main.page().getByText(name, { exact: true }),
  });

test.describe("Playbooks page", () => {
  test("matches board 07 at 1440×960, and a card opens its Play", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "A desktop baseline.");
    const main = await openNextPlaybooks(page);
    await expect(
      main.getByRole("heading", { name: "All Plays" }),
    ).toBeVisible();
    await expect(main.getByText("8 plays across 1 Playbook")).toBeVisible();
    await expect(main.locator(".pb-scroll")).toHaveAttribute(
      "data-columns",
      "3",
    );
    await expect(
      page.getByRole("navigation", { name: "Library" }),
    ).toBeVisible();

    await pinFonts(page);
    await page.evaluate(async () => document.fonts.ready);
    await expect(page).toHaveScreenshot("next-playbooks-desktop-1440x960.png", {
      animations: "disabled",
      caret: "hide",
      // "116 days ago" reads the clock; masked, a rerun draws the same.
      mask: [page.locator(".pb-card-when")],
      maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    });

    // A card opens its Play in the editor, on its own tab beside the last.
    const bar = page.getByRole("banner", { name: "Tab bar" });
    const tabs = bar.getByRole("navigation", { name: "Open Plays" });
    await expect(tabs.locator(".next-tab")).toHaveText(["Stick — Thunder"]);
    await nextCard(main, "Four Verticals")
      .getByRole("button", { name: /^Four Verticals/ })
      .click();
    await expect(
      page.getByRole("img", { name: "Four Verticals football play" }),
    ).toBeVisible();
    await expect(tabs.locator(".next-tab")).toHaveText([
      "Stick — Thunder",
      "Four Verticals",
    ]);
    await expect(tabs.locator('.next-tab[aria-current="page"]')).toHaveText(
      "Four Verticals",
    );

    // The command palette's "Playbooks" comes back to the grid.
    await page.keyboard.press("Control+k");
    await page.keyboard.type("Playbooks");
    await page.keyboard.press("Enter");
    await expect(main).toBeVisible();

    // The open Play's tab goes back to it.
    await tabs
      .getByRole("button", { name: "Four Verticals", exact: true })
      .click();
    await expect(
      page.getByRole("img", { name: "Four Verticals football play" }),
    ).toBeVisible();
  });

  test("scrolls a Playbook of 500 Plays on the virtual grid", async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    await openNextPlaybooks(page);

    // 500 more Plays in the starter book, written as the library lists them.
    await page.evaluate(async (database) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(database);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(new Error("No device database."));
      });
      const store = db
        .transaction("searchProjections", "readwrite")
        .objectStore("searchProjections");
      const all = await new Promise<Record<string, unknown>[]>(
        (resolve, reject) => {
          const read = store.getAll();
          read.onsuccess = () =>
            resolve(read.result as Record<string, unknown>[]);
          read.onerror = () => reject(new Error("No projections."));
        },
      );
      const model = all.find(({ name }) => name === "Four Verticals");
      if (!model) throw new Error("No Four Verticals to copy.");
      for (let index = 1; index <= 500; index += 1) {
        const number = String(index).padStart(3, "0");
        store.put({
          ...model,
          playId: `bulk-${number}`,
          name: `Bulk ${number}`,
          // Older than the starter book, so Recent lists them after it.
          updatedAtMs: index,
        });
      }
      await new Promise<void>((resolve, reject) => {
        store.transaction.oncomplete = () => resolve();
        store.transaction.onerror = () => reject(new Error("Not written."));
      });
      db.close();
    }, DATABASE);
    // `?page=playbooks` opens the app straight on Playbooks.
    await page.goto("/?page=playbooks");

    const main = page.getByRole("main", { name: "Playbooks" });
    const scroller = main.locator(".pb-scroll");
    await expect(scroller).toHaveAttribute("data-count", "508", {
      timeout: 30_000,
    });
    await expect(main.getByText("508 plays across 1 Playbook")).toBeVisible();
    await expect(nextCard(main, "Cover 3 — Fire Zone")).toBeVisible();

    await scroller.evaluate((node) => {
      node.scrollTop = node.scrollHeight;
    });
    // Recent lists the oldest last.
    const last = nextCard(main, "Bulk 001");
    await expect(last).toBeVisible();
    await expect(nextCard(main, "Cover 3 — Fire Zone")).toHaveCount(0);
    const inPage = await main.locator(".pb-card").count();
    expect(inPage).toBeGreaterThan(0);
    expect(inPage).toBeLessThan(100);

    await page.screenshot({
      path: testInfo.outputPath("next-playbooks-500-plays-end.png"),
      mask: [page.locator(".pb-card-when")],
    });
  });

  test("says when a search matches no Play, and clears it", async ({
    page,
  }, testInfo) => {
    const main = await openNextPlaybooks(page);
    await main.getByRole("searchbox", { name: "Search plays" }).fill("zzqx");
    const none = main.getByRole("status").filter({ hasText: "No Plays match" });
    await expect(none).toBeVisible();
    await expect(none).toContainText('Nothing in All Plays matches "zzqx".');
    await expect(main.locator(".pb-card")).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath("next-playbooks-no-match.png"),
    });

    await none
      .getByRole("button", { name: "Clear search and filters" })
      .click();
    await expect(main.locator(".pb-card")).toHaveCount(8);
    await expect(
      main.getByRole("searchbox", { name: "Search plays" }),
    ).toHaveValue("");
  });

  test("asks before a card's menu deletes its Play", async ({
    page,
  }, testInfo) => {
    const main = await openNextPlaybooks(page);
    const card = nextCard(main, "Four Verticals");
    await card
      .getByRole("button", { name: "Actions for Four Verticals" })
      .click();
    await page.getByRole("menuitem", { name: "Delete…" }).click();
    const confirm = page.getByRole("alertdialog", {
      name: 'Delete "Four Verticals"?',
    });
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText(
      "It goes to the Trash. Undo brings it back.",
    );
    await page.screenshot({
      path: testInfo.outputPath("next-playbooks-delete-asks.png"),
      mask: [page.locator(".pb-card-when")],
    });
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect(confirm).toBeHidden();
    await expect(card).toHaveCount(1);
    await expect(main.locator(".pb-card")).toHaveCount(8);

    // Confirmed, the Play goes.
    await card
      .getByRole("button", { name: "Actions for Four Verticals" })
      .click();
    await page.getByRole("menuitem", { name: "Delete…" }).click();
    await confirm.getByRole("button", { name: "Delete play" }).click();
    await expect(card).toHaveCount(0);
    await expect(main.locator(".pb-card")).toHaveCount(7);
  });

  test.describe("on an iPad upright", () => {
    test.use({
      viewport: { width: 834, height: 1194 },
      hasTouch: true,
      isMobile: true,
    });

    test("matches board 19 at 834×1194, with the library in a drawer", async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "A Chromium baseline.");
      const main = await openNextPlaybooks(page);
      await expect(main.locator(".pb-scroll")).toHaveAttribute(
        "data-columns",
        "2",
      );
      await expect(
        page.getByRole("navigation", { name: "Library" }),
      ).toHaveCount(0);

      await pinFonts(page);
      await page.evaluate(async () => document.fonts.ready);
      await expect(page).toHaveScreenshot("next-playbooks-ipad-834x1194.png", {
        animations: "disabled",
        caret: "hide",
        mask: [page.locator(".pb-card-when")],
        maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
      });

      // The library list slides in, and a book narrows the page to it.
      await main.getByRole("button", { name: "Library" }).tap();
      const drawer = page.getByRole("dialog", { name: "Library" });
      await drawer
        .getByRole("button", { name: /^Chalk Starter Playbook/ })
        .tap();
      await expect(
        main.getByRole("heading", { name: "Chalk Starter Playbook" }),
      ).toBeVisible();
    });
  });
});
