import type { Page } from "@playwright/test";

import {
  expect,
  openSettings,
  openViewAndLibrary,
  savedOnDevice,
  shellUnderTest,
  startNewPlay,
  test,
} from "./fixtures";
import { openPlayByName, renameOpenPlay } from "./next-library";

test("persists a new play with Gun Doubles Right and Mesh after reload", async ({
  page,
}) => {
  if (shellUnderTest === "next") {
    await newShellPlayKept(page);
    return;
  }
  await page.goto("/");
  await page.getByRole("button", { name: "More actions", exact: true }).click();
  // The labeled header button (issue #65), New play's one desktop home
  // (ADR 0074).
  await page.getByRole("banner").locator("button.new-play").click();
  const name = page.getByRole("textbox", { name: "Play name" });
  await name.fill("QA formation and Mesh");
  await name.press("Enter");
  await page.getByTitle("Browse formations — ⇧⌘F").click();
  await page
    .getByRole("dialog", { name: "Formations" })
    .getByText("Gun Doubles Right", { exact: true })
    .click();
  // Concepts live in the searchable catalogue behind the summary row (#64).
  await page.getByRole("button", { name: /Concept ›/ }).click();
  await page
    .getByRole("dialog", { name: "Concepts and line calls" })
    .getByRole("button", { name: /^Mesh/ })
    .first()
    .click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(5);
  await expect(
    page.getByRole("button", { name: "Saved on this device" }),
  ).toBeVisible();
  await page.reload();
  await openViewAndLibrary(page);
  await page.getByRole("button", { name: /^Library/ }).click();
  await page.getByRole("button", { name: "Browse Playbook" }).click();
  const book = page.getByRole("dialog", { name: "Playbook" });
  await book.getByLabel("Search plays").fill("QA formation and Mesh");
  await book.getByText("QA formation and Mesh", { exact: true }).click();
  await expect(name).toHaveValue("QA formation and Mesh");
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
  if (shellUnderTest === "next") {
    // The tab bar says Saved, never Synced, with no cloud to reach.
    await expect(savedOnDevice(page)).toBeVisible();
  } else {
    await expect(page.locator("[data-sync-status]")).toHaveAttribute(
      "data-sync-status",
      "local",
    );
  }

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

/**
 * The same Play in the new shell: a blank offensive Play from the tab bar's
 * "+", named on its tab, Gun Doubles Right and Mesh from the rail, then
 * found again after a reload from the Playbooks page.
 */
async function newShellPlayKept(page: Page) {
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
}
