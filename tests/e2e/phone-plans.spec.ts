import type { Locator, Page } from "@playwright/test";

import { chooseWorkspaceView, expect, shellUnderTest, test } from "./fixtures";
import { prepareForGame } from "./next-game-plans";
import { phoneGamePlans } from "./next-phone";

/**
 * Game-plan forms and browser heads on a phone (issue #94), and the touch
 * targets the first pass left out (issue #95): one column, actions that
 * wrap whole, a search box with a row to itself, and 44 px boxes that do
 * not overlap their neighbours.
 */
const VIEWPORTS = [
  { name: "360×800", width: 360, height: 800 },
  { name: "390×844", width: 390, height: 844 },
  { name: "430×932", width: 430, height: 932 },
];

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const inside = async (
  locator: Locator,
  viewport: { width: number; height: number },
): Promise<Box> => {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const what = (await locator.evaluate((node) => node.outerHTML)).slice(0, 160);
  expect(box, what).not.toBeNull();
  expect(box!.x, what).toBeGreaterThanOrEqual(-0.5);
  expect(box!.y, what).toBeGreaterThanOrEqual(-0.5);
  expect(box!.x + box!.width, what).toBeLessThanOrEqual(viewport.width + 0.5);
  expect(box!.y + box!.height, what).toBeLessThanOrEqual(viewport.height + 0.5);
  return box!;
};

const touchSized = (box: Box) => {
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
};

const disjoint = (boxes: readonly Box[]) => {
  for (let a = 0; a < boxes.length; a += 1) {
    for (let b = a + 1; b < boxes.length; b += 1) {
      const p = boxes[a]!;
      const q = boxes[b]!;
      const overlap =
        p.x < q.x + q.width &&
        q.x < p.x + p.width &&
        p.y < q.y + q.height &&
        q.y < p.y + p.height;
      expect(overlap, `${a} and ${b} overlap`).toBe(false);
    }
  }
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

const openGamePlans = async (page: Page) => {
  await page.goto("/");
  await expect(page.locator("header.topbar.phone-topbar")).toBeVisible();
  // The phone reports a coarse pointer; every sizing rule below hangs on it.
  expect(
    await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
  ).toBe(true);
  await chooseWorkspaceView(page, "Playbooks");
  await page
    .getByRole("navigation", { name: "Book pages" })
    .getByRole("button", { name: "Game plans", exact: true })
    .tap();
  const workspace = page.getByRole("region", { name: "Game plans" });
  await expect(workspace).toBeVisible();
  return workspace;
};

for (const viewport of VIEWPORTS) {
  test.describe(`game plans on a phone at ${viewport.name}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });

    test("creates, fills, prepares and renames a plan one column wide", async ({
      page,
    }) => {
      if (shellUnderTest === "next") {
        await planInNewShell(page, viewport);
        return;
      }
      const workspace = await openGamePlans(page);
      await workspace.getByRole("button", { name: "New plan" }).tap();
      const form = workspace.getByRole("form", { name: "New game plan" });
      const formBox = await inside(form, viewport);

      // Coordinator choices sit whole inside the form, none clipped.
      const choices = form.getByRole("group", { name: "Coordinator" });
      const choiceButtons = choices.getByRole("button");
      const choiceBoxes: Box[] = [];
      for (let index = 0; index < (await choiceButtons.count()); index += 1) {
        const box = await inside(choiceButtons.nth(index), viewport);
        expect(box.x + box.width).toBeLessThanOrEqual(
          formBox.x + formBox.width + 0.5,
        );
        choiceBoxes.push(box);
      }
      disjoint(choiceBoxes);

      await workspace.getByLabel("Plan name").fill("Week 3 — Homecoming");
      await workspace.getByLabel("Opponent").fill("Central Catholic Crusaders");
      await workspace
        .getByRole("textbox", { name: "Game", exact: true })
        .fill("Week 3, Homecoming, under the lights");
      await inside(
        workspace.getByRole("button", { name: "Create plan" }),
        viewport,
      );
      await workspace.getByRole("button", { name: "Create plan" }).tap();
      await expect(
        workspace.getByRole("button", { name: "Openers", exact: true }),
      ).toBeVisible();
      await noRootOverflow(page);

      const boxes = workspace.getByRole("checkbox");
      const count = await boxes.count();
      expect(count).toBeGreaterThanOrEqual(2);
      for (let index = 0; index < count; index += 1) {
        await boxes.nth(index).check();
      }
      await workspace
        .getByRole("button", { name: new RegExp(`^Add ${count} to plan`) })
        .tap();
      const codes = workspace.getByLabel(/^Call number for/);
      await expect(codes).toHaveCount(count);
      await codes.first().fill("12");
      await codes.first().press("Enter");

      // Reorder controls stand 44 px apart from each other.
      const up = await inside(
        workspace.getByRole("button", { name: "Move Openers up" }),
        viewport,
      );
      const down = await inside(
        workspace.getByRole("button", { name: "Move Openers down" }),
        viewport,
      );
      touchSized(up);
      touchSized(down);
      disjoint([up, down]);

      // Prepare has an obvious button and a readable result under it.
      const prepare = workspace.getByRole("button", {
        name: "Prepare for game",
      });
      const prepareBox = await inside(prepare, viewport);
      expect(prepareBox.height).toBeGreaterThanOrEqual(44);
      await prepare.tap();
      const status = workspace
        .getByRole("status")
        .filter({ hasText: /^Prepared/ });
      const statusBox = await inside(status, viewport);
      expect(statusBox.width).toBeGreaterThan(viewport.width * 0.5);

      // The three outputs wrap whole, each a finger's size, none overlapping.
      const outputs = workspace.getByRole("group", { name: "Outputs" });
      const outputBoxes: Box[] = [];
      for (const name of ["Call sheet", "Wristband", "Handout"]) {
        const box = await inside(
          outputs.getByRole("button", { name }),
          viewport,
        );
        expect(box.height).toBeGreaterThanOrEqual(44);
        outputBoxes.push(box);
      }
      disjoint(outputBoxes);
      await noRootOverflow(page);

      // Rename from the head, with the way back a finger's size.
      const title = workspace.getByRole("textbox", { name: "Plan name" });
      const titleBox = await inside(title, viewport);
      expect(titleBox.width).toBeGreaterThan(viewport.width * 0.4);
      await title.fill("Week 3 — Homecoming (revised)");
      await title.press("Enter");
      const back = workspace.getByRole("button", {
        name: "Back to game plans",
      });
      touchSized(await inside(back, viewport));
      await back.tap();
      await expect(
        workspace.getByRole("button", {
          name: /^Week 3 — Homecoming \(revised\)/,
        }),
      ).toBeVisible();

      // Row actions on the plan list stand apart, the destructive one included.
      const row = workspace.locator(".game-plan-row-actions").first();
      const rowButtons = row.getByRole("button");
      const rowBoxes: Box[] = [];
      for (let index = 0; index < (await rowButtons.count()); index += 1) {
        const box = await inside(rowButtons.nth(index), viewport);
        touchSized(box);
        rowBoxes.push(box);
      }
      expect(rowBoxes.length).toBeGreaterThanOrEqual(3);
      disjoint(rowBoxes);
      touchSized(
        await inside(
          workspace.getByRole("button", { name: "Close game plans" }),
          viewport,
        ),
      );
    });

    test("keeps the formation browser's search usable beside its tabs and close", async ({
      page,
    }) => {
      await page.goto("/");
      if (shellUnderTest === "next") {
        // The new shell (#280) opens Formations from its tool row.
        await page
          .getByRole("navigation", { name: "Drawing tools" })
          .getByRole("button", { name: /^Add or change the formation/ })
          .tap();
      } else {
        await expect(page.locator("header.topbar.phone-topbar")).toBeVisible();
        await page.getByRole("button", { name: "Open the sidebar" }).tap();
        await page.getByTitle("Browse formations — ⇧⌘F").tap();
      }
      const book = page.getByRole("dialog", { name: "Formations" });
      await expect(book).toBeVisible();

      const search = await inside(
        book.getByRole("textbox", { name: "Search formations" }),
        viewport,
      );
      expect(search.width).toBeGreaterThan(viewport.width * 0.7);
      const tabs: Box[] = [];
      for (const name of ["All", "Favorites", "Mine"]) {
        tabs.push(
          await inside(
            book
              .locator(".browser-tabs")
              .getByRole("tab", { name, exact: true }),
            viewport,
          ),
        );
      }
      disjoint(tabs);
      const close = await inside(book.locator(".browser-close"), viewport);
      touchSized(close);
      disjoint([search, close]);

      // The star on a card is a finger's size and apart from the pick.
      const star = book.locator(".browser-star").first();
      const starBox = await inside(star, viewport);
      touchSized(starBox);
      await noRootOverflow(page);
      await book.locator(".browser-close").tap();
      await expect(book).toHaveCount(0);
    });
  });
}

/**
 * The same plan on the new shell's Game Plans page (#280, W-000020), from
 * the drawer: the New Game Plan dialog, the Add calls picker, each call's
 * number, a Section's menu, Prepare for game and the print outputs, then
 * the plan renamed from its "More" menu on the list of plans (W-000030).
 * Each is inside the glass and a finger's size, none over another.
 */
async function planInNewShell(
  page: Page,
  viewport: { width: number; height: number },
) {
  await page.goto("/");
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible({
    timeout: 30_000,
  });
  expect(
    await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
  ).toBe(true);
  const main = await phoneGamePlans(page);
  await main.getByRole("button", { name: "+ New Game Plan" }).tap();
  const form = page.getByRole("dialog", { name: "New Game Plan" });
  const formBox = await inside(form, viewport);
  const choices = form.getByRole("radiogroup", { name: "Coordinator" });
  const choiceBoxes: Box[] = [];
  for (const choice of await choices.getByRole("radio").all()) {
    const box = await inside(choice, viewport);
    expect(box.x + box.width).toBeLessThanOrEqual(
      formBox.x + formBox.width + 0.5,
    );
    choiceBoxes.push(box);
  }
  disjoint(choiceBoxes);
  await form
    .getByRole("textbox", { name: "Plan name" })
    .fill("Week 3 — Homecoming");
  await form
    .getByRole("textbox", { name: "Opponent" })
    .fill("Central Catholic Crusaders");
  const create = form.getByRole("button", { name: "Create plan" });
  await inside(create, viewport);
  await create.tap();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Week 3 — Homecoming",
  );
  await noRootOverflow(page);

  await main.getByRole("button", { name: "+ Add calls" }).tap();
  const picker = page.getByRole("dialog", { name: "Add calls" });
  const plays = picker.getByRole("option");
  await expect(plays.first()).toBeVisible();
  const count = await plays.count();
  expect(count).toBeGreaterThanOrEqual(2);
  for (let index = 0; index < count; index += 1) {
    await plays.nth(index).tap();
  }
  await picker
    .getByRole("button", { name: new RegExp(`^Add ${count} to plan`) })
    .tap();
  await expect(picker).toBeHidden();
  // Each call is a row a finger's size, one under another.
  const calls = main
    .getByRole("region", { name: "Openers", exact: true })
    .getByRole("button", { name: /^Edit / });
  await expect(calls).toHaveCount(count);
  // Read at one scroll, so the boxes compare.
  const callBoxes: Box[] = await calls.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  for (const box of callBoxes) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 0.5);
  }
  disjoint(callBoxes);

  // Each call takes its number in a field a finger's size.
  const code = main
    .getByRole("region", { name: "Openers", exact: true })
    .getByRole("textbox", { name: /^Call number for / })
    .first();
  touchSized(await inside(code, viewport));
  await code.fill("12");
  await code.press("Enter");
  await expect(code).toHaveValue("12");

  // A Section's menu moves it; its rows stand a finger's size apart.
  const sectionMore = main.getByRole("button", { name: "More for Openers" });
  touchSized(await inside(sectionMore, viewport));
  await sectionMore.tap();
  const sectionMenu = page.getByRole("menu", { name: "More for Openers" });
  const up = await inside(
    sectionMenu.getByRole("menuitem", { name: "Move up" }),
    viewport,
  );
  const down = await inside(
    sectionMenu.getByRole("menuitem", { name: "Move down" }),
    viewport,
  );
  touchSized(up);
  touchSized(down);
  disjoint([up, down]);
  await sectionMenu.getByRole("menuitem", { name: "Move down" }).tap();
  await expect(main.locator("section.gp-section").nth(1)).toHaveAttribute(
    "aria-label",
    "Openers",
  );

  // Prepare has an obvious button and a readable result.
  const prepare = main.getByRole("button", { name: "Prepare for game" });
  expect((await inside(prepare, viewport)).height).toBeGreaterThanOrEqual(44);
  await prepareForGame(page);

  // The outputs wrap whole, each a finger's size, none overlapping.
  const outputs = main.getByRole("group", { name: "Print outputs" });
  const outputBoxes: Box[] = [];
  for (const name of [/^Call sheet/, /^QB wristband/, /^Install handout/]) {
    const box = await inside(outputs.getByRole("button", { name }), viewport);
    expect(box.height).toBeGreaterThanOrEqual(44);
    outputBoxes.push(box);
  }
  disjoint(outputBoxes);
  await noRootOverflow(page);

  // The way to the list of plans is a finger's size.
  const toPlans = main.getByRole("button", { name: "Plans", exact: true });
  touchSized(await inside(toPlans, viewport));

  // Row actions on the list of plans stand apart, the destructive one
  // included, behind the plan's "More" button.
  await toPlans.tap();
  const list = page.getByRole("dialog", { name: "Plans" });
  const planMore = list.getByRole("button", {
    name: "More for Week 3 — Homecoming",
  });
  touchSized(await inside(planMore, viewport));
  await planMore.tap();
  const planMenu = page.getByRole("menu", {
    name: "More for Week 3 — Homecoming",
  });
  const rowBoxes: Box[] = [];
  for (const row of await planMenu.getByRole("menuitem").all()) {
    const box = await inside(row, viewport);
    touchSized(box);
    rowBoxes.push(box);
  }
  expect(rowBoxes.length).toBeGreaterThanOrEqual(3);
  disjoint(rowBoxes);
  await expect(
    planMenu.getByRole("menuitem", { name: "Delete…" }),
  ).toBeVisible();

  // Rename, in a field most of the glass wide.
  await planMenu.getByRole("menuitem", { name: "Rename…" }).tap();
  const rename = page.getByRole("dialog", { name: "Rename Game Plan" });
  const title = rename.getByRole("textbox", { name: "Plan name" });
  const titleBox = await inside(title, viewport);
  expect(titleBox.width).toBeGreaterThan(viewport.width * 0.4);
  await title.fill("Week 3 — Homecoming (revised)");
  const save = rename.getByRole("button", { name: "Save" });
  touchSized(await inside(save, viewport));
  await save.tap();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Week 3 — Homecoming (revised)",
  );
  await noRootOverflow(page);
}
