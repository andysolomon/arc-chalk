import { type Page } from "@playwright/test";

import { selectPlayers } from "./defense-helpers";
import { expect, openBlankEditor, test } from "./fixtures";
import {
  closePlayDetails,
  openPlayDetails,
  playDetails,
  settingPopover,
  settingRow,
} from "./next-chrome";
import {
  expectPlayName,
  inspector,
  newPlayInBrowser,
  toast,
} from "./next-inspector";

/**
 * The tool rail puts men on and takes them off (ADR 0077). A new play opens
 * on the browser for its unit, so the set is the first thing chosen, and
 * closing it leaves the field blank. From a blank field the rail's Formation
 * button puts a set on or changes it, Clear every line and Clear every player
 * take the routes or the men off, and the trash takes what is picked. While
 * Play details is open the rail has no shadow button: the card's Shadow row
 * adds the other unit and then shows or hides it. With the card closed the
 * row is gone, so the rail has the button (ADR 0053). The field after each
 * run, and the rail beside it, are the artifacts.
 */

const rail = (page: Page) =>
  page.getByRole("navigation", { name: "Drawing tools" });
const men = (page: Page) => page.locator("[data-scene-player]");
const lines = (page: Page) => page.locator("[data-scene-path-group]");
/** The Shadow row in Play details, the shadow's one control while it is open. */
const shadowRow = (page: Page) => settingRow(page, "shadow");
const shadowPopover = (page: Page) => settingPopover(page, "shadow");

/** A new Play from the "+" menu, which gets its own tab. */
async function newPlay(page: Page, unit: "offensive" | "defensive") {
  await newPlayInBrowser(page, unit);
  await expectPlayName(page, "Untitled play");
}

/** Picks a card from a browser that is already open, and waits for it to go. */
async function pick(
  page: Page,
  dialog: "Formations" | "Defenses",
  name: string,
) {
  const browser = page.getByRole("dialog", { name: dialog });
  await expect(browser).toBeVisible();
  if (dialog === "Defenses") {
    const lined = browser.getByRole("button", { name: "With assignments" });
    if ((await lined.getAttribute("aria-pressed")) !== "true") {
      await lined.click();
    }
  }
  await browser.getByText(name, { exact: true }).click();
  await expect(browser).toBeHidden();
}

/**
 * The toast has gone and the pointer rests off the rail, so the screenshot
 * that follows is the same each run.
 */
async function settle(page: Page) {
  await page.mouse.move(0, 0);
  await expect(page.locator(".toast")).toBeHidden({ timeout: 10_000 });
}

test("an offensive play starts on its set, and the rail puts men on and takes them off", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await openPlayDetails(page);
  const tools = rail(page);
  const clearLines = tools.getByRole("button", { name: "Clear every line" });
  const clearPlayers = tools.getByRole("button", {
    name: "Clear every player",
  });
  const trash = tools.getByRole("button", { name: "Delete selection — ⌫" });

  // A new play opens on the Formations browser; closing it leaves the field
  // blank, and nothing on the rail has anything to take off.
  await newPlay(page, "offensive");
  const formations = page.getByRole("dialog", { name: "Formations" });
  await expect(formations).toBeVisible();
  await formations.getByTitle("Close — esc").click();
  await expect(formations).toBeHidden();
  await expect(men(page)).toHaveCount(0);
  await expect(clearLines).toBeDisabled();
  await expect(clearPlayers).toBeDisabled();
  await expect(trash).toBeDisabled();

  // The next new play is set from the browser it opens on.
  await newPlay(page, "offensive");
  await pick(page, "Formations", "Gun Trips Right");
  await expect(men(page)).toHaveCount(11);
  await expect(clearPlayers).toBeEnabled();

  // With Play details open the rail still keeps its shadow button steady,
  // and the panel's Shadow row also adds a defense…
  await expect(tools.getByRole("button", { name: /shadow/i })).toHaveCount(1);
  await expect(shadowRow(page)).toHaveAccessibleName(
    "Shadow defense, No defense yet",
  );
  await shadowRow(page).click();
  await shadowPopover(page).locator(".wide-picker").click();
  await pick(page, "Defenses", "4-3 Cover 3");
  await expect(men(page)).toHaveCount(22);

  // …and then shows and hides it, which never takes it out of the play.
  await shadowRow(page).click();
  const shown = shadowPopover(page).getByRole("button", {
    name: "Shown",
    exact: true,
  });
  const hidden = shadowPopover(page).getByRole("button", {
    name: "Hidden",
    exact: true,
  });
  await expect(shown).toHaveAttribute("aria-pressed", "true");
  await hidden.click();
  await expect(shown).toHaveAttribute("aria-pressed", "false");
  await expect(shadowRow(page)).toHaveAccessibleName("Shadow defense, hidden");
  await shown.click();
  await expect(shown).toHaveAttribute("aria-pressed", "true");
  await expect(men(page)).toHaveCount(22);
  await shadowRow(page).click();
  await expect(shadowPopover(page)).toBeHidden();

  // The Formation button changes the set the men stand in.
  await tools
    .getByRole("button", { name: "Add or change the formation — ⇧⌘F" })
    .click();
  await pick(page, "Formations", "Gun Doubles Right");
  await expect(
    playDetails(page).locator("[data-current-formation]"),
  ).toContainText("Gun Doubles Right");
  await expect(men(page)).toHaveCount(22);

  // The trash takes what is picked. A man is part of the eleven (ADR 0052),
  // so on him it takes what he was given: the Mike's drop, not the Mike.
  const drawn = await lines(page).count();
  expect(drawn).toBeGreaterThan(0);
  await expect(trash).toBeDisabled();
  await closePlayDetails(page);
  await page.getByRole("img", { name: "M defense player" }).click();
  await expect(trash).toBeEnabled();
  await trash.click();
  await expect(lines(page)).toHaveCount(drawn - 1);
  await expect(men(page)).toHaveCount(22);
  await expect(trash).toBeDisabled();

  // Clear every line takes the rest of the drops and leaves every man.
  await clearLines.click();
  await expect(lines(page)).toHaveCount(0);
  await expect(toast(page)).toContainText(
    `Clear every line — ${drawn - 1} lines`,
  );
  await expect(clearLines).toBeDisabled();
  await expect(men(page)).toHaveCount(22);

  // Clear every player empties the field on both sides of the ball, and the
  // Shadow row goes back to having nobody to show.
  await clearPlayers.click();
  await expect(men(page)).toHaveCount(0);
  await expect(toast(page)).toContainText("Clear every player — 22 men off");
  await expect(clearPlayers).toBeDisabled();
  await openPlayDetails(page);
  await expect(shadowRow(page)).toHaveAccessibleName(
    "Shadow defense, No defense yet",
  );

  // One undo puts every one of them back, the shadow shown.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(men(page)).toHaveCount(22);
  await expect(shadowRow(page)).not.toHaveAccessibleName(
    /hidden|No defense yet/,
  );

  await settle(page);
  await page.screenshot({ path: testInfo.outputPath("offense-toolbar.png") });
  await tools.screenshot({ path: testInfo.outputPath("offense-rail.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: testInfo.outputPath("offense-toolbar-dark.png"),
  });
  await tools.screenshot({
    path: testInfo.outputPath("offense-rail-dark.png"),
  });
});

test("a defensive play starts on its call, and Play details adds its shadow offense", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await openPlayDetails(page);
  const tools = rail(page);

  await newPlay(page, "defensive");
  await pick(page, "Defenses", "4-3 Cover 3");
  await expect(men(page)).toHaveCount(11);

  // On a defensive play the rail's set is the call, and the Shadow row
  // in Play details adds the offense from its own browser.
  await expect(
    tools.getByRole("button", { name: "Add or change the formation — ⇧⌘F" }),
  ).toHaveCount(0);
  await expect(tools.getByRole("button", { name: /shadow/i })).toHaveCount(1);
  await expect(shadowRow(page)).toHaveAccessibleName(/^Shadow offense, /);
  await shadowRow(page).click();
  await shadowPopover(page).locator(".wide-picker").click();
  await pick(page, "Formations", "Gun Doubles Right");
  await expect(men(page)).toHaveCount(22);
  await expect(shadowRow(page)).toHaveAccessibleName(
    "Shadow offense, Gun Doubles Right",
  );

  await tools
    .getByRole("button", { name: "Add or change the defense — ⇧⌘D" })
    .click();
  await pick(page, "Defenses", "4-3 Cover 2");
  await expect(men(page)).toHaveCount(22);

  await settle(page);
  await page.screenshot({ path: testInfo.outputPath("defense-toolbar.png") });
  await tools.screenshot({ path: testInfo.outputPath("defense-rail.png") });
});

test("with Play details closed, the rail adds, hides and shows the shadow offense", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await openPlayDetails(page);
  const tools = rail(page);
  const add = tools.getByRole("button", {
    name: "Add a shadow offense — ⇧⌘F",
  });
  const toggle = tools.getByRole("button", { name: "Shadow offense — H" });

  await newPlay(page, "defensive");
  await pick(page, "Defenses", "4-3 Cover 3");
  await expect(men(page)).toHaveCount(11);
  await expect(add).toHaveCount(1);

  // Closing Play details keeps the rail's button in the same spot, and it
  // puts the offense on.
  await closePlayDetails(page);
  await add.click();
  await pick(page, "Formations", "Gun Doubles Left");
  await expect(men(page)).toHaveCount(22);
  await expect(add).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await settle(page);
  await page.screenshot({
    path: testInfo.outputPath("rail-shadow-shown.png"),
  });

  // The button hides the offense and leaves the eleven defenders.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(men(page)).toHaveCount(11);
  await expect(page.getByRole("img", { name: / defense player$/ })).toHaveCount(
    11,
  );
  await settle(page);
  await page.screenshot({
    path: testInfo.outputPath("rail-shadow-hidden.png"),
  });

  // With Play details open again the row reflects the hidden state, and the
  // rail's button stays put.
  await openPlayDetails(page);
  await expect(shadowRow(page)).toHaveAccessibleName("Shadow offense, hidden");
  await expect(tools.getByRole("button", { name: /shadow/i })).toHaveCount(1);

  // Closed once more, the button puts all eleven back.
  await closePlayDetails(page);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(men(page)).toHaveCount(22);
});

test("hiding the shadow offense lets go of its men, so an edit cannot reach them", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await newPlay(page, "defensive");
  await pick(page, "Defenses", "4-3 Cover 3");
  await expect(men(page)).toHaveCount(11);
  await page.keyboard.press("ControlOrMeta+Shift+f");
  await pick(page, "Formations", "Gun Doubles Left");
  await expect(men(page)).toHaveCount(22);

  /** Where one side's men stand, in the order the field draws them. */
  const spots = (unit: "offense" | "defense") =>
    page
      .getByRole("img", { name: new RegExp(` ${unit} player$`) })
      .evaluateAll((group) =>
        group.map((man) => man.getAttribute("transform")),
      );
  const picked = inspector(page).getByRole("heading", {
    name: /players selected$/,
  });
  /** The field as buttons, for a Coach working without a pointer. */
  const listed = page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: /player$/ });
  const offense = await spots("offense");
  const defense = await spots("defense");
  expect(offense).toHaveLength(11);
  expect(offense).not.toContain(null);

  // Select the eleven offensive shadow men; hiding them lets them go and
  // takes them off the list of what can be picked.
  const offenseIds = await page
    .getByRole("img", { name: / offense player$/ })
    .evaluateAll((group) =>
      group
        .map((man) => man.getAttribute("data-scene-player"))
        .filter((id): id is string => id !== null),
    );
  await selectPlayers(page, offenseIds);
  await expect(picked).toHaveText("11 players selected");
  await expect(listed).toHaveCount(22);
  await page.keyboard.press("h");
  await expect(men(page)).toHaveCount(11);
  await expect.soft(picked).toHaveCount(0);
  await expect.soft(listed).toHaveCount(11);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("h");
  await expect(men(page)).toHaveCount(22);
  expect(await spots("offense")).toEqual(offense);
  expect(await spots("defense")).toEqual(defense);

  // With both sides picked, the defense stays picked and moves alone.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("h");
  await expect(men(page)).toHaveCount(11);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => spots("defense")).not.toEqual(defense);
  await settle(page);
  await page.screenshot({
    path: testInfo.outputPath("hidden-shadow-let-go.png"),
  });
  await page.keyboard.press("h");
  await expect(men(page)).toHaveCount(22);
  expect(await spots("offense")).toEqual(offense);
});
