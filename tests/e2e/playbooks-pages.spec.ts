import type { Locator, Page } from "@playwright/test";

import type { TestInfo } from "@playwright/test";

import {
  chooseWorkspaceView,
  expect,
  openSeededEditor,
  shellUnderTest,
  test,
} from "./fixtures";
import {
  chooseInLibrary,
  nextPick,
  nextTitle,
  toNextShelf,
  toPlaybooks,
} from "./next-library";

/**
 * The Playbooks destination's three pages (ADR 0060): the open book with its
 * Plays as cards or a list, the book of sets and calls with the filters that
 * narrow it, and every Play with a chip per axis and a picker behind each.
 * Each test ends with a screenshot of the page it left the Coach on.
 */

const openPlaybooks = async (page: Page) => {
  await openSeededEditor(page);
  await page
    .getByRole("navigation", { name: "Workspace views" })
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  const pages = page.getByRole("navigation", { name: "Playbooks pages" });
  await expect(pages).toBeVisible();
  return pages;
};

test("opens on the book, which lists its plays as cards or a list", async ({
  page,
}, testInfo) => {
  if (shellUnderTest === "next") {
    await bookInNewShell(page, testInfo);
    return;
  }
  const pages = await openPlaybooks(page);
  for (const name of ["Playbooks", "Formations", "Plays"]) {
    await expect(
      pages.getByRole("button", { name, exact: true }),
    ).toBeVisible();
  }
  await expect(
    pages.getByRole("button", { name: "Playbooks", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  // The open book's bar: its name, a way back to the shelf, its two pages.
  const book = page.getByRole("navigation", { name: "Book pages" });
  await expect(book.getByRole("button", { name: "Plays" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".book-title strong")).toHaveText(
    "Chalk Starter Playbook",
  );

  // Cards on a desk, and a list when asked for.
  const scroller = page.locator(".playbook-scroll");
  await expect(scroller).toHaveAttribute("data-layout", "grid");
  const layout = page.getByRole("group", { name: "Layout" });
  await layout.getByRole("button", { name: "List" }).click();
  await expect(scroller).toHaveAttribute("data-layout", "list");
  await expect(scroller).toHaveAttribute("data-grid-columns", "1");
  await expect(page.locator(".playbook-row").first()).toBeVisible();

  // The choice survives leaving and coming back.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("textbox", { name: "Play name" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Workspace views" })
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  await expect(page.locator(".playbook-scroll")).toHaveAttribute(
    "data-layout",
    "list",
  );

  // Back out to the shelf, where the open book is the one that opens.
  await page
    .getByRole("button", { name: /Playbooks$/ })
    .last()
    .click();
  const shelf = page.getByRole("region", { name: "Playbooks" });
  await expect(shelf.locator(".shelf-card.open")).toHaveCount(1);
  await expect(shelf.locator(".shelf-card.open strong")).toHaveText(
    "Chalk Starter Playbook",
  );
  await shelf.getByRole("button", { name: "Open" }).click();
  await expect(page.locator(".book-title strong")).toHaveText(
    "Chalk Starter Playbook",
  );
  await page.screenshot({
    path: testInfo.outputPath("playbooks-book-list.png"),
    fullPage: true,
  });
});

test("filters the book's plays by formation and personnel from a picker", async ({
  page,
}, testInfo) => {
  if (shellUnderTest === "next") {
    await filtersInNewShell(page, testInfo);
    return;
  }
  await openPlaybooks(page);
  const filters = page.getByRole("group", { name: "Filter plays" });
  // The count reads the book once it has loaded, not the empty one before.
  await expect(page.locator("[data-play-id]").nth(1)).toBeVisible();
  const count = page.locator(".playbook-count");
  const total = Number((await count.textContent())?.match(/\d+/)?.[0]);
  expect(total).toBeGreaterThan(1);

  // Formation opens its choices with how many plays stand in each.
  await filters.getByRole("button", { name: "Formation" }).click();
  const picker = page.getByRole("dialog", { name: "Filter formation" });
  await expect(picker).toBeVisible();
  const options = picker.getByRole("option");
  await expect(options.first()).toHaveText("All");
  await expect(options).not.toHaveCount(1);
  const gun = picker.getByRole("option", { name: /^Gun/ });
  await expect(gun).toBeVisible();
  const inGun = Number((await gun.textContent())?.match(/\d+$/)?.[0]);
  await gun.click();
  await expect(picker).toBeHidden();
  await expect(
    filters.getByRole("button", { name: "Formation: Gun" }),
  ).toBeVisible();
  await expect(count).toHaveText(`${inGun} of ${total} plays`);

  // Personnel says what a label puts on the field.
  await filters.getByRole("button", { name: "Personnel" }).click();
  const personnel = page.getByRole("dialog", { name: "Filter personnel" });
  await expect(personnel.getByRole("option", { name: /^11/ })).toContainText(
    "1 RB, 1 TE, 3 WR",
  );
  await personnel.getByRole("option", { name: /^11/ }).click();
  await expect(
    filters.getByRole("button", { name: "Personnel: 11" }),
  ).toBeVisible();

  // Clear opens the whole book back up.
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(count).toHaveText(`${total} plays`);
  await expect(
    filters.getByRole("button", { name: "Formation" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("playbooks-book-filters.png"),
    fullPage: true,
  });
});

test("lists sets and calls on the Formations page and finds the plays in a set", async ({
  page,
}, testInfo) => {
  if (shellUnderTest === "next") {
    await formationsInNewShell(page, testInfo);
    return;
  }
  const pages = await openPlaybooks(page);
  await pages.getByRole("button", { name: "Formations", exact: true }).click();
  const formations = page.getByRole("region", { name: "Formations" });
  await expect(formations).toBeVisible();
  const filters = formations.getByRole("group", {
    name: "Filter formations",
  });

  // Both sides of the ball are on the page, grouped by what they are called from.
  await expect(
    formations.locator(".browser-group-head", { hasText: /^Gun/ }),
  ).toBeVisible();
  await expect(
    formations.locator(".browser-group-head", { hasText: "4-3 front" }),
  ).toBeVisible();
  const offenseCards = formations.locator(".formation-card[data-unit=offense]");
  const defenseCards = formations.locator(".formation-card[data-unit=defense]");
  await expect(offenseCards).toHaveCount(20);
  expect(await defenseCards.count()).toBeGreaterThan(5);

  // Under Defense the axes are the front and the coverage; Package steps aside.
  await filters.getByRole("button", { name: "Defense" }).click();
  await expect(offenseCards).toHaveCount(0);
  await expect(filters.getByRole("button", { name: "Front" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "Coverage" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "Package" })).toHaveCount(0);
  await filters.getByRole("button", { name: "Coverage" }).click();
  await page
    .getByRole("dialog", { name: "Filter coverage" })
    .getByRole("option", { name: /^Cover 3/ })
    .click();
  for (const card of await defenseCards.all()) {
    await expect(card.locator(".browser-chip")).toContainText("Cover 3");
  }

  // Under Offense: Formation, Set, Personnel and Package, each counted.
  await filters.getByRole("button", { name: "Offense" }).click();
  await expect(defenseCards).toHaveCount(0);
  await filters.getByRole("button", { name: "Package" }).click();
  const packages = page.getByRole("dialog", { name: "Filter package" });
  await expect(packages.getByRole("option", { name: /^3 WR/ })).toBeVisible();
  await packages.getByRole("option", { name: /^2 TE/ }).click();
  for (const card of await offenseCards.all()) {
    await expect(card.locator(".browser-chip")).toContainText("· 2 TE ·");
  }
  await formations.getByRole("button", { name: "Clear" }).click();
  await page.screenshot({
    path: testInfo.outputPath("formations-page.png"),
    fullPage: true,
  });

  // A set's card leads to the plays that stand in it.
  const seeded = formations.locator(".formation-card", {
    hasText: /\d+ plays?$/,
  });
  await expect(seeded.first()).toBeVisible();
  const setName = await seeded.first().locator(".browser-name").textContent();
  await seeded.first().locator(".browser-name").click();
  await expect(
    pages.getByRole("button", { name: "Plays", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const pinned = page.getByRole("button", { name: `Set: ${setName}. Remove` });
  await expect(pinned).toBeVisible();
  await expect(page.locator("[data-play-id]").first()).toBeVisible();
  await expect(
    page.locator(".playbook-card-type").filter({ hasNotText: setName! }),
  ).toHaveCount(0);
  expect(await page.locator(".playbook-card-type").count()).toBeGreaterThan(0);
  await page.screenshot({
    path: testInfo.outputPath("plays-from-a-set.png"),
    fullPage: true,
  });
});

test("the Plays page carries every axis and an Advanced row", async ({
  page,
}, testInfo) => {
  if (shellUnderTest === "next") {
    await axesInNewShell(page, testInfo);
    return;
  }
  const pages = await openPlaybooks(page);
  await pages.getByRole("button", { name: "Plays", exact: true }).click();
  const filters = page.getByRole("group", { name: "Filter plays" });
  for (const name of ["Type", "Playbook", "Formation", "Set", "Personnel"]) {
    await expect(filters.getByRole("button", { name })).toBeVisible();
  }
  await expect(page.getByRole("group", { name: "More filters" })).toHaveCount(
    0,
  );
  await filters.getByRole("button", { name: "Advanced" }).click();
  const more = page.getByRole("group", { name: "More filters" });
  for (const name of ["Concept", "Tag", "Motion"]) {
    await expect(more.getByRole("button", { name })).toBeVisible();
  }

  // The picker filters its own choices by a typed line.
  await filters.getByRole("button", { name: "Set" }).click();
  const picker = page.getByRole("dialog", { name: "Filter set" });
  const search = picker.getByRole("searchbox", { name: "Filter set" });
  if (await search.isVisible()) {
    await search.fill("trips");
    await expect(picker.getByRole("option")).toHaveCount(1);
  }
  await picker.getByRole("option", { name: /Trips/ }).click();
  await expect(
    filters.getByRole("button", { name: "Set: Trips" }),
  ).toBeVisible();
  const count = page.locator(".playbook-count");
  await expect(count).toHaveText(/\d+ of \d+ plays/);

  // Motion narrows to the plays that carry a motion line.
  await more.getByRole("button", { name: "Motion" }).click();
  await page
    .getByRole("dialog", { name: "Filter motion" })
    .getByRole("option", { name: /With motion/ })
    .click();
  await expect(
    more.getByRole("button", { name: "Motion: With motion" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("plays-page-filters.png"),
    fullPage: true,
  });
});

test("starts a play in a set from the Formations page, and the shelf reopens the book", async ({
  page,
}, testInfo) => {
  if (shellUnderTest === "next") {
    await startInNewShell(page, testInfo);
    return;
  }
  const pages = await openPlaybooks(page);

  // The shelf's Open on the open book just opens it again.
  await page
    .getByRole("button", { name: /Playbooks$/ })
    .last()
    .click();
  await page
    .getByRole("region", { name: "Playbooks" })
    .getByRole("button", { name: "Open Chalk Starter Playbook" })
    .click();
  await expect(page.locator(".book-title strong")).toHaveText(
    "Chalk Starter Playbook",
  );

  // The plus beside a set is a blank play of the open book in that set.
  await pages.getByRole("button", { name: "Formations", exact: true }).click();
  const formations = page.getByRole("region", { name: "Formations" });
  await formations
    .getByRole("button", { name: "Start a play in Gun Bunch Right" })
    .click();
  await expect(page.getByRole("textbox", { name: "Play name" })).toHaveValue(
    "Untitled play",
  );
  await expect(page.getByRole("status")).toContainText("Gun Bunch Right");
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  // It is a play of the book now, in that set. The destination comes back
  // where it was left, on Formations, so the book is one press away.
  await page
    .getByRole("navigation", { name: "Workspace views" })
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Playbooks pages" })
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Search plays" }).fill("Untitled");
  const card = page.locator("[data-play-id]").first();
  await expect(card).toBeVisible();
  await expect(card.locator(".playbook-card-type")).toContainText(
    "Gun Bunch Right",
  );
  await page.screenshot({
    path: testInfo.outputPath("play-started-in-a-set.png"),
    fullPage: true,
  });
});

test("draws the play art as a field with its zones", async ({
  page,
}, testInfo) => {
  let image: Locator;
  if (shellUnderTest === "next") {
    // The new shell's Playbooks draws each Play's art on its card.
    await openSeededEditor(page);
    const main = await toPlaybooks(page);
    image = main
      .locator(".pb-card", { hasText: "Cover 3 — Fire Zone" })
      .locator(".pb-card-thumb img");
  } else {
    await openPlaybooks(page);
    image = page
      .locator("[data-play-id]", { hasText: "Cover 3 — Fire Zone" })
      .locator(".playbook-thumb img");
  }
  await expect(image).toBeVisible();
  const src = await image.getAttribute("src");
  expect(src).toBeTruthy();
  const svg = await page.evaluate(
    async (url) => (await fetch(url)).text(),
    src!,
  );
  // Turf, yard lines, and one tinted ellipse per zone drop.
  expect(svg).toContain('fill="#0c1117"');
  expect((svg.match(/<line /g) ?? []).length).toBeGreaterThan(4);
  expect((svg.match(/<ellipse /g) ?? []).length).toBeGreaterThanOrEqual(3);
  expect(svg).toContain("#1D3FD8");
  await page.screenshot({
    path: testInfo.outputPath("play-art.png"),
    fullPage: true,
  });
});

/**
 * The Playbooks screens W-000021 adds to the new shell, each held to its
 * board in the Paper kit: the Concepts page (57), the Formations page (58),
 * the list (59), three Plays picked with "Move to" open (60), the first
 * load before the shelf is read (61), and two Plays picked on an iPhone
 * (62). Three Plays move to another Playbook in one step, and one undo
 * puts all three back.
 */
const DATABASE = "chalk-production-beta";
const CI_RASTERIZATION_DELTA = 0.02;

/**
 * The starter book on a clean device, in the dark theme the boards draw.
 * The device is cleared once, so a reload keeps what a test wrote. With
 * `holdShelf`, the read of every Play waits until the test lets it go, so
 * the first load stays on screen.
 */
const cleanDevice = async (page: Page, holdShelf = false) => {
  await page.addInitScript(
    ({ database, hold }) => {
      if (window !== window.top) return;
      if (localStorage.getItem("w21.cleared") !== "1") {
        localStorage.clear();
        indexedDB.deleteDatabase(database);
        localStorage.setItem("w21.cleared", "1");
      }
      localStorage.setItem("chalk.theme", "dark");
      if (!hold) return;
      // Every Play is read from the search projections, all at once; the
      // answer waits in a queue until the test calls `releaseShelf`.
      const held: (() => void)[] = [];
      let holding = true;
      const scope = window as unknown as { releaseShelf: () => void };
      scope.releaseShelf = () => {
        holding = false;
        for (const answer of held.splice(0)) answer();
      };
      const store = IDBObjectStore.prototype;
      const getAll = Reflect.get(store, "getAll") as (
        this: IDBObjectStore,
        ...args: Parameters<IDBObjectStore["getAll"]>
      ) => IDBRequest<unknown[]>;
      store.getAll = function (
        this: IDBObjectStore,
        ...args: Parameters<IDBObjectStore["getAll"]>
      ) {
        const request = getAll.apply(this, args);
        if (!holding || this.name !== "searchProjections") return request;
        let handler: IDBRequest["onsuccess"] = null;
        Object.defineProperty(request, "onsuccess", {
          configurable: true,
          get: () => handler,
          set: (next: IDBRequest["onsuccess"]) => {
            handler = next;
          },
        });
        request.addEventListener("success", (event) => {
          const answer = () => {
            handler?.call(request, event);
          };
          if (holding) held.push(answer);
          else answer();
        });
        return request;
      };
    },
    { database: DATABASE, hold: holdShelf },
  );
};

/** Geist is not bundled, so a baseline pins a font both Linux machines have. */
const pinFonts = async (page: Page) => {
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
};

/** Every card's diagram drawn, so a baseline never catches one half done. */
const thumbnailsDrawn = async (main: Locator) => {
  const cards = await main.locator(".pb-card-thumb").count();
  await expect(main.locator(".pb-card-thumb img")).toHaveCount(cards, {
    timeout: 15_000,
  });
  for (const image of await main.locator(".pb-card-thumb img").all()) {
    await expect
      .poll(() => image.evaluate((node: HTMLImageElement) => node.complete))
      .toBe(true);
  }
};

/** `?page=playbooks` opens the new shell on Playbooks, with every card drawn. */
const openNextPlaybooks = async (page: Page, cards = 8) => {
  await page.goto("/?shell=next&seed=starter&page=playbooks");
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible({ timeout: 30_000 });
  await expect(main.locator(".pb-scroll")).toHaveAttribute(
    "data-count",
    String(cards),
  );
  await thumbnailsDrawn(main);
  return main;
};

const libraryNav = (page: Page) =>
  page.getByRole("navigation", { name: "Library" });

/** A row of the library list, by its name. */
const libraryRow = (page: Page, name: string) =>
  libraryNav(page)
    .locator(".pb-library-row")
    .filter({
      has: page.getByText(name, { exact: true }),
    });

const countOf = (page: Page, name: string) =>
  libraryRow(page, name).locator(".pb-library-count");

const shot = (page: Page, name: string) =>
  expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    caret: "hide",
    // "116 days ago" reads the clock; masked, a rerun draws the same.
    mask: [page.locator(".pb-card-when")],
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });

const nextCard = (main: Locator, name: string) =>
  main.locator(".pb-card").filter({
    has: main.page().getByText(name, { exact: true }),
  });

/** A second book on the device, "Red Zone", with no Plays, written as the shelf keeps one. */
const addRedZone = (page: Page) =>
  page.evaluate(async (database) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(database);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(new Error("No device database."));
    });
    const store = db
      .transaction("playbooks", "readwrite")
      .objectStore("playbooks");
    const books = await new Promise<Record<string, unknown>[]>(
      (resolve, reject) => {
        const read = store.getAll();
        read.onsuccess = () =>
          resolve(read.result as Record<string, unknown>[]);
        read.onerror = () => reject(new Error("No books."));
      },
    );
    const starter = books[0];
    if (!starter) throw new Error("No starter book to copy.");
    store.put({
      ...starter,
      id: "playbook_red_zone",
      name: "Red Zone",
      playOrder: [],
    });
    await new Promise<void>((resolve, reject) => {
      store.transaction.oncomplete = () => resolve();
      store.transaction.onerror = () => reject(new Error("Not written."));
    });
    db.close();
  }, DATABASE);

test.describe("Playbooks pages in the new shell", () => {
  // Playwright reads the fixtures from a destructured first argument.
  test.beforeEach(({ browserName }, testInfo) => {
    void browserName;
    test.skip(testInfo.project.name !== "chromium", "Chromium baselines.");
    test.setTimeout(90_000);
  });

  test("matches board 57: the Concepts page, and a Concept opens its Plays", async ({
    page,
  }, testInfo) => {
    await cleanDevice(page);
    const main = await openNextPlaybooks(page);
    await libraryRow(page, "Concepts").click();
    await expect(main.getByRole("heading", { name: "Concepts" })).toBeVisible();
    await expect(main.getByText("1 concept across 1 Playbook")).toBeVisible();
    await expect(countOf(page, "Concepts")).toHaveText("1");
    const stick = nextCard(main, "Stick — Thunder");
    await expect(stick).toHaveCount(1);
    const plays = await stick.locator(".pb-card-meta span").first().innerText();
    await thumbnailsDrawn(main);
    await pinFonts(page);
    await shot(page, "playbooks-concepts-desktop-1440x960.png");

    // A Concept opens All Plays narrowed to it, under its own name.
    await stick.getByRole("button").click();
    await expect(
      main.getByRole("heading", { name: "Stick — Thunder" }),
    ).toBeVisible();
    await expect(main.getByText(`Concept, ${plays}`)).toBeVisible();
    await expect(main.locator(".pb-scroll")).toHaveAttribute(
      "data-count",
      plays.split(" ")[0] ?? "",
    );
    await expect(libraryRow(page, "Concepts")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.screenshot({
      path: testInfo.outputPath("playbooks-concept-plays.png"),
      mask: [page.locator(".pb-card-when")],
    });
  });

  test("matches board 58: the Formations page, most used first", async ({
    page,
  }, testInfo) => {
    await cleanDevice(page);
    const main = await openNextPlaybooks(page);
    await libraryRow(page, "Formations").click();
    await expect(
      main.getByRole("heading", { name: "Formations" }),
    ).toBeVisible();
    // Every set is on the page; the defense's calls follow them.
    await expect(main.locator(".pb-card[data-unit=offense]")).toHaveCount(20);
    const first = main.locator(".pb-card").first();
    const name = await first.locator(".pb-card-name").innerText();
    const plays = await first.locator(".pb-card-meta span").last().innerText();
    expect(Number(plays.split(" ")[0])).toBeGreaterThan(0);
    await pinFonts(page);
    await shot(page, "playbooks-formations-desktop-1440x960.png");

    // A set opens All Plays narrowed to the Plays standing in it.
    await first.locator(".pb-card-open").click();
    await expect(main.getByRole("heading", { name })).toBeVisible();
    await expect(main.getByText(`Formation, ${plays}`)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("playbooks-formation-plays.png"),
      mask: [page.locator(".pb-card-when")],
    });
  });

  test("matches board 59: the list, with each Play's Playbook", async ({
    page,
  }) => {
    await cleanDevice(page);
    const main = await openNextPlaybooks(page);
    await main
      .getByRole("radiogroup", { name: "Layout" })
      .getByRole("radio", { name: "List" })
      .click();
    const scroller = main.locator(".pb-scroll");
    await expect(scroller).toHaveAttribute("data-grid", "list");
    await expect(scroller).toHaveAttribute("data-columns", "1");
    await expect(
      nextCard(main, "Four Verticals").locator(".pb-card-book"),
    ).toHaveText("Chalk Starter Playbook");
    await thumbnailsDrawn(main);
    await pinFonts(page);
    await shot(page, "playbooks-list-desktop-1440x960.png");

    // A ⌘-click picks a row instead of opening it, and Escape stops picking
    // without leaving Playbooks.
    await nextCard(main, "Four Verticals")
      .getByRole("button", { name: /^Four Verticals/ })
      .click({ modifiers: ["ControlOrMeta"] });
    const capsule = page.getByRole("toolbar", { name: "Selected plays" });
    await expect(capsule).toContainText("1 selected");
    await page.keyboard.press("Escape");
    await expect(capsule).toBeHidden();
    await expect(main).toBeVisible();
    await expect(main.locator('.pb-card[data-picked="true"]')).toHaveCount(0);
  });

  test("matches board 60: three Plays move in one step, and one undo puts them back", async ({
    page,
  }, testInfo) => {
    await cleanDevice(page);
    await openNextPlaybooks(page);
    await addRedZone(page);
    await page.reload();
    const main = page.getByRole("main", { name: "Playbooks" });
    await expect(countOf(page, "Red Zone")).toHaveText("0", {
      timeout: 30_000,
    });
    await expect(countOf(page, "Chalk Starter Playbook")).toHaveText("8");
    await thumbnailsDrawn(main);

    // The ring at a card's corner picks it; then a press on a card picks it.
    const first = "Four Verticals";
    const picks = [first, "Outside Zone — Pull", "Cover 3 — Fire Zone"];
    await nextCard(main, first).hover();
    await nextCard(main, first)
      .getByRole("button", { name: `Select ${first}` })
      .click();
    for (const name of picks.slice(1)) {
      await nextCard(main, name)
        .getByRole("button", { name: new RegExp(`^${name}`) })
        .click();
    }
    const capsule = page.getByRole("toolbar", { name: "Selected plays" });
    await expect(capsule).toContainText("3 selected");
    await expect(main.locator('.pb-card[data-picked="true"]')).toHaveCount(3);
    // Nothing opened: the editor's Play is still the one in the tab bar.
    await expect(main).toBeVisible();

    await capsule.getByRole("button", { name: "Move to" }).click();
    const menu = page.getByRole("menu", { name: "Move to" });
    await expect(menu.getByRole("menuitem")).toHaveCount(2);
    await page.mouse.move(0, 0);
    await pinFonts(page);
    await shot(page, "playbooks-multiselect-desktop-1440x960.png");

    // One step moves all three.
    await menu.getByRole("menuitem", { name: /^Red Zone/ }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "moved" }),
    ).toHaveText("3 plays moved to Red Zone", { timeout: 20_000 });
    await expect(countOf(page, "Red Zone")).toHaveText("3");
    await expect(countOf(page, "Chalk Starter Playbook")).toHaveText("5");
    await expect(countOf(page, "All Plays")).toHaveText("8");
    await expect(capsule).toBeHidden();
    await libraryRow(page, "Red Zone").click();
    await expect(main.locator(".pb-scroll")).toHaveAttribute("data-count", "3");
    for (const name of picks) await expect(nextCard(main, name)).toHaveCount(1);
    await page.screenshot({
      path: testInfo.outputPath("playbooks-moved-to-red-zone.png"),
      mask: [page.locator(".pb-card-when")],
    });

    // One undo puts every one back.
    await page.keyboard.press("ControlOrMeta+z");
    await expect(countOf(page, "Red Zone")).toHaveText("0");
    await expect(countOf(page, "Chalk Starter Playbook")).toHaveText("8");
    await expect(countOf(page, "All Plays")).toHaveText("8");
    await expect(main.locator(".pb-scroll")).toHaveAttribute("data-count", "0");
    await libraryRow(page, "Chalk Starter Playbook").click();
    await expect(main.locator(".pb-scroll")).toHaveAttribute("data-count", "8");
    for (const name of picks) await expect(nextCard(main, name)).toHaveCount(1);
    await page.screenshot({
      path: testInfo.outputPath("playbooks-move-undone.png"),
      mask: [page.locator(".pb-card-when")],
    });
  });

  test("matches board 61: the first load, before the shelf is read", async ({
    page,
  }) => {
    await cleanDevice(page, true);
    await page.goto("/?shell=next&seed=starter&page=playbooks");
    const main = page.getByRole("main", { name: "Playbooks" });
    await expect(main).toBeVisible({ timeout: 30_000 });
    await expect(main.locator('.pb-scroll[data-loading="true"]')).toBeVisible();
    await expect(main.locator(".pb-bone-card")).toHaveCount(9);
    await expect(main.getByText("Reading the library")).toBeAttached();
    await pinFonts(page);
    await shot(page, "playbooks-loading-desktop-1440x960.png");

    // Once the shelf is read, the cards take the bones' place.
    await page.evaluate(() =>
      (window as unknown as { releaseShelf: () => void }).releaseShelf(),
    );
    await expect(main.locator(".pb-scroll")).toHaveAttribute("data-count", "8");
    await expect(main.locator(".pb-bone-card")).toHaveCount(0);
  });

  test.describe("on an iPhone", () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });

    test("matches board 62: two Plays picked, the capsule over the home indicator", async ({
      page,
    }) => {
      await cleanDevice(page);
      const main = await openNextPlaybooks(page);
      // A card's menu starts picking; then a tap on a card picks it.
      const first = main.locator(".pb-card").first();
      const name = await first.locator(".pb-card-name").innerText();
      await first.getByRole("button", { name: `Actions for ${name}` }).tap();
      await page.getByRole("menuitem", { name: "Select" }).tap();
      await main.locator(".pb-card").nth(1).locator(".pb-card-open").tap();
      const capsule = page.getByRole("toolbar", { name: "Selected plays" });
      await expect(capsule).toContainText("2 selected");
      for (const target of await capsule.getByRole("button").all()) {
        expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      await expect(main.locator('.pb-card[data-picked="true"]')).toHaveCount(2);
      await main.locator(".pb-scroll").evaluate((node) => node.scrollTo(0, 0));
      await thumbnailsDrawn(main);
      await pinFonts(page);
      await shot(page, "playbooks-multiselect-phone-390x844.png");
    });
  });
});

/*
 * The same pages in the new shell. Its library list holds All
 * Plays, Concepts, Formations and each book; its "Playbooks" heading opens
 * the shelf. A filter is a chip whose list counts each choice.
 */

const nextPage = (page: Page) => page.getByRole("main", { name: "Playbooks" });

/** The starter book's own page in the new shell. */
const nextBook = async (page: Page) => {
  await openSeededEditor(page);
  const main = await toPlaybooks(page);
  await chooseInLibrary(page, /^Chalk Starter Playbook/);
  await expect(nextTitle(page)).toHaveText("Chalk Starter Playbook");
  return main;
};

async function bookInNewShell(page: Page, testInfo: TestInfo) {
  await openSeededEditor(page);
  const main = await toPlaybooks(page);
  const library = page.getByRole("navigation", { name: "Library" });
  for (const name of [/^All Plays/, /^Concepts/, /^Formations/]) {
    await expect(library.getByRole("button", { name })).toBeVisible();
  }
  await expect(
    library.getByRole("button", { name: /^All Plays/ }),
  ).toHaveAttribute("aria-current", "page");

  // The book's own page: its name, and a way to the shelf.
  await chooseInLibrary(page, /^Chalk Starter Playbook/);
  await expect(nextTitle(page)).toHaveText("Chalk Starter Playbook");
  await expect(
    library.getByRole("button", { name: "Playbooks on this device" }),
  ).toBeVisible();

  // Cards on a desk, and a list when asked for.
  const scroller = main.locator(".pb-scroll");
  await expect(scroller).toHaveAttribute("data-grid", "grid");
  await main
    .getByRole("radiogroup", { name: "Layout" })
    .getByRole("radio", { name: "List" })
    .click();
  await expect(scroller).toHaveAttribute("data-grid", "list");
  await expect(scroller).toHaveAttribute("data-columns", "1");
  await expect(main.locator(".pb-card").first()).toBeVisible();

  // The choice survives leaving and coming back.
  await chooseWorkspaceView(page, "Editor");
  await expect(main).toHaveCount(0);
  await toPlaybooks(page);
  await expect(main.locator(".pb-scroll")).toHaveAttribute("data-grid", "list");

  // Out to the shelf, where the open book is the one that opens.
  const shelf = await toNextShelf(page);
  await expect(shelf.locator(".pb-book[data-open]")).toHaveCount(1);
  await expect(shelf.locator(".pb-book[data-open] .pb-card-name")).toHaveText(
    "Chalk Starter Playbook",
  );
  await shelf.getByRole("button", { name: "Open" }).click();
  await expect(nextTitle(page)).toHaveText("Chalk Starter Playbook");
  await page.screenshot({
    path: testInfo.outputPath("playbooks-book-list.png"),
    fullPage: true,
  });
}

async function filtersInNewShell(page: Page, testInfo: TestInfo) {
  const main = await nextBook(page);
  const filters = main.getByRole("group", { name: "Filter plays" });
  const scroller = main.locator(".pb-scroll");
  await expect(main.locator("[data-play-id]").nth(1)).toBeVisible();
  const total = Number(await scroller.getAttribute("data-count"));
  expect(total).toBeGreaterThan(1);
  const count = main.locator(".pb-count");

  // Formation opens its choices with how many plays stand in each.
  await filters.getByRole("button", { name: "Formation" }).click();
  const picker = page.getByRole("dialog", { name: "Filter formation" });
  await expect(picker).toBeVisible();
  const options = picker.getByRole("option");
  await expect(options.first()).toHaveText("Any");
  await expect(options).not.toHaveCount(1);
  const gun = picker.getByRole("option", { name: /^Gun/ });
  await expect(gun).toBeVisible();
  const inGun = Number((await gun.textContent())?.match(/\d+$/)?.[0]);
  await gun.click();
  await expect(picker).toBeHidden();
  await expect(
    filters.getByRole("button", { name: "Formation: Gun" }),
  ).toBeVisible();
  await expect(count).toHaveText(`${inGun} of ${total} plays`);

  // Personnel says what a label puts on the field.
  await filters.getByRole("button", { name: "Personnel" }).click();
  const personnel = page.getByRole("dialog", { name: "Filter personnel" });
  await expect(personnel.getByRole("option", { name: /^11/ })).toContainText(
    "1 RB, 1 TE, 3 WR",
  );
  await personnel.getByRole("option", { name: /^11/ }).click();
  await expect(
    filters.getByRole("button", { name: "Personnel: 11" }),
  ).toBeVisible();

  // Clear opens the whole book back up.
  await main.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(count).toHaveCount(0);
  await expect(scroller).toHaveAttribute("data-count", String(total));
  await expect(
    filters.getByRole("button", { name: "Formation", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("playbooks-book-filters.png"),
    fullPage: true,
  });
}

async function formationsInNewShell(page: Page, testInfo: TestInfo) {
  await openSeededEditor(page);
  const main = await toPlaybooks(page);
  await chooseInLibrary(page, /^Formations/);
  await expect(nextTitle(page)).toHaveText("Formations");
  const filters = main.getByRole("group", { name: "Filter formations" });

  // Both sides of the ball are on the page, each card saying what it is
  // called from.
  const offenseCards = main.locator(".pb-card[data-unit=offense]");
  const defenseCards = main.locator(".pb-card[data-unit=defense]");
  await expect(
    offenseCards.locator(".pb-pill", { hasText: /^Gun$/ }).first(),
  ).toBeVisible();
  await expect(
    defenseCards.locator(".pb-pill", { hasText: /^4-3$/ }).first(),
  ).toBeAttached();
  await expect(offenseCards).toHaveCount(20);
  expect(await defenseCards.count()).toBeGreaterThan(5);

  // Under Defense the axes are the front and the coverage; Package steps aside.
  await nextPick(filters, "Unit", "Defense");
  await expect(offenseCards).toHaveCount(0);
  await expect(filters.getByRole("button", { name: "Front" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "Coverage" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "Package" })).toHaveCount(0);
  await nextPick(filters, "Coverage", /^Cover 3/);
  for (const card of await defenseCards.all()) {
    await expect(card.locator(".pb-card-set")).toContainText("Cover 3");
  }

  // Under Offense: Formation, Set, Personnel and Package, each counted.
  await nextPick(filters, "Unit", "Offense");
  await expect(defenseCards).toHaveCount(0);
  await filters.getByRole("button", { name: "Package" }).click();
  const packages = page.getByRole("dialog", { name: "Filter package" });
  await expect(packages.getByRole("option", { name: /^3 WR/ })).toBeVisible();
  await packages.getByRole("option", { name: /^2 TE/ }).click();
  for (const card of await offenseCards.all()) {
    await expect(card.locator(".pb-card-set")).toContainText("· 2 TE");
  }
  await main.getByRole("button", { name: "Clear", exact: true }).click();
  await page.screenshot({
    path: testInfo.outputPath("formations-page.png"),
    fullPage: true,
  });

  // A set's card leads to the plays that stand in it.
  const seeded = offenseCards.filter({ hasText: /[1-9]\d* plays?$/ });
  await expect(seeded.first()).toBeVisible();
  const setName = await seeded.first().locator(".pb-card-name").textContent();
  await seeded.first().locator(".pb-card-open").click();
  await expect(nextTitle(page)).toHaveText(setName!);
  const sets = main.locator("[data-play-id] .pb-card-set");
  await expect(sets.first()).toBeVisible();
  await expect(sets.filter({ hasNotText: setName! })).toHaveCount(0);
  expect(await sets.count()).toBeGreaterThan(0);
  await page.screenshot({
    path: testInfo.outputPath("plays-from-a-set.png"),
    fullPage: true,
  });
}

async function axesInNewShell(page: Page, testInfo: TestInfo) {
  await openSeededEditor(page);
  const main = await toPlaybooks(page);
  const filters = main.getByRole("group", { name: "Filter plays" });
  for (const name of ["Type", "Playbook", "Formation", "Set", "Personnel"]) {
    await expect(filters.getByRole("button", { name })).toBeVisible();
  }
  await expect(main.getByRole("group", { name: "More filters" })).toHaveCount(
    0,
  );
  await filters.getByRole("button", { name: "Advanced" }).click();
  const more = main.getByRole("group", { name: "More filters" });
  for (const name of ["Concept", "Tag", "Motion"]) {
    await expect(more.getByRole("button", { name })).toBeVisible();
  }

  // The picker filters its own choices by a typed line.
  await filters.getByRole("button", { name: "Set" }).click();
  const picker = page.getByRole("dialog", { name: "Filter set" });
  const search = picker.getByRole("searchbox", { name: "Filter set" });
  if (await search.isVisible()) {
    await search.fill("trips");
    await expect(picker.getByRole("option")).toHaveCount(1);
  }
  await picker.getByRole("option", { name: /Trips/ }).click();
  await expect(
    filters.getByRole("button", { name: "Set: Trips" }),
  ).toBeVisible();
  await expect(main.locator(".pb-count")).toHaveText(/\d+ of \d+ plays/);

  // Motion narrows to the plays that carry a motion line.
  await nextPick(more, "Motion", /With motion/);
  await expect(
    more.getByRole("button", { name: "Motion: With motion" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("plays-page-filters.png"),
    fullPage: true,
  });
}

async function startInNewShell(page: Page, testInfo: TestInfo) {
  await openSeededEditor(page);
  const main = await toPlaybooks(page);

  // The shelf's Open on the open book just opens it again.
  const shelf = await toNextShelf(page);
  await shelf
    .getByRole("button", { name: "Open Chalk Starter Playbook" })
    .click();
  await expect(nextTitle(page)).toHaveText("Chalk Starter Playbook");

  // The plus on a set is a blank play of the open book in that set.
  await chooseInLibrary(page, /^Formations/);
  await main
    .getByRole("button", { name: "Start a play in Gun Bunch Right" })
    .click();
  await expect(
    page.getByRole("img", { name: "Untitled play football play" }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Gun Bunch Right" }),
  ).toBeVisible();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  // It is a play of the book now, in that set.
  await toPlaybooks(page);
  await chooseInLibrary(page, /^Chalk Starter Playbook/);
  await nextPage(page)
    .getByRole("searchbox", { name: "Search plays" })
    .fill("Untitled");
  const card = nextPage(page).locator("[data-play-id]").first();
  await expect(card).toBeVisible();
  await expect(card.locator(".pb-card-set")).toContainText("Gun Bunch Right");
  await page.screenshot({
    path: testInfo.outputPath("play-started-in-a-set.png"),
    fullPage: true,
  });
}
