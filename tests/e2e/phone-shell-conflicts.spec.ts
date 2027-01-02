import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { backToPlays, phonePlays, closeSheet } from "./next-phone";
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
 * W-000026 (#300) on a phone: the cloud in a Play's bar, and at the top of
 * the list of Plays (ADR 0096), opens the Conflict Inbox as a full sheet,
 * board 49's iPhone. Keeping both versions as separate Plays settles the
 * conflict and puts both in the list, in a Play group of their own (ADR 0118).
 */

test.use({ viewport: { width: 390, height: 844 } });

test("on a phone the Conflict Inbox is a full sheet, and keeping both versions empties it", async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const { first, second, close } = await conflictOnSecondDevice(
    browser,
    { width: 390, height: 844 },
    { isMobile: true, hasTouch: true },
  );

  // Under 1024 px the way in is the cloud alone, named by its words.
  const words = { name: "Conflict Inbox (1)" };
  await expect(tabBar(second).getByRole("button", words)).toBeVisible({
    timeout: 15_000,
  });
  await backToPlays(first);
  await expect(phonePlays(first).locator("[data-play]")).toHaveCount(8);
  // Z was picked to delete his route, so his rows are over the bar (ADR 0110).
  await closeSheet(second);
  await backToPlays(second);
  const entry = phonePlays(second).getByRole("button", words);
  await expect(entry).toBeVisible();
  expect((await entry.boundingBox())?.width ?? 0).toBeLessThanOrEqual(44);
  await entry.tap();

  const dialog = inbox(second);
  await expect(dialog).toBeVisible();
  const sheet = await dialog.boundingBox();
  // WebKit lays the sheet out in fractions of a pixel.
  expect(sheet?.width ?? 0).toBeCloseTo(390, 0);
  expect(sheet?.height ?? 0).toBeCloseTo(844, 0);
  await expect(dialog.getByRole("button", { name: "Close" })).toHaveText(
    "Close",
  );
  const mine = dialog.getByRole("region", { name: "This device" });
  await expect(mine).toContainText("11P · 4R");
  await expect(
    dialog.getByRole("region", { name: "Other device" }),
  ).toContainText("22P · 16R");
  await settleFonts(second);
  await second.screenshot({
    path: testInfo.outputPath("conflict-inbox-phone.png"),
  });

  // Under a dark shell both copies are drawn on the dark field (ADR 0083).
  expect(await inboxPaper(second)).toEqual([PAPER, PAPER]);
  await second.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => inboxPaper(second)).toEqual([DARK_FIELD, DARK_FIELD]);
  await second.screenshot({
    path: testInfo.outputPath("conflict-inbox-phone-dark.png"),
  });
  await second.emulateMedia({ colorScheme: "light" });

  // Keep both: the open Play takes the other device's version, with its
  // defense, and this device's version becomes a Play of its own.
  await dialog
    .getByRole("button", { name: "Keep both as separate Plays" })
    .tap();
  await expect(dialog.getByText("No unresolved conflicts.")).toBeVisible();
  await expect(entry).toBeHidden();
  await dialog.getByRole("button", { name: "Close" }).first().tap();
  await expect(dialog).toBeHidden();
  const rows = phonePlays(second).locator("[data-play]");
  await expect(rows).toHaveCount(9);
  // The two stand together in a new Play group named after the Play.
  const heading = (page: Page) => phonePlays(page).locator(".next-group-head");
  const named = `${PLAY}, group of 2 plays`;
  await expect(heading(second)).toHaveAccessibleName(named);
  for (const name of [PLAY, `${PLAY} (branch)`]) {
    await expect(
      phonePlays(second).locator(`[data-play][title="${name}"]`),
    ).toHaveAttribute("data-member", "true");
  }
  // The other device was on its list all along, and the new Play reaches it.
  // The test cloud tells no one of news, so the phone asks when it is looked
  // at again.
  await expect(async () => {
    await first.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(phonePlays(first).locator("[data-play]")).toHaveCount(9, {
      timeout: 2_000,
    });
    await expect(heading(first)).toHaveAccessibleName(named, {
      timeout: 2_000,
    });
  }).toPass({ timeout: 30_000 });
  await settleFonts(second);
  await second.screenshot({
    path: testInfo.outputPath("conflict-settled-list-phone.png"),
  });
  await phonePlays(second).locator("[data-play][aria-current=page]").tap();
  await expect(phonePlays(second)).toHaveCount(0);
  await expect(
    second.locator('[data-scene-player][aria-label$="defense player"]'),
  ).toHaveCount(11);
  await expect(saveState(second)).toHaveText("Synced", { timeout: 15_000 });
  await settleFonts(second);
  await second.screenshot({
    path: testInfo.outputPath("conflict-settled-phone.png"),
  });
  await close();
});
