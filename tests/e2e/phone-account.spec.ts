import type { Locator } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import { answerGoogle } from "./google-sign-in";
import { openPhoneSettings } from "./next-phone";
import { settleFonts } from "./two-devices";

/**
 * Signing in on a phone: Account is a page of Settings that fills the
 * screen, and Google's button runs the width of its card. The cloud is the
 * dev server's test cloud, signed out. Ends on phone-account-<width>.png at
 * each width and on phone-account-signed-in.png.
 */
const SIZES = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
];

test.use({ phoneStartsInPlay: false });

test("signs in with Google from the Account page", async ({
  page,
}, testInfo) => {
  await answerGoogle(page, () => "credential-from-google");
  await page.route("**/__test-cloud/**", (route) => {
    const call = new URL(route.request().url()).pathname.split("/").pop();
    const cursor = "0000000000000000";
    return route.fulfill({
      json:
        call === "pullAfter"
          ? {
              changes: [],
              nextCursor: cursor,
              isDone: true,
              headCursor: cursor,
            }
          : { cursor },
    });
  });
  await openSeededEditor(page);
  await page.goto("/?seed=starter&cloud=signed-out");
  const settings = await openPhoneSettings(page);
  await settings.getByRole("button", { name: "Account", exact: true }).tap();
  const sync = settings.getByRole("region", { name: "Cloud sync" });
  const google = sync.getByRole("button", { name: "Sign in with Google" });

  const width = (part: Locator) =>
    part.evaluate((node) => node.getBoundingClientRect().width);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(google).toBeVisible();
    // Upright, the button fills the card inside its border and 14 px of
    // padding. On its side, Settings is a dialog and the button is its own
    // width. Turning the phone draws the button again.
    if (size.height > size.width) {
      await expect
        .poll(async () => (await width(sync)) - (await width(google)))
        .toBeCloseTo(30, 0);
    } else {
      await expect.poll(() => width(google)).toBeLessThan(250);
    }
    await settleFonts(page);
    await page.screenshot({
      path: testInfo.outputPath(`phone-account-${size.width}.png`),
    });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await google.tap();
  await expect(sync).toContainText(
    "Signed in as coach@example.com. Cloud sync is synced.",
  );
  await page.screenshot({
    path: testInfo.outputPath("phone-account-signed-in.png"),
  });
});
