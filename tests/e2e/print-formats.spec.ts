import { readFile } from "node:fs/promises";

import { expect, test, type Locator, type Page } from "@playwright/test";

import { openGamePlans, savedOnDevice } from "./fixtures";
import { backToEditor } from "./next-chrome";
import { prepareForGame } from "./next-game-plans";
import { renamePlay } from "./next-inspector";
import {
  cleanDevice,
  expectBoard,
  openPrintExport,
  preview,
} from "./print-formats";

/**
 * W-000025 (#299): the other four print formats in Print & export, drawn
 * from the Paper kit's boards 52 to 56.
 * "Coordinator call sheet", "Wristband", "Binder playbook" and "Handout"
 * open on the Field sheet's screen with Options of their own, and each
 * saves a PDF. A Game Plan prints from its Prepared Revision: a Play
 * renamed after the plan was prepared prints under its old name until the
 * Coach picks the plan's current plays.
 *
 * The plan is made and prepared on the Game Plans page. The clock is fixed
 * so the prepared stamp, and so every baseline, is the same on each run.
 */
test.describe("the other four print formats (W-000025)", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "The boards are drawn in Chromium",
  );
  test.use({ timezoneId: "UTC", locale: "en-US" });

  /**
   * "Week 5": Stick — Thunder as call 12 and Four Verticals as call 7,
   * prepared for game, then Stick — Thunder renamed Stick — Lightning.
   */
  async function preparePlanThenRename(page: Page) {
    await page.goto("/?seed=starter");
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible({ timeout: 30_000 });
    const plans = await openGamePlans(page);
    await plans.getByRole("button", { name: "+ New Game Plan" }).click();
    const created = page.getByRole("dialog", { name: "New Game Plan" });
    await created.getByRole("textbox", { name: "Plan name" }).fill("Week 5");
    await created.getByRole("button", { name: "Create plan" }).click();
    await plans.getByRole("button", { name: "+ Add calls" }).click();
    const picker = page.getByRole("dialog", { name: "Add calls" });
    await picker
      .getByRole("option", { name: "Stick — Thunder", exact: true })
      .click();
    await picker.getByRole("option", { name: "Four Verticals" }).click();
    await picker.getByRole("button", { name: "Add 2 to plan" }).click();
    await expect(picker).toBeHidden();
    const codes = plans.getByRole("textbox", { name: /^Call number for/ });
    await codes.first().fill("12");
    await codes.first().press("Enter");
    await codes.nth(1).fill("7");
    await codes.nth(1).press("Enter");
    await prepareForGame(page);

    await backToEditor(page, "Stick — Thunder");
    await renamePlay(page, "Stick — Lightning");
    await expect(
      page.getByRole("img", { name: "Stick — Lightning football play" }),
    ).toBeVisible();
    await expect(savedOnDevice(page)).toBeVisible();
  }

  async function pickFormat(screen: Locator, name: string) {
    await screen
      .getByRole("radiogroup", { name: "Format" })
      .getByText(name, { exact: true })
      .click();
  }

  /** Saves the format's PDF to the test's output and reads it back. */
  async function savePdf(
    page: Page,
    file: string,
    testInfo: { outputPath: (name: string) => string },
  ) {
    const screen = page.getByRole("region", { name: "Print & export" });
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      screen.getByRole("button", { name: "Save as PDF…" }).click(),
    ]);
    const path = testInfo.outputPath(file);
    await download.saveAs(path);
    await expect(screen.getByRole("status", { name: "Outcome" })).toHaveText(
      "Saved to your downloads.",
    );
    const pdf = await readFile(path);
    const text = pdf.toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    const start = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    expect(text.slice(start, start + 4)).toBe("xref");
    const pages = pdfPages(pdf);
    // Every page carries a drawing: a blank Letter page at 150 dpi is about
    // 14 kB of JPEG, and the barest printed page, a section divider, twice that.
    for (const size of imageSizes(text)) expect(size).toBeGreaterThan(20_000);
    return { name: download.suggestedFilename(), text, pages };
  }

  test.describe("at 1440×960, under a mouse", () => {
    test.use({ viewport: { width: 1440, height: 960 } });

    test("a Game Plan's call sheet, wristband and handout print from its Prepared Revision, and each format saves a PDF", async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000);
      await cleanDevice(page);
      await preparePlanThenRename(page);
      const screen = await openPrintExport(page);

      await screen
        .getByRole("radiogroup", { name: "Source" })
        .getByText("Game plan", { exact: true })
        .click();
      await pickFormat(screen, "Coordinator call sheet");
      const prints = screen.getByRole("region", { name: "What prints" });
      await expect(prints).toContainText("Week 5 · Offense · 2 plays");
      await expect(prints).toContainText("prepared 13 Sep 2026");

      // The call sheet prints the Play as it was prepared.
      await expect(preview(page)).toContainText("Week 5");
      await expect(preview(page)).toContainText("Stick — Thunder");
      await expect(preview(page)).not.toContainText("Stick — Lightning");
      await screen.getByRole("button", { name: /^Print…/ }).click();
      await expect(screen.getByRole("status", { name: "Outcome" })).toHaveText(
        "Sent to print.",
      );

      // Its own Options lay the sheet out, and the preview follows.
      const layout = screen.getByRole("group", { name: "Call sheet layout" });
      await layout.getByRole("radio", { name: "Two sides" }).click();
      await expect(preview(page)).toContainText("Side 1 of 2");
      await layout.getByRole("radio", { name: "One side" }).click();
      await layout.getByLabel("Title for Openers").fill("Script");
      await expect(preview(page)).toContainText("Script");

      const callSheet = await savePdf(page, "call-sheet.pdf", testInfo);
      expect(callSheet.name).toBe("Week 5 — Coordinator call sheet.pdf");
      expect(callSheet.pages).toBe(1);
      // Letter on its side, in points.
      expect(callSheet.text).toContain("/MediaBox [0 0 792 612]");

      // The plan's current plays carry the new name.
      const copy = screen.getByRole("radiogroup", { name: "Which copy" });
      await copy.getByRole("radio", { name: "Current plays" }).click();
      await expect(preview(page)).toContainText("Stick — Lightning");
      await copy.getByRole("radio", { name: "Prepared" }).click();
      await expect(preview(page)).toContainText("Stick — Thunder");

      // The wristband starts from the packet's own calls.
      await pickFormat(screen, "Wristband");
      const band = screen.getByRole("group", { name: "Wristband inserts" });
      await expect(
        band
          .getByRole("list", { name: "Calls on the band" })
          .getByRole("listitem"),
      ).toHaveCount(2);
      // Its cells draw each call's code over the Play's diagram, as prepared.
      await expect(preview(page).locator(".wc")).toHaveCount(2);
      await expect(preview(page)).toContainText(
        "Week 5 · Prepared 13 Sep 2026",
      );
      const wristband = await savePdf(page, "wristband.pdf", testInfo);
      expect(wristband.name).toBe("Week 5 — Wristband.pdf");
      expect(wristband.text).toContain("/MediaBox [0 0 612 792]");

      // The handout's cards come from the packet too.
      await pickFormat(screen, "Handout");
      await expect(
        screen.getByRole("group", { name: "Handout layout" }),
      ).toBeVisible();
      await expect(preview(page).locator(".hs.up2")).toHaveCount(1);
      await expect(preview(page)).toContainText("Stick — Thunder");
      await expect(preview(page)).not.toContainText("Stick — Lightning");
      const handout = await savePdf(page, "handout.pdf", testInfo);
      expect(handout.name).toBe("Week 5 — Handout.pdf");
      expect(handout.pages).toBe(1);

      // The binder numbers its pages off the preview, and the PDF has them all.
      await pickFormat(screen, "Binder playbook");
      await expect(
        preview(page).locator("[data-contents-for] .tp").first(),
      ).toHaveText(/^\d+$/);
      const sheets = await preview(page).locator("[data-book-page]").count();
      await expect(prints).toContainText(`${sheets} pages`);
      const binder = await savePdf(page, "binder.pdf", testInfo);
      expect(binder.name).toBe("Week 5 — Binder playbook.pdf");
      expect(binder.pages).toBeGreaterThanOrEqual(sheets);

      await page.screenshot({
        animations: "disabled",
        caret: "hide",
        path: testInfo.outputPath("print-formats.png"),
      });
    });

    for (const [number, radio, board, prints] of [
      [
        "52",
        "Coordinator call sheet",
        "print-call-sheet-board-52-1440x960.png",
        "Stick — Thunder",
      ],
      [
        "53",
        "Wristband",
        "print-wristband-board-53-1440x960.png",
        "Week 5 · Prepared 13 Sep 2026",
      ],
      [
        "55",
        "Handout",
        "print-handout-board-55-1440x960.png",
        "Stick — Thunder",
      ],
    ] as const) {
      test(`matches board ${number}: the ${radio} of the prepared plan`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await cleanDevice(page);
        await preparePlanThenRename(page);
        const screen = await openPrintExport(page);
        await screen
          .getByRole("radiogroup", { name: "Source" })
          .getByText("Game plan", { exact: true })
          .click();
        await pickFormat(screen, radio);
        await expect(preview(page)).toContainText(prints);
        await expect(
          screen.getByRole("region", { name: "What prints" }),
        ).toContainText(/\d+ pages?/);
        await expectBoard(page, board);
      });
    }

    test("matches board 54: the Binder playbook of the full playbook, in its order", async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await cleanDevice(page);
      const screen = await openPrintExport(page);
      await screen
        .getByRole("radiogroup", { name: "Source" })
        .getByText("Full playbook", { exact: true })
        .click();
      await pickFormat(screen, "Binder playbook");
      await expect(
        screen.getByRole("button", { name: /Print order/ }),
      ).toBeVisible();
      await expect(
        preview(page).locator("[data-contents-for] .tp").first(),
      ).toHaveText(/^\d+$/);
      await expect(
        screen.getByRole("region", { name: "What prints" }),
      ).toContainText(/\d+ pages/);
      await expectBoard(page, "print-binder-board-54-1440x960.png");
    });
  });
});

/** The byte length of each page's picture. */
function imageSizes(text: string): readonly number[] {
  return [...text.matchAll(/\/Subtype \/Image [^>]*\/Length (\d+)/g)].map(
    (match) => Number(match[1]),
  );
}

/** Pages in a PDF, by its page objects. */
function pdfPages(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? [])
    .length;
}
