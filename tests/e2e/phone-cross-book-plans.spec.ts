import type { Locator, Page } from "@playwright/test";

import {
  chooseWorkspaceView,
  closeNewPlayBrowser,
  closePlayName,
  expect,
  playNameField,
  shellUnderTest,
  test,
} from "./fixtures";
import { renamePlay } from "./next-inspector";
import { nextShelfCard, nextTitle, toNextShelf } from "./next-library";
import { phoneGamePlans, phonePlaybooks } from "./next-phone";

/**
 * A Game Plan calls a Play from another book on a phone (ADR 0067, issue
 * #157): the same picker as the desk, reached through the phone's own
 * doors. The scope buttons are a finger's size and stay inside the glass,
 * a row from the other book is labelled with it, and the call prepares.
 * The test ends with a screenshot of the plan.
 */
const VIEWPORT = { width: 390, height: 844 };

const OTHER = "Red Zone";

const inside = async (locator: Locator) => {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const what = (await locator.evaluate((node) => node.outerHTML)).slice(0, 160);
  expect(box, what).not.toBeNull();
  expect(box!.x, what).toBeGreaterThanOrEqual(-0.5);
  expect(box!.x + box!.width, what).toBeLessThanOrEqual(VIEWPORT.width + 0.5);
  return box!;
};

const noRootOverflow = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);

const gotoView = (page: Page, name: "Editor" | "Playbooks") =>
  chooseWorkspaceView(page, name);

/** The shelf, from the open book's bar on the Playbooks page. */
const openShelf = async (page: Page) => {
  await gotoView(page, "Playbooks");
  await page.getByTitle("All playbooks on this device").tap();
  const shelf = page.getByRole("region", { name: "Playbooks" });
  await expect(shelf).toBeVisible();
  return shelf;
};

test.describe(`cross-book game plans on a phone at ${VIEWPORT.width}×${VIEWPORT.height}`, () => {
  test.use({
    viewport: VIEWPORT,
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });

  test("calls a play from another book with a finger and prepares it", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    if (shellUnderTest === "next") {
      await crossBookOnPhone(page, testInfo);
      return;
    }
    await page.goto("/");
    await expect(page.locator("header.topbar.phone-topbar")).toBeVisible();

    // A second book with one Play of its own.
    const shelf = await openShelf(page);
    const newName = shelf.getByRole("textbox", { name: "New playbook name" });
    await newName.fill(OTHER);
    await newName.press("Enter");
    await expect(page.locator(".book-title strong")).toHaveText(OTHER);
    await gotoView(page, "Editor");
    const playName = await playNameField(page);
    await playName.fill("Goal Line Power");
    await playName.press("Enter");
    await closePlayName(page);
    // The phone's header folds the save state into one button; its label
    // says when the device has the Play.
    await expect(page.locator("button.save-state")).toHaveAttribute(
      "aria-label",
      "Saved on this device",
    );

    // Back in the starter book, a plan that calls it.
    const again = await openShelf(page);
    await again
      .getByRole("button", { name: "Open Chalk Starter Playbook" })
      .tap();
    await expect(page.locator(".book-title strong")).toHaveText(
      "Chalk Starter Playbook",
    );
    await page
      .getByRole("navigation", { name: "Book pages" })
      .getByRole("button", { name: "Game plans", exact: true })
      .tap();
    const workspace = page.getByRole("region", { name: "Game plans" });
    await workspace.getByRole("button", { name: "New plan" }).tap();
    await workspace.getByLabel("Plan name").fill("Week 3");
    await workspace.getByRole("button", { name: "Create plan" }).tap();
    await expect(
      workspace.getByRole("button", { name: "Openers", exact: true }),
    ).toBeVisible();

    const scope = workspace.getByRole("group", { name: "Pick from" });
    const thisBook = scope.getByRole("button", { name: "This book" });
    const allBooks = scope.getByRole("button", { name: "All my playbooks" });
    await expect(thisBook).toHaveAttribute("aria-pressed", "true");
    for (const button of [thisBook, allBooks]) {
      const box = await inside(button);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const goalLine = workspace.getByRole("checkbox", {
      name: `Goal Line Power (${OTHER})`,
    });
    await expect(goalLine).toHaveCount(0);
    await allBooks.tap();
    await expect(allBooks).toHaveAttribute("aria-pressed", "true");
    await expect(goalLine).toBeVisible();
    const row = workspace.locator(".game-plan-pick", {
      has: page.getByRole("checkbox", { name: `Goal Line Power (${OTHER})` }),
    });
    await inside(row.locator(".game-plan-pick-book"));
    await expect(row.locator(".game-plan-pick-book")).toHaveText(OTHER);
    await goalLine.check();
    await workspace.getByRole("button", { name: /^Add 1 to plan/ }).tap();
    const code = workspace.getByLabel(
      `Call number for Goal Line Power (${OTHER})`,
    );
    await expect(code).toBeVisible();
    await code.fill("3");
    await code.press("Enter");
    await workspace.getByRole("button", { name: "Prepare for game" }).tap();
    await expect(workspace.getByText(/^Prepared 1 call/)).toBeVisible();
    await noRootOverflow(page);
    await page.screenshot({
      path: testInfo.outputPath("phone-cross-book-game-plan.png"),
      fullPage: true,
    });
  });
});

/**
 * The same on the new shell's phone: the shelf from the Playbooks page's
 * drawer, a Play from its "+ New", and the Game Plans page from the bar's
 * drawer, where "+ Add calls" looks in this Playbook or all of them, each
 * choice a finger's size. A plain Prepare is said by the packet's line.
 */
async function crossBookOnPhone(
  page: Page,
  testInfo: import("@playwright/test").TestInfo,
) {
  await page.goto("/");
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible({
    timeout: 30_000,
  });

  // A second book with one Play of its own.
  await phonePlaybooks(page);
  const shelf = await toNextShelf(page);
  const newName = shelf.getByRole("textbox", { name: "New playbook name" });
  await newName.fill(OTHER);
  await newName.press("Enter");
  await expect(nextTitle(page)).toHaveText(OTHER);
  // The new book's page is open, with its "+ New".
  const book = page.getByRole("main", { name: "Playbooks" });
  await book.getByRole("button", { name: "+ New", exact: true }).tap();
  await page.getByRole("menuitem", { name: "Offensive Play" }).tap();
  await closeNewPlayBrowser(page, "offensive");
  await renamePlay(page, "Goal Line Power");
  await expect(
    page.getByRole("banner", { name: "Tab bar" }).getByRole("status"),
  ).toHaveAccessibleName("Saved");

  // Back in the starter book, a plan that calls it.
  await phonePlaybooks(page);
  const again = await toNextShelf(page);
  await nextShelfCard(again, "Chalk Starter Playbook")
    .getByRole("button", { name: "Open Chalk Starter Playbook" })
    .tap();
  await expect(nextTitle(page)).toHaveText("Chalk Starter Playbook");
  // On a phone Game Plans is in the editor's drawer, so a Play opens first.
  await page
    .getByRole("main", { name: "Playbooks" })
    .locator(".pb-card .pb-card-open")
    .first()
    .tap();
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible();
  const main = await phoneGamePlans(page);
  await main.getByRole("button", { name: "+ New Game Plan" }).tap();
  const form = page.getByRole("dialog", { name: "New Game Plan" });
  await form.getByRole("textbox", { name: "Plan name" }).fill("Week 3");
  await form.getByRole("button", { name: "Create plan" }).tap();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Week 3");

  await main.getByRole("button", { name: "+ Add calls" }).tap();
  const picker = page.getByRole("dialog", { name: "Add calls" });
  const lookIn = picker.getByRole("radiogroup", { name: "Look in" });
  const thisBook = lookIn.getByRole("radio", { name: "This Playbook" });
  const allBooks = lookIn.getByRole("radio", { name: "All Playbooks" });
  await expect(thisBook).toBeChecked();
  for (const choice of [thisBook, allBooks]) {
    const box = await inside(choice);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  const goalLine = picker
    .getByRole("option", { name: "Goal Line Power", exact: true })
    .filter({ hasText: OTHER });
  await expect(goalLine).toHaveCount(0);
  await allBooks.tap();
  await expect(allBooks).toBeChecked();
  await expect(goalLine).toBeVisible();
  await inside(goalLine.getByText(OTHER));
  await goalLine.tap();
  await picker.getByRole("button", { name: "Add 1 to plan" }).tap();
  await expect(picker).toBeHidden();
  const code = main.getByRole("textbox", {
    name: `Call number for Goal Line Power (${OTHER})`,
  });
  await expect(code).toBeVisible();
  await code.fill("3");
  await code.press("Enter");
  await expect(code).toHaveValue("3");
  await main.getByRole("button", { name: "Prepare for game" }).tap();
  await expect(page.locator(".gp-packet-text[role=status]")).toHaveText(
    /Revision 1 is frozen for print and the Game Day reader\./,
    { timeout: 15_000 },
  );
  await noRootOverflow(page);
  await page.screenshot({
    path: testInfo.outputPath("phone-cross-book-game-plan.png"),
    fullPage: true,
  });
}
