import { writeFile } from "node:fs/promises";

import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { prepareForGame } from "./next-game-plans";
import { toGamePlans, toPlaybooks } from "./next-library";

/**
 * Issue #155: a matchup note typed into a call, and the number typed beside
 * it, are the Coach's the moment he types them — whether or not he leaves
 * the field before he moves the call, prepares, or walks away from the
 * plan. The prepared call sheet carries the complete latest note. On the
 * Game Plans page a Call moves by its menu and its grip, the opponent sits
 * in the panel's "Opponent and game" fold, and the plan is left for
 * Playbooks.
 */
const NOTE_ONE = "vs 2-high: Y sits, Z runs it off";
const NOTE_TWO = "Cover 3 check: bend the seams";
const NOTE_THREE = "Wheel the back on a blitz look";
const HEADER_NOTE = "Central Catholic";

test("keeps a note typed a moment before the call moves, prepares or the plan closes", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  let main = await toGamePlans(page);
  await main.getByRole("button", { name: "+ New Game Plan" }).click();
  const created = page.getByRole("dialog", { name: "New Game Plan" });
  await created.getByRole("textbox", { name: "Plan name" }).fill("Week 3");
  await created.getByRole("textbox", { name: "Opponent" }).fill("Central");
  await created.getByRole("button", { name: "Create plan" }).click();
  await main.getByRole("button", { name: "+ Add calls" }).click();
  const picker = page.getByRole("dialog", { name: "Add calls" });
  await picker
    .getByRole("option", { name: "Stick — Thunder", exact: true })
    .click();
  await picker.getByRole("option", { name: "Four Verticals" }).click();
  await picker.getByRole("button", { name: "Add 2 to plan" }).click();
  await expect(picker).toBeHidden();

  const section = (name: string) =>
    gamePlans(page).getByRole("region", { name, exact: true });
  const note = (where: string, play: string) =>
    section(where).getByRole("textbox", { name: `Note for ${play}` });
  const code = (where: string, play: string) =>
    section(where).getByRole("textbox", { name: `Call number for ${play}` });
  const moveTo = async (play: string, target: string) => {
    await gamePlans(page)
      .getByRole("button", { name: `More for ${play}` })
      .click();
    await page
      .getByRole("menu", { name: `More for ${play}` })
      .getByRole("menuitem", { name: target, exact: true })
      .click();
  };
  await expect(section("Openers").locator(".gp-call")).toHaveCount(2);

  // A note still focused when the call is sent to another Section by its
  // menu arrives with the call.
  await note("Openers", "Stick — Thunder").fill(NOTE_ONE);
  await expect(note("Openers", "Stick — Thunder")).toBeFocused();
  await moveTo("Stick — Thunder", "Red zone");
  await expect(note("Red zone", "Stick — Thunder")).toHaveValue(NOTE_ONE);
  await expect(section("Openers").locator(".gp-call")).toHaveCount(1);

  // A number typed and left in the field when the call is moved goes with it.
  await code("Red zone", "Stick — Thunder").fill("12");
  await expect(code("Red zone", "Stick — Thunder")).toBeFocused();
  await moveTo("Stick — Thunder", "Openers");
  await expect(code("Openers", "Stick — Thunder")).toHaveValue("12");
  await expect(note("Openers", "Stick — Thunder")).toHaveValue(NOTE_ONE);

  // A note still focused when the call is dragged to another Section goes
  // with the call.
  await note("Openers", "Four Verticals").fill(NOTE_TWO);
  await expect(note("Openers", "Four Verticals")).toBeFocused();
  await section("Openers")
    .locator(".gp-call", {
      has: page.getByRole("textbox", { name: "Note for Four Verticals" }),
    })
    .locator(".gp-call-grip")
    .dragTo(section("Red zone").getByRole("heading", { name: "Red zone" }));
  await expect(note("Red zone", "Four Verticals")).toHaveValue(NOTE_TWO);
  await expect(section("Openers").locator(".gp-call")).toHaveCount(1);

  // The last words typed into a note, with Prepare clicked straight after,
  // are in the packet.
  await code("Red zone", "Four Verticals").fill("7");
  await code("Red zone", "Four Verticals").press("Enter");
  await note("Red zone", "Four Verticals").fill(`${NOTE_TWO} — ${NOTE_THREE}`);
  await expect(note("Red zone", "Four Verticals")).toBeFocused();
  await prepareForGame(page);
  await expect(note("Red zone", "Four Verticals")).toHaveValue(
    `${NOTE_TWO} — ${NOTE_THREE}`,
  );

  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Call sheet (2-col)" }).click();
  const sheet = await popup;
  await expect(sheet.locator("body")).toContainText("Week 3");
  await expect(sheet.locator("body")).toContainText(NOTE_ONE);
  await expect(sheet.locator("body")).toContainText(
    `${NOTE_TWO} — ${NOTE_THREE}`,
  );
  // The sheet as printed, kept beside the run for anyone to open.
  await writeFile(
    testInfo.outputPath("call-sheet.html"),
    await sheet.content(),
    "utf8",
  );
  await sheet.close();

  // The opponent typed into the panel, with the page left straight after,
  // is on the plan when it opens again.
  /** The panel's Opponent field, its fold opened when it is closed. */
  const opponent = async () => {
    const fold = page.getByRole("button", { name: "Opponent and game" });
    if ((await fold.getAttribute("aria-expanded")) !== "true") {
      await fold.click();
    }
    return page
      .getByRole("complementary", { name: "Prepared packet" })
      .getByRole("textbox", { name: "Opponent" });
  };
  await (await opponent()).fill(HEADER_NOTE);
  await expect(await opponent()).toBeFocused();
  await toPlaybooks(page);
  await toGamePlans(page);
  await expect(await opponent()).toHaveValue(HEADER_NOTE);

  // Everything above survives a reload: it was written, not just shown.
  // A reload comes back to Game Plans.
  await page.reload();
  await expect(page.getByRole("main", { name: "Game Plans" })).toBeVisible({
    timeout: 30_000,
  });
  main = await toGamePlans(page);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Week 3");
  await expect(note("Openers", "Stick — Thunder")).toHaveValue(NOTE_ONE);
  await expect(code("Openers", "Stick — Thunder")).toHaveValue("12");
  await expect(note("Red zone", "Four Verticals")).toHaveValue(
    `${NOTE_TWO} — ${NOTE_THREE}`,
  );
  await expect(await opponent()).toHaveValue(HEADER_NOTE);
  await page.screenshot({
    path: testInfo.outputPath("game-plan-notes.png"),
    fullPage: false,
  });
});

const gamePlans = (page: Page) =>
  page.getByRole("main", { name: "Game Plans" });
