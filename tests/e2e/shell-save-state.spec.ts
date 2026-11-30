import type { Locator, Page, Route } from "@playwright/test";

import { addDefense, selectPlayers } from "./defense-helpers";
import { expect, test } from "./fixtures";

/**
 * W-000011 (#285): the new tab bar says where the open Play stands. Saved
 * means stored on this device, Synced means it reached the cloud, and each
 * way that can fail has its own words: "save failed", "Sync failed" and
 * "Offline". The cloud here is the dev server's test cloud (`?cloud=test`),
 * answered by `page.route`.
 */

const DATABASE = "chalk-production-beta";
const PLAY = "Stick — Thunder";

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });
const saveState = (page: Page) => tabBar(page).getByRole("status");

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(tabBar(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  // A clean device once per test; a reload keeps its Plays.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("saveState.cleared")) return;
    sessionStorage.setItem("saveState.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
});

/**
 * Restamps the stored Play named `name` with `documentHash`, as another
 * writer on the device would, and hands back the hash it carried. The
 * editor's next write expects the hash it last wrote, so the device
 * refuses it, the way `shadow-offense-save.spec.ts` forces a failed write.
 */
function restampStoredPlay(
  page: Page,
  name: string,
  documentHash: string,
): Promise<string> {
  return page.evaluate(
    ({ database, name, documentHash }) =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open(database);
        open.onerror = () =>
          reject(new Error(open.error?.message ?? "No device database."));
        open.onsuccess = () => {
          const connection = open.result;
          const tx = connection.transaction("plays", "readwrite");
          const plays = tx.objectStore("plays");
          const all = plays.getAll();
          all.onsuccess = () => {
            const records = all.result as {
              documentHash: string;
              document: { name: string };
            }[];
            const record = records.find((item) => item.document.name === name);
            if (!record) {
              reject(new Error(`No stored Play named ${name}.`));
              return;
            }
            const was = record.documentHash;
            plays.put({ ...record, documentHash });
            tx.oncomplete = () => {
              connection.close();
              resolve(was);
            };
          };
          tx.onerror = () =>
            reject(new Error(tx.error?.message ?? "Could not restamp."));
        };
      }),
    { database: DATABASE, name, documentHash },
  );
}

/** A test cloud that takes every push, or answers 500 while it is down. */
async function fakeCloud(page: Page) {
  const cloud = { down: false, pushed: [] as string[] };
  let seq = 0;
  const cursor = () => `cursor_${String(seq).padStart(6, "0")}`;
  await page.route("**/__test-cloud/**", async (route: Route) => {
    if (cloud.down) {
      await route.fulfill({ status: 500, body: "The cloud is down." });
      return;
    }
    const call = new URL(route.request().url()).pathname.split("/").pop();
    const body = route.request().postDataJSON() as {
      mutations?: { idempotencyKey: string; entityId: string }[];
    };
    const json = (value: unknown) => route.fulfill({ json: value });
    switch (call) {
      case "pullAfter":
        await json({
          changes: [],
          nextCursor: cursor(),
          isDone: true,
          headCursor: cursor(),
        });
        return;
      case "pushBatch": {
        const outcomes = (body.mutations ?? []).map((mutation) => {
          seq += 1;
          cloud.pushed.push(mutation.entityId);
          return {
            idempotencyKey: mutation.idempotencyKey,
            status: "applied",
            revisionId: `revision_${seq}`,
            cursor: cursor(),
          };
        });
        await json({ outcomes, headCursor: cursor() });
        return;
      }
      case "readHead":
        await json({ cursor: cursor() });
        return;
      default:
        await json(null);
    }
  });
  return cloud;
}

/** The open Play's id, from the device. */
function openPlayId(page: Page, name: string): Promise<string> {
  return page.evaluate(
    ({ database, name }) =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open(database);
        open.onsuccess = () => {
          const all = open.result
            .transaction("plays")
            .objectStore("plays")
            .getAll();
          all.onsuccess = () => {
            const records = all.result as {
              document: { id: string; name: string };
            }[];
            const record = records.find((item) => item.document.name === name);
            open.result.close();
            if (record) resolve(record.document.id);
            else reject(new Error(`No stored Play named ${name}.`));
          };
        };
        open.onerror = () => reject(new Error("No device database."));
      }),
    { database: DATABASE, name },
  );
}

async function settleFonts(page: Page) {
  await page.evaluate(async () => document.fonts.ready);
}

test("a refused write says save failed, and a retry that lands says Saved", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "The iPad test below.");
  await open(page, "/?shell=next&seed=starter");
  await expect(saveState(page)).toHaveText("Saved");

  const written = await restampStoredPlay(page, PLAY, "another-writer");
  await addDefense(page);
  await expect(saveState(page)).toHaveText("save failed");
  await expect(saveState(page)).toHaveAttribute("data-status", "save-failed");
  await settleFonts(page);
  await tabBar(page).screenshot({
    path: testInfo.outputPath("tab-bar-save-failed.png"),
  });

  // The record as it was; the status bar's retry stores the edit.
  await restampStoredPlay(page, PLAY, written);
  await page.getByRole("button", { name: "Local save failed — retry" }).click();
  await expect(saveState(page)).toHaveText("Saved");
});

test("Offline while the network is gone, Synced once edits reach the cloud, Sync failed when it refuses them", async ({
  context,
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "The iPad test below.");
  const cloud = await fakeCloud(page);
  await open(page, "/?shell=next&seed=starter&cloud=test");
  await expect(saveState(page)).toHaveText("Synced", { timeout: 15_000 });
  const playId = await openPlayId(page, PLAY);

  await context.setOffline(true);
  await expect(saveState(page)).toHaveText("Offline");
  const pushedBefore = cloud.pushed.length;
  await addDefense(page);
  // Stored on this device; the cloud has to wait.
  await expect(saveState(page)).toHaveText("Offline");
  expect(cloud.pushed.length).toBe(pushedBefore);

  await context.setOffline(false);
  await expect(saveState(page)).toHaveText("Synced", { timeout: 15_000 });
  expect(cloud.pushed.slice(pushedBefore)).toContain(playId);

  // The cloud answers 500, and the next edit cannot reach it.
  cloud.down = true;
  await page.keyboard.press("Control+z");
  await expect(saveState(page)).toHaveText("Sync failed", { timeout: 15_000 });
  await expect(saveState(page)).toHaveAttribute("data-status", "sync-failed");
  await settleFonts(page);
  await tabBar(page).screenshot({
    path: testInfo.outputPath("tab-bar-sync-failed.png"),
  });
});

test.describe("on an iPad upright", () => {
  test.use({ viewport: { width: 834, height: 1194 } });

  test("Saved is a check named Saved, and save failed keeps its words", async ({
    page,
  }, testInfo) => {
    await open(page, "/?shell=next&seed=starter");
    const saved = tabBar(page).getByRole("status", { name: "Saved" });
    await expect(saved).toBeVisible();
    await expect(saved.locator("svg")).toBeVisible();
    // Under 1024 px the word is for a screen reader; the check is drawn.
    const words = saved.locator(".kit-save-words");
    expect((await words.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);

    await restampStoredPlay(page, PLAY, "another-writer");
    await addDefense(page);
    const failed = tabBar(page).getByRole("status", { name: "save failed" });
    await expect(failed).toHaveText("save failed");
    const failedWords = failed.locator(".kit-save-words");
    expect((await failedWords.boundingBox())?.width ?? 0).toBeGreaterThan(20);
    await settleFonts(page);
    await page.screenshot({
      path: testInfo.outputPath("ipad-upright-save-failed.png"),
    });
  });
});

function overlaps(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(name: string, locator: Locator) {
  await expect(locator, name).toBeVisible();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${name} has no box.`);
  return { name, box };
}

test("the offline notice, playback, a toast and the drawing capsule never overlap", async ({
  context,
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "A desktop layout.");
  await open(page, "/?shell=next&seed=starter");
  await context.setOffline(true);
  await expect(saveState(page)).toHaveText("Offline");

  // Before anything is in hand, playback sits at the field's foot.
  await expect(page.locator(".timeline-dock")).toBeVisible();

  // A toast says what was added, and a route goes in hand while it shows.
  // The drawing capsule takes the playback bar's place (board 24).
  await addDefense(page);
  await selectPlayers(page, ["z"]);
  await page
    .getByRole("complementary", { name: "Play inspector" })
    .getByRole("button", { name: "Draw route" })
    .click();
  await expect(page.locator(".timeline-dock")).toBeHidden();

  const parts = [
    await boxOf(
      "offline notice",
      page.locator(".lifecycle-notices .notice.offline"),
    ),
    await boxOf("toast", page.locator(".field-wrap > .toast")),
    await boxOf(
      "drawing capsule",
      page.getByRole("group", { name: "Route in hand" }),
    ),
  ];
  for (const [index, a] of parts.entries()) {
    for (const b of parts.slice(index + 1)) {
      expect(overlaps(a.box, b.box), `${a.name} and ${b.name}`).toBe(false);
    }
  }
  await settleFonts(page);
  await page.screenshot({
    path: testInfo.outputPath("offline-bottom-edge.png"),
  });

  // Put down, the route gives the foot back to playback.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Route in hand" })).toBeHidden();
  await expect(page.locator(".timeline-dock")).toBeVisible();
});
