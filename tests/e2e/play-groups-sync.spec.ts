import type { Locator, Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import { showNextSidebar } from "./next-chrome";
import { syncAgain, twoSyncedDevices } from "./two-devices";

/**
 * A Play group follows a Coach to his other device (ADR 0102). Two devices
 * are signed in as one Coach with one cloud between them. He starts a group
 * on the first and it shows on the second. He names it again on the second
 * and the first shows the new name.
 *
 * Ends on play-groups-synced.png, the second device's list with the group
 * the first device made. Both devices start from the Stick starter Playbook
 * with the clock pinned.
 */

const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });
const row = (page: Page, name: string) =>
  sidebar(page).locator(`[data-play][title="${name}"]`);
const heading = (page: Page, name: string) =>
  sidebar(page)
    .locator(".next-group-head")
    .filter({ has: page.getByText(name, { exact: true }) });

async function nameGroup(page: Page, name: string): Promise<void> {
  const form = page.getByRole("form", { name: "Rename group" });
  await form.getByRole("textbox", { name: "Rename group" }).fill(name);
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
}

async function more(page: Page, name: string): Promise<Locator> {
  await row(page, name).hover();
  await sidebar(page)
    .getByRole("button", { name: `More for ${name}`, exact: true })
    .click();
  return page.getByRole("menu", { name: `More for ${name}`, exact: true });
}

/**
 * Has a device ask the cloud until it shows what the other device changed.
 * The other device sends each change a moment after the Coach makes it,
 * with nothing on the screen to wait for.
 */
async function arrives(
  page: Page,
  group: Locator,
  name: string,
): Promise<void> {
  await expect(async () => {
    await syncAgain(page);
    await expect(group).toHaveAccessibleName(name, { timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
}

test("A group made on one device shows on the Coach's other device", async ({
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "Sync is the same for every browser, so one run covers it.",
  );
  test.setTimeout(120_000);
  const { first, second, close } = await twoSyncedDevices(
    browser,
    { width: 1440, height: 960 },
    {},
    undefined,
    pinClock,
  );
  try {
    await showNextSidebar(first);
    await showNextSidebar(second);
    await expect(heading(second, "Red zone")).toHaveCount(0);

    // The first device starts a group and puts a second Play in it.
    const menu = await more(first, "Four Verticals");
    await menu.getByRole("menuitem", { name: "Add to group…" }).click();
    const dialog = first.getByRole("dialog", { name: "Add to group" });
    await dialog.getByRole("textbox", { name: "Group name" }).fill("Red zone");
    await dialog.getByRole("button", { name: "Create group" }).click();
    const add = await more(first, "Outside Zone — Pull");
    await add.getByRole("menuitem", { name: "Add to group…" }).click();
    await dialog.getByRole("button", { name: "Red zone", exact: true }).click();
    await expect(heading(first, "Red zone")).toHaveAccessibleName(
      "Red zone, group of 2 plays",
    );
    // The first device sends the change on its own. The second asks the
    // cloud until it has the group.
    await arrives(
      second,
      heading(second, "Red zone"),
      "Red zone, group of 2 plays",
    );
    await expect(row(second, "Four Verticals")).toHaveAttribute(
      "data-member",
      "true",
    );
    await expect(row(second, "Outside Zone — Pull")).toHaveAttribute(
      "data-member",
      "true",
    );

    // It names the group again, and the first device shows the new name.
    await heading(second, "Red zone").hover();
    await sidebar(second)
      .getByRole("button", { name: "More for the group Red zone", exact: true })
      .click();
    await second.getByRole("menuitem", { name: "Rename group…" }).click();
    await nameGroup(second, "Goal line");
    await arrives(
      first,
      heading(first, "Goal line"),
      "Goal line, group of 2 plays",
    );
    await expect(heading(first, "Red zone")).toHaveCount(0);

    await second.evaluate(async () => document.fonts.ready);
    await second.screenshot({
      path: testInfo.outputPath("play-groups-synced.png"),
    });
  } finally {
    await close();
  }
});
