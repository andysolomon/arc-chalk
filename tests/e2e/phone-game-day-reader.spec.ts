import { expect, test } from "./fixtures";
import {
  PLAN,
  gamePlansShown,
  openNextEditor,
  packetStatus,
  pinFonts,
  reader,
  seedGamePlans,
} from "./next-game-plans";

/**
 * The Game Day reader on an iPhone (#280, W-000020), from the Paper kit's
 * board 20 at 390×844: the plan's Sections across the top, one Call large
 * with its note, and the previous and next Calls at the bottom under a
 * thumb. A phone reaches Game Plans with `?page=game-plans`, as it reaches
 * Playbooks with `?page=playbooks`.
 *
 * Ends on game-day-reader-board-20.png, a phone-webkit baseline, and on
 * the pictures the test saves on both phone projects.
 */
const CI_RASTERIZATION_DELTA = 0.02;

/** WebKit takes a while to draw a high-density screen twice over. */
const SCREENSHOT_TIMEOUT = 20_000;

test.describe("phone Game Day reader in the new shell", () => {
  test.describe.configure({ timeout: 60_000 });
  test.use({ viewport: { width: 390, height: 844 } });

  test("matches board 20 at 390×844 and steps through the Calls", async ({
    page,
  }, testInfo) => {
    await openNextEditor(page);
    await seedGamePlans(page);
    await page.goto("/?shell=next&seed=starter&page=game-plans");
    const main = await gamePlansShown(page);

    // The packet folds into the page above the Calls, one row per output.
    const packet = main.getByRole("region", { name: "Prepared packet" });
    await main.getByRole("button", { name: "Prepare for game" }).tap();
    await expect(packetStatus(page)).toHaveText(
      "Revision 1 is frozen for print and the Game Day reader.",
      { timeout: 15_000 },
    );
    await expect(packet.getByRole("button")).toHaveCount(4);
    await page.screenshot({
      path: testInfo.outputPath(
        `phone-game-plans-${testInfo.project.name}.png`,
      ),
      fullPage: true,
      animations: "disabled",
    });

    await packet.getByRole("button", { name: "Open Game Day reader" }).tap();
    const shown = reader(page);
    await expect(shown).toBeVisible();
    await expect(shown.getByRole("heading", { level: 1 })).toHaveText(PLAN);
    await expect(shown).toContainText("Call 1 of 9 · Revision 1");
    await shown
      .getByRole("button", { name: "Next call, Four Verticals" })
      .tap();
    await expect(shown).toContainText("Call 2 of 9 · Revision 1");
    await expect(shown.getByRole("heading", { level: 2 })).toHaveText(
      "Four Verticals",
    );
    await expect(
      shown.getByRole("img", { name: "Four Verticals football play" }),
    ).toBeVisible();

    // The Sections jump to their first Call.
    const sections = shown.getByRole("radiogroup", { name: "Sections" });
    await sections
      .getByRole("radio", { name: "Red zone (inside the 10)" })
      .tap();
    await expect(shown).toContainText("Call 7 of 9 · Revision 1");
    await sections.getByRole("radio", { name: "1st & 10 Base" }).tap();
    await shown
      .getByRole("button", { name: "Next call, Four Verticals" })
      .tap();
    await expect(shown).toContainText("Call 2 of 9 · Revision 1");

    // Every target is a finger's size, and nothing runs off the side.
    for (const button of await shown.getByRole("button").all()) {
      const box = await button.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      )
      .toBeLessThanOrEqual(0);

    await pinFonts(page);
    await page.screenshot({
      path: testInfo.outputPath(`game-day-reader-${testInfo.project.name}.png`),
      animations: "disabled",
    });
    if (testInfo.project.name === "phone-webkit") {
      await expect(page).toHaveScreenshot("game-day-reader-board-20.png", {
        animations: "disabled",
        caret: "hide",
        maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
        timeout: SCREENSHOT_TIMEOUT,
      });
    }
  });
});
