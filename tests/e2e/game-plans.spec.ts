import type { Page, TestInfo } from "@playwright/test";

import { expect, openGamePlans, shellUnderTest, test } from "./fixtures";
import { toGamePlans } from "./next-library";
import {
  PLAN,
  gamePlansMain,
  openNextEditor,
  openReader,
  packetStatus,
  pinFonts,
  prepareForGame,
  reader,
  seedGamePlans,
  toNextGamePlans,
} from "./next-game-plans";

/**
 * Issue #66: a Game Plan is a curated, numbered view of the library. It is
 * kept on the device, prepared into a frozen revision, and the call sheet
 * reads that revision. A reload must find all of it again.
 */
test("builds a game plan from the library, prepares it, and keeps it across reload", async ({
  page,
}, testInfo) => {
  if (shellUnderTest === "next") {
    await buildPlanInNewShell(page, testInfo);
    return;
  }
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "View & library" }),
  ).toBeVisible();

  const workspace = await openGamePlans(page);
  await expect(workspace).toBeVisible();

  await workspace.getByRole("button", { name: "New plan" }).click();
  await workspace.getByLabel("Plan name").fill("Week 3");
  await workspace.getByLabel("Opponent").fill("Central");
  await workspace.getByRole("button", { name: "Create plan" }).click();
  await expect(
    workspace.getByRole("button", { name: "Openers", exact: true }),
  ).toBeVisible();

  // Pick from the library with the count stated before anything is added.
  const stick = workspace.getByRole("checkbox", { name: /^Stick — Thunder$/ });
  await stick.check();
  await workspace.getByRole("checkbox", { name: /^Four Verticals/ }).check();
  await expect(workspace.locator("[data-preview]")).toContainText(
    "2 new calls",
  );
  await workspace.getByRole("button", { name: /^Add 2 to plan/ }).click();
  await expect(
    workspace.getByLabel("Call number for Stick — Thunder"),
  ).toBeVisible();

  const codes = workspace.getByLabel(/^Call number for/);
  await codes.first().fill("12");
  await codes.first().press("Enter");
  await codes.nth(1).fill("12");
  await codes.nth(1).press("Enter");
  await expect(
    workspace.getByText(/already a call in this plan/),
  ).toBeVisible();
  await codes.nth(1).fill("7");
  await codes.nth(1).press("Enter");

  await workspace.getByRole("button", { name: "Prepare for game" }).click();
  await expect(workspace.getByText(/^Prepared/)).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("game-plan-editor.png"),
    fullPage: false,
  });

  const popup = page.waitForEvent("popup");
  await workspace.getByRole("button", { name: "Call sheet" }).click();
  const sheet = await popup;
  await expect(sheet.locator("body")).toContainText("Week 3");
  await expect(sheet.locator("body")).toContainText("12");
  await expect(sheet.locator("body")).toContainText("Stick — Thunder");
  await sheet.close();

  await page.reload();
  await expect(
    page.getByRole("button", { name: "View & library" }),
  ).toBeVisible();
  const again = await openGamePlans(page);
  await again.getByRole("button", { name: /^Week 3 /, exact: false }).click();
  await expect(again.getByLabel(/^Call number for/).first()).toHaveValue("12");
  await expect(again.getByText(/^Prepared/)).toBeVisible();
});

/**
 * The same story on the new shell's Game Plans page: a plan made from its
 * dialog, two Calls from "+ Add calls", a refused number, the packet
 * prepared and its call sheet printed, and all of it found after a reload.
 */
async function buildPlanInNewShell(page: Page, testInfo: TestInfo) {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  const main = await toGamePlans(page);
  await main.getByRole("button", { name: "+ New Game Plan" }).click();
  const created = page.getByRole("dialog", { name: "New Game Plan" });
  await created.getByRole("textbox", { name: "Plan name" }).fill("Week 3");
  await created.getByRole("textbox", { name: "Opponent" }).fill("Central");
  await created.getByRole("button", { name: "Create plan" }).click();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Week 3");

  // Pick from the library with the count stated before anything is added.
  await main.getByRole("button", { name: "+ Add calls" }).click();
  const picker = page.getByRole("dialog", { name: "Add calls" });
  await picker
    .getByRole("option", { name: "Stick — Thunder", exact: true })
    .click();
  await picker.getByRole("option", { name: "Four Verticals" }).click();
  await expect(picker.locator("[data-preview]")).toHaveText("2 new calls");
  await picker.getByRole("button", { name: "Add 2 to plan" }).click();
  await expect(picker).toBeHidden();

  const codes = main.getByRole("textbox", { name: /^Call number for/ });
  await codes.nth(0).fill("12");
  await codes.nth(0).press("Enter");
  await codes.nth(1).fill("12");
  await codes.nth(1).press("Enter");
  await expect(main.getByRole("status")).toContainText("Stick — Thunder");
  await codes.nth(1).fill("7");
  await codes.nth(1).press("Enter");
  await expect(main.getByRole("status")).toHaveCount(0);

  await prepareForGame(page);
  await page.screenshot({
    path: testInfo.outputPath("game-plan-editor.png"),
    fullPage: false,
  });

  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Call sheet (2-col)" }).click();
  const sheet = await popup;
  await expect(sheet.locator("body")).toContainText("Week 3");
  await expect(sheet.locator("body")).toContainText("12");
  await expect(sheet.locator("body")).toContainText("Stick — Thunder");
  await sheet.close();

  await page.reload();
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  const again = await toGamePlans(page);
  await expect(again.getByRole("heading", { level: 1 })).toHaveText("Week 3");
  await expect(codes.first()).toHaveValue("12");
  await expect(packetStatus(page)).toHaveText(
    /Revision \d+ is frozen for print and the Game Day reader\./,
  );
}

/**
 * Game Plans in the new shell (#280, W-000020), drawn from the Paper kit's
 * boards 08 at 1440×960 and 22 at 834×1194, and the Game Day reader from
 * board 21 at 1194×834 on the iPad. The reader shows the plan's Prepared
 * Revision, so a Play renamed after "Prepare for game" still reads as it
 * was prepared, while the page says the plan is behind. A plan never
 * prepared opens in the reader on its live version, and says so.
 *
 * Ends on the baselines game-plans-board-08-1440x960.png,
 * game-plans-board-22-834x1194.png and game-day-reader-board-21.png, and
 * on the pictures each test saves. The phone reader, board 20, is in
 * phone-game-day-reader.spec.ts.
 */
const CI_RASTERIZATION_DELTA = 0.02;

/** WebKit takes a while to draw a high-density screen twice over. */
const SCREENSHOT_TIMEOUT = 20_000;

/** Renames the open Play: a double-click on its tab, as the new shell does. */
const renameOpenPlay = async (page: Page, name: string) => {
  const tabs = page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("navigation", { name: "Open Plays" });
  await tabs.locator("[aria-current=page] .next-tab-open").dblclick();
  const field = tabs.getByRole("textbox", { name: "Play name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible();
};

/** "Edit Four Verticals" on its Call, then a new name in the editor. */
const renameFourVerticals = async (page: Page, name: string) => {
  await gamePlansMain(page)
    .getByRole("button", { name: "Edit Four Verticals" })
    .first()
    .click();
  await expect(
    page.getByRole("img", { name: "Four Verticals football play" }),
  ).toBeVisible();
  await renameOpenPlay(page, name);
};

test.describe("Game Plans in the new shell", () => {
  test.describe.configure({ timeout: 60_000 });

  test("matches board 08 at 1440×960, prepares a plan, and says when it falls behind", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "A desktop baseline.");
    await openNextEditor(page);
    await seedGamePlans(page);
    const main = await toNextGamePlans(page);
    const plans = page.getByRole("navigation", { name: "Plans" });
    await expect(plans.locator(".gp-plan-row")).toHaveText([
      "Week 4 vs Central7 calls · Not prepared yet",
      "Week 3 vs Oakridge2 calls · Not prepared yet",
      "Two-Minute Package1 call · Not prepared yet",
    ]);
    await expect(main.locator(".gp-call")).toHaveCount(9);
    await expect(packetStatus(page)).toHaveText(/^Not prepared yet\./);

    await prepareForGame(page);
    await expect(
      page.getByRole("complementary", { name: "Prepared packet" }),
    ).toContainText("Prepared");
    await expect(plans.locator(".gp-plan-row").first()).toContainText(
      "7 calls · Prepared",
    );

    await pinFonts(page);
    await expect(page).toHaveScreenshot("game-plans-board-08-1440x960.png", {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    });

    // A Play renamed after "Prepare for game" leaves the plan behind.
    await renameFourVerticals(page, "Four Verticals Switch");
    await toNextGamePlans(page);
    await expect(packetStatus(page)).toHaveText(
      "The plan is behind Revision 1. Four Verticals Switch changed since. Prepare for game again before you print.",
    );
    await expect(
      page.getByRole("complementary", { name: "Prepared packet" }),
    ).toContainText("Behind");
    await page.screenshot({
      path: testInfo.outputPath("game-plans-behind.png"),
      animations: "disabled",
    });
  });

  test("the Game Day reader shows the Prepared Revision after a Play is renamed", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Desktop steps.");
    await openNextEditor(page);
    await seedGamePlans(page);
    await toNextGamePlans(page);
    await prepareForGame(page);
    await renameFourVerticals(page, "Four Verticals Switch");
    const main = await toNextGamePlans(page);
    // The page reads the live library.
    await expect(
      main.getByRole("button", { name: "Edit Four Verticals Switch" }),
    ).toHaveCount(2);

    const shown = await openReader(page);
    await expect(shown.getByRole("heading", { level: 1 })).toHaveText(PLAN);
    await expect(shown).toContainText("Call 1 of 9 · Revision 1");
    await shown
      .getByRole("navigation", { name: "Calls" })
      .getByRole("button", { name: /^102/ })
      .first()
      .click();
    // The reader reads the packet: the name the Play was prepared under.
    await expect(shown.getByRole("heading", { level: 2 })).toHaveText(
      "Four Verticals",
    );
    await expect(shown).not.toContainText("Four Verticals Switch");
    await expect(
      shown.getByRole("img", { name: "Four Verticals football play" }),
    ).toBeVisible();
    await expect(shown.getByText("Back shoulder to Z")).toBeVisible();
    await expect(shown.getByRole("status")).toHaveCount(0);

    // ArrowRight calls the next Play; Back returns to the plan.
    await page.keyboard.press("ArrowRight");
    await expect(shown).toContainText("Call 3 of 9 · Revision 1");
    await expect(shown.getByRole("heading", { level: 2 })).toHaveText(
      "Outside Zone — Pull",
    );
    await page.screenshot({
      path: testInfo.outputPath("game-day-reader-prepared.png"),
      animations: "disabled",
    });
    await shown.getByRole("button", { name: "Back to Game Plans" }).click();
    await expect(gamePlansMain(page)).toBeVisible();

    // "G" opens it again from the page.
    await page.keyboard.press("g");
    await expect(reader(page)).toBeVisible();
  });

  test("a plan never prepared opens in the reader on its live version, and says so", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Desktop steps.");
    await openNextEditor(page);
    await seedGamePlans(page);
    await toNextGamePlans(page);
    await renameFourVerticals(page, "Four Verticals Switch");
    await toNextGamePlans(page);
    await expect(packetStatus(page)).toHaveText(/^Not prepared yet\./);
    await expect(
      page.getByRole("button", { name: "Call sheet (2-col)" }),
    ).toBeDisabled();

    const shown = await openReader(page);
    await expect(shown.getByRole("status")).toHaveText(
      "This plan is not prepared, so you are reading its live version. Prepare for game to freeze it for the sideline.",
    );
    await expect(shown).toContainText("Call 1 of 9 · Not prepared");
    await shown.getByRole("button", { name: /^Next call/ }).click();
    await expect(shown.getByRole("heading", { level: 2 })).toHaveText(
      "Four Verticals Switch",
    );
    await expect(
      shown.getByRole("img", { name: "Four Verticals Switch football play" }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("game-day-reader-not-prepared.png"),
      animations: "disabled",
    });
  });

  test("starts a plan, adds calls from the Playbook, and numbers them", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Desktop steps.");
    await openNextEditor(page);
    await page
      .getByRole("banner", { name: "Tab bar" })
      .getByRole("button", { name: "Game Plans", exact: true })
      .click();
    const main = gamePlansMain(page);
    await expect(
      main.getByRole("heading", { name: "No Game Plans yet" }),
    ).toBeVisible({ timeout: 30_000 });

    await main.getByRole("button", { name: "+ New Game Plan" }).click();
    const created = page.getByRole("dialog", { name: "New Game Plan" });
    await created.getByRole("textbox", { name: "Plan name" }).fill("Week 5");
    await created.getByRole("textbox", { name: "Opponent" }).fill("Lincoln");
    await created.getByRole("button", { name: "Create plan" }).click();
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Week 5");
    await expect(main).toContainText("Offense · vs Lincoln · 0 calls");

    await main.getByRole("button", { name: "+ Add calls" }).click();
    const picker = page.getByRole("dialog", { name: "Add calls" });
    await picker
      .getByRole("option", { name: "Stick — Thunder", exact: true })
      .click();
    await picker.getByRole("option", { name: "Four Verticals" }).click();
    await expect(picker.locator("[data-preview]")).toHaveText("2 new calls");
    await picker.getByRole("button", { name: "Add 2 to plan" }).click();
    await expect(picker).toBeHidden();
    await expect(main.locator(".gp-call")).toHaveCount(2);

    // A number another Call holds is refused, and says whose it is.
    const codes = main.getByRole("textbox", { name: /^Call number for/ });
    await codes.nth(0).fill("12");
    await codes.nth(0).press("Enter");
    await codes.nth(1).fill("12");
    await codes.nth(1).press("Enter");
    await expect(main.getByRole("status")).toContainText("Stick — Thunder");
    await codes.nth(1).fill("7");
    await codes.nth(1).press("Enter");
    await expect(main.getByRole("status")).toHaveCount(0);
    await main
      .getByRole("textbox", { name: "Note for Four Verticals" })
      .fill("Back shoulder to Z");
    await main
      .getByRole("textbox", { name: "Note for Four Verticals" })
      .press("Enter");

    // The plan is kept on the device: a reload finds the numbers and the note.
    await page.reload();
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible({ timeout: 30_000 });
    await page
      .getByRole("banner", { name: "Tab bar" })
      .getByRole("button", { name: "Game Plans", exact: true })
      .click();
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Week 5");
    await expect(codes.nth(0)).toHaveValue("12");
    await expect(codes.nth(1)).toHaveValue("7");
    await expect(
      main.getByRole("textbox", { name: "Note for Four Verticals" }),
    ).toHaveValue("Back shoulder to Z");
    await page.screenshot({
      path: testInfo.outputPath("game-plans-new-plan.png"),
      animations: "disabled",
    });
  });

  test("renames, duplicates and deletes a plan from its menu on the list of plans", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Desktop steps.");
    await openNextEditor(page);
    await seedGamePlans(page);
    const main = await toNextGamePlans(page);
    const plans = page.getByRole("navigation", { name: "Plans" });
    const planMenu = async (name: string) => {
      await plans.getByRole("button", { name: `More for ${name}` }).click();
      return page.getByRole("menu", { name: `More for ${name}` });
    };

    // Rename keeps the plan open, with its Calls.
    await (
      await planMenu(PLAN)
    )
      .getByRole("menuitem", { name: "Rename…" })
      .click();
    const rename = page.getByRole("dialog", { name: "Rename Game Plan" });
    const name = rename.getByRole("textbox", { name: "Plan name" });
    await expect(name).toBeFocused();
    await expect(name).toHaveValue(PLAN);
    await name.fill("Week 4 vs Central Catholic");
    await name.press("Enter");
    await expect(rename).toBeHidden();
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(
      "Week 4 vs Central Catholic",
    );
    await expect(main.locator(".gp-call")).toHaveCount(9);
    await expect(plans.locator(".gp-plan-row").first()).toContainText(
      "Week 4 vs Central Catholic",
    );

    // Duplicate opens the copy, with every Call and none of it prepared.
    await (
      await planMenu("Week 4 vs Central Catholic")
    )
      .getByRole("menuitem", { name: "Duplicate…" })
      .click();
    const copy = page.getByRole("dialog", { name: "Duplicate Game Plan" });
    await expect(copy.getByRole("textbox", { name: "Plan name" })).toHaveValue(
      "Week 4 vs Central Catholic copy",
    );
    await copy.getByRole("textbox", { name: "Plan name" }).fill("Week 9");
    await copy.getByRole("button", { name: "Duplicate" }).click();
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Week 9");
    await expect(main.locator(".gp-call")).toHaveCount(9);
    await expect(plans.locator(".gp-plan-row")).toHaveCount(4);

    // Delete asks first. Keep leaves the plan where it was.
    await (
      await planMenu("Week 9")
    )
      .getByRole("menuitem", { name: "Delete…" })
      .click();
    const ask = page.getByRole("alertdialog", { name: "Delete Game Plan" });
    await expect(ask).toContainText("Delete Week 9?");
    await ask.getByRole("button", { name: "Keep" }).click();
    await expect(plans.locator(".gp-plan-row")).toHaveCount(4);
    await (
      await planMenu("Week 9")
    )
      .getByRole("menuitem", { name: "Delete…" })
      .click();
    await ask.getByRole("button", { name: "Delete" }).click();
    await expect(plans.locator(".gp-plan-row")).toHaveCount(3);
    await expect(plans).not.toContainText("Week 9");
    // Another plan opens in its place.
    await expect(main.getByRole("heading", { level: 1 })).not.toHaveText(
      "Week 9",
    );

    // Kept on the device.
    await page.reload();
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible({ timeout: 30_000 });
    await page
      .getByRole("banner", { name: "Tab bar" })
      .getByRole("button", { name: "Game Plans", exact: true })
      .click();
    await expect(plans.locator(".gp-plan-name")).toHaveText([
      "Week 4 vs Central Catholic",
      "Week 3 vs Oakridge",
      "Two-Minute Package",
    ]);
    await page.screenshot({
      path: testInfo.outputPath("game-plans-plan-menu.png"),
      animations: "disabled",
    });
  });

  test.describe("on an iPad held upright", () => {
    test.use({
      viewport: { width: 834, height: 1194 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
    });

    test("matches board 22 at 834×1194, with the packet folded in above the Calls", async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "A Chromium baseline.");
      await openNextEditor(page);
      await seedGamePlans(page);
      const main = await toNextGamePlans(page);
      await expect(
        page.getByRole("navigation", { name: "Plans" }),
      ).toBeHidden();
      await expect(
        page.getByRole("complementary", { name: "Prepared packet" }),
      ).toHaveCount(0);
      await prepareForGame(page);

      // The packet is a card in the page, above the first Call.
      const packet = main.getByRole("region", { name: "Prepared packet" });
      const card = await packet.boundingBox();
      const first = await main.locator(".gp-call").first().boundingBox();
      expect(card).not.toBeNull();
      expect(first).not.toBeNull();
      expect(card!.y + card!.height).toBeLessThanOrEqual(first!.y);
      expect(card!.width).toBeGreaterThan(780);

      await pinFonts(page);
      await expect(page).toHaveScreenshot("game-plans-board-22-834x1194.png", {
        animations: "disabled",
        caret: "hide",
        maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
      });

      // Under 1024 px the plan list is a drawer.
      await main.getByRole("button", { name: "Plans" }).click();
      const drawer = page.getByRole("dialog", { name: "Plans" });
      await expect(drawer.locator(".gp-plan-row")).toHaveCount(3);
      await page.screenshot({
        path: testInfo.outputPath("game-plans-ipad-drawer.png"),
        animations: "disabled",
      });
      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
    });
  });

  test("the Game Day reader matches board 21 at 1194×834", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "webkit-ipad", "An iPad baseline.");
    await openNextEditor(page);
    await seedGamePlans(page);
    await toNextGamePlans(page);
    await prepareForGame(page);
    const shown = await openReader(page);
    await shown
      .getByRole("navigation", { name: "Calls" })
      .getByRole("button", { name: /^102/ })
      .first()
      .click();
    await expect(shown).toContainText("Call 2 of 9 · Revision 1");
    await expect(
      shown.getByRole("img", { name: "Four Verticals football play" }),
    ).toBeVisible();

    await pinFonts(page);
    await expect(page).toHaveScreenshot("game-day-reader-board-21.png", {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
      timeout: SCREENSHOT_TIMEOUT,
    });
    await page.screenshot({
      path: testInfo.outputPath("game-day-reader-ipad.png"),
      animations: "disabled",
    });
  });
});

/**
 * The Game Plans screens no board drew before W-000022, from boards 63 to
 * 67: "+ Add calls" saying which Plays the plan already calls, a Call's
 * menu and grip, a Section's menu, a plan with no Calls, and the Game Day
 * reader on a desk with "Up next". Removing a Section keeps its Calls in
 * the plan, under "Unsectioned". Each test takes its board's baseline, then
 * saves a picture of the page it leaves the Coach on.
 */
test.describe("Game Plans in the new shell, boards 63 to 67", () => {
  test.describe.configure({ timeout: 90_000 });
  // The spec runs on chromium and webkit-ipad; these baselines are the desk's.
  test.skip(({ browserName }) => browserName !== "chromium", "Desk baselines.");

  const board = async (page: Page, name: string) => {
    await pinFonts(page);
    await expect(page).toHaveScreenshot(name, {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
    });
  };
  const section = (page: Page, name: string) =>
    gamePlansMain(page).getByRole("region", { name, exact: true });
  const callNames = (page: Page, name: string) =>
    section(page, name).locator(".gp-call-name");
  const subtitle = (page: Page) => gamePlansMain(page).locator(".gp-title-sub");

  test("matches board 63: Add calls says which Plays the plan already calls", async ({
    page,
  }, testInfo) => {
    await openNextEditor(page);
    await seedGamePlans(page);
    const main = await toNextGamePlans(page);
    await prepareForGame(page);

    await main.getByRole("button", { name: "+ Add calls" }).click();
    const picker = page.getByRole("dialog", { name: "Add calls" });
    await expect(
      picker.getByRole("option", { name: "Four Verticals" }),
    ).toContainText("Offense · In the plan as 102");
    await expect(
      picker.getByRole("option", { name: "Cover 3 — Fire Zone" }),
    ).not.toContainText("In the plan");
    await picker.getByRole("option", { name: "Cover 3 — Fire Zone" }).click();
    await picker.getByRole("option", { name: "Four Verticals" }).click();
    await picker.getByRole("button", { name: /Section/ }).click();
    await page
      .getByRole("option", { name: "3rd & Medium (4–7)", exact: true })
      .click();
    await expect(picker.locator("[data-preview]")).toHaveText(
      "1 new call · 1 already in the plan, placed in 3rd & Medium (4–7)",
    );
    await board(page, "game-plans-add-calls-1440x960.png");

    await picker.getByRole("button", { name: "Add 2 to plan" }).click();
    await expect(picker).toBeHidden();
    await expect(callNames(page, "3rd & Medium (4–7)")).toHaveText([
      "Stick — Thunder — Gun Trips Right",
      "Stick — Thunder — Gun Doubles Left",
      "Stick — Thunder — Gun Doubles Right",
      "Cover 3 — Fire Zone",
      "Four Verticals",
    ]);
    // Four Verticals keeps its one Call: the plan counts 8, not 9.
    await expect(subtitle(page)).toContainText("8 calls");
    await page.screenshot({
      path: testInfo.outputPath("game-plans-calls-added.png"),
      animations: "disabled",
    });
  });

  test("matches board 64: a Call moves by its menu, its grip and the keyboard", async ({
    page,
  }, testInfo) => {
    await openNextEditor(page);
    await seedGamePlans(page);
    const main = await toNextGamePlans(page);
    await prepareForGame(page);

    await main
      .getByRole("button", { name: "More for Outside Zone — Pull" })
      .first()
      .click();
    const menu = page.getByRole("menu", {
      name: "More for Outside Zone — Pull",
    });
    await expect(menu.getByRole("menuitem")).toHaveText([
      "Move up⌥↑",
      "Move down⌥↓",
      "3rd & Medium (4–7)",
      "Red zone (inside the 10)",
      "Take out of this Section",
      "Remove from plan",
    ]);
    await board(page, "game-plans-move-call-1440x960.png");

    await menu.getByRole("menuitem", { name: "Move up" }).click();
    await expect(callNames(page, "1st & 10 Base")).toHaveText([
      "Stick — Thunder",
      "Outside Zone — Pull",
      "Four Verticals",
    ]);

    // The grip drags a Call into another Section, in the place it lands.
    await section(page, "3rd & Medium (4–7)")
      .locator(".gp-call")
      .first()
      .locator(".gp-call-grip")
      .dragTo(section(page, "1st & 10 Base").locator(".gp-call").first());
    await expect(callNames(page, "1st & 10 Base")).toHaveText([
      "Stick — Thunder — Gun Trips Right",
      "Stick — Thunder",
      "Outside Zone — Pull",
      "Four Verticals",
    ]);
    await expect(callNames(page, "3rd & Medium (4–7)")).toHaveCount(2);

    // Alt and an arrow move the Call whose field has the focus.
    await main
      .getByRole("textbox", {
        name: "Note for Stick — Thunder — Gun Trips Right",
      })
      .focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(callNames(page, "1st & 10 Base").nth(1)).toHaveText(
      "Stick — Thunder — Gun Trips Right",
    );

    // "Remove from plan" offers Undo, and Undo puts the Call back.
    await main
      .getByRole("button", { name: "More for Stick — Thunder — Red zone" })
      .click();
    await page.getByRole("menuitem", { name: "Remove from plan" }).click();
    await expect(subtitle(page)).toContainText("6 calls");
    await expect(main.getByRole("status")).toHaveText(
      "Removed Stick — Thunder — Red zone from the plan.Undo",
    );
    await main.getByRole("button", { name: "Undo" }).click();
    await expect(subtitle(page)).toContainText("7 calls");
    await expect(callNames(page, "Red zone (inside the 10)")).toHaveText([
      "Stick — Thunder — Red zone",
      "Four Verticals",
      "Outside Zone — Pull",
    ]);

    // The order is kept on the device.
    await page.reload();
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible({ timeout: 30_000 });
    await toNextGamePlans(page);
    await expect(callNames(page, "1st & 10 Base")).toHaveText([
      "Stick — Thunder",
      "Stick — Thunder — Gun Trips Right",
      "Outside Zone — Pull",
      "Four Verticals",
    ]);
    await page.screenshot({
      path: testInfo.outputPath("game-plans-calls-moved.png"),
      animations: "disabled",
    });
  });

  test("matches board 65: a Section is renamed and moved, and removing it keeps its Calls", async ({
    page,
  }, testInfo) => {
    await openNextEditor(page);
    await seedGamePlans(page);
    const main = await toNextGamePlans(page);
    await prepareForGame(page);

    await main
      .getByRole("button", { name: "More for 3rd & Medium (4–7)" })
      .click();
    const menu = page.getByRole("menu", {
      name: "More for 3rd & Medium (4–7)",
    });
    await expect(menu.getByRole("menuitem")).toHaveText([
      "Rename",
      "Move up",
      "Move down",
      "Sort by call number",
      "Remove Section",
    ]);
    await board(page, "game-plans-sections-1440x960.png");

    await menu.getByRole("menuitem", { name: "Rename" }).click();
    // The field opens with the caret in it and the old name selected.
    const field = main.getByRole("textbox", { name: "Section name" });
    await expect(field).toBeFocused();
    await page.keyboard.type("3rd & Long");
    await page.keyboard.press("Enter");
    await main.getByRole("button", { name: "More for 3rd & Long" }).click();
    await page.getByRole("menuitem", { name: "Move up" }).click();
    const headings = main.getByRole("heading", { level: 2 });
    await expect(headings).toHaveText([
      "3rd & Long",
      "1st & 10 Base",
      "Red zone (inside the 10)",
    ]);

    // Removing the Section keeps its three Calls in the plan, under Unsectioned.
    await main.getByRole("button", { name: "More for 3rd & Long" }).click();
    await page.getByRole("menuitem", { name: "Remove Section" }).click();
    await expect(main.getByRole("status")).toHaveText(
      "Removed 3rd & Long. Its calls stay in the plan.Undo",
    );
    await expect(headings).toHaveText([
      "1st & 10 Base",
      "Red zone (inside the 10)",
      "Unsectioned",
    ]);
    const kept = [
      "Stick — Thunder — Gun Trips Right",
      "Stick — Thunder — Gun Doubles Left",
      "Stick — Thunder — Gun Doubles Right",
    ];
    await expect(callNames(page, "Unsectioned")).toHaveText(kept);
    await expect(subtitle(page)).toContainText("7 calls");
    await expect(main.locator(".gp-call")).toHaveCount(9);

    // A new Section, and a kept Call moved into it.
    await main.getByRole("button", { name: "+ New Section" }).click();
    await expect(
      main.getByRole("textbox", { name: "New Section name" }),
    ).toBeFocused();
    await page.keyboard.type("Goal line");
    await page.keyboard.press("Enter");
    await expect(section(page, "Goal line")).toContainText(
      "No calls in this Section yet.",
    );
    await main
      .getByRole("button", {
        name: "More for Stick — Thunder — Gun Doubles Right",
      })
      .click();
    await page.getByRole("menuitem", { name: "Goal line" }).click();
    await expect(callNames(page, "Goal line")).toHaveText([
      "Stick — Thunder — Gun Doubles Right",
    ]);

    // After a reload the plan still lists every Call.
    await page.reload();
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible({ timeout: 30_000 });
    await toNextGamePlans(page);
    await expect(callNames(page, "Unsectioned")).toHaveText(kept.slice(0, 2));
    await expect(main.locator(".gp-call")).toHaveCount(9);
    await page.screenshot({
      path: testInfo.outputPath("game-plans-section-removed.png"),
      animations: "disabled",
    });
  });

  test("matches board 66: a new plan with no Calls", async ({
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
    await created.getByRole("textbox", { name: "Opponent" }).fill("Lincoln");
    await created.getByRole("button", { name: "Create plan" }).click();
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(
      "Week 5 vs Lincoln",
    );
    await expect(subtitle(page)).toHaveText(
      "Offense · vs Lincoln · 0 calls · Not prepared yet",
    );
    await expect(main.getByRole("heading", { level: 2 })).toHaveText([
      "No calls yet",
      "Openers",
      "1st & 10",
      "3rd down",
      "Red zone",
      "Two minute",
    ]);
    await expect(
      main.getByRole("button", { name: "Prepare for game" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Call sheet (2-col)" }),
    ).toBeDisabled();
    await page.mouse.move(700, 900);
    await board(page, "game-plans-empty-1440x960.png");
    await page.screenshot({
      path: testInfo.outputPath("game-plans-empty-plan.png"),
      animations: "disabled",
    });
  });

  test("matches board 67: the Game Day reader on a desk shows what comes next", async ({
    page,
  }, testInfo) => {
    await openNextEditor(page);
    await seedGamePlans(page);
    await toNextGamePlans(page);
    await prepareForGame(page);
    const shown = await openReader(page);
    await shown
      .getByRole("navigation", { name: "Calls" })
      .getByRole("button", { name: /^102/ })
      .first()
      .click();
    const next = shown.getByRole("complementary", { name: "Up next" });
    await expect(next).toContainText("Call 3 of 9");
    await expect(next).toContainText("Outside Zone — Pull");
    await expect(next).toContainText("Pull BSG and BST");
    await expect(next.getByRole("button")).toHaveText([
      "301Stick — Thunder — Gun Trips Right",
      "302Stick — Thunder — Gun Doubles Left",
    ]);
    await board(page, "game-day-reader-desktop-1440x960.png");

    // A Call after that is one press away.
    await next.getByRole("button", { name: /^301/ }).click();
    await expect(shown).toContainText("Call 4 of 9 · Revision 1");
    await expect(shown.getByRole("heading", { level: 2 })).toHaveText(
      "Stick — Thunder — Gun Trips Right",
    );
    await page.screenshot({
      path: testInfo.outputPath("game-day-reader-desktop.png"),
      animations: "disabled",
    });
  });
});
