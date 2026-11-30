import {
  canonicalSha256,
  stickThunderPlay,
  type PlayDocument,
} from "@chalk/domain";
import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Shared by shell-present.spec.ts (desktop and iPad) and
 * phone-shell-present.spec.ts: how to open Present in the new shell
 * (#280, W-000013) and the parts of its bar the specs reach for.
 */

const DATABASE = "chalk-production-beta";
export const PLAY = "Stick — Thunder";

export const present = (page: Page): Locator =>
  page.getByRole("region", { name: "Present" });
export const scrubber = (page: Page): Locator =>
  present(page).getByRole("slider", { name: "Scrub the play" });
export const thumb = (page: Page): Locator =>
  present(page).locator(".kit-slider-thumb");
export const marks = (page: Page): Locator =>
  present(page).locator("[data-mark]");
export const field = (page: Page): Locator =>
  present(page).locator(".next-present-field");
export const clock = (page: Page): Locator =>
  present(page).locator(".next-present-clock");

/** Opens the starter Playbook in the new shell on a clean device. */
export async function openNextShell(page: Page): Promise<void> {
  // Each test starts on a new device, and the seed fills it once.
  await page.goto("/?seed=starter&shell=next");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
}

/** Opens Present from the command palette, the way the new shell reaches it. */
export async function openPresent(page: Page): Promise<void> {
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("textbox").fill("Present the play");
  await page.keyboard.press("Enter");
  await expect(present(page)).toBeVisible();
  await expect(scrubber(page)).toBeAttached();
}

/** Geist is not bundled, so a picture pins a font both Linux machines have. */
export async function pinFonts(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
}

/** The scrubber's value, in milliseconds of playback. */
export async function scrubbed(page: Page): Promise<number> {
  return Number(await scrubber(page).inputValue());
}

/** Where each break mark sits, in milliseconds of playback. */
export async function markTimes(page: Page): Promise<number[]> {
  return marks(page).evaluateAll((nodes) =>
    nodes.map((node) => Number(node.getAttribute("data-mark"))),
  );
}

/** Every man's place on the field, by id. */
export async function placesOnField(
  page: Page,
): Promise<Record<string, string | null>> {
  return field(page)
    .locator("[data-scene-player]")
    .evaluateAll((nodes) => {
      const places: Record<string, string | null> = {};
      for (const node of nodes) {
        places[node.getAttribute("data-scene-player") ?? ""] =
          node.getAttribute("transform");
      }
      return places;
    });
}

/**
 * Drags the handle onto `target` with the pointer, as a Coach would with
 * a mouse or a finger.
 */
export async function dragThumbTo(page: Page, target: Locator): Promise<void> {
  const from = await thumb(page).boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("The handle or its target is not drawn.");
  const y = from.y + from.height / 2;
  await page.mouse.move(from.x + from.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, y, { steps: 12 });
  await page.mouse.up();
}

/**
 * Stores "Stick — Thunder" with every line run straight from where it starts
 * to where it ends, so the Play has one phase, and reopens it. The hash is
 * kept true, so the device opens the Play as its own.
 */
export async function storeOnePhasePlay(page: Page): Promise<void> {
  const stored = await page.evaluate(
    ({ database, id }) =>
      new Promise<{ document: PlayDocument }>((resolve, reject) => {
        const open = indexedDB.open(database);
        open.onerror = () =>
          reject(open.error ?? new Error("The database did not open"));
        open.onsuccess = () => {
          const connection = open.result;
          const request = connection
            .transaction("plays", "readonly")
            .objectStore("plays")
            .get(id);
          request.onerror = () =>
            reject(request.error ?? new Error("The Play did not read"));
          request.onsuccess = () => {
            connection.close();
            resolve(request.result as { document: PlayDocument });
          };
        };
      }),
    { database: DATABASE, id: stickThunderPlay.id },
  );
  const document: PlayDocument = {
    ...stored.document,
    paths: stored.document.paths.map((path) => ({
      ...path,
      points: [path.points[0]!, path.points.at(-1)!],
      branches: [],
    })),
  };
  const documentHash = await canonicalSha256(document);
  await page.evaluate(
    ({ database, stored, document, documentHash }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open(database);
        open.onerror = () =>
          reject(open.error ?? new Error("The database did not open"));
        open.onsuccess = () => {
          const connection = open.result;
          const transaction = connection.transaction("plays", "readwrite");
          transaction
            .objectStore("plays")
            .put({ ...stored, document, documentHash });
          transaction.onerror = () =>
            reject(transaction.error ?? new Error("The Play did not store"));
          transaction.oncomplete = () => {
            connection.close();
            resolve();
          };
        };
      }),
    { database: DATABASE, stored, document, documentHash },
  );
  await page.reload();
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
}
