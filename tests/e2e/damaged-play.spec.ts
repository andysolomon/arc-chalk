import { type Page } from "@playwright/test";

import { expect, savedOnDevice, test } from "./fixtures";
import { renameOpenPlay, toPlaybooks } from "./next-library";

/**
 * A Play can be damaged on a device: its record no longer matches its hash,
 * or cannot be read at all. That is one Play's problem. Chalk used to read
 * every Play in the book to save any one of them, so a damaged Play made
 * every other Play say "save failed", and one it could not read left a blank
 * page on the next launch.
 */

const OPEN = "Stick — Thunder";

interface RawPlay {
  readonly id: string;
  readonly document: { readonly name: string };
}

const storedPlays = (page: Page): Promise<RawPlay[]> =>
  page.evaluate(
    () =>
      new Promise<RawPlay[]>((resolve, reject) => {
        const opening = indexedDB.open("chalk-production-beta");
        opening.onerror = () => reject(new Error("No database to read."));
        opening.onsuccess = () => {
          const database = opening.result;
          const reading = database
            .transaction("plays")
            .objectStore("plays")
            .getAll();
          reading.onerror = () => reject(new Error("No Plays to read."));
          reading.onsuccess = () => {
            database.close();
            resolve(reading.result as RawPlay[]);
          };
        };
      }),
  );

/**
 * Damages two Plays that are not open, one each way, and marks the search
 * records as an earlier release's, so the next launch rebuilds them too.
 */
const damage = (page: Page, mismatched: string, unreadable: string) =>
  page.evaluate(
    ([mismatchedId, unreadableId]) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("chalk-production-beta");
        opening.onerror = () => reject(new Error("No database to damage."));
        opening.onsuccess = () => {
          const database = opening.result;
          const writing = database.transaction(
            ["plays", "preferences"],
            "readwrite",
          );
          const plays = writing.objectStore("plays");
          const first = plays.get(mismatchedId!);
          first.onsuccess = () =>
            plays.put({
              ...(first.result as object),
              documentHash: "0".repeat(64),
            });
          const second = plays.get(unreadableId!);
          second.onsuccess = () => {
            const play = second.result as { document: object };
            plays.put({
              ...play,
              document: { ...play.document, players: "gone" },
            });
          };
          const notes = writing.objectStore("preferences");
          notes.delete("searchProjections.version.v1");
          notes.delete("upgrade.playsCheckedForSchema");
          writing.onerror = () => reject(new Error("Nothing was damaged."));
          writing.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
    [mismatched, unreadable],
  );

test("a damaged Play does not stop Chalk opening or the other Plays saving", async ({
  page,
}, testInfo) => {
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: `${OPEN} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  const before = await storedPlays(page);
  const [mismatched, unreadable] = before.filter(
    ({ document }) => document.name !== OPEN,
  );
  await damage(page, mismatched!.id, unreadable!.id);

  await page.reload();
  await expect(
    page.getByRole("img", { name: `${OPEN} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await renameOpenPlay(page, "Saved beside a damaged Play");
  await expect(savedOnDevice(page)).toBeVisible();
  const names = (await storedPlays(page)).map(({ document }) => document.name);
  expect(names).toContain("Saved beside a damaged Play");
  await page.screenshot({ path: testInfo.outputPath("saved.png") });

  // Neither damaged Play is dropped from the book without a word.
  const main = await toPlaybooks(page);
  for (const { document } of [mismatched!, unreadable!]) {
    await expect(
      main.getByText(document.name, { exact: true }).first(),
    ).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath("still-listed.png") });
});
