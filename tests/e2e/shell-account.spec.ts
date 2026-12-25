import type { Locator, Page, Route } from "@playwright/test";

import { expect, openSettings, pinClock, test } from "./fixtures";
import { answerGoogle, GOOGLE_SCRIPT } from "./google-sign-in";

/**
 * W-000023 (#297): sign-in is the Account page of the new shell's Settings,
 * because Chalk opens straight into the editor. The Coach signs in with
 * Google's own button (ADR 0101), which `answerGoogle` stands in for. When
 * Google's script does not load, the page says so and tries again. The
 * cloud is the dev server's test cloud: `?cloud=signed-out` starts signed
 * out and sends the credential to `/__test-cloud/`, where `page.route`
 * answers it. `google-sign-in.spec.ts` signs in to the real Worker, and
 * `phone-account.spec.ts` has the page on a phone.
 *
 * Each test ends on baselines, dark and light. Boards 43 and 81 draw the
 * state with no cloud. The boards for the other states still show the
 * emailed code that Google's button replaced.
 */

const EMAIL = "coach@example.com";
const CREDENTIAL = "credential-from-google";
const REFUSED = "Chalk could not sign you in. Try again.";
const NOT_LOADED =
  "Google's sign-in button did not load. Check this device's connection, then try again.";

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

const shot = {
  animations: "disabled",
  caret: "hide",
  maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
} as const;

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "The board baselines are drawn in Chromium.",
);

/** A cloud that takes a credential unless told to refuse, and keeps every push. */
async function fakeCloud(page: Page) {
  const cloud = { credentials: [] as string[], refuse: false };
  let seq = 0;
  const cursor = () => `cursor_${String(seq).padStart(6, "0")}`;
  await page.route("**/__test-cloud/**", async (route: Route) => {
    const call = new URL(route.request().url()).pathname.split("/").pop();
    const body = route.request().postDataJSON() as {
      credential?: string;
      mutations?: { idempotencyKey: string }[];
    };
    switch (call) {
      case "signInWithGoogle":
        cloud.credentials.push(body.credential ?? "");
        await route.fulfill(cloud.refuse ? { status: 401 } : { json: {} });
        return;
      case "pullAfter":
        await route.fulfill({
          json: {
            changes: [],
            nextCursor: cursor(),
            isDone: true,
            headCursor: cursor(),
          },
        });
        return;
      case "pushBatch": {
        const outcomes = (body.mutations ?? []).map((mutation) => {
          seq += 1;
          return {
            idempotencyKey: mutation.idempotencyKey,
            status: "applied",
            revisionId: `revision_${seq}`,
            cursor: cursor(),
          };
        });
        await route.fulfill({ json: { outcomes, headCursor: cursor() } });
        return;
      }
      case "readHead":
        await route.fulfill({ json: { cursor: cursor() } });
        return;
      default:
        await route.fulfill({ json: null });
    }
  });
  return cloud;
}

async function openEditor(
  page: Page,
  query = "",
  colorScheme: "dark" | "light" = "dark",
) {
  await page.emulateMedia({ colorScheme });
  await page.setViewportSize({ width: 1440, height: 960 });
  await pinClock(page);
  await page.addInitScript(() => {
    if (window !== window.top) return;
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
  await page.goto(`/?seed=starter${query}`);
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
}

/** Geist is not bundled, so a baseline pins a font both Linux machines have. */
async function pinFonts(page: Page) {
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
}

async function openAccount(page: Page) {
  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Account" }).click();
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
    "Account",
  );
  return settings;
}

const googleButton = (scope: Locator) =>
  scope.getByRole("button", { name: "Sign in with Google" });

for (const theme of ["dark", "light"] as const) {
  test(`signs in with Google's button, says when that fails, and signs out, in the ${theme} theme`, async ({
    page,
  }) => {
    const cloud = await fakeCloud(page);
    await answerGoogle(page, () => CREDENTIAL);
    await openEditor(page, "&cloud=signed-out", theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const settings = await openAccount(page);
    const sync = settings.getByRole("region", { name: "Cloud sync" });
    await expect(settings.getByRole("tab", { name: "Account" })).toHaveText(
      /Local$/,
    );
    await expect(googleButton(sync)).toBeVisible();
    await pinFonts(page);
    await expect(page).toHaveScreenshot(
      `account-signed-out-${theme}.png`,
      shot,
    );

    // A refusal says so and leaves the button to press again.
    cloud.refuse = true;
    await googleButton(sync).click();
    await expect(sync.getByRole("alert")).toHaveText(REFUSED);
    await expect(googleButton(sync)).toHaveCount(1);
    await expect(sync).toHaveScreenshot(
      `account-sign-in-refused-${theme}.png`,
      shot,
    );

    cloud.refuse = false;
    await googleButton(sync).click();
    await expect(sync).toContainText(
      `Signed in as ${EMAIL}. Cloud sync is synced.`,
    );
    expect(cloud.credentials).toEqual([CREDENTIAL, CREDENTIAL]);
    await expect(settings.getByRole("tab", { name: "Account" })).toHaveText(
      /Synced$/,
    );
    await expect(
      sync.getByRole("button", { name: "Conflict Inbox" }),
    ).toBeDisabled();
    await expect(sync).toHaveScreenshot(`account-signed-in-${theme}.png`, shot);

    // Signing out asks once, before anything is removed.
    await sync.getByRole("button", { name: "Sign out" }).click();
    const confirm = sync.getByRole("group", { name: "Sign out" });
    await expect(confirm).toContainText(
      "Keep this device's Playbooks, or remove local data?",
    );
    await expect(sync).toHaveScreenshot(
      `account-signing-out-${theme}.png`,
      shot,
    );
    await confirm.getByRole("button", { name: "Keep local data" }).click();
    await expect(googleButton(sync)).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible();
  });
}

test("says when Google's button did not load, and draws it once it can", async ({
  page,
}, testInfo) => {
  await fakeCloud(page);
  await page.route(GOOGLE_SCRIPT, (route) => route.abort());
  await openEditor(page, "&cloud=signed-out");
  const settings = await openAccount(page);
  const sync = settings.getByRole("region", { name: "Cloud sync" });
  await expect(sync.getByRole("alert")).toHaveText(NOT_LOADED);
  await expect(googleButton(sync)).toHaveCount(0);

  // "Try again" with no change says the same.
  await sync.getByRole("button", { name: "Try again" }).click();
  await expect(sync.getByRole("alert")).toHaveText(NOT_LOADED);
  await page.screenshot({ path: testInfo.outputPath("button-not-loaded.png") });

  // The button comes by itself when the device is back online.
  await answerGoogle(page, () => CREDENTIAL);
  await page.context().setOffline(true);
  await page.context().setOffline(false);
  await expect(googleButton(sync)).toBeVisible();
  await expect(sync.getByRole("alert")).toHaveCount(0);
  await googleButton(sync).click();
  await expect(sync).toContainText(`Signed in as ${EMAIL}.`);
});

for (const [theme, board] of [
  ["dark", 43],
  ["light", 81],
] as const) {
  test(`matches board ${board}: cloud sign-in is not configured in a build with no cloud`, async ({
    page,
  }) => {
    await openEditor(page, "", theme);
    const settings = await openAccount(page);
    const sync = settings.getByRole("region", { name: "Cloud sync" });
    await expect(sync).toContainText(
      "Cloud sign-in is not configured. Editing on this device still works.",
    );
    await expect(googleButton(sync)).toHaveCount(0);

    // "Back up Playbooks…" opens backup and restore.
    const backup = settings.getByRole("region", { name: "Backup" });
    await backup.getByRole("button", { name: "Back up Playbooks…" }).click();
    await expect(backup.getByLabel("Backup passphrase")).toBeVisible();
    await backup.getByRole("button", { name: "Back up Playbooks…" }).click();
    await expect(backup.getByLabel("Backup passphrase")).toHaveCount(0);

    await pinFonts(page);
    await expect(sync).toHaveScreenshot(
      `account-not-configured-board-${board}.png`,
      shot,
    );
  });
}
