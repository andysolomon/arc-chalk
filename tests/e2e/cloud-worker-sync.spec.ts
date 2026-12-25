import type { Page } from "@playwright/test";
import type { CloudReplica } from "@chalk/sync";

import { startLocalCloud, type LocalCloud } from "../cloud/local-cloud";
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
 * Two devices signed in as one Coach sync through Chalk's cloud Worker
 * (`apps/cloud`), running on this machine in workerd with its Durable
 * Object and SQLite. The other two-device specs use the sync engine over a
 * store in memory; this one proves the same journey over the store
 * Cloudflare will run (ADR 0099).
 */

const TOKEN = "test.coach_test";

/** The app's sync calls, sent to the local Worker as a signed-in Coach. */
function workerCloud(local: LocalCloud): CloudReplica {
  const call = async <Result>(name: string, body: unknown) => {
    const answer = await local.call(`/api/sync/${name}`, body, TOKEN);
    if (answer.status !== 200) {
      throw new Error(`${name} answered ${answer.status}`);
    }
    return answer.body as Result;
  };
  return {
    pushBatch: (request) => call("pushBatch", request),
    pullAfter: (cursor, limit) => call("pullAfter", { cursor, limit }),
    getRevision: (revisionId) => call("getRevision", { revisionId }),
    resolveConflict: (request) => call("resolveConflict", request),
    readHead: async () =>
      (await call<{ cursor: string }>("readHead", {})).cursor,
  };
}

const inboxEntry = (page: Page) =>
  tabBar(page).getByRole("button", { name: /^Conflict Inbox/ });

const zRoute = (page: Page) => page.locator('[data-scene-path="rz"]');

async function syncAgain(page: Page) {
  await page.context().setOffline(true);
  await expect(saveState(page)).toHaveText("Offline");
  await page.context().setOffline(false);
  await expect(saveState(page)).toHaveText("Synced", { timeout: 15_000 });
}

test("Two devices meet a conflict and settle it through Chalk's cloud Worker", async ({
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The cloud is the same for every browser, so one run covers it.",
  );
  test.setTimeout(120_000);
  const local = await startLocalCloud();
  try {
    const stored = await local.call("/api/coach", {}, TOKEN);
    expect(stored.status).toBe(200);

    const { first, second, close } = await conflictOnSecondDevice(
      browser,
      { width: 1440, height: 960 },
      {},
      workerCloud(local),
    );
    await openPlayByName(first, "Four Verticals");

    // The Worker recorded the conflict: the second device's push met the
    // first's in the Coach's Durable Object.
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

    await expect(saveState(second)).toHaveText("Synced", { timeout: 15_000 });
    await syncAgain(second);
    await expect(inboxEntry(second)).toBeHidden();
    await expect(zRoute(second)).toHaveCount(0);

    // The first device pulls the kept copy from the Worker: no defense, and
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
      path: testInfo.outputPath("synced-through-the-worker.png"),
    });
    await close();
  } finally {
    await local.dispose();
  }
});
