import { type Locator, type Page } from "@playwright/test";

import { addDefense } from "./defense-helpers";
import { expect, test } from "./fixtures";
import { storedPlay } from "./next-inspector";

/**
 * W-000007 (#281): the new shell reads the editor store through an Effect
 * atom, and dragging a man does not re-render what reads it on every
 * pointer move. Live paint moves him during the drag; the store, and the
 * atom over it, change once, when the gesture ends.
 *
 * The render counts are the one place a spec reads past what a Coach sees:
 * the spike screen writes them onto its elements in development builds.
 */

const MOVE_STEPS = 60;
const MAX_RENDERS_PER_DRAG = 2;

const field = (page: Page) => page.locator("svg.field-diagram").first();

async function renderCount(target: Locator): Promise<number> {
  return Number(await target.getAttribute("data-render-count"));
}

function translation(transform: string | null): { x: number; y: number } {
  const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(transform ?? "");
  if (!match) throw new Error(`No translate in ${transform}`);
  return { x: Number(match[1]), y: Number(match[2]) };
}

/** A point in the field's viewBox, in page pixels. */
async function pagePoint(page: Page, point: { x: number; y: number }) {
  const element = field(page);
  const box = await element.boundingBox();
  if (!box) throw new Error("The field is not on screen.");
  const [viewX, viewY, viewWidth, viewHeight] = (
    (await element.getAttribute("viewBox")) ?? ""
  )
    .split(" ")
    .map(Number) as [number, number, number, number];
  return {
    x: box.x + ((point.x - viewX) / viewWidth) * box.width,
    y: box.y + ((point.y - viewY) / viewHeight) * box.height,
  };
}

/** Where this device's database has the man, read the way a reload would. */
function storedPosition(page: Page, playerId: string) {
  return page.evaluate(
    (playerId) =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () =>
          reject(open.error ?? new Error("Could not open play database"));
        open.onsuccess = () => {
          const db = open.result;
          const read = db
            .transaction("plays", "readonly")
            .objectStore("plays")
            .getAll();
          read.onerror = () =>
            reject(read.error ?? new Error("Could not read play database"));
          read.onsuccess = () => {
            db.close();
            const rows = read.result as {
              document: {
                players: { id: string; position: unknown }[];
              };
            }[];
            const player = rows
              .flatMap((row) => row.document.players)
              .find((player) => player.id === playerId);
            resolve(player?.position);
          };
        };
      }),
    playerId,
  );
}

test("a drag re-renders the atom's readers at most twice and still paints live", async ({
  page,
}, testInfo) => {
  // Start from a clean device once; the reload into the spike keeps the Play.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("atomSpike.cleared")) return;
    sessionStorage.setItem("atomSpike.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
  });
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await addDefense(page);
  await expect
    .poll(async () => (await storedPlay(page)).players.length)
    .toBe(22);

  await page.goto("/?shell=next&spike=atom");
  await expect(page.getByRole("heading", { name: "Atom spike" })).toBeVisible();
  const players = page.locator("[data-scene-player]");
  await expect(players).toHaveCount(22);
  await expect(
    page.getByRole("heading", { name: "22 players", exact: true }),
  ).toBeVisible();

  const spikeField = page.getByTestId("spike-field");
  const roster = page.getByTestId("spike-roster");
  await expect(spikeField).toHaveAttribute("data-render-count", /\d+/);
  await expect(roster).toHaveAttribute("data-render-count", /\d+/);
  const fieldBefore = await renderCount(spikeField);
  const rosterBefore = await renderCount(roster);

  const player = page
    .locator('[data-scene-player][aria-label$="offense player"]')
    .first();
  const id = await player.getAttribute("data-scene-player");
  if (!id) throw new Error("No offense player on the field.");
  const man = page.locator(`[data-scene-player="${id}"]`);
  const start = translation(await man.getAttribute("transform"));
  const storedBefore = await storedPosition(page, id);
  const from = await pagePoint(page, start);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 40, { steps: MOVE_STEPS });

  // Mid-drag: live paint has moved him, and nothing that reads the atom has
  // rendered.
  const during = translation(await man.getAttribute("transform"));
  expect(Math.hypot(during.x - start.x, during.y - start.y)).toBeGreaterThan(
    10,
  );
  expect(await renderCount(spikeField)).toBe(fieldBefore);
  expect(await renderCount(roster)).toBe(rosterBefore);

  await page.mouse.up();

  // The store takes the move once; the man's committed place follows it.
  await expect
    .poll(async () => Number(await man.getAttribute("data-base-x")))
    .not.toBe(start.x);
  await expect.poll(() => storedPosition(page, id)).not.toEqual(storedBefore);

  const fieldRenders = (await renderCount(spikeField)) - fieldBefore;
  const rosterRenders = (await renderCount(roster)) - rosterBefore;
  testInfo.annotations.push({
    type: "renders per drag",
    description: `field ${fieldRenders}, roster ${rosterRenders}`,
  });
  expect(fieldRenders).toBeGreaterThanOrEqual(1);
  expect(fieldRenders).toBeLessThanOrEqual(MAX_RENDERS_PER_DRAG);
  expect(rosterRenders).toBeLessThanOrEqual(MAX_RENDERS_PER_DRAG);

  await expect(page.getByTestId("drag-frames")).not.toHaveText("0");
  await page.screenshot({ path: testInfo.outputPath("atom-spike.png") });
});
