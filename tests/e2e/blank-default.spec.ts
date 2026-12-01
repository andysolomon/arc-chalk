import { expect, test } from "@playwright/test";
import { inShellUnderTest, openBlankEditor, savedOnDevice } from "./fixtures";
import { openLibraryControls } from "./next-chrome";
import { expectPlayName, renamePlay } from "./next-inspector";

/**
 * This spec takes Playwright's own `test`, because the shared fixture seeds
 * the starter Playbook and these tests need a device that has none. It
 * still opens the shell under test: every `page.goto` adds `?shell=next`
 * under CHALK_E2E_SHELL=next, as the fixture's does.
 */
test.beforeEach(({ page }) => {
  const goto = page.goto.bind(page);
  page.goto = (url, options) => goto(inShellUnderTest(url), options);
});

const storedCounts = (page: import("@playwright/test").Page) =>
  page.evaluate(
    () =>
      new Promise<{ playbooks: number; plays: number }>((resolve) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () => resolve({ playbooks: 0, plays: 0 });
        open.onsuccess = () => {
          const database = open.result;
          if (
            !database.objectStoreNames.contains("playbooks") ||
            !database.objectStoreNames.contains("plays")
          ) {
            database.close();
            resolve({ playbooks: 0, plays: 0 });
            return;
          }
          const tx = database.transaction(["playbooks", "plays"], "readonly");
          const playbooks = tx.objectStore("playbooks").count();
          const plays = tx.objectStore("plays").count();
          const result = { playbooks: 0, plays: 0 };
          playbooks.onsuccess = () => {
            result.playbooks = playbooks.result;
          };
          plays.onsuccess = () => {
            result.plays = plays.result;
          };
          tx.oncomplete = () => {
            database.close();
            resolve(result);
          };
          tx.onerror = () => {
            database.close();
            resolve({ playbooks: 0, plays: 0 });
          };
        };
      }),
  );

test("opens a blank canvas with no starter Plays or Playbooks", async ({
  page,
}) => {
  await openBlankEditor(page);

  await expect(page).toHaveTitle("Chalk");
  await expectPlayName(page, "Untitled play");
  await expect(
    page.getByRole("img", { name: "Untitled play football play" }),
  ).toBeVisible();
  await expect(page.locator("[data-scene-player]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(0);
  await expect(page.locator("[data-scene-label]")).toHaveCount(0);
  await expect(page.getByText("Stick — Thunder")).toHaveCount(0);
  await expect(page.getByText("Chalk Starter Playbook")).toHaveCount(0);

  await expect
    .poll(async () => storedCounts(page))
    .toEqual({
      playbooks: 0,
      plays: 0,
    });
});

test("saves the first formation-based play and keeps it after reload", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  // A fresh context is already an unseeded device; openBlankEditor's init
  // script would wipe the database again on the reload below.
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Untitled play football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await expectPlayName(page, "Untitled play");

  await page.getByTitle("Browse formations — ⇧⌘F").click();
  await page
    .getByRole("dialog", { name: "Formations" })
    .getByText("Gun Doubles Right", { exact: true })
    .click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  await renamePlay(page, "Mobile audit — Doubles");

  await expect(savedOnDevice(page)).toBeVisible();
  expect(failures).toEqual([]);
  await expect
    .poll(async () => storedCounts(page))
    .toEqual({
      playbooks: 1,
      plays: 1,
    });

  await page.reload();
  await expect(
    page.getByRole("img", { name: "Mobile audit — Doubles football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await expectPlayName(page, "Mobile audit — Doubles");
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await openLibraryControls(page);
  await page.getByRole("button", { name: /^Library/ }).click();
  await page.getByRole("button", { name: "Browse Playbook" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Playbook" })
      .getByText("Mobile audit — Doubles", { exact: true }),
  ).toBeVisible();
});
