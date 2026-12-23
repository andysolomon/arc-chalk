import type { PlayDocument } from "@chalk/domain";
import type { Locator, Page } from "@playwright/test";
import { closePlayName, expect, playNameField } from "./fixtures";
import { openFold } from "./next-inspector";

/**
 * The button for one of the picked defender's calls: among his Quick
 * assignments when his position plays it, and otherwise under Other
 * assignments, whose "+" row is opened to reach it. Each grid is a group
 * in his panel.
 */
export async function assignmentButton(
  page: Page,
  name: string,
): Promise<Locator> {
  const inspector = page.getByRole("complementary", { name: "Play inspector" });
  const quick = inspector.getByRole("group", {
    name: "Quick assignments",
    exact: true,
  });
  await expect(quick).toBeVisible();
  const own = quick.getByRole("button", { name, exact: true });
  if ((await own.count()) > 0) return own;
  const toggle = inspector.getByRole("button", {
    name: "Other assignments",
    exact: true,
  });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") {
    await toggle.click();
  }
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  return inspector
    .getByRole("group", { name: "Other assignments", exact: true })
    .getByRole("button", { name, exact: true });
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
