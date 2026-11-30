import type { Page } from "@playwright/test";

import { expect, openViewAndLibrary, test } from "./fixtures";
import {
  conflictOnSecondDevice,
  inbox,
  PLAY,
  settleFonts,
} from "./two-devices";

/**
 * "Use this device's version" on the Play open in the editor settles the
 * conflict for good. The cloud's "local" resolution adds a revision for
 * that Play, and the device pulls it back. Before the fix the device took
 * its own revision for another device's and opened a conflict the cloud
 * never made, with "Diagram unavailable" for the other copy.
 *
 * Both devices run today's shell. The helper makes the conflict on the
 * second device; each device then reloads without the new shell.
 */

const syncState = (page: Page) => page.locator("button.sync-state");

async function openTodaysShell(page: Page) {
  await page.goto("/?shell=old&cloud=test");
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible({
    timeout: 30_000,
  });
}

async function openPlay(page: Page, name: string) {
  const sidebar = await openViewAndLibrary(page);
  const library = sidebar.getByRole("button", { name: /^Library,/ });
  if ((await library.getAttribute("aria-expanded")) !== "true") {
    await library.click();
  }
  await sidebar.getByText(name, { exact: true }).first().click();
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible();
}

test("Use this device's version on the open Play empties the Conflict Inbox and the other device gets this copy", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "A desktop layout.");
  test.setTimeout(120_000);
  const { first, second, close } = await conflictOnSecondDevice(browser, {
    width: 1440,
    height: 960,
  });

  // The first device looks at another Play, so the second's copy of
  // "Stick — Thunder" reaches it as a revision, not as a conflict.
  await openTodaysShell(first);
  await openPlay(first, "Four Verticals");

  await openTodaysShell(second);
  await expect(
    second.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible();
  await expect(syncState(second)).toHaveAttribute(
    "data-sync-status",
    "conflict",
    {
      timeout: 15_000,
    },
  );
  await syncState(second).click();
  const dialog = inbox(second);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Diagram unavailable")).toHaveCount(0);
  await dialog
    .getByRole("button", { name: "Use this device's version" })
    .click();

  // Sync settles: a drain after the resolution, then one the Coach asks for.
  await expect(syncState(second)).toHaveAttribute(
    "data-sync-status",
    "synced",
    {
      timeout: 15_000,
    },
  );
  await syncState(second).click();
  await expect(syncState(second)).toHaveAttribute(
    "data-sync-status",
    "synced",
    {
      timeout: 15_000,
    },
  );
  await expect(dialog).toBeHidden();
  await expect(second.getByText("Diagram unavailable")).toHaveCount(0);
  await expect(second.locator(".status-count")).toHaveText("11P · 4R");
  await settleFonts(second);
  await second.screenshot({
    path: testInfo.outputPath("kept-this-device.png"),
  });

  // The network comes back on the first device, which syncs and gets the
  // second device's copy: no defense, Z's route gone.
  await first.context().setOffline(true);
  await first.context().setOffline(false);
  await expect(syncState(first)).toHaveAttribute("data-sync-status", "synced", {
    timeout: 15_000,
  });
  await openPlay(first, PLAY);
  await expect(first.locator(".status-count")).toHaveText("11P · 4R");
  await expect(
    first.locator('[data-scene-player][aria-label$="defense player"]'),
  ).toHaveCount(0);
  await settleFonts(first);
  await first.screenshot({
    path: testInfo.outputPath("other-device-has-this-copy.png"),
  });

  // The second device's next edit saves and syncs on top of the kept copy.
  await second.keyboard.press("Control+z");
  await expect(second.locator(".status-count")).toHaveText("11P · 5R");
  await expect(
    second.getByRole("button", { name: "Local save failed — retry" }),
  ).toHaveCount(0);
  await expect(syncState(second)).toHaveAttribute(
    "data-sync-status",
    "synced",
    { timeout: 15_000 },
  );
  await close();
});
