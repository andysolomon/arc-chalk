import type { Page } from "@playwright/test";

import { expect, startNewPlay, test } from "./fixtures";
import {
  COACH,
  openAccount,
  openDevice,
  OTHER_COACH,
  signIn,
  startChalk,
  type Account,
} from "./google-accounts";
import { tabBar } from "./next-chrome";
import { renameOpenPlay } from "./next-library";
import { settleFonts } from "./two-devices";

/**
 * Two Google accounts on one device (ADR 0103). Each has its own Playbooks
 * there. The ways this could fail, written down before the change:
 *
 * 1. The second account starts from the first one's place in the cloud's
 *    list of changes, so Chalk says "Synced" and Plays are missing.
 * 2. A change the first account had not sent yet goes to the second's cloud.
 * 3. The first account comes back to a device that lost its Plays, or its
 *    unsent change.
 * 4. A tab still open for the first account sends its Plays under the second
 *    account's session.
 * 5. Removing one account's Plays from the device removes the other's.
 * 6. One account closes its tabs, and the other opens on an empty editor.
 */

const viewport = { width: 1440, height: 960 };

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "The cloud is the same for every browser, so one run covers it.",
);

// One after the other, because each starts an app server on the same cache.
test.describe.configure({ mode: "default" });

const saveState = (page: Page) => tabBar(page).getByRole("status");

const listed = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Sidebar" }).getByText(name);

async function newPlay(page: Page, name: string, state = "Synced") {
  await startNewPlay(page, "offensive");
  await expect(saveState(page)).toHaveText(state, { timeout: 15_000 });
  await renameOpenPlay(page, name);
  await expect(listed(page, name)).toBeVisible();
}

/** Every Play name in the cloud of the account this page's cookie names. */
const playsInCloud = (page: Page) =>
  page.evaluate(async () => {
    const response = await fetch("/api/sync/pullAfter", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cursor: null, limit: 100 }),
    });
    const { changes } = (await response.json()) as {
      changes: { playName?: string }[];
    };
    return changes.flatMap(({ playName }) => playName ?? []);
  });

async function signOut(page: Page, local: "Keep" | "Remove") {
  const { sync, close } = await openAccount(page);
  await sync.getByRole("button", { name: "Sign out" }).click();
  await sync.getByRole("button", { name: `${local} local data` }).click();
  return { sync, close };
}

/** Signs in on a device another account used, which opens this one's own Plays. */
async function switchTo(page: Page, account: Account) {
  const { sync } = await openAccount(page);
  await sync.getByRole("button", { name: "Sign in with Google" }).click();
  await expect(sync).toContainText(
    `Signed in as ${account.email}. Cloud sync is synced.`,
    { timeout: 30_000 },
  );
  await expect(sync).toContainText("This device also keeps");
  return sync;
}

test("each account on a device has its own Plays, and the first one's wait for it", async ({
  browser,
}, testInfo) => {
  test.setTimeout(180_000);
  const chalk = await startChalk();
  const contexts = await Promise.all([
    browser.newContext({ viewport }),
    browser.newContext({ viewport }),
  ]);
  const shared = { account: COACH };
  try {
    const [elsewhere, device] = await Promise.all([
      openDevice(contexts[0], chalk, { account: OTHER_COACH }),
      openDevice(contexts[1], chalk, shared),
    ]);
    // The other account's Play was saved on another device.
    await signIn(elsewhere, OTHER_COACH);
    await newPlay(elsewhere, "Mesh from elsewhere");
    await expect(saveState(elsewhere)).toHaveText("Synced", {
      timeout: 15_000,
    });

    // The first account gets further along its own cloud's list of changes.
    await signIn(device);
    for (const name of ["First one", "First two", "First three"]) {
      await newPlay(device, name);
      await expect(saveState(device)).toHaveText("Synced", { timeout: 15_000 });
    }
    // Then a change of his that never reaches the cloud before he signs out.
    await contexts[1].route("**/api/sync/pushBatch", (route) => route.abort());
    await renameOpenPlay(device, "First, not sent");
    await expect(listed(device, "First, not sent")).toBeVisible();
    await (await signOut(device, "Keep")).close();
    await expect(listed(device, "First, not sent")).toBeVisible();
    await contexts[1].unroute("**/api/sync/pushBatch");
    const tabs = tabBar(device).locator(".next-tab-open");
    const firstTabs = await tabs.allTextContents();
    expect(firstTabs.join()).toContain("First two");

    // Failures 1 and 2.
    shared.account = OTHER_COACH;
    await switchTo(device, OTHER_COACH);
    await settleFonts(device);
    await device.screenshot({
      path: testInfo.outputPath("second-account.png"),
    });
    await device.keyboard.press("Escape");
    await expect(listed(device, "Mesh from elsewhere")).toBeVisible();
    await expect(listed(device, "First two")).toHaveCount(0);
    expect((await playsInCloud(device)).join()).not.toContain("First");
    // Failure 6, one way: this account closes every tab it has.
    await expect(tabs.filter({ hasText: "First" })).toHaveCount(0);
    while ((await tabs.count()) > 0) {
      const left = await tabs.count();
      await tabBar(device)
        .getByRole("button", { name: /^Close / })
        .first()
        .click();
      await expect(tabs).toHaveCount(left - 1);
    }

    // Failure 3.
    await (await signOut(device, "Keep")).close();
    shared.account = COACH;
    await switchTo(device, COACH);
    await device.keyboard.press("Escape");
    await expect(listed(device, "First two")).toBeVisible();
    await expect(listed(device, "First, not sent")).toBeVisible();
    await expect(listed(device, "Mesh from elsewhere")).toHaveCount(0);
    // Failure 6, the other way: the first account's are as he left them.
    await expect(tabs).toHaveText(firstTabs);
    await expect
      .poll(() => playsInCloud(device), { timeout: 15_000 })
      .toContain("First, not sent");

    // Failure 5. The other account's Plays go, and this one's are shown.
    await (await signOut(device, "Keep")).close();
    shared.account = OTHER_COACH;
    await switchTo(device, OTHER_COACH);
    await device.keyboard.press("Escape");
    await signOut(device, "Remove");
    await expect(listed(device, "First two")).toBeVisible({ timeout: 30_000 });
    await expect(listed(device, "Mesh from elsewhere")).toHaveCount(0);
    const { sync } = await openAccount(device);
    await expect(
      sync.getByRole("button", { name: "Sign in with Google" }),
    ).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await chalk.close();
  }
});

test("a tab still open for the first account sends nothing to the second's cloud", async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const chalk = await startChalk();
  const context = await browser.newContext({ viewport });
  const shared = { account: COACH };
  try {
    const old = await openDevice(context, chalk, shared);
    await signIn(old);
    await newPlay(old, "Drawn before");
    await expect(saveState(old)).toHaveText("Synced", { timeout: 15_000 });

    const next = await context.newPage();
    await next.goto(`${chalk.origin}/?seed=starter`);
    await (await signOut(next, "Keep")).close();
    shared.account = OTHER_COACH;
    await switchTo(next, OTHER_COACH);

    // Failure 4. The old tab still shows the first account's Play.
    await old.bringToFront();
    await renameOpenPlay(old, "Drawn in the old tab");
    const { sync } = await openAccount(old);
    await expect(
      sync.getByRole("button", { name: "Sign in with Google" }),
    ).toBeVisible({ timeout: 30_000 });
    expect((await playsInCloud(next)).join()).not.toContain("Drawn");
    await old.screenshot({ path: testInfo.outputPath("the-old-tab.png") });

    // The new tab is still the second account's after a reload.
    await next.bringToFront();
    await next.reload();
    const account = await openAccount(next);
    await expect(account.sync).toContainText(
      `Signed in as ${OTHER_COACH.email}.`,
    );
  } finally {
    await context.close();
    await chalk.close();
  }
});
