import type { Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import {
  openSharePanel,
  panelButton,
  playDetails,
  showNextSidebar,
} from "./next-chrome";
import { pillSettled, playbackBar } from "./playback-dock";

/**
 * The left sidebar lists the Plays (ADR 0094). Every Play of every Playbook
 * is a row of two lines, the newest edit first, with its Playbook's badge
 * beside its name (ADR 0097). A drag on the sidebar's edge sets its width. A
 * search and a filter by Playbook and unit narrow the list, "New
 * play" starts a Play in the Playbook it shows, and a click opens a Play
 * from any of them. The three buttons at the tab bar's right end show and
 * hide the Play's details and the inspector, and keep the playback bar open.
 *
 * Ends on plays-sidebar.png, two Playbooks' Plays in the list, on
 * plays-sidebar-wide.png, the sidebar dragged wider, and on
 * panels-hidden.png and panels-shown.png, the editor with every panel off
 * and on. Every run starts from the Stick starter Playbook with the clock
 * pinned.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const PLAY = "Stick — Thunder";

const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });
const rows = (page: Page) => sidebar(page).locator("[data-play]");
const row = (page: Page, name: string) =>
  rows(page).filter({
    has: page.locator(".next-play-name").getByText(name, { exact: true }),
  });
const openTabs = (page: Page) =>
  page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("navigation", { name: "Open Plays" });
const drawn = (page: Page, name: string) =>
  page.getByRole("img", { name: `${name} football play` });

/** The names the list shows, top to bottom. */
const names = (page: Page) =>
  rows(page).evaluateAll((all) =>
    all
      .map((node) => ({
        top: node.getBoundingClientRect().top,
        name: node.getAttribute("title") ?? "",
      }))
      .sort((left, right) => left.top - right.top)
      .map(({ name }) => name),
  );

/** What this device has stored about its panels and its list. */
const storedChrome = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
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
            resolve((read.result as { value: unknown } | undefined)?.value);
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
  // A clean device once per test; a reload keeps its Plays and its panels.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("playsSidebar.cleared")) return;
    sessionStorage.setItem("playsSidebar.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
  await page.goto("/?seed=starter");
  await expect(drawn(page, PLAY)).toBeVisible({ timeout: 30_000 });
  await showNextSidebar(page);
}

test("lists every Play, opens one on a click, and moves an edited Play to the top", async ({
  page,
}) => {
  await openEditor(page);
  await expect(rows(page)).toHaveCount(8);
  await expect(row(page, "Four Verticals")).toHaveAccessibleName(
    "Four Verticals, Chalk Starter Playbook, edited 14 days ago",
  );
  const open = sidebar(page).locator("[data-play][aria-current=page]");
  await expect(open).toHaveCount(1);
  await expect(open).toHaveAttribute("title", PLAY);

  // A click opens the Play in a tab beside the one already open.
  await row(page, "Four Verticals").click();
  await expect(drawn(page, "Four Verticals")).toBeVisible();
  await expect(open).toHaveAttribute("title", "Four Verticals");
  await expect(
    openTabs(page).getByRole("button", { name: PLAY, exact: true }),
  ).toBeVisible();

  // The click left the keys to the field, so T takes up the Text tool.
  await page.keyboard.press("t");
  await expect(
    page
      .getByRole("navigation", { name: "Drawing tools" })
      .locator("[aria-pressed=true]"),
  ).toHaveAccessibleName("Text — T");
  await page.keyboard.press("v");

  // A new name is an edit: the Play goes to the top and reads "now".
  await openTabs(page).locator("[aria-current=page] .next-tab-open").dblclick();
  const name = openTabs(page).getByRole("textbox", { name: "Play name" });
  await name.fill("Four Verticals switch");
  await name.press("Enter");
  await expect
    .poll(async () => (await names(page))[0])
    .toBe("Four Verticals switch");
  await expect(row(page, "Four Verticals switch")).toContainText("now");
});

test("draws a row on two lines with the whole name, and gives each Playbook its own colour", async ({
  page,
}, testInfo) => {
  // An iPad's rows are taller and its letters bigger, for a finger.
  const touch = testInfo.project.name === "webkit-ipad";
  await openEditor(page);
  await expect(rows(page)).toHaveCount(8);

  // Two lines: the name, then what the Play is and when it was edited.
  const longest = row(page, "Stick — Thunder").filter({
    hasText: "Gun Doubles Right",
  });
  const lines = await longest.evaluate((node) => {
    const top = (part: string) =>
      node.querySelector(part)?.getBoundingClientRect().top ?? -1;
    return {
      height: node.getBoundingClientRect().height,
      name: top(".next-play-name"),
      badge: top(".next-badge"),
      about: top(".next-play-about-words"),
      time: top(".next-play-time"),
    };
  });
  expect(lines.height).toBe(touch ? 54 : 46);
  expect(Math.abs(lines.badge - lines.name)).toBeLessThan(4);
  expect(lines.about).toBeGreaterThan(lines.name + 12);
  expect(Math.abs(lines.time - lines.about)).toBeLessThan(2);
  // The Playbook's name is its badge now, and a pointer held there says it.
  await expect(longest.locator(".next-badge")).toHaveAttribute(
    "title",
    "Chalk Starter Playbook",
  );
  await expect(longest).not.toContainText("Chalk Starter Playbook");

  // At its own width the sidebar cuts no name of the starter Playbook
  // under a mouse.
  const cut = await rows(page).evaluateAll((all) =>
    all
      .filter((node) =>
        [...node.querySelectorAll(".next-play-name > span")].some(
          (part) => part.scrollWidth > part.clientWidth,
        ),
      )
      .map((node) => node.getAttribute("title")),
  );
  if (!touch) expect(cut).toEqual([]);

  // Five Playbooks, five colours. Their ids are random, so the same two
  // would not clash on every run without the rule that keeps them apart.
  const filter = page.getByRole("dialog", { name: "Filter plays" });
  for (const name of ["Red Zone", "Two Minute", "Goal Line", "Third Down"]) {
    await sidebar(page).getByRole("button", { name: "Filter plays" }).click();
    await filter.getByRole("menuitem", { name: "New playbook" }).click();
    const field = filter.getByRole("textbox", { name: "New playbook" });
    await field.fill(name);
    await field.press("Enter");
    await expect(filter).toBeHidden();
  }
  await sidebar(page).getByRole("button", { name: "Filter plays" }).click();
  const colours = await filter
    .locator(".next-badge")
    .evaluateAll((all) =>
      all.map((node) => getComputedStyle(node).backgroundColor),
    );
  expect(colours).toHaveLength(5);
  expect(new Set(colours).size).toBe(5);
});

test("drags the sidebar wider, keeps the width over a reload, and goes back to its own", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const edge = sidebar(page).getByRole("separator", { name: "Sidebar width" });
  const width = async () => (await sidebar(page).boundingBox())?.width;
  const field = async () => (await drawn(page, PLAY).boundingBox())?.x ?? 0;
  expect(await width()).toBe(300);
  if (testInfo.project.name === "webkit-ipad") {
    // The edge is a mouse's to drag. A finger has no edge.
    await expect(edge).toBeHidden();
    return;
  }
  const fieldAt = await field();

  const box = (await edge.boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, 400);
  await page.mouse.down();
  await page.mouse.move(x + 40, 410, { steps: 4 });
  await page.mouse.move(x + 80, 420, { steps: 4 });
  // The sidebar follows the pointer before the button is let go.
  expect(await width()).toBe(380);
  await page.mouse.up();
  expect(await width()).toBe(380);
  // The field gives up the room, and stays whole beside the sidebar.
  await expect.poll(field).toBeGreaterThan(fieldAt);
  await expect
    .poll(() => storedChrome(page))
    .toMatchObject({
      sidebarWidth: 380,
    });
  await page.screenshot({
    path: testInfo.outputPath("plays-sidebar-wide.png"),
    animations: "disabled",
  });

  await page.reload();
  await expect(drawn(page, PLAY)).toBeVisible({ timeout: 30_000 });
  await expect.poll(width).toBe(380);

  // The arrow keys move the edge a step, and it stops at its ends.
  await edge.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(width).toBe(364);
  for (let press = 0; press < 12; press += 1) {
    await page.keyboard.press("ArrowLeft");
  }
  await expect.poll(width).toBe(220);
  await expect(edge).toHaveAttribute("aria-valuenow", "220");
  // The keys sized the sidebar, and nudged nothing on the field.
  await expect(
    page.getByRole("banner", { name: "Tab bar" }).getByRole("status"),
  ).toHaveText("Saved");

  await edge.dblclick();
  await expect.poll(width).toBe(300);
  await expect
    .poll(async () => (await storedChrome(page)) as { sidebarWidth?: number })
    .not.toHaveProperty("sidebarWidth", expect.any(Number));
});

test("walks the list with the arrow keys and opens a Play with Enter", async ({
  page,
}) => {
  await openEditor(page);
  await expect(rows(page)).toHaveCount(8);
  const order = await names(page);
  await rows(page).first().focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(rows(page).and(page.locator(":focus"))).toHaveAttribute(
    "title",
    order[1] ?? "",
  );
  await page.keyboard.press("Enter");
  await expect(drawn(page, order[1] ?? "")).toBeVisible();
});

test("narrows the list by a search and by the unit, and keeps the filter over a reload", async ({
  page,
}) => {
  await openEditor(page);
  const search = sidebar(page).getByRole("searchbox", { name: "Search plays" });
  await search.fill("vert");
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, "Four Verticals")).toBeVisible();
  await search.fill("zzqx");
  await expect(rows(page)).toHaveCount(0);
  await expect(sidebar(page)).toContainText('No play matches "zzqx"');
  await search.fill("");
  await expect(rows(page)).toHaveCount(8);

  // Narrowing the list leaves the open Play as it is.
  await sidebar(page).getByRole("button", { name: "Filter plays" }).click();
  const filter = page.getByRole("dialog", { name: "Filter plays" });
  await filter.getByText("Defense", { exact: true }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, "Cover 3 — Fire Zone")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(filter).toBeHidden();
  await expect(drawn(page, PLAY)).toBeVisible();

  await expect
    .poll(() => storedChrome(page))
    .toMatchObject({ playList: { unit: "defense" } });
  await page.reload();
  await expect(drawn(page, PLAY)).toBeVisible({ timeout: 30_000 });
  await expect(rows(page)).toHaveCount(1);
  await expect(
    sidebar(page).getByRole("button", { name: "Filter plays" }),
  ).toHaveAttribute("data-lit", "true");
});

test("starts a Play in the Playbook the list shows, and opens Plays from both Playbooks", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await sidebar(page).getByRole("button", { name: "Filter plays" }).click();
  const filter = page.getByRole("dialog", { name: "Filter plays" });
  await filter.getByRole("menuitem", { name: "New playbook" }).click();
  const name = filter.getByRole("textbox", { name: "New playbook" });
  await expect(name).toBeFocused();
  await name.fill("Red Zone");
  await name.press("Enter");

  // The list shows the new Playbook. The open Play stays open.
  await expect(filter).toBeHidden();
  await expect(sidebar(page)).toContainText("No plays in this playbook yet.");
  await expect(drawn(page, PLAY)).toBeVisible();

  await sidebar(page).getByRole("button", { name: "New play" }).click();
  const menu = page.getByRole("menu", { name: "New play" });
  await expect(menu).toContainText("New in Red Zone");
  await menu.getByRole("menuitem", { name: "Offensive Play" }).click();
  // A new Play opens on the browser for its unit (ADR 0077).
  const formations = page.getByRole("dialog", { name: "Formations" });
  await formations
    .getByRole("button", { name: /^Gun Trips Right/ })
    .first()
    .click();
  await expect(formations).toBeHidden();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toHaveAccessibleName(/, Red Zone, edited just now$/);
  const made = (await names(page))[0] ?? "";

  // Every Playbook's Plays again, and the new one leads them.
  await sidebar(page).getByRole("button", { name: "Filter plays" }).click();
  await filter.getByRole("menuitemradio", { name: "All playbooks" }).click();
  await expect(rows(page)).toHaveCount(9);
  expect((await names(page))[0]).toBe(made);

  // A Play from the other Playbook opens beside the tabs already open.
  await row(page, "Outside Zone — Pull").click();
  await expect(drawn(page, "Outside Zone — Pull")).toBeVisible();
  await expect(openTabs(page).locator(".next-tab")).toHaveCount(3);
  await openTabs(page).getByRole("button", { name: made, exact: true }).click();
  await expect(drawn(page, made)).toBeVisible();
  await expect(openTabs(page).locator(".next-tab")).toHaveCount(3);

  await expect(page.locator(".toast")).toBeHidden({ timeout: 15_000 });
  await page.screenshot({
    path: testInfo.outputPath("plays-sidebar.png"),
    animations: "disabled",
  });
});

test("shows the Play's details, keeps the playback bar open and hides the inspector from the tab bar", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const details = playDetails(page);
  const scrubber = page.getByRole("slider", { name: "Scrub the play" });
  const inspector = page.getByRole("complementary", { name: "Play inspector" });
  const buttons = {
    details: panelButton(page, "Play details"),
    playback: panelButton(page, "Playback bar"),
    inspector: panelButton(page, "Inspector"),
  };

  // A new device opens on the inspector alone, with playback folded into its
  // play button (ADR 0090).
  await expect(details).toHaveCount(0);
  await expect(playbackBar(page)).toBeVisible();
  await pillSettled(page, false);
  await expect(scrubber).toHaveCount(0);
  await expect(inspector).toBeVisible();
  await expect(buttons.details).toHaveAttribute("aria-pressed", "false");
  await expect(buttons.playback).toHaveAttribute("aria-pressed", "false");
  await expect(buttons.inspector).toHaveAttribute("aria-pressed", "true");

  await buttons.inspector.click();
  await expect(inspector).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("panels-hidden.png"),
    animations: "disabled",
  });

  // Kept open, the bar stays past the end of a run, when it folds
  // otherwise. The space bar plays right after the press on the button.
  await buttons.playback.click();
  await expect(buttons.playback).toHaveAttribute("aria-pressed", "true");
  await pillSettled(page, true);
  await expect(scrubber).toBeVisible();
  await page.keyboard.press("Space");
  await expect(
    playbackBar(page).getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect(
    playbackBar(page).getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(3_500);
  await expect(scrubber).toBeVisible();
  await expect(buttons.playback).toHaveAttribute("aria-pressed", "true");

  // The device remembers what it had out.
  await buttons.details.click();
  await expect(details).toBeVisible();
  await expect
    .poll(() => storedChrome(page))
    .toMatchObject({
      detailsOpen: true,
      playbackOpen: true,
      inspectorOpen: false,
    });
  await page.reload();
  await expect(drawn(page, PLAY)).toBeVisible({ timeout: 30_000 });
  await expect(details).toBeVisible();
  await expect(scrubber).toBeVisible();
  await expect(inspector).toHaveCount(0);

  // ⌥4, ⌥5 and ⌥1 are the buttons' keys. Play details docks in the right
  // panel in place of the inspector, so opening Play details replaces it
  // and ⌥1 switches back.
  await page.keyboard.press("Alt+Digit4");
  await expect(details).toHaveCount(0);
  await page.keyboard.press("Alt+Digit5");
  await pillSettled(page, false);
  await expect(scrubber).toHaveCount(0);
  await page.keyboard.press("Alt+Digit4");
  await page.keyboard.press("Alt+Digit5");
  await expect(details).toBeVisible();
  await expect(scrubber).toBeVisible();
  await expect(inspector).toHaveCount(0);

  // The panel says what the Play is, and its own mark puts it away.
  for (const name of [
    /^Library/,
    /^Formation/,
    /^Shadow defense/,
    /^Ball on/,
  ]) {
    await expect(details.getByRole("button", { name })).toBeVisible();
  }
  await page.screenshot({
    path: testInfo.outputPath("panels-shown.png"),
    animations: "disabled",
  });
  await details.getByRole("button", { name: "Hide Play details" }).click();
  await expect(details).toHaveCount(0);
  await expect(buttons.details).toBeFocused();
  await page.keyboard.press("Alt+Digit1");
  await expect(inspector).toBeVisible();

  // Print & export has none of these panels, so it has no buttons for them.
  const share = await openSharePanel(page);
  await share.getByRole("menuitem", { name: "Print…" }).click();
  await expect(
    page.getByRole("region", { name: "Print & export" }),
  ).toBeVisible();
  await expect(buttons.details).toHaveCount(0);
});
