import type { Page, Route, ViewportSize } from "@playwright/test";

import { expect, openSettings, pinClock, test } from "./fixtures";

/**
 * W-000023 (#297): sign-in is the Account page of the new shell's Settings,
 * because Chalk opens straight into the editor. The Coach asks for a code
 * by email, types the six digits, and can ask for the code again or go
 * back and use a different email. A wrong code says so and keeps what was
 * typed. The cloud is the dev server's test cloud: `?cloud=signed-out`
 * starts signed out and sends the code's two calls to `/__test-cloud/`,
 * where `page.route` answers them.
 *
 * Each test ends on baselines of boards 41, 42 and 43, and the light tests
 * on boards 79, 80 and 81, the same three in light.
 */

const EMAIL = "coach@example.com";
const CODE = "419027";
const WRONG_CODE = "419028";
const REFUSED = "That code did not match.";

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

/** A cloud that sends codes, takes only `CODE`, and keeps every push. */
async function fakeCloud(page: Page) {
  const cloud = { sent: [] as string[], tried: [] as string[] };
  let seq = 0;
  const cursor = () => `cursor_${String(seq).padStart(6, "0")}`;
  await page.route("**/__test-cloud/**", async (route: Route) => {
    const call = new URL(route.request().url()).pathname.split("/").pop();
    const body = route.request().postDataJSON() as {
      email?: string;
      code?: string;
      mutations?: { idempotencyKey: string }[];
    };
    switch (call) {
      case "sendEmailCode":
        cloud.sent.push(body.email ?? "");
        await route.fulfill({ json: {} });
        return;
      case "verifyEmailCode":
        cloud.tried.push(body.code ?? "");
        if (body.code === CODE) await route.fulfill({ json: {} });
        else await route.fulfill({ status: 422, body: REFUSED });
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

/** Boards 41 to 43 are dark. Boards 79 to 81 draw the same states light. */
async function openNextShell(
  page: Page,
  viewport: ViewportSize,
  query = "",
  colorScheme: "dark" | "light" = "dark",
) {
  await page.emulateMedia({ colorScheme });
  await page.setViewportSize(viewport);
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

const emailField = (scope: Page | ReturnType<Page["locator"]>) =>
  scope.getByRole("textbox", { name: "Email", exact: true });
const codeField = (scope: Page | ReturnType<Page["locator"]>) =>
  scope.getByRole("textbox", {
    name: "Enter the six-digit code from your email.",
  });

test("signs in with an emailed code, resends it, changes the email, and refuses a wrong code", async ({
  page,
}) => {
  const cloud = await fakeCloud(page);
  await openNextShell(page, { width: 1440, height: 960 }, "&cloud=signed-out");
  const settings = await openAccount(page);
  const sync = settings.getByRole("region", { name: "Cloud sync" });
  await expect(settings.getByRole("tab", { name: "Account" })).toHaveText(
    /Local$/,
  );

  // The email step: board 41.
  await expect(
    sync.getByRole("button", { name: "Email me a code" }),
  ).toBeDisabled();
  await emailField(sync).fill(EMAIL);
  await pinFonts(page);
  await expect(page).toHaveScreenshot("account-signed-out-board-41.png", shot);

  // The code step.
  await sync.getByRole("button", { name: "Email me a code" }).click();
  await expect(codeField(sync)).toBeVisible();
  await expect(emailField(sync)).toHaveCount(0);
  expect(cloud.sent).toEqual([EMAIL]);

  // "Resend code" asks again and stays on the code step.
  await codeField(sync).fill("41");
  await sync.getByRole("button", { name: "Resend code" }).click();
  await expect(sync.getByRole("status")).toHaveText(
    `Chalk sent a new code to ${EMAIL}.`,
  );
  expect(cloud.sent).toEqual([EMAIL, EMAIL]);
  await expect(codeField(sync)).toBeVisible();
  await expect(codeField(sync)).toHaveValue("");
  await expect(emailField(sync)).toHaveCount(0);

  // "Use a different email" goes back to the email step with the email kept.
  await sync.getByRole("button", { name: "Use a different email" }).click();
  await expect(emailField(sync)).toBeVisible();
  await expect(emailField(sync)).toHaveValue(EMAIL);
  await expect(codeField(sync)).toHaveCount(0);
  await expect(
    sync.getByRole("button", { name: "Email me a code" }),
  ).toBeEnabled();

  // A wrong code says so, keeps the field and what was typed: board 43.
  await sync.getByRole("button", { name: "Email me a code" }).click();
  expect(cloud.sent).toEqual([EMAIL, EMAIL, EMAIL]);
  await expect(
    sync.getByRole("button", { name: "Verify code" }),
  ).toBeDisabled();
  await codeField(sync).fill(WRONG_CODE);
  await sync.getByRole("button", { name: "Verify code" }).click();
  await expect(sync.getByRole("alert")).toHaveText(REFUSED);
  await expect(codeField(sync)).toBeVisible();
  await expect(codeField(sync)).toHaveValue(WRONG_CODE);
  await expect(codeField(sync)).toHaveAttribute("aria-invalid", "true");
  expect(cloud.tried).toEqual([WRONG_CODE]);
  await codeField(sync).blur();
  await expect(sync).toHaveScreenshot("account-wrong-code-board-43.png", shot);

  // The right code signs the Coach in: board 43's signed-in state.
  await codeField(sync).fill(CODE);
  await expect(sync.getByRole("alert")).toHaveCount(0);
  await sync.getByRole("button", { name: "Verify code" }).click();
  await expect(sync).toContainText(
    `Signed in as ${EMAIL}. Cloud sync is synced.`,
  );
  await expect(settings.getByRole("tab", { name: "Account" })).toHaveText(
    /Synced$/,
  );
  await expect(
    sync.getByRole("button", { name: "Conflict Inbox" }),
  ).toBeDisabled();
  await expect(sync).toHaveScreenshot("account-signed-in-board-43.png", shot);

  // Signing out asks once, before anything is removed.
  await sync.getByRole("button", { name: "Sign out" }).click();
  const confirm = sync.getByRole("group", { name: "Sign out" });
  await expect(confirm).toContainText(
    "Keep this device's Playbooks, or remove local data?",
  );
  await expect(sync).toHaveScreenshot("account-signing-out-board-43.png", shot);
  await confirm.getByRole("button", { name: "Keep local data" }).click();
  await expect(emailField(sync)).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
});

test("says cloud sign-in is not configured in a build with no cloud", async ({
  page,
}) => {
  await openNextShell(page, { width: 1440, height: 960 });
  const settings = await openAccount(page);
  const sync = settings.getByRole("region", { name: "Cloud sync" });
  await expect(sync).toContainText(
    "Cloud sign-in is not configured. Editing on this device still works.",
  );
  await expect(emailField(sync)).toHaveCount(0);

  // "Back up Playbooks…" opens backup and restore.
  const backup = settings.getByRole("region", { name: "Backup" });
  await backup.getByRole("button", { name: "Back up Playbooks…" }).click();
  await expect(backup.getByLabel("Backup passphrase")).toBeVisible();
  await backup.getByRole("button", { name: "Back up Playbooks…" }).click();
  await expect(backup.getByLabel("Backup passphrase")).toHaveCount(0);

  await pinFonts(page);
  await expect(sync).toHaveScreenshot(
    "account-not-configured-board-43.png",
    shot,
  );
});

test("signs in on a phone from the Account page, as a full page", async ({
  page,
}) => {
  const cloud = await fakeCloud(page);
  await openNextShell(page, { width: 390, height: 844 }, "&cloud=signed-out");

  // The new tab bar has no avatar yet, so Account opens from the palette.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("Account");
  await page.keyboard.press("Enter");
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
    "Account",
  );
  await expect(settings).toHaveJSProperty("offsetWidth", 390);

  await emailField(settings).fill(EMAIL);
  await settings.getByRole("button", { name: "Email me a code" }).click();
  await expect(codeField(settings)).toBeVisible();
  expect(cloud.sent).toEqual([EMAIL]);
  await codeField(settings).pressSequentially("4190");
  await expect(codeField(settings)).toHaveValue("4190");

  // Board 42: the code step, four digits in, a box for the next.
  await pinFonts(page);
  await expect(page).toHaveScreenshot("account-phone-code-board-42.png", shot);

  // Back reaches the list of pages, and Done puts Settings away.
  await settings.getByRole("button", { name: "Back", exact: true }).click();
  await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
    "Appearance",
  );
  await settings.getByRole("button", { name: "Done" }).click();
  await expect(settings).toHaveCount(0);
});

test.describe("in the light theme", () => {
  test("matches boards 79 and 81: the email step, a wrong code, signed in, signing out", async ({
    page,
  }) => {
    await fakeCloud(page);
    await openNextShell(
      page,
      { width: 1440, height: 960 },
      "&cloud=signed-out",
      "light",
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const settings = await openAccount(page);
    const sync = settings.getByRole("region", { name: "Cloud sync" });

    await emailField(sync).fill(EMAIL);
    await pinFonts(page);
    await expect(page).toHaveScreenshot(
      "account-signed-out-board-79.png",
      shot,
    );

    await sync.getByRole("button", { name: "Email me a code" }).click();
    await codeField(sync).fill(WRONG_CODE);
    await sync.getByRole("button", { name: "Verify code" }).click();
    await expect(sync.getByRole("alert")).toHaveText(REFUSED);
    await codeField(sync).blur();
    await expect(sync).toHaveScreenshot(
      "account-wrong-code-board-81.png",
      shot,
    );

    await codeField(sync).fill(CODE);
    await sync.getByRole("button", { name: "Verify code" }).click();
    await expect(sync).toContainText(
      `Signed in as ${EMAIL}. Cloud sync is synced.`,
    );
    await expect(sync).toHaveScreenshot("account-signed-in-board-81.png", shot);

    await sync.getByRole("button", { name: "Sign out" }).click();
    await expect(sync.getByRole("group", { name: "Sign out" })).toBeVisible();
    await expect(sync).toHaveScreenshot(
      "account-signing-out-board-81.png",
      shot,
    );
  });

  test("matches board 81: cloud sign-in not configured", async ({ page }) => {
    await openNextShell(page, { width: 1440, height: 960 }, "", "light");
    const settings = await openAccount(page);
    const sync = settings.getByRole("region", { name: "Cloud sync" });
    await expect(sync).toContainText(
      "Cloud sign-in is not configured. Editing on this device still works.",
    );
    await pinFonts(page);
    await expect(sync).toHaveScreenshot(
      "account-not-configured-board-81.png",
      shot,
    );
  });

  test("matches board 80: the code step on a phone", async ({ page }) => {
    await fakeCloud(page);
    await openNextShell(
      page,
      { width: 390, height: 844 },
      "&cloud=signed-out",
      "light",
    );
    await page.keyboard.press("Control+k");
    await page.keyboard.type("Account");
    await page.keyboard.press("Enter");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(settings.getByRole("heading", { level: 2 })).toHaveText(
      "Account",
    );
    await emailField(settings).fill(EMAIL);
    await settings.getByRole("button", { name: "Email me a code" }).click();
    await codeField(settings).pressSequentially("4190");
    await expect(codeField(settings)).toHaveValue("4190");

    await pinFonts(page);
    await expect(page).toHaveScreenshot(
      "account-phone-code-board-80.png",
      shot,
    );
  });
});
