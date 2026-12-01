import { expect, savedOnDevice, shellUnderTest, test } from "./fixtures";
import { tabBar } from "./next-chrome";
import { renamePlay } from "./next-inspector";

test("keeps editing and tells the Coach when the network drops", async ({
  context,
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();

  await context.setOffline(true);
  await expect(page.locator(".lifecycle-notices .notice.offline")).toHaveText(
    /Offline\. Everything you draw saves on this device/,
  );

  await renamePlay(page, "Drawn with the network off");
  // The new shell's save state says Offline once the edit is stored on the
  // device: it says "Saving…" until then, and "save failed" if it fails.
  await expect(
    shellUnderTest === "old"
      ? savedOnDevice(page)
      : tabBar(page).getByRole("status", { name: "Offline" }),
  ).toBeVisible();

  await context.setOffline(false);
  await expect(page.locator(".lifecycle-notices .notice.offline")).toHaveCount(
    0,
  );
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Drawn with the network off football play" }),
  ).toBeVisible();
});
