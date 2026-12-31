import type { Page } from "@playwright/test";

import { expect, startNewPlay, test } from "./fixtures";
import { openAccount, openDevice, signIn, startChalk } from "./google-accounts";
import { openSettingsPage, tabBar } from "./next-chrome";
import { renameOpenPlay } from "./next-library";
import { settleFonts } from "./two-devices";

/**
 * A Coach carries his Plays to a device with a backup file, and they reach
 * his other devices (ADR 0107). The first device never signs in, as Chalk at
 * its old address could not. The second restores the file. The third only
 * signs in. The second restores the file again and edits a Play, and no
 * conflict opens.
 *
 * Ends on backup-saved.png, the "Backup" card as a Coach uses it,
 * restored-elsewhere.png, the third device with the Plays, and
 * chalk-backup.json, the file that carried them.
 */

const viewport = { width: 1440, height: 960 };
const PASSPHRASE = "third and long";
const PLAYS = ["Mesh from the old address", "Dagger from the old address"];

const saveState = (page: Page) => tabBar(page).getByRole("status");
const listed = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Sidebar" }).getByText(name);

async function openBackup(page: Page) {
  const settings = await openSettingsPage(page, "Account");
  const backup = settings.getByRole("region", { name: "Backup" });
  await backup.getByRole("button", { name: "Back up Playbooks…" }).click();
  await backup.getByLabel("Backup passphrase").fill(PASSPHRASE);
  return {
    backup,
    close: async () => {
      await page.keyboard.press("Escape");
      await expect(settings).toBeHidden();
    },
  };
}

async function restore(page: Page, file: string) {
  const { backup, close } = await openBackup(page);
  await backup.getByLabel("Backup file").setInputFiles(file);
  await expect(backup.getByRole("status")).toContainText("Restored");
  await close();
}

test("Plays restored from a backup reach the Coach's other devices", async ({
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "Sync is the same for every browser, so one run covers it.",
  );
  test.setTimeout(90_000);
  const chalk = await startChalk();
  const contexts = await Promise.all(
    [0, 1, 2].map(() => browser.newContext({ viewport })),
  );
  try {
    const [old, next, third] = await Promise.all([
      openDevice(contexts[0]!, chalk),
      openDevice(contexts[1]!, chalk),
      openDevice(contexts[2]!, chalk),
    ]);

    // The old device never signs in, and saves a backup.
    for (const name of PLAYS) {
      await startNewPlay(old, "offensive");
      await renameOpenPlay(old, name);
      await expect(listed(old, name)).toBeVisible();
    }
    const { backup } = await openBackup(old);
    const saved = old.waitForEvent("download");
    await backup.getByRole("button", { name: "Back up my Playbooks" }).click();
    const file = testInfo.outputPath("chalk-backup.json");
    await (await saved).saveAs(file);
    await expect(backup.getByRole("status")).toHaveText(
      "Backup saved to this device.",
    );
    await old.screenshot({ path: testInfo.outputPath("backup-saved.png") });

    // The next device signs in and restores it. The list shows the Plays at
    // once, and they are sent without the Coach touching them.
    await signIn(next);
    await restore(next, file);
    for (const name of PLAYS) await expect(listed(next, name)).toBeVisible();
    await expect(saveState(next)).toHaveText("Synced", { timeout: 30_000 });

    // The third device only signs in.
    await signIn(third);
    for (const name of PLAYS) {
      await expect(listed(third, name)).toBeVisible({ timeout: 30_000 });
    }

    // Restoring the file there too, then editing a restored Play, asks the
    // Coach nothing.
    await restore(third, file);
    await listed(third, PLAYS[0]!).click();
    await expect(
      third.getByRole("img", { name: `${PLAYS[0]!} football play` }),
    ).toBeVisible();
    await renameOpenPlay(third, "Mesh, edited after");
    await expect(saveState(third)).toHaveText("Synced", { timeout: 30_000 });
    const { sync, close } = await openAccount(third);
    await expect(sync).toContainText("Cloud sync is synced.");
    await close();

    await settleFonts(third);
    await third.screenshot({
      path: testInfo.outputPath("restored-elsewhere.png"),
    });
  } finally {
    for (const context of contexts) await context.close();
    await chalk.close();
  }
});
