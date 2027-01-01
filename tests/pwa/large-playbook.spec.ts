import { canonicalSha256, type PlayDocument } from "@chalk/domain";
import { projectionFor } from "@chalk/local-db";
import { expect, test, type Page } from "@playwright/test";
import { writeFile } from "node:fs/promises";

/**
 * ADR 0021 asks for a Playbook of 2,000 Plays whose documents are not all
 * loaded. A stopwatch on a shared runner cannot hold that, so this counts the
 * Play documents the production build reads out of IndexedDB. The count is
 * the same on every machine, and it grows with the book only when something
 * reads the whole book again.
 */

const PLAYS = 2_000;
/** Opening or saving one Play may read it a few times, never the book. */
const READS_ALLOWED = 12;
const PLAY = "Stick — Thunder football play";

declare global {
  interface Window {
    chalkPlaysRead?: number;
  }
}

/** Counts every Play document a request hands back to the page. */
function countPlayReads(): void {
  window.chalkPlaysRead = 0;
  type Read = (this: IDBObjectStore | IDBIndex, ...args: never[]) => IDBRequest;
  for (const source of [IDBObjectStore.prototype, IDBIndex.prototype]) {
    const methods = source as unknown as Record<string, Read | undefined>;
    for (const name of ["get", "getAll", "getAllRecords", "openCursor"]) {
      const read = methods[name];
      if (!read) continue;
      methods[name] = function (...args) {
        const request = read.apply(this, args);
        const store = "objectStore" in this ? this.objectStore.name : this.name;
        if (store === "plays") {
          // A cursor's request succeeds once for each record it reaches.
          request.addEventListener("success", () => {
            const result: unknown = request.result;
            const found = Array.isArray(result)
              ? result.length
              : result
                ? 1
                : 0;
            window.chalkPlaysRead = (window.chalkPlaysRead ?? 0) + found;
          });
        }
        return request;
      };
    }
  }
}

const playsRead = (page: Page) => page.evaluate(() => window.chalkPlaysRead!);

/** The reads since the last call, once the page has stopped making them. */
async function settledReads(page: Page): Promise<number> {
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await playsRead(page);
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [750], timeout: 30_000 },
    )
    .toBe(true);
  await page.evaluate(() => {
    window.chalkPlaysRead = 0;
  });
  return last;
}

test("a Playbook of 2,000 Plays opens and saves without reading them all", async ({
  page,
}, testInfo) => {
  test.slow();
  await page.addInitScript(countPlayReads);
  await page.addInitScript(() => {
    sessionStorage.setItem("chalk.seedStarter", "1");
    sessionStorage.setItem("chalk.season", "none");
  });
  await page.goto("/?seed=starter");
  await expect(page.getByRole("img", { name: PLAY })).toBeVisible();

  const open = await page.evaluate(
    () =>
      new Promise<PlayDocument>((resolve, reject) => {
        const opening = indexedDB.open("chalk-production-beta");
        opening.onerror = () => reject(new Error("No database to read."));
        opening.onsuccess = () => {
          const reading = opening.result
            .transaction("plays")
            .objectStore("plays")
            .getAll();
          reading.onerror = () => reject(new Error("No Plays to read."));
          reading.onsuccess = () => {
            opening.result.close();
            const plays = reading.result as { document: PlayDocument }[];
            resolve(
              plays.find(({ document }) => document.name.endsWith("Thunder"))!
                .document,
            );
          };
        };
      }),
  );
  const records = await Promise.all(
    Array.from({ length: PLAYS }, async (_, index) => {
      const document: PlayDocument = {
        ...open,
        id: `play_large-book-${String(index).padStart(4, "0")}`,
        name: `Large book ${String(index).padStart(4, "0")}`,
      };
      const documentHash = await canonicalSha256(document);
      // Long before the open Play, so the book still opens on that one.
      const updatedAtMs = 1_700_000_000_000 + index;
      return {
        play: {
          id: document.id,
          playbookId: document.playbookId,
          document,
          documentHash,
          updatedAtMs,
        },
        projection: projectionFor(document, documentHash, updatedAtMs),
      };
    }),
  );
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("chalk-production-beta");
        opening.onerror = () => reject(new Error("No database to fill."));
        opening.onsuccess = () => {
          const writing = opening.result.transaction(
            ["plays", "searchProjections"],
            "readwrite",
          );
          for (const { play, projection } of rows) {
            writing.objectStore("plays").put(play);
            writing.objectStore("searchProjections").put(projection);
          }
          writing.onerror = () => reject(new Error("The book was not filled."));
          writing.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      }),
    records,
  );

  await page.reload();
  await expect(page.getByRole("img", { name: PLAY })).toBeVisible({
    timeout: 30_000,
  });
  const launch = await settledReads(page);

  const saved = page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("status", { name: "Saved" });
  const player = page.locator('[data-scene-player="x"]');
  const stood = await player.getAttribute("transform");
  await player.click();
  await page.keyboard.press("ArrowLeft");
  await expect(player).not.toHaveAttribute("transform", stood!);
  await expect(saved).toBeVisible();
  const save = await settledReads(page);

  await writeFile(
    testInfo.outputPath("plays-read.json"),
    `${JSON.stringify({ playsInBook: PLAYS, launch, save }, null, 2)}\n`,
  );
  await page.screenshot({ path: testInfo.outputPath("large-playbook.png") });
  expect(launch, "Plays read to open Chalk").toBeLessThanOrEqual(READS_ALLOWED);
  expect(save, "Plays read to save one edit").toBeLessThanOrEqual(
    READS_ALLOWED,
  );
});
