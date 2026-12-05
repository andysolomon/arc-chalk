import {
  expect,
  openSettings,
  savedOnDevice,
  startNewPlay,
  test,
} from "./fixtures";
import { openPlayByName, renameOpenPlay } from "./next-library";

test("persists a new play with Gun Doubles Right and Mesh after reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await startNewPlay(page, "offensive");
  await renameOpenPlay(page, "QA formation and Mesh");
  const rail = page.getByRole("navigation", { name: "Drawing tools" });
  await rail
    .getByRole("button", { name: "Add or change the formation — ⇧⌘F" })
    .click();
  await page
    .getByRole("dialog", { name: "Formations" })
    .getByText("Gun Doubles Right", { exact: true })
    .click();
  await rail.getByRole("button", { name: "Add or change the concept" }).click();
  await page
    .getByRole("dialog", { name: "Concepts and line calls" })
    .getByRole("button", { name: /^Mesh/ })
    .first()
    .click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(5);
  await expect(savedOnDevice(page)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible({
    timeout: 30_000,
  });
  await openPlayByName(page, "QA formation and Mesh");
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(5);
});

test("keeps local save and Account available without Clerk or Convex", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  // The tab bar says Saved, never Synced, with no cloud to reach.
  await expect(savedOnDevice(page)).toBeVisible();

  await renameOpenPlay(page, "Local-only save");
  await expect(savedOnDevice(page)).toBeVisible();

  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Account" }).click();
  await expect(
    page.getByText(
      "Cloud sign-in is not configured. Editing on this device still works.",
    ),
  ).toBeVisible();
});
