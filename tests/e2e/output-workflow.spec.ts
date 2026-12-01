import type { Locator, Page } from "@playwright/test";

import { expect, openGamePlans, shellUnderTest, test } from "./fixtures";
import { prepareForGame } from "./next-game-plans";
import {
  openOutputMenu,
  openPrintExport,
  pickFormat,
  pickSource,
  segment,
} from "./output-screen";

/**
 * Issue #69: choose the source, choose the format, see the sheet, then
 * print — with the source, count and paper stated first, an empty source
 * explained, and a format that cannot take the source saying why.
 *
 * Each shell lays the screen out its own way, so the spec reaches each
 * control the way that shell draws it. Today's shell sums up what prints
 * in one line, "Game plan: Week 3 · Offense · 2 plays"; the new shell's
 * "What prints" panel has a row for each, its Source "Week 3 · Offense ·
 * 2 plays". Recent sits in today's "Print & export" menu and in the new
 * shell's Share panel.
 */

/** "Week 3": Stick — Thunder as call 12 and Four Verticals as call 7, prepared. */
async function preparePlan(page: Page): Promise<void> {
  const workspace = await openGamePlans(page);
  if (shellUnderTest === "next") {
    await workspace.getByRole("button", { name: "+ New Game Plan" }).click();
    const created = page.getByRole("dialog", { name: "New Game Plan" });
    await created.getByRole("textbox", { name: "Plan name" }).fill("Week 3");
    await created.getByRole("button", { name: "Create plan" }).click();
    await workspace.getByRole("button", { name: "+ Add calls" }).click();
    const picker = page.getByRole("dialog", { name: "Add calls" });
    await picker
      .getByRole("option", { name: "Stick — Thunder", exact: true })
      .click();
    await picker.getByRole("option", { name: "Four Verticals" }).click();
    await picker.getByRole("button", { name: "Add 2 to plan" }).click();
    await expect(picker).toBeHidden();
  } else {
    await workspace.getByRole("button", { name: "New plan" }).click();
    await workspace.getByLabel("Plan name").fill("Week 3");
    await workspace.getByRole("button", { name: "Create plan" }).click();
    await workspace
      .getByRole("checkbox", { name: /^Stick — Thunder$/ })
      .check();
    await workspace.getByRole("checkbox", { name: /^Four Verticals/ }).check();
    await workspace.getByRole("button", { name: /^Add 2 to plan/ }).click();
  }
  const codes = workspace.getByLabel(/^Call number for/);
  await codes.first().fill("12");
  await codes.first().press("Enter");
  await codes.nth(1).fill("7");
  await codes.nth(1).press("Enter");
  if (shellUnderTest === "next") {
    await prepareForGame(page);
    // Back to the open Play by its tab.
    await page
      .getByRole("navigation", { name: "Open Plays" })
      .getByRole("button", { name: "Stick — Thunder", exact: true })
      .click();
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible();
  } else {
    await workspace.getByRole("button", { name: "Prepare for game" }).click();
    await expect(workspace.getByText(/^Prepared/)).toBeVisible();
    await page.keyboard.press("Escape");
  }
}

/** What the screen says it will print. */
const whatPrints = (output: Locator) =>
  shellUnderTest === "next"
    ? output.getByRole("region", { name: "What prints" })
    : output.getByRole("status", { name: "What prints" });

/** The source as the summary names it: with its kind in today's shell. */
const sourceSaid = (kind: string, said: string) =>
  shellUnderTest === "next" ? said : `${kind}: ${said}`;
test("prints a game plan's call sheet from the workflow and keeps it under Recent", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.addInitScript(() => {
    // Headless print is a no-op; count the calls instead.
    (window as unknown as { __prints: number }).__prints = 0;
  });
  // A prepared plan to print from.
  await preparePlan(page);

  const output = await openPrintExport(page);
  const status = whatPrints(output);
  await expect(status).toContainText(
    sourceSaid("Current play", "Stick — Thunder"),
  );

  // An empty selection explains itself and never prints the library.
  await pickSource(output, "Selected plays");
  if (shellUnderTest === "next") {
    // Its boxes are drawn over hidden inputs, so the name takes the press.
    const picks = output.getByRole("group", { name: "Plays to pick" });
    await picks.getByText("Stick — Thunder", { exact: true }).click();
    await expect(
      picks.getByRole("checkbox", { name: "Stick — Thunder", exact: true }),
    ).not.toBeChecked();
  } else {
    await output
      .getByRole("list", { name: "Plays to pick" })
      .getByLabel("Stick — Thunder", { exact: true })
      .uncheck();
  }
  await expect(output.getByRole("alert")).toContainText(
    "Pick at least one play.",
  );
  await expect(output.getByRole("button", { name: "Print…" })).toBeDisabled();

  await pickSource(output, "Game plan");
  await pickFormat(output, "Coordinator call sheet");
  await expect(status).toContainText(
    sourceSaid("Game plan", "Week 3 · Offense · 2 plays"),
  );
  await expect(status).toContainText("prepared");
  await expect(status).toContainText("Letter landscape · 0.4 in margins");
  const preview = page.frameLocator('iframe[title="Preview"]');
  await expect(preview.locator("body")).toContainText("Week 3");
  await expect(preview.locator("body")).toContainText("12");
  await expect(status).toContainText(/\d+ page/);
  await page.screenshot({ path: testInfo.outputPath("output-workflow.png") });

  // The coordinator sheet is laid out here: template, sections, columns,
  // density and sides — and the preview follows.
  const layout = output.getByRole("group", { name: "Call sheet layout" });
  if (shellUnderTest === "next") {
    await expect(segment(layout, "OC")).toBeChecked();
  } else {
    await expect(segment(layout, "OC")).toHaveAttribute("aria-pressed", "true");
  }
  await segment(layout, "Two sides").click();
  await expect(preview.locator("body")).toContainText("Side 1 of 2");
  await expect(status).toContainText("2 pages");
  await layout.getByLabel("Title for Openers").fill("Script");
  await expect(preview.locator("body")).toContainText("Script");
  await segment(layout, "One side").click();

  // The wristband starts from the plan's own calls, to confirm, and prints
  // at the chosen size with its calibration bar.
  await pickFormat(output, "Wristband");
  const band = output.getByRole("group", { name: "Wristband inserts" });
  await expect(
    band.getByRole("list", { name: "Calls on the band" }).getByRole("listitem"),
  ).toHaveCount(2);
  if (shellUnderTest === "next") {
    await band.getByRole("button", { name: /Size preset/ }).click();
    await page
      .getByRole("option", { name: "3 × 1.5 in cells, 1 across × 3 down" })
      .click();
  } else {
    await band.getByLabel("Size preset").selectOption("3x1.5-1x3");
  }
  await expect(preview.locator("body")).toContainText(
    "print at 100 % (Actual size)",
  );
  await expect(preview.locator(".wc")).toHaveCount(2);
  await pickFormat(output, "Coordinator call sheet");

  // A format that takes one play says so and leaves the plan alone.
  await pickFormat(output, "Install page");
  await expect(output.getByRole("alert")).toContainText(
    "Install page is built from the current play or selected plays, not a game plan.",
  );
  await expect(status).toContainText(sourceSaid("Game plan", "Week 3"));
  await pickFormat(output, "Coordinator call sheet");

  // The binder's page numbers come from the preview's own layout: the
  // contents fill in once measured, and the count agrees with the status.
  await pickFormat(output, "Binder playbook");
  await expect(preview.locator("[data-contents-for] .tp").first()).toHaveText(
    /^\d+$/,
  );
  const pages = await preview.locator("[data-book-page]").count();
  await expect(status).toContainText(`${pages} pages`);
  await expect(preview.locator(".pno").last()).toHaveText(String(pages));
  await pickFormat(output, "Handout");
  await expect(preview.locator(".hs.up2")).toHaveCount(1);
  await pickFormat(output, "Coordinator call sheet");

  await output.getByRole("button", { name: "Print…" }).click();
  await expect(output.getByRole("status", { name: "Outcome" })).toContainText(
    "Sent to print.",
  );

  await page.keyboard.press("Escape");
  const menu = await openOutputMenu(page);
  await expect(menu.getByText("RECENT")).toBeVisible();
  const recent = menu.getByRole(
    shellUnderTest === "next" ? "menuitem" : "button",
    { name: "Coordinator call sheet — game plan" },
  );
  await expect(recent).toBeVisible();

  // One press runs it again: the same format, from a Game plan. The new
  // shell opens it on the first plan; today's names no plan until one is
  // picked.
  await recent.click();
  const again = whatPrints(
    page.getByRole("region", { name: "Print & export" }),
  );
  await expect(again).toContainText("Coordinator call sheet");
  await expect(again).toContainText(
    shellUnderTest === "next" ? "Week 3 · Offense · 2 plays" : "Game plan:",
  );

  // Pressed again after the screen moved to another format, it opens afresh
  // on its own format, not where the screen was left.
  const screen = page.getByRole("region", { name: "Print & export" });
  await pickFormat(screen, "Handout");
  await expect(again).toContainText("Handout");
  await page.keyboard.press("Escape");
  await (
    await openOutputMenu(page)
  )
    .getByRole(shellUnderTest === "next" ? "menuitem" : "button", {
      name: "Coordinator call sheet — game plan",
    })
    .click();
  await expect(again).toContainText("Coordinator call sheet");
  await page.screenshot({
    path: testInfo.outputPath("output-workflow-recent-again.png"),
  });
});
