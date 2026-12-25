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
  openTabBarMenu,
  playDetails,
  tabBar,
} from "./next-chrome";
import {
  openNextEditor,
  seedGamePlans,
  toNextGamePlans,
} from "./next-game-plans";
import { storedPlay, toast } from "./next-inspector";
import { nextPlayNames, nextTitle, openPlayByName } from "./next-library";

/**
 * A Coach's first minute and the library around it: the place a reload
 * comes back to, a copy that is a copy, a first screen with a first step,
 * Playbooks in reach, and a Game Plan that numbers its own Calls. Each test
 * names the bug it catches and ends with a screenshot.
 */
test.use({ viewport: { width: 1440, height: 900 } });
test.skip(
  ({ isMobile }) => isMobile,
  "The tab bar, the inspector and the library list are a desk's.",
);

const openPlays = (page: Page) =>
  tabBar(page).getByRole("navigation", { name: "Open Plays" });

const field = (page: Page, name: string) =>
  page.getByRole("img", { name: `${name} football play` });

test("a reload comes back to the Play, the tabs and the screen, and Back moves between them", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await expect(page).toHaveURL(/\/plays\/[^/?]+/);
  await openPlayByName(page, "Four Verticals");
  const tabs = ["Stick — Thunder", "Four Verticals"];
  for (const name of tabs) {
    await expect(
      openPlays(page).getByRole("button", { name, exact: true }),
    ).toBeVisible();
  }

  // The reload used to open the Play last changed, Stick, with one tab.
  await page.reload();
  await expect(field(page, "Four Verticals")).toBeVisible({ timeout: 30_000 });
  for (const name of tabs) {
    await expect(
      openPlays(page).getByRole("button", { name, exact: true }),
    ).toBeVisible();
  }

  // Each screen has its own address, so a reload stays on Playbooks.
  await tabBar(page)
    .getByRole("button", { name: "Playbooks", exact: true })
    .click();
  const playbooks = page.getByRole("main", { name: "Playbooks" });
  await expect(playbooks).toBeVisible();
  await expect(page).toHaveURL(/\/playbooks(\?|$)/);
  await page.reload();
  await expect(playbooks).toBeVisible({ timeout: 30_000 });
  await expect(nextPlayNames(page).first()).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("playbooks-after-reload.png"),
    mask: [page.locator(".pb-card-when")],
  });

  // Back walks the screens and the Plays the Coach came through.
  await page.goBack();
  await expect(field(page, "Four Verticals")).toBeVisible();
  await page.goBack();
  await expect(playbooks).toBeVisible();
  await page.goBack();
  await expect(field(page, "Stick — Thunder")).toBeVisible();
  await page.goForward();
  await expect(playbooks).toBeVisible();
  await page.goForward();
  await expect(field(page, "Four Verticals")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("back-and-forward-to-the-play.png"),
  });
});

test('"Duplicate this Play" makes a copy at once and opens it', async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const men = await page.locator("[data-scene-player]").count();
  const menu = await openTabBarMenu(page, "New play");
  await menu.getByRole("menuitem", { name: "Duplicate this Play" }).click();

  // It used to ask for a Variation's name and file the Play under a Concept.
  await expect(field(page, "Stick — Thunder copy")).toBeVisible();
  await expect(
    playDetails(page).getByRole("textbox", { name: "Variation name" }),
  ).toHaveCount(0);
  await expect(toast(page)).toContainText("Stick — Thunder copy");
  await expect(page.locator("[data-scene-player]")).toHaveCount(men);
  for (const name of ["Stick — Thunder", "Stick — Thunder copy"]) {
    await expect(
      openPlays(page).getByRole("button", { name, exact: true }),
    ).toBeVisible();
  }
  await expect(savedOnDevice(page)).toBeVisible();
  const copy = await storedPlay(page);
  expect(copy.conceptSource).toBeUndefined();
  expect(copy.players).toHaveLength(men);

  // A second copy of the same Play gets a name of its own.
  await openPlays(page)
    .getByRole("button", { name: "Stick — Thunder", exact: true })
    .click();
  await expect(field(page, "Stick — Thunder")).toBeVisible();
  await (
    await openTabBarMenu(page, "New play")
  )
    .getByRole("menuitem", { name: "Duplicate this Play" })
    .click();
  await expect(field(page, "Stick — Thunder copy 2")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("duplicate-opens-the-copy.png"),
  });
});

test("the first screen opens Formations, and Concept and Line call wait for men", async ({
  page,
}, testInfo) => {
  // A new device: nothing seeded, nothing stored.
  await openBlankEditor(page, { firstStep: "keep" });
  const formations = page.getByRole("dialog", { name: "Formations" });
  await expect(formations).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("first-screen-formations.png"),
  });

  // With nobody on the field the two rows used to open dialogs that said to
  // add men first.
  await page.keyboard.press("Escape");
  await expect(formations).toBeHidden();
  const concept = page.getByRole("button", { name: /Concept ›/ });
  const line = page.getByRole("button", { name: /Line call ›/ });
  await expect(concept).toBeDisabled();
  await expect(line).toBeDisabled();

  await (
    await openFormations(page)
  )
    .getByText("Gun Doubles Right", { exact: true })
    .click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(concept).toBeEnabled();
  await expect(line).toBeEnabled();
  await page.screenshot({
    path: testInfo.outputPath("rows-ready-once-men-are-on.png"),
  });
});

test('Playbooks sits beside "Game Plans", with one "Filter" button and a "+" for a new Playbook', async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const nav = tabBar(page).getByRole("button", {
    name: /^(Playbooks|Game Plans)$/,
  });
  await expect(nav).toHaveText(["Playbooks", "Game Plans"]);
  await nav.first().click();
  const main = page.getByRole("main", { name: "Playbooks" });
  await expect(main).toBeVisible();

  // Eight filter chips used to stand in the row; now one button holds them.
  const filters = main.getByRole("group", { name: "Filter plays" });
  const toggle = filters.getByRole("button", { name: "Filter", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(filters.getByRole("button", { name: "Unit" })).toHaveCount(0);
  await expect(filters.getByRole("button", { name: /Sort/ })).toBeVisible();
  await toggle.click();
  await filters.getByRole("button", { name: "Unit" }).click();
  await page
    .getByRole("dialog", { name: "Filter unit" })
    .getByRole("option", { name: "Defense" })
    .click();
  await expect(nextPlayNames(page)).toHaveText(["Cover 3 — Fire Zone"]);
  await expect(
    filters.getByRole("button", { name: "Filter (1)", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("playbooks-one-filter-button.png"),
    mask: [page.locator(".pb-card-when")],
  });

  // A new Playbook used to hide behind the word "Playbooks".
  await page.getByRole("button", { name: "New Playbook", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "New Playbook" });
  const name = dialog.getByRole("textbox", { name: "Playbook name" });
  await name.fill("Red Zone");
  await name.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(nextTitle(page)).toHaveText("Red Zone");
  // An empty Playbook has no Plays to filter.
  await expect(filters).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("new-playbook-from-the-plus.png"),
  });
});

test('a Game Plan numbers its Calls, and an empty Section has its own "Add calls" with pictures', async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await seedGamePlans(page);
  const main = await toNextGamePlans(page);
  await page
    .getByRole("navigation", { name: "Plans" })
    .getByRole("button", { name: "New Game Plan" })
    .click();
  const created = page.getByRole("dialog", { name: "New Game Plan" });
  await created
    .getByRole("textbox", { name: "Plan name" })
    .fill("Week 5 vs Lincoln");
  await created.getByRole("button", { name: "Create plan" }).click();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Week 5 vs Lincoln",
  );

  // The Section's own button adds to that Section.
  const redZone = main.getByRole("region", { name: "Red zone" });
  await redZone.getByRole("button", { name: "Add calls" }).click();
  const picker = page.getByRole("dialog", { name: "Add calls" });
  await expect(picker.getByRole("button", { name: /Section/ })).toContainText(
    "Red zone",
  );
  const plays = picker.getByRole("listbox", { name: "Plays" });
  // Every Play in the list has its diagram.
  const rows = await plays.getByRole("option").count();
  expect(rows).toBeGreaterThan(1);
  await expect(plays.locator(".gp-pick-thumb img")).toHaveCount(rows, {
    timeout: 15_000,
  });
  await page.screenshot({
    path: testInfo.outputPath("add-calls-with-pictures.png"),
  });
  await plays.getByRole("option", { name: /^Four Verticals/ }).click();
  await plays.getByRole("option", { name: /^Outside Zone — Pull/ }).click();
  await picker.getByRole("button", { name: "Add 2 to plan" }).click();

  // The number box used to stay empty until the Coach typed in it.
  const codes = redZone.getByRole("textbox", { name: /^Call number for/ });
  await expect(codes).toHaveCount(2);
  await expect(codes.nth(0)).toHaveValue("1");
  await expect(codes.nth(1)).toHaveValue("2");
  await page.screenshot({
    path: testInfo.outputPath("calls-numbered-in-their-section.png"),
  });
});
