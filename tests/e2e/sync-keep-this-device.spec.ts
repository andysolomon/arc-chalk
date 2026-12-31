import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { openPlayByName } from "./next-library";
import {
  conflictOnSecondDevice,
  inbox,
  PLAY,
  saveState,
  settleFonts,
  tabBar,
} from "./two-devices";

/**
 * "Use this device's version" on the Play open in the editor settles the
 * conflict for good. The cloud's "local" resolution adds a revision for
 * that Play, and the device pulls it back. Before the fix the device took
 * its own revision for another device's and opened a conflict the cloud
 * never made, with "Diagram unavailable" for the other copy.
 */

const inboxEntry = (page: Page) =>
  tabBar(page).getByRole("button", { name: /^Conflict Inbox/ });

/** Z's route and its branch, which the second device deleted. */
const zRoute = (page: Page) => page.locator('[data-scene-path="rz"]');

/** Going offline and back makes the device drain, as a Coach would. */
async function syncAgain(page: Page) {
  await page.context().setOffline(true);
  await expect(saveState(page)).toHaveText("Offline");
  await page.context().setOffline(false);
  await expect(saveState(page)).toHaveText("Synced", { timeout: 15_000 });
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
  await openPlayByName(first, "Four Verticals");

  await expect(inboxEntry(second)).toHaveText("Conflict Inbox (1)", {
    timeout: 15_000,
  });
  await inboxEntry(second).click();
  const dialog = inbox(second);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Diagram unavailable")).toHaveCount(0);
  await dialog
    .getByRole("region", { name: "This device" })
    .getByRole("button", { name: "Use this device's version" })
    .click();
  await expect(dialog.getByText("No unresolved conflicts.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).first().click();
  await expect(dialog).toBeHidden();

  // Sync settles: a drain after the resolution, then one more. The second
  // pulls back the cloud's "local" revision and must not open a conflict.
  await expect(saveState(second)).toHaveText("Synced", { timeout: 15_000 });
  await syncAgain(second);
  await expect(inboxEntry(second)).toBeHidden();
  await expect(second.getByText("Diagram unavailable")).toHaveCount(0);
  await expect(second.locator("[data-scene-player]")).toHaveCount(11);
  await expect(zRoute(second)).toHaveCount(0);
  await settleFonts(second);
  await second.screenshot({
    path: testInfo.outputPath("kept-this-device.png"),
  });

  // The first device syncs and gets the second device's copy: no defense,
  // Z's route gone.
  await syncAgain(first);
  await openPlayByName(first, PLAY);
  await expect(first.locator("[data-scene-player]")).toHaveCount(11);
  await expect(
    first.locator('[data-scene-player][aria-label$="defense player"]'),
  ).toHaveCount(0);
  await expect(zRoute(first)).toHaveCount(0);
  await settleFonts(first);
  await first.screenshot({
    path: testInfo.outputPath("other-device-has-this-copy.png"),
  });

  // The second device's next edit saves and syncs on top of the kept copy.
  await second.keyboard.press("Control+z");
  await expect(zRoute(second)).toHaveCount(1);
  await expect(saveState(second)).not.toHaveText("save failed");
  await expect(saveState(second)).toHaveText("Synced", { timeout: 15_000 });
  await expect(inboxEntry(second)).toBeHidden();
  await close();
});
