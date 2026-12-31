import type { PlayDocument } from "@chalk/domain";
import type { Locator, Page } from "@playwright/test";
import { closePlayName, expect, playNameField } from "./fixtures";
import { menInPanel, openFold, quickCallButton } from "./next-inspector";

/** The button for one of the picked defender's calls, on the map in his panel. */
export async function assignmentButton(
  page: Page,
  name: string,
): Promise<Locator> {
  const button = quickCallButton(page, "Quick assignments", name);
  await expect(button).toBeVisible();
  return button;
}

/**
 * Every call on the picked defender's map by its whole name, in its order. Its
 * button says less, such as "1/3" in the row of deep zones.
 */
export async function callsOnMap(page: Page): Promise<string[]> {
  return page
    .getByRole("group", { name: "Quick assignments", exact: true })
    .getByRole("button")
    .evaluateAll((calls) =>
      calls.map((call) => call.getAttribute("aria-label") ?? ""),
    );
}

/**
 * Each defender's job as the panel with nobody picked says it, by his letter.
 * Men who share a letter are told apart by their place from the left of the
 * field, so C1 is the left corner and C2 the right.
 */
export async function defenderJobs(
  page: Page,
): Promise<Record<string, string>> {
  const left = new Map(
    await page
      .locator("[data-scene-player]")
      .evaluateAll((men) =>
        men.map(
          (man) =>
            [
              man.getAttribute("data-scene-player") ?? "",
              Number(
                /translate\(([-\d.]+)/.exec(
                  man.getAttribute("transform") ?? "",
                )?.[1],
              ),
            ] as const,
        ),
      ),
  );
  const men = [...(await menInPanel(page))].sort(
    (one, other) => left.get(one.id)! - left.get(other.id)!,
  );
  return Object.fromEntries(
    men.map(({ id, job, mark }) => {
      const same = men.filter((each) => each.mark === mark);
      const nth = same.findIndex((each) => each.id === id) + 1;
      return [same.length > 1 ? `${mark}${nth}` : mark, job];
    }),
  );
}

/**
 * One part of the defense's picture, left to right as the field is drawn: each
 * man as his button says him, such as "W: Hook — Will", and each zone nobody
 * is in, such as "Open: Hook left".
 */
export async function menInBand(
  page: Page,
  band: "Deep" | "Under" | "Man" | "Rush",
): Promise<string[]> {
  return page
    .getByRole("complementary", { name: "Play inspector" })
    .getByRole("group", { name: band, exact: true })
    .locator("[aria-label]")
    .evaluateAll((spots) =>
      spots.map((spot) => spot.getAttribute("aria-label") ?? ""),
    );
}

/** The zones the panel says nobody is in, such as "Open: Hook left". */
export async function openZones(page: Page): Promise<string[]> {
  return page
    .getByRole("complementary", { name: "Play inspector" })
    .locator('[aria-label^="Open: "]')
    .evaluateAll((zones) =>
      zones.map((zone) => zone.getAttribute("aria-label") ?? ""),
    );
}

export async function selectPlayers(page: Page, ids: readonly string[]) {
  await page.keyboard.press("Escape");
  for (const [index, id] of ids.entries()) {
    const point = await page
      .locator(`[data-scene-player="${id}"]`)
      .evaluate((node) => {
        const matrix = (node as SVGGraphicsElement).getScreenCTM()!;
        const at = new DOMPoint(0, 0).matrixTransform(matrix);
        return { x: at.x, y: at.y };
      });
    if (index) await page.keyboard.down("Shift");
    await page.mouse.click(point.x, point.y);
    if (index) await page.keyboard.up("Shift");
  }
}

export async function savedPlay(page: Page): Promise<PlayDocument> {
  // A phone keeps the name in its drawer; put the drawer back as it was.
  const drawerWasOpen = await page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: "Close the sidebar" })
    .isVisible();
  const name = await (await playNameField(page)).inputValue();
  if (!drawerWasOpen) await closePlayName(page);
  return page.evaluate(
    (name) =>
      new Promise<PlayDocument>((resolve, reject) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () =>
          reject(open.error ?? new Error("Could not open play database"));
        open.onsuccess = () => {
          const db = open.result;
          const read = db
            .transaction("plays", "readonly")
            .objectStore("plays")
            .getAll();
          read.onerror = () => {
            db.close();
            reject(read.error ?? new Error("Could not read play database"));
          };
          read.onsuccess = () => {
            db.close();
            const rows = read.result as Array<{ document: PlayDocument }>;
            const row = rows.find(
              (row: { document: PlayDocument }) => row.document.name === name,
            );
            if (row) resolve(row.document);
            else reject(new Error("Play not saved"));
          };
        };
      }),
    name,
  );
}

/** Puts a stock defense on the field, its men with their jobs or without. */
export async function addDefense(
  page: Page,
  call = "4-3 Cover 3",
  withAssignments = true,
) {
  await expect(page.locator("[data-scene-player]").first()).toBeVisible();
  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses", exact: true });
  const assignments = browser.getByRole("button", { name: "With assignments" });
  const pressed = String(withAssignments);
  if ((await assignments.getAttribute("aria-pressed")) !== pressed)
    await assignments.click();
  await expect(assignments).toHaveAttribute("aria-pressed", pressed);
  await browser.getByRole("textbox", { name: "Search defenses" }).fill(call);
  await browser.getByText(call, { exact: true }).first().click();
  await expect(browser).toBeHidden();
  await expect(
    page.locator('[data-scene-player][aria-label$="defense player"]'),
  ).toHaveCount(11);
}

/**
 * Unfolds Defensive adjustments in the panel beside the field, or in a phone's
 * "All 11", and returns its controls. Nothing opens over the field.
 */
export async function openDefense(page: Page): Promise<Locator> {
  const inspector = page.getByRole("complementary", { name: "Play inspector" });
  await openFold(inspector, "Defensive adjustments");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  return inspector.getByRole("group", {
    name: "Defensive adjustments",
    exact: true,
  });
}
