import { expect, test } from "./fixtures";
import {
  cleanDevice,
  expectBoard,
  openPrintExport,
  preview,
} from "./print-formats";

/**
 * W-000025 (#299) on a phone: the new shell's Print & export puts the
 * Handout's Options under the paper, as board 56 draws it. It takes the
 * fixtures' page, which sends every page through the shell under test;
 * the board's page asks for the new shell by its URL in both runs.
 */
test.describe("the Handout on a phone in the new shell (W-000025)", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "The boards are drawn in Chromium",
  );
  test.use({ timezoneId: "UTC", locale: "en-US" });

  test.describe("at 390×844, under a finger", () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });

    test("matches board 56: the Handout of the open Play, its Options under the paper", async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await cleanDevice(page);
      const screen = await openPrintExport(page);
      // A tap, as a finger opens the list: a mouse press opens it under the
      // pointer and its release picks the format it lands on.
      await screen.getByRole("button", { name: /Format$/ }).tap();
      await page.getByRole("option", { name: "Handout", exact: true }).tap();
      await expect(
        screen.getByRole("group", { name: "Handout layout" }),
      ).toBeVisible();
      await expect(preview(page)).toContainText("Stick — Thunder");
      await expect(screen.getByRole("button", { name: /^Print…/ })).toHaveCSS(
        "height",
        "44px",
      );
      // The Format row keeps focus after its list closes, and Chrome rings
      // it. Board 56 draws the screen at rest, so the picture is taken
      // with nothing focused.
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await expectBoard(page, "print-handout-board-56-390x844.png");
    });
  });
});
