import type { Browser, BrowserContext, Page, Route } from "@playwright/test";
import {
  EngineCloudReplica,
  MemoryReplicaStore,
  type CloudReplica,
} from "@chalk/sync";

import { addDefense, selectPlayers } from "./defense-helpers";
import { expect } from "./fixtures";

/**
 * Two devices signed in as one Coach, each in its own browser context, and
 * one cloud between them: the sync engine over a store in memory, answering
 * the dev server's test cloud (`?cloud=test`) for both. The engine is the
 * one Convex runs, so a conflict here is the one a Coach would meet.
 */

export const PLAY = "Stick — Thunder";

export const tabBar = (page: Page) =>
  page.getByRole("banner", { name: "Tab bar" });
export const saveState = (page: Page) => tabBar(page).getByRole("status");
export const inbox = (page: Page) =>
  page.getByRole("dialog", { name: "Conflict Inbox" });

function sharedCloud(): CloudReplica {
  let clock = 1_786_000_000_000;
  return new EngineCloudReplica({
    store: new MemoryReplicaStore(),
    coachId: () => "coach_test",
    now: () => (clock += 60_000),
  });
}

function answer(
  cloud: CloudReplica,
  call: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  switch (call) {
    case "pushBatch":
      return cloud.pushBatch(body as never);
    case "pullAfter":
      return cloud.pullAfter(
        (body.cursor as string | null) ?? null,
        body.limit as number,
      );
    case "getRevision":
      return cloud.getRevision(body.revisionId as string);
    case "resolveConflict":
      return cloud.resolveConflict(body as never);
    case "readHead":
      return cloud.readHead().then((cursor) => ({ cursor }));
    default:
      return Promise.reject(new Error(`No call named ${call}.`));
  }
}

async function connect(context: BrowserContext, cloud: CloudReplica) {
  await context.addInitScript(() => {
    try {
      // Thanksgiving week tints the shell (ADR 0082); pin it off.
      sessionStorage.setItem("chalk.season", "none");
      // Both devices work on the starter Play, so a phone starts in it
      // rather than on its list of Plays (ADR 0096).
      if (sessionStorage.getItem("chalk.phoneScreen") === null) {
        sessionStorage.setItem("chalk.phoneScreen", "play");
      }
    } catch {
      // Without session storage the season may tint the chrome.
    }
  });
  await context.route("**/__test-cloud/**", async (route: Route) => {
    const call = new URL(route.request().url()).pathname.split("/").pop();
    const body = (route.request().postDataJSON() ?? {}) as Record<
      string,
      unknown
    >;
    try {
      await route.fulfill({
        json: (await answer(cloud, call ?? "", body)) ?? null,
      });
    } catch (error) {
      await route.fulfill({ status: 500, body: String(error) });
    }
  });
}

async function openSynced(page: Page) {
  await page.goto("/?seed=starter&cloud=test");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(saveState(page)).toHaveText("Synced", { timeout: 15_000 });
}

/** The colour of the paper under each copy the open inbox draws. */
export const inboxPaper = (page: Page) =>
  inbox(page)
    .locator(".field-paper")
    .evaluateAll((papers) => papers.map((node) => getComputedStyle(node).fill));

export interface TwoDevices {
  readonly first: Page;
  readonly second: Page;
  readonly contexts: readonly [BrowserContext, BrowserContext];
  readonly close: () => Promise<void>;
}

/**
 * Two devices, signed in as one Coach, open the starter Play and sync. A
 * spec may hand in its own cloud in place of the one in memory, and a step
 * to run on each page before it opens Chalk, such as pinning the clock.
 */
export async function twoSyncedDevices(
  browser: Browser,
  viewport: { readonly width: number; readonly height: number },
  device: { readonly isMobile?: boolean; readonly hasTouch?: boolean } = {},
  cloud: CloudReplica = sharedCloud(),
  prepare: (page: Page) => Promise<void> = () => Promise.resolve(),
): Promise<TwoDevices> {
  const contexts = await Promise.all(
    [0, 1].map(() =>
      browser.newContext({ viewport, deviceScaleFactor: 1, ...device }),
    ),
  );
  for (const context of contexts) await connect(context, cloud);
  const [firstContext, secondContext] = contexts as [
    BrowserContext,
    BrowserContext,
  ];
  const first = await firstContext.newPage();
  const second = await secondContext.newPage();
  await prepare(first);
  await prepare(second);
  await openSynced(first);
  await openSynced(second);
  return {
    first,
    second,
    contexts: [firstContext, secondContext],
    close: async () => {
      await Promise.all(contexts.map((context) => context.close()));
    },
  };
}

/**
 * A device asks the cloud for what it missed when it comes back online.
 * The test cloud does not tell a device that the head moved, so a spec
 * takes the device offline and back to make it ask.
 */
export async function syncAgain(page: Page): Promise<void> {
  await page.context().setOffline(true);
  await expect(saveState(page)).toHaveText("Offline");
  await page.context().setOffline(false);
  await expect(saveState(page)).toHaveText("Synced", { timeout: 15_000 });
}

/**
 * Both devices open the starter Play. The second goes offline; the first
 * adds a defense and syncs it; the second drops Z's route and comes back
 * online, so its push meets the first device's and the cloud records a
 * conflict. Hands back the second device, where the conflict shows. A spec
 * may hand in its own cloud in place of the one in memory.
 */
export async function conflictOnSecondDevice(
  browser: Browser,
  viewport: { readonly width: number; readonly height: number },
  device: { readonly isMobile?: boolean; readonly hasTouch?: boolean } = {},
  cloud: CloudReplica = sharedCloud(),
): Promise<{ first: Page; second: Page; close: () => Promise<void> }> {
  const { first, second, contexts, close } = await twoSyncedDevices(
    browser,
    viewport,
    device,
    cloud,
  );
  const secondContext = contexts[1];

  await secondContext.setOffline(true);
  await expect(saveState(second)).toHaveText("Offline");

  await addDefense(first);
  await expect(saveState(first)).toHaveText("Synced", { timeout: 15_000 });

  const lines = () =>
    second
      .locator("[data-scene-path]")
      .evaluateAll((paths) =>
        paths.map((path) => path.getAttribute("data-scene-path")),
      );
  const before = await lines();
  expect(before).toContain("rz");
  await selectPlayers(second, ["z"]);
  await second.keyboard.press("Delete");
  // Z's route and its branch are gone, Z stays, and every other line is as
  // it was. There is no status bar to count them, so the field says it.
  await expect(second.locator("[data-scene-player]")).toHaveCount(11);
  await expect
    .poll(lines)
    .toEqual(before.filter((id) => !id?.startsWith("rz")));
  await expect(saveState(second)).toHaveText("Offline");

  await secondContext.setOffline(false);
  return { first, second, close };
}

export async function settleFonts(page: Page) {
  await page.evaluate(async () => document.fonts.ready);
}
