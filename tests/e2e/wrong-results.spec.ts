import { writeFile } from "node:fs/promises";

import type { Page } from "@playwright/test";

import {
  expect,
  openBlankEditor,
  openSeededEditor,
  savedOnDevice,
  test,
} from "./fixtures";
import {
  openFormations,
  openPlayDetails,
  settingRow,
  sidebar,
} from "./next-chrome";
import {
  openNextEditor,
  seedGamePlans,
  toNextGamePlans,
} from "./next-game-plans";
import { toast } from "./next-inspector";
import {
  chooseInLibrary,
  nextPlayAction,
  nextPlayNames,
  nextTitle,
  openPlayFilters,
  toNextShelf,
} from "./next-library";
import { playbackBar } from "./playback-dock";

/**
 * Controls that did something other than what they say, found by using
 * Chalk as a Coach would. Each test names the bug it catches and ends with
 * a screenshot.
 */
test.use({ viewport: { width: 1440, height: 900 } });
test.skip(
  ({ isMobile }) => isMobile,
  "The tab bar, the sidebar search and the card grid are a desk's.",
);

const openPlays = (page: Page) =>
  page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("navigation", { name: "Open Plays" });

test("a space typed into a name or a search does not play the Play", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const split = page.locator('[data-scene-player="x"]');
  const stance = await split.getAttribute("transform");
  const dock = page.locator(".timeline-dock");
  await expect(dock).toHaveAttribute("data-open", "false");

  // Keys, not a fill: the bug was in what a typed space did on its way up.
  // Typed at a hand's pace, so a Play that started would move its men
  // before the next space paused it.
  const pace = { delay: 40 };
  await openPlays(page)
    .locator("[aria-current=page]")
    .getByRole("button")
    .first()
    .dblclick();
  const name = openPlays(page).getByRole("textbox", { name: "Play name" });
  await name.press("ControlOrMeta+a");
  await name.pressSequentially("Stick on third down", pace);
  await name.press("Enter");
  await expect(
    openPlays(page).getByRole("button", {
      name: "Stick on third down",
      exact: true,
    }),
  ).toBeVisible();

  const search = sidebar(page).getByRole("searchbox", {
    name: "Search plays",
  });
  await search.pressSequentially("four verticals", pace);
  await expect(search).toHaveValue("four verticals");

  await expect(dock).toHaveAttribute("data-open", "false");
  await expect(
    playbackBar(page).getByRole("button", { name: "Pause", exact: true }),
  ).toHaveCount(0);
  expect(await split.getAttribute("transform")).toBe(stance);
  await page.screenshot({
    path: testInfo.outputPath("typed-spaces-play-at-rest.png"),
    mask: [page.locator(".sidebar-row-when, .plays-row-when")],
  });

  // Off the text field, the space bar is still the play key.
  await search.fill("");
  await search.blur();
  await page.keyboard.press("Space");
  await expect(
    playbackBar(page).getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
});

test("the Library row counts a new Play as soon as it is saved", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  const formations = await openFormations(page);
  await formations.getByText("Gun Doubles Right", { exact: true }).click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await page.keyboard.press("Escape");
  await expect(savedOnDevice(page)).toBeVisible();

  await openPlayDetails(page);
  await expect(settingRow(page, "library")).toContainText("1 play");
  await page.screenshot({
    path: testInfo.outputPath("library-row-counts-the-play.png"),
  });
});

test("an undo from the keys takes the toast and its Undo with it", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const lines = page.locator("[data-scene-path-group]");
  const drawn = await lines.count();
  expect(drawn).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Clear every line" }).click();
  await expect(lines).toHaveCount(0);
  await expect(toast(page)).toContainText("Clear every line");

  // The toast would stay four seconds. Its Undo would then take back the
  // edit before the clear.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(lines).toHaveCount(drawn);
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 1_500 });
  await page.screenshot({
    path: testInfo.outputPath("undone-clear-no-toast.png"),
    mask: [page.locator(".sidebar-row-when, .plays-row-when")],
  });
});

test.describe("on the Playbooks page, with an empty Playbook open", () => {
  const STARTER = "Chalk Starter Playbook";

  /** "Red Zone" is made and is the open book; the starter book holds 8 Plays. */
  const openTwoBooks = async (page: Page) => {
    await openSeededEditor(page);
    const shelf = await toNextShelf(page);
    await shelf
      .getByRole("textbox", { name: "New playbook name" })
      .fill("Red Zone");
    await shelf.getByRole("button", { name: "Save", exact: true }).click();
    await expect(nextTitle(page)).toHaveText("Red Zone");
    return page.getByRole("main", { name: "Playbooks" });
  };

  test("Print playbook prints the Playbook in view, not the open Play", async ({
    page,
  }, testInfo) => {
    const main = await openTwoBooks(page);
    const print = main.getByRole("button", { name: "Print playbook" });

    // The empty book says there is nothing to print, and has no Plays to
    // filter.
    await expect(nextTitle(page)).toHaveText("Red Zone");
    await expect(main.getByRole("group", { name: "Filter plays" })).toHaveCount(
      0,
    );
    await print.click();
    await expect(
      main.getByRole("status").filter({ hasText: "no plays to print" }),
    ).toBeVisible();

    // The starter book prints all eight of its Plays under its own name,
    // while the open book is still "Red Zone".
    await chooseInLibrary(page, new RegExp(`^${STARTER}`));
    await expect(nextTitle(page)).toHaveText(STARTER);
    const names = await nextPlayNames(page).allTextContents();
    expect(names).toHaveLength(8);
    const opening = page.waitForEvent("popup");
    await print.click();
    const book = await opening;
    await expect(book.locator(".cov h1")).toHaveText(STARTER);
    await expect(book.locator(".cov .cs")).toContainText("8 plays");
    await expect(book.locator(".tr")).toHaveCount(8);
    await writeFile(
      testInfo.outputPath("starter-playbook.html"),
      await book.content(),
    );
    await book.screenshot({
      path: testInfo.outputPath("starter-playbook-cover.png"),
    });
    await book.close();

    // "All Plays" prints every Play on the shelf under that name.
    await chooseInLibrary(page, /^All Plays/);
    await expect(nextTitle(page)).toHaveText("All Plays");
    const again = page.waitForEvent("popup");
    await print.click();
    const all = await again;
    await expect(all.locator(".cov h1")).toHaveText("All Plays");
    await expect(all.locator(".tr")).toHaveCount(8);
    await all.close();
  });

  test("a card of any Playbook deletes, one or several, and Undo brings them back", async ({
    page,
  }, testInfo) => {
    const main = await openTwoBooks(page);
    await chooseInLibrary(page, new RegExp(`^${STARTER}`));
    await expect(nextTitle(page)).toHaveText(STARTER);
    const cards = main.locator(".pb-card");
    await expect(cards).toHaveCount(8);

    // One Play of a book that is not the open one.
    await nextPlayAction(page, "Four Verticals", "Delete…");
    const confirm = page.getByRole("alertdialog", {
      name: 'Delete "Four Verticals"?',
    });
    await expect(confirm).toContainText(
      "It goes to the Trash. Undo brings it back.",
    );
    await confirm.getByRole("button", { name: "Delete play" }).click();
    await expect(cards).toHaveCount(7);
    const said = main.locator(".pb-toast");
    await expect(said).toContainText("Four Verticals deleted");
    await said.getByRole("button", { name: "Undo" }).click();
    await expect(cards).toHaveCount(8);
    await expect(said).toHaveCount(0);

    // Two picked Plays go in one step, and ⌘Z puts both back.
    const [first, second] = await nextPlayNames(page).allTextContents();
    await nextPlayAction(page, first!, "Select");
    await main.locator(".pb-card").filter({ hasText: second! }).first().click();
    const capsule = main.getByRole("toolbar", { name: "Selected plays" });
    await expect(capsule).toContainText("2 selected");
    await capsule.getByRole("button", { name: "Delete…" }).click();
    const both = page.getByRole("alertdialog", { name: "Delete 2 plays?" });
    await expect(both).toContainText(
      "They go to the Trash. Undo brings them back.",
    );
    await page.screenshot({
      path: testInfo.outputPath("delete-two-plays-asks.png"),
      mask: [page.locator(".pb-card-when")],
    });
    await both.getByRole("button", { name: "Delete 2 plays" }).click();
    await expect(cards).toHaveCount(6);
    await expect(said).toContainText("2 plays deleted");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(cards).toHaveCount(8);
    await page.screenshot({
      path: testInfo.outputPath("deleted-plays-back.png"),
      mask: [page.locator(".pb-card-when")],
    });
  });

  test("Escape folds the Advanced filters before it leaves Playbooks", async ({
    page,
  }, testInfo) => {
    const main = await openTwoBooks(page);
    await chooseInLibrary(page, new RegExp(`^${STARTER}`));
    const more = main.getByRole("group", { name: "More filters" });
    const filters = await openPlayFilters(main);
    await filters.getByRole("button", { name: "Advanced" }).click();
    await expect(more).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(more).toHaveCount(0);
    await expect(main).toBeVisible();
    // The next Escape folds the filters themselves, and still stays.
    await page.keyboard.press("Escape");
    await expect(filters.getByRole("button", { name: "Unit" })).toHaveCount(0);
    await expect(main).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("advanced-folded-still-on-playbooks.png"),
      mask: [page.locator(".pb-card-when")],
    });

    // With nothing left open, Escape goes back to the field as before.
    await page.keyboard.press("Escape");
    await expect(main).toHaveCount(0);
  });
});

test("a refused call number goes back to the saved one, and says why until the Coach types again", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await seedGamePlans(page);
  const main = await toNextGamePlans(page);
  const codes = main.getByRole("textbox", { name: /^Call number for/ });
  await expect(codes.nth(0)).toHaveValue("101");
  await expect(codes.nth(1)).toHaveValue("102");

  // 101 belongs to the first call. The chip showed it anyway while the plan
  // kept 102, and the wristband printed 102.
  await codes.nth(1).fill("101");
  await codes.nth(1).press("Enter");
  // The call is listed in two Sections, and each row says it.
  const refused = main.locator(".gp-call-notice").first();
  await expect(refused).toContainText("101");
  await expect(codes.nth(1)).toHaveValue("102");

  // Numbering another call leaves the reason where it is.
  await codes.nth(2).fill("150");
  await codes.nth(2).press("Enter");
  await expect(codes.nth(2)).toHaveValue("150");
  await expect(refused).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("refused-number-shows-the-saved-one.png"),
  });

  // It goes once he types a number for that call again.
  await codes.nth(1).fill("160");
  await expect(main.locator(".gp-call-notice")).toHaveCount(0);
  await codes.nth(1).press("Enter");
  await expect(codes.nth(1)).toHaveValue("160");
});
