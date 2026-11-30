import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Shared by game-plans.spec.ts (desktop and iPad) and
 * phone-game-day-reader.spec.ts: a Game Plan written into the starter book
 * the way the library keeps one, and how to reach the new shell's Game
 * Plans page (#280, W-000020) and its Game Day reader.
 */

const DATABASE = "chalk-production-beta";
export const PLAN = "Week 4 vs Central";

/** A call: its code, the Play it calls, and the note the board gives it. */
type SeedCall = readonly [code: string, playId: string, note: string];

/** Board 08's three Sections, called from the starter book's offense. */
const SECTIONS: readonly (readonly [string, readonly SeedCall[]])[] = [
  [
    "1st & 10 Base",
    [
      ["101", "play-8lkpvgj", "Alert X fade vs press"],
      ["102", "play_four_verticals", "Back shoulder to Z"],
      ["103", "play_outside_zone_pull", "Pull BSG and BST"],
    ],
  ],
  [
    "3rd & Medium (4–7)",
    [
      ["301", "play_stick_thunder_gun_trips_right", "Z sits at 6 vs Zone"],
      ["302", "play_stick_thunder_gun_doubles_left", "Hold safety with Y"],
      ["303", "play_stick_thunder_gun_doubles_right", "High-low flat defender"],
    ],
  ],
  [
    "Red zone (inside the 10)",
    [
      ["501", "play_stick_thunder_red_zone", "Seam first, then the dig"],
      // A Call listed in a second Section keeps its one code.
      ["102", "play_four_verticals", "Back shoulder to Z"],
      ["103", "play_outside_zone_pull", "Pull BSG and BST"],
    ],
  ],
];

/** The plans the sidebar lists under the open one, none of them prepared. */
const OTHERS: readonly (readonly [string, readonly string[]])[] = [
  ["Week 3 vs Oakridge", ["play_four_verticals", "play-8lkpvgj"]],
  ["Two-Minute Package", ["play_four_verticals"]],
];

/**
 * Writes the plans into the open device's library. The page reads them
 * when it opens, so this runs before Game Plans does.
 */
export async function seedGamePlans(page: Page): Promise<void> {
  await page.evaluate(
    async ({ database, sections, others }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(database);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(new Error("No device database."));
      });
      const playbookId = await new Promise<string>((resolve, reject) => {
        const read = db
          .transaction("searchProjections")
          .objectStore("searchProjections")
          .get("play_four_verticals");
        read.onsuccess = () =>
          resolve((read.result as { playbookId: string }).playbookId);
        read.onerror = () => reject(new Error("No starter Play."));
      });
      const at = 1_786_000_000_000;
      const plan = (
        id: string,
        name: string,
        updatedAtMs: number,
        calls: { id: string; playId: string; code: string; note?: string }[],
        planSections: { id: string; name: string; callIds: string[] }[],
      ) => ({
        schemaVersion: 1,
        id,
        playbookId,
        name,
        unit: "offense",
        calls,
        sections: planSections,
        createdAtMs: at,
        updatedAtMs,
      });
      const calls = new Map<
        string,
        { id: string; playId: string; code: string; note: string }
      >();
      const planSections = sections.map(([name, rows], index) => ({
        id: `seed_section_${index + 1}`,
        name,
        callIds: rows.map(([code, playId, note]) => {
          const id = `seed_call_${code}`;
          calls.set(id, { id, playId, code, note });
          return id;
        }),
      }));
      const store = db
        .transaction("gamePlans", "readwrite")
        .objectStore("gamePlans");
      store.put(
        plan(
          "seed_plan_week_4",
          "Week 4 vs Central",
          at + 3_000,
          [...calls.values()],
          planSections,
        ),
      );
      others.forEach(([name, playIds], index) => {
        const ids = playIds.map((playId, at) => ({
          id: `seed_other_${index}_${at}`,
          playId,
          code: "",
        }));
        store.put(
          plan(`seed_plan_other_${index}`, name, at + 2_000 - index, ids, [
            {
              id: `seed_other_section_${index}`,
              name: "Openers",
              callIds: ids.map(({ id }) => id),
            },
          ]),
        );
      });
      await new Promise<void>((resolve, reject) => {
        store.transaction.oncomplete = () => resolve();
        store.transaction.onerror = () => reject(new Error("Not written."));
      });
      db.close();
    },
    { database: DATABASE, sections: SECTIONS, others: OTHERS },
  );
}

/** The starter book in the new shell, in the dark theme the boards draw. */
export async function openNextEditor(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem("chalk.theme", "dark");
  });
  await page.goto("/?shell=next&seed=starter");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
}

export const gamePlansMain = (page: Page): Locator =>
  page.getByRole("main", { name: "Game Plans" });

/** The tab bar's "Game Plans", once the plans are seeded. */
export async function toNextGamePlans(page: Page): Promise<Locator> {
  await page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("button", { name: "Game Plans", exact: true })
    .click();
  return gamePlansShown(page);
}

/** The page with its open plan's title drawn. */
export async function gamePlansShown(page: Page): Promise<Locator> {
  const main = gamePlansMain(page);
  await expect(main).toBeVisible({ timeout: 30_000 });
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(PLAN);
  return main;
}

export const reader = (page: Page): Locator =>
  page.getByRole("region", { name: "Game Day reader" });

/** The packet's line under its title: prepared, behind, or not prepared. */
export const packetStatus = (page: Page): Locator =>
  page.locator(".gp-packet-text[role=status]");

/** "Prepare for game", then the packet saying the plan is prepared. */
export async function prepareForGame(page: Page): Promise<void> {
  await gamePlansMain(page)
    .getByRole("button", { name: "Prepare for game" })
    .click();
  // Prepare reads every Play the plan calls before it writes the packet.
  await expect(packetStatus(page)).toHaveText(
    /Revision \d+ is frozen for print and the Game Day reader\./,
    { timeout: 15_000 },
  );
}

/** "Open Game Day reader", from the panel on a desk or the card on an iPad. */
export async function openReader(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Open Game Day reader" }).click();
  const shown = reader(page);
  await expect(shown).toBeVisible();
  return shown;
}

/** Geist is not bundled, so a picture pins a font both Linux machines have. */
export async function pinFonts(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
}
