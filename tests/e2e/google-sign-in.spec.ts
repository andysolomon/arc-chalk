import type { Page } from "@playwright/test";

import { expect, startNewPlay, test } from "./fixtures";
import {
  COACH,
  openAccount,
  openDevice,
  signIn,
  startChalk,
} from "./google-accounts";
import { tabBar } from "./next-chrome";
import { openPlayByName, renameOpenPlay } from "./next-library";
import { settleFonts } from "./two-devices";

/**
 * A Coach signs in with Google and his Plays sync, through the app's own
 * calls to Chalk's Worker (ADR 0101). The Worker runs on this machine in
 * workerd, behind the app's own address. Google is the one part that is not
 * real: `answerGoogle` draws the button, and the spec signs the token with a
 * key the Worker was told is Google's.
 */

const EMAIL = COACH.email;
const SESSION = "__Host-chalk_session";

const saveState = (page: Page) => tabBar(page).getByRole("status");

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "The cloud is the same for every browser, so one run covers it.",
);

// One after the other, because each starts an app server on the same cache.
test.describe.configure({ mode: "default" });

test("a Play saved on one device reaches another signed in to the same Google account", async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const chalk = await startChalk();
  const contexts = await Promise.all([
    browser.newContext({ viewport: { width: 1440, height: 960 } }),
    browser.newContext({ viewport: { width: 1440, height: 960 } }),
  ]);
  try {
    const [first, second] = (await Promise.all(
      contexts.map((context) => openDevice(context, chalk)),
    )) as [Page, Page];
    await signIn(first);
    await signIn(second);

    // The browser holds the Worker's cookie, and script cannot read it.
    const cookies = await contexts[0].cookies();
    expect(cookies).toMatchObject([
      { name: SESSION, httpOnly: true, secure: true, sameSite: "Lax" },
    ]);
    expect(await first.evaluate(() => document.cookie)).toBe("");
    // Two sign-ins, one Coach.
    expect(await chalk.cloud.sql("SELECT coach_id FROM coaches")).toHaveLength(
      1,
    );

    // Each save waits for the one before it to sync. Two saves of a Play in
    // one push conflict with each other today (FindingOwnEditsConflict in
    // the verify-sync skill), and that is not what this spec is about.
    await startNewPlay(first, "offensive");
    await expect(saveState(first)).toHaveText("Synced", { timeout: 15_000 });
    await renameOpenPlay(first, "Slant from the first device");
    await expect(saveState(first)).toHaveText("Synced", { timeout: 15_000 });

    // Nobody touches the second device. It asks for the head, hears that it
    // moved and pulls the Play.
    await expect(
      second
        .getByRole("navigation", { name: "Sidebar" })
        .getByText("Slant from the first device"),
    ).toBeVisible({ timeout: 40_000 });
    await openPlayByName(second, "Slant from the first device");

    const { sync } = await openAccount(second);
    await expect(sync).toContainText(
      `Signed in as ${EMAIL}. Cloud sync is synced.`,
    );
    await settleFonts(second);
    await second.screenshot({
      path: testInfo.outputPath("play-on-the-second-device.png"),
    });
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await chalk.close();
  }
});

test("only the Worker signs a Coach out, not a cloud he cannot reach", async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const chalk = await startChalk();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
  });
  try {
    const page = await openDevice(context, chalk);
    await signIn(page);

    // The cloud cannot be reached when Chalk opens: still signed in.
    await context.route("**/api/**", (route) => route.abort());
    await page.reload();
    const { sync } = await openAccount(page);
    await expect(sync).toContainText(`Signed in as ${EMAIL}.`);

    // Nor can he sign out, because the Worker holds the session.
    await sync.getByRole("button", { name: "Sign out" }).click();
    await sync.getByRole("button", { name: "Keep local data" }).click();
    await expect(sync.getByRole("alert")).toHaveText(
      "Chalk could not reach the cloud. Check this device's connection, then try again.",
    );
    await expect(sync).toContainText(`Signed in as ${EMAIL}.`);
    await page.screenshot({
      path: testInfo.outputPath("cloud-out-of-reach.png"),
    });

    await context.unroute("**/api/**");
    await sync.getByRole("button", { name: "Keep local data" }).click();
    const google = sync.getByRole("button", { name: "Sign in with Google" });
    await expect(google).toBeVisible();
    expect(await context.cookies()).toEqual([]);
    expect(await chalk.cloud.sql("SELECT id_hash FROM sessions")).toEqual([]);

    // A session that ends elsewhere ends here on the next call.
    await google.click();
    await expect(sync).toContainText("Cloud sync is synced.");
    await chalk.cloud.sql("DELETE FROM sessions");
    await sync.getByRole("button", { name: "Sync now" }).click();
    await expect(google).toBeVisible();
    await page.reload();
    await expect(
      (await openAccount(page)).sync.getByRole("button", {
        name: "Sign in with Google",
      }),
    ).toBeVisible();
  } finally {
    await context.close();
    await chalk.close();
  }
});
