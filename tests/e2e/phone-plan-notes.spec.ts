import { writeFile } from "node:fs/promises";

import type { Locator } from "@playwright/test";

import { expect, test } from "./fixtures";
import { packetStatus } from "./next-game-plans";
import { phoneGamePlans } from "./next-phone";

/**
 * Issue #155 on a phone: the game-plan fields are the same ones, and a thumb
 * goes from the note straight to the section menu. The note and the number
 * typed go with the call, into the packet, and are there after a reload.
 * On the Game Plans page (#329) each Call has its number, its note across
 * the row and its "More" menu, which moves it to another Section. The plan
 * opens again on its own after a reload, as the page opens the newest plan.
 */
const NOTE = "vs 2-high: Y sits, Z runs it off";
const MORE = "check the corner's leverage";

const rowOf = (section: Locator, name: string) =>
  section.locator("[data-call-id]").filter({ hasText: name });

test.describe("game-plan notes on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });

  test("keeps a note typed a moment before the call moves or the plan is prepared", async ({
    page,
  }, testInfo) => {
    await page.goto("/");
    await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible(
      {
        timeout: 30_000,
      },
    );
    const main = await phoneGamePlans(page);
    await main.getByRole("button", { name: "+ New Game Plan" }).tap();
    const created = page.getByRole("dialog", { name: "New Game Plan" });
    await created.getByRole("textbox", { name: "Plan name" }).fill("Week 3");
    await created.getByRole("button", { name: "Create plan" }).tap();
    await main.getByRole("button", { name: "+ Add calls" }).tap();
    const picker = page.getByRole("dialog", { name: "Add calls" });
    await picker
      .getByRole("option", { name: "Stick — Thunder", exact: true })
      .tap();
    await picker.getByRole("option", { name: "Four Verticals" }).tap();
    await picker.getByRole("button", { name: "Add 2 to plan" }).tap();
    await expect(picker).toBeHidden();

    const section = (name: string) =>
      main.getByRole("region", { name, exact: true });
    const note = (where: string) =>
      section(where).getByRole("textbox", { name: "Note for Stick — Thunder" });
    const code = (where: string) =>
      section(where).getByRole("textbox", {
        name: "Call number for Stick — Thunder",
      });
    const moveTo = async (target: string) => {
      await main
        .getByRole("button", { name: "More for Stick — Thunder" })
        .tap();
      await page
        .getByRole("menu", { name: "More for Stick — Thunder" })
        .getByRole("menuitem", { name: target, exact: true })
        .tap();
    };
    await expect(section("Openers").locator("[data-call-id]")).toHaveCount(2);

    // A note still focused when the call is sent to another section goes
    // with the call.
    await note("Openers").fill(NOTE);
    await expect(note("Openers")).toBeFocused();
    await moveTo("Red zone");
    await expect(rowOf(section("Red zone"), "Stick — Thunder")).toHaveCount(1);
    await expect(note("Red zone")).toHaveValue(NOTE);

    // So does a number still focused.
    await code("Red zone").fill("12");
    await expect(code("Red zone")).toBeFocused();
    await moveTo("Openers");
    await expect(code("Openers")).toHaveValue("12");
    await expect(note("Openers")).toHaveValue(NOTE);

    // The last words typed, with Prepare tapped straight after, are in the
    // packet.
    await note("Openers").fill(`${NOTE} — ${MORE}`);
    await expect(note("Openers")).toBeFocused();
    await main.getByRole("button", { name: "Prepare for game" }).tap();
    await expect(packetStatus(page)).toHaveText(
      /Revision \d+ is frozen for print and the Game Day reader\./,
      { timeout: 15_000 },
    );
    const popup = page.waitForEvent("popup");
    await main.getByRole("button", { name: "Call sheet (2-col)" }).tap();
    const sheet = await popup;
    await expect(sheet.locator("body")).toContainText(`${NOTE} — ${MORE}`);
    // The sheet as printed, kept beside the run for anyone to open.
    await writeFile(
      testInfo.outputPath("call-sheet.html"),
      await sheet.content(),
      "utf8",
    );
    await sheet.close();

    // The note is on the device: a reload comes back to Game Plans with it.
    await page.reload();
    await expect(page.getByRole("main", { name: "Game Plans" })).toBeVisible({
      timeout: 30_000,
    });
    const again = await phoneGamePlans(page);
    await expect(again.getByRole("heading", { level: 1 })).toHaveText("Week 3");
    const openers = again.getByRole("region", { name: "Openers", exact: true });
    await expect(
      openers.getByRole("textbox", { name: "Note for Stick — Thunder" }),
    ).toHaveValue(`${NOTE} — ${MORE}`);
    await expect(
      openers.getByRole("textbox", { name: "Call number for Stick — Thunder" }),
    ).toHaveValue("12");
    await rowOf(openers, "Stick — Thunder").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath("phone-plan-notes.png"),
      fullPage: false,
    });
  });
});
