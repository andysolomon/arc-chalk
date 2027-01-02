import { expect, test } from "./fixtures";
import { showNextSidebar, sidebar } from "./next-chrome";
import {
  conflictOnSecondDevice,
  inbox,
  inboxPaper,
  PLAY,
  saveState,
  settleFonts,
  tabBar,
} from "./two-devices";

const DARK_FIELD = "rgb(20, 20, 21)";
const PAPER = "rgb(255, 255, 255)";

/**
 * W-000026 (#300): a Play changed on two devices shows in the new shell's
 * Conflict Inbox, board 49 in the Paper kit, and keeping one version
 * settles it. The two devices are two browser contexts that sync with one
 * cloud, the sync engine over a store in memory.
 */

test("a Play changed on two devices shows in the Conflict Inbox, and keeping one version empties it", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "A desktop layout.");
  // Two devices open, seed and sync the starter Play before the conflict.
  test.setTimeout(120_000);
  const { second, close } = await conflictOnSecondDevice(browser, {
    width: 1440,
    height: 960,
  });

  // The tab bar shows the way in once the second device's push conflicts.
  const entry = tabBar(second).getByRole("button", {
    name: "Conflict Inbox (1)",
  });
  await expect(entry).toBeVisible({ timeout: 15_000 });
  await expect(entry).toHaveText("Conflict Inbox (1)");
  await entry.click();

  const dialog = inbox(second);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Plays in conflict")).toContainText(
    "Stick — Thunder",
  );
  const mine = dialog.getByRole("region", { name: "This device" });
  const theirs = dialog.getByRole("region", { name: "Other device" });
  await expect(mine).toContainText("11P · 4R");
  await expect(theirs).toContainText("22P · 16R");
  await settleFonts(second);
  await second.screenshot({
    path: testInfo.outputPath("conflict-inbox-desktop.png"),
  });

  // Under a dark shell both copies are drawn on the dark field (ADR 0083).
  expect(await inboxPaper(second)).toEqual([PAPER, PAPER]);
  await second.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => inboxPaper(second)).toEqual([DARK_FIELD, DARK_FIELD]);
  await second.screenshot({
    path: testInfo.outputPath("conflict-inbox-desktop-dark.png"),
  });
  await second.emulateMedia({ colorScheme: "light" });

  // Keep the other device's version: its defense comes back to this field.
  await theirs.getByRole("button", { name: "Use the other version" }).click();
  await expect(dialog.getByText("No unresolved conflicts.")).toBeVisible();
  await expect(entry).toBeHidden();
  // The new shell has no status bar to count them, so the field says it:
  // the other device's 22 men, its eleven on defense, and Z's route back.
  await expect(second.locator("[data-scene-player]")).toHaveCount(22);
  await expect(
    second.locator('[data-scene-player][aria-label$="defense player"]'),
  ).toHaveCount(11);
  await expect(second.locator('[data-scene-path="rz"]')).toHaveCount(1);
  await settleFonts(second);
  await dialog.screenshot({
    path: testInfo.outputPath("conflict-inbox-empty.png"),
  });

  await dialog.getByRole("button", { name: "Close" }).first().click();
  await expect(dialog).toBeHidden();
  await expect(saveState(second)).toHaveText("Synced", { timeout: 15_000 });
  await close();
});

test("keeping both versions of a grouped Play puts the new one in its group", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "A desktop layout.");
  test.setTimeout(120_000);
  const { second, close } = await conflictOnSecondDevice(browser, {
    width: 1440,
    height: 960,
  });
  const entry = tabBar(second).getByRole("button", {
    name: "Conflict Inbox (1)",
  });
  await expect(entry).toBeVisible({ timeout: 15_000 });

  // The Coach has the Play in a group of his own before he settles it.
  await showNextSidebar(second);
  const row = (name: string) =>
    sidebar(second).locator(`[data-play][title="${name}"]`);
  await row(PLAY).hover();
  await sidebar(second)
    .getByRole("button", { name: `More for ${PLAY}`, exact: true })
    .click();
  await second.getByRole("menuitem", { name: "Add to group…" }).click();
  const add = second.getByRole("dialog", { name: "Add to group" });
  await add.getByRole("textbox", { name: "Group name" }).fill("Red zone");
  await add.getByRole("button", { name: "Create group" }).click();
  const heading = sidebar(second).locator(".next-group-head");
  await expect(heading).toHaveAccessibleName("Red zone, group of 1 play");

  await entry.click();
  const dialog = inbox(second);
  await dialog
    .getByRole("button", { name: "Keep both as separate Plays" })
    .click();
  await expect(dialog.getByText("No unresolved conflicts.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).first().click();

  // One group still, under the name he gave it, with both Plays in it.
  await expect(heading).toHaveCount(1);
  await expect(heading).toHaveAccessibleName("Red zone, group of 2 plays");
  await expect(row(PLAY)).toHaveAttribute("data-member", "true");
  await expect(row(`${PLAY} (branch)`)).toHaveAttribute("data-member", "true");
  await settleFonts(second);
  await second.screenshot({
    path: testInfo.outputPath("conflict-keep-both-grouped.png"),
  });
  await close();
});
