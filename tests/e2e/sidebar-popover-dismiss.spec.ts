import { type Page } from "@playwright/test";

import { expect, openBlankEditor, test } from "./fixtures";
import { openPlayDetails, settingRow } from "./next-chrome";

/**
 * A popover the Play details card opens goes away on a press anywhere past
 * it: the field, the rail of tools, the sidebar, the tab bar, or another
 * part of the card itself, such as its heading. A press inside it keeps it,
 * and its own row still toggles it. The card after the last
 * dismissal is the artifact.
 */

const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });
const popover = (page: Page) => page.locator(".sidebar-popover");
const row = (page: Page, id: string) => settingRow(page, id);

test.skip(
  ({ viewport }) => (viewport?.width ?? 0) < 1180,
  "the card and the docked sidebar need a desktop's width",
);

test("a Play details popover closes on a press anywhere outside it", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await openBlankEditor(page);
  const card = await openPlayDetails(page);

  // The field.
  await row(page, "shadow").click();
  await expect(popover(page)).toBeVisible();
  const field = page.locator(".editor-stage");
  const stage = await field.boundingBox();
  if (!stage) throw new Error("no stage");
  await page.mouse.click(
    stage.x + stage.width - 40,
    stage.y + stage.height - 40,
  );
  await expect(popover(page)).toHaveCount(0);

  // A press inside keeps it; its own row still closes it.
  await row(page, "shadow").click();
  await expect(popover(page)).toBeVisible();
  await popover(page).click({ position: { x: 8, y: 8 } });
  await expect(popover(page)).toBeVisible();
  await row(page, "shadow").click();
  await expect(popover(page)).toHaveCount(0);

  // The sidebar's own empty space, below its Plays.
  await row(page, "ball").click();
  await expect(popover(page)).toBeVisible();
  const nav = await sidebar(page).boundingBox();
  if (!nav) throw new Error("no sidebar");
  await page.mouse.click(nav.x + nav.width / 2, nav.y + nav.height - 120);
  await expect(popover(page)).toHaveCount(0);

  // The card's own heading.
  await row(page, "library").click();
  await expect(popover(page)).toBeVisible();
  await card
    .getByRole("heading", { name: "Play details", exact: true })
    .click();
  await expect(popover(page)).toHaveCount(0);

  // The tools stand in a rail beside the sidebar, so the press lands on
  // the rail below its last tool.
  await row(page, "library").click();
  await expect(popover(page)).toBeVisible();
  const rail = page.getByRole("navigation", { name: "Drawing tools" });
  const railBox = await rail.boundingBox();
  if (!railBox) throw new Error("no rail");
  await page.mouse.click(
    railBox.x + railBox.width / 2,
    railBox.y + railBox.height - 40,
  );
  await expect(popover(page)).toHaveCount(0);

  // Another row swaps one popover for the other.
  await row(page, "library").click();
  await expect(popover(page)).toBeVisible();
  await row(page, "shadow").click();
  await expect(popover(page)).toHaveCount(1);
  await expect(row(page, "shadow")).toHaveAttribute("aria-expanded", "true");
  await expect(row(page, "library")).toHaveAttribute("aria-expanded", "false");

  // The header.
  await page
    .locator("header")
    .first()
    .click({ position: { x: 700, y: 10 } });
  await expect(popover(page)).toHaveCount(0);

  await card.screenshot({
    path: testInfo.outputPath("details-dismissed.png"),
  });
});
