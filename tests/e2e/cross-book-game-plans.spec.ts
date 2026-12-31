import type { Page } from "@playwright/test";

import {
  expect,
  openGamePlans,
  openSeededEditor,
  savedOnDevice,
  startNewPlay,
  test,
} from "./fixtures";
import { renamePlay } from "./next-inspector";
import {
  nextPlayAction,
  nextShelfCard,
  nextTitle,
  toNextShelf,
} from "./next-library";

/**
 * A Game Plan calls Plays from any of the Coach's books (ADR 0067, issue
 * #157). The plan lives in the starter book; a second book holds a Play of
 * its own and a Play with the starter's name. Add plays offers this book by
 * default and every book on request, each row from another book labelled
 * with it; a Play already in the plan is reported as before; Prepare freezes
 * the Play from the other book; the call sheet reads it; a
 * reload finds it all, with the scope remembered on the device; and the Play
 * deleted from its book is reported missing and carried on the next Prepare.
 * The test ends with a screenshot of the plan.
 */

const STARTER = "Chalk Starter Playbook";
const OTHER = "Red Zone";

/** A plan in the list of plans, beside its page. */
const planRow = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Plans" })
    .getByRole("button", { name: new RegExp(`^${name}`) })
    .first();

test("calls plays from another book, prepares them, and reports one deleted later", async ({
  page,
}, testInfo) => {
  // Two books, a plan, a packet, a reload and a deletion: one
  // story, longer than the default allows.
  test.setTimeout(180_000);
  await openSeededEditor(page);

  // A second book with a Play of its own and one named like the starter's.
  const shelf = await toNextShelf(page);
  const newName = shelf.getByRole("textbox", { name: "New playbook name" });
  await newName.fill(OTHER);
  await newName.press("Enter");
  await expect(nextTitle(page)).toHaveText(OTHER);
  // The new book opens with no Play open, so its first is a new one.
  await startNewPlay(page, "offensive");
  await renamePlay(page, "Stick — Thunder");
  await expect(savedOnDevice(page)).toBeVisible();
  await startNewPlay(page, "offensive");
  await renamePlay(page, "Goal Line Power");
  await expect(savedOnDevice(page)).toBeVisible();

  // Back in the starter book, a plan of its own.
  const starterShelf = await toNextShelf(page);
  await nextShelfCard(starterShelf, STARTER)
    .getByRole("button", { name: `Open ${STARTER}` })
    .click();
  await expect(nextTitle(page)).toHaveText(STARTER);
  const plans = await openGamePlans(page);
  await plans.getByRole("button", { name: "+ New Game Plan" }).click();
  const created = page.getByRole("dialog", { name: "New Game Plan" });
  await created.getByRole("textbox", { name: "Plan name" }).fill("Week 3");
  await created.getByRole("textbox", { name: "Opponent" }).fill("Central");
  await created.getByRole("button", { name: "Create plan" }).click();
  await expect(plans.getByRole("heading", { level: 1 })).toHaveText("Week 3");

  // This book first: the other book's Plays are not offered.
  await plans.getByRole("button", { name: "+ Add calls" }).click();
  const picker = page.getByRole("dialog", { name: "Add calls" });
  const lookIn = picker.getByRole("radiogroup", { name: "Look in" });
  await expect(
    lookIn.getByRole("radio", { name: "This Playbook" }),
  ).toBeChecked();
  const option = (name: string, book?: string) =>
    picker
      .getByRole("option", { name, exact: true })
      .filter(book ? { hasText: book } : { hasNotText: OTHER });
  const goalLine = option("Goal Line Power", OTHER);
  const otherStick = option("Stick — Thunder", OTHER);
  const starterStick = option("Stick — Thunder");
  await expect(goalLine).toHaveCount(0);
  await expect(starterStick).toBeVisible();

  // All Playbooks: every book's Plays, the other book's rows saying so,
  // and two Plays called Stick told apart by the book.
  await lookIn.getByRole("radio", { name: "All Playbooks" }).click();
  await expect(goalLine).toBeVisible();
  await expect(otherStick).toBeVisible();
  await expect(starterStick).toBeVisible();
  await expect(starterStick).not.toContainText(OTHER);

  // Search and the Unit choice span the chosen scope.
  const search = picker.getByRole("searchbox", { name: "Search plays" });
  await search.fill("goal line");
  await expect(picker.getByRole("option")).toHaveCount(1);
  await expect(goalLine).toBeVisible();
  await search.fill("");
  const unit = picker.getByRole("radiogroup", { name: "Unit" });
  await unit.getByRole("radio", { name: "Defense" }).click();
  await expect(goalLine).toHaveCount(0);
  await unit.getByRole("radio", { name: "Offense" }).click();
  await expect(goalLine).toBeVisible();

  await goalLine.click();
  await otherStick.click();
  await starterStick.click();
  await expect(picker.locator("[data-preview]")).toContainText("3 new calls");
  await picker.getByRole("button", { name: "Add 3 to plan" }).click();
  await expect(picker).toBeHidden();
  const goalLineCode = plans.getByLabel(
    `Call number for Goal Line Power (${OTHER})`,
  );
  const otherStickCode = plans.getByLabel(
    `Call number for Stick — Thunder (${OTHER})`,
  );
  const starterStickCode = plans.getByLabel("Call number for Stick — Thunder", {
    exact: true,
  });
  for (const [code, value] of [
    [starterStickCode, "12"],
    [otherStickCode, "7"],
    [goalLineCode, "3"],
  ] as const) {
    await code.fill(value);
    await code.press("Enter");
  }

  // A Play already in the plan is reported as before, whichever book it is
  // from; a code collision names the holder with its book.
  await plans.getByRole("button", { name: "+ Add calls" }).click();
  await expect(goalLine).toContainText("In the plan as 3");
  await goalLine.click();
  await expect(picker.locator("[data-preview]")).toContainText(
    "1 already in the plan",
  );
  await picker.getByRole("button", { name: "Cancel" }).click();
  await starterStickCode.fill("7");
  await starterStickCode.press("Enter");
  await expect(
    plans.getByText(`It belongs to Stick — Thunder (${OTHER}).`),
  ).toBeVisible();
  await starterStickCode.fill("12");
  await starterStickCode.press("Enter");

  // Prepare freezes the other book's Plays into the packet.
  await plans.getByRole("button", { name: "Prepare for game" }).click();
  const packet = page.locator(".gp-packet-text[role=status]");
  await expect(packet).toHaveText(
    /Revision 1 is frozen for print and the Game Day reader\./,
  );
  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: /^Call sheet/ }).click();
  const sheet = await popup;
  await expect(sheet.locator("body")).toContainText("Goal Line Power");
  await expect(sheet.locator("body")).toContainText("Week 3");
  await sheet.close();

  // Chalk opened again on this device finds the calls by name across books,
  // the packet current, and the picker where it was left: the scope is the
  // device's, not the plan's. A new tab, because this page's seed script
  // would wipe the device on a reload.
  const context = page.context();
  await page.close();
  const again = await context.newPage();
  await again.setViewportSize({ width: 1440, height: 960 });
  await again.goto("/");
  await expect(again.getByRole("img", { name: /football play$/ })).toBeVisible({
    timeout: 30_000,
  });
  const plansAgain = await openGamePlans(again);
  await planRow(again, "Week 3").click();
  await expect(
    plansAgain.getByLabel(`Call number for Goal Line Power (${OTHER})`),
  ).toHaveValue("3");
  await expect(
    plansAgain.getByLabel(`Call number for Stick — Thunder (${OTHER})`),
  ).toHaveValue("7");
  const packetAgain = again.locator(".gp-packet-text[role=status]");
  await expect(packetAgain).toHaveAttribute("data-state", "prepared");
  await plansAgain.getByRole("button", { name: "+ Add calls" }).click();
  await expect(
    again
      .getByRole("dialog", { name: "Add calls" })
      .getByRole("radiogroup", { name: "Look in" })
      .getByRole("radio", { name: "All Playbooks" }),
  ).toBeChecked();
  await again.keyboard.press("Escape");

  // The Play deleted from its own book: the plan says so, the call keeps
  // the name its packet froze, and the next Prepare carries it forward.
  const shelfAgain = await toNextShelf(again);
  await nextShelfCard(shelfAgain, OTHER)
    .getByRole("button", { name: `Open ${OTHER}` })
    .click();
  await expect(nextTitle(again)).toHaveText(OTHER);
  await nextPlayAction(again, "Goal Line Power", "Delete…");
  await again
    .getByRole("alertdialog", { name: 'Delete "Goal Line Power"?' })
    .getByRole("button", { name: "Delete play" })
    .click();
  const back = await toNextShelf(again);
  await nextShelfCard(back, STARTER)
    .getByRole("button", { name: `Open ${STARTER}` })
    .click();
  await expect(nextTitle(again)).toHaveText(STARTER);
  const plansLast = await openGamePlans(again);
  await planRow(again, "Week 3").click();
  await expect(packetAgain).toHaveAttribute("data-state", "behind");
  await expect(packetAgain).toContainText("1 Play is missing.");
  await expect(
    plansLast.getByLabel(`Call number for Goal Line Power (${OTHER})`),
  ).toHaveValue("3");
  await plansLast.getByRole("button", { name: "Prepare for game" }).click();
  await expect(again.locator(".gp-packet-report")).toHaveText(
    /^Prepared 3 calls · 1 carried from the last revision/,
  );
  await again.screenshot({
    path: testInfo.outputPath("cross-book-game-plan.png"),
    fullPage: false,
  });
});
