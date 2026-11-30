import type { Page } from "@playwright/test";

import { expect, openGamePlans, test } from "./fixtures";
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
