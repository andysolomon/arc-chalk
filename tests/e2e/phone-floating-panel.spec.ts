import type { Page } from "@playwright/test";

import { addDefense, openDefense } from "./defense-helpers";
import { expect, openSeededEditor, test } from "./fixtures";
import {
  backToPlays,
  dragSheet,
  editLine,
  expectSheetHeight,
  manOnGlass,
  openPhoneDetails,
  phoneBar,
  phonePlays,
  phoneSheet,
  sheetSettled,
  tapManOnPhone,
  toastGone,
  zoomField,
  showAll,
} from "./next-phone";

/**
 * On a phone a panel floats over the dimmed field and takes every tap (ADR
 * 0110), and a tap on a man goes straight to his rows, with no stop at "All
 * 11". Upright and sideways, each test ends on a picture of the seeded
 * "Stick — Thunder".
 */
const SIZES = [
  { name: "upright", width: 390, height: 844 },
  { name: "sideways", width: 844, height: 390 },
] as const;

const viewBox = (page: Page) =>
  page.locator("svg.field-diagram").first().getAttribute("viewBox");

/**
 * The panel stands in from every edge of the glass, and nothing under it or
 * round it takes a tap: the corners and the bar belong to the dimmed layer.
 */
async function expectFloats(page: Page, name: string): Promise<void> {
  const panel = page.getByRole("complementary", { name, exact: true });
  await expect(panel).toBeVisible();
  const at = await panel.evaluate((node) => {
    const { innerWidth: width, innerHeight: height } = window;
    const on = (x: number, y: number) => {
      const top = document.elementFromPoint(x, y);
      if (node.contains(top)) return "panel";
      return top?.className === "next-sheet-scrim" ? "dimmed" : "other";
    };
    const { top } = node.getBoundingClientRect();
    return {
      corners: [
        on(2, 2),
        on(width - 2, 2),
        on(2, height - 2),
        on(width - 2, height - 2),
        on(4, height / 2),
        on(width / 2, top - 4),
        on(width / 2, height - 4),
      ],
      inside: [
        on(width / 2, top + 8),
        on(12, height / 2 + 60),
        on(width - 12, height / 2 + 60),
        on(width / 2, height - 12),
      ],
    };
  });
  expect([...new Set(at.corners)], "round the panel").toEqual(["dimmed"]);
  expect([...new Set(at.inside)], "in the panel").toEqual(["panel"]);
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("a tap on a man opens his rows over the dimmed field, and Done gives the field back as it was", async ({
      page,
    }, info) => {
      await openSeededEditor(page);
      await zoomField(page, "in");
      await sheetSettled(page);
      const zoomed = await viewBox(page);

      // Q has no job, and a tap on him opens his rows all the same.
      await tapManOnPhone(page, "q");
      await expect(
        phoneSheet(page).getByRole("group", { name: "Quick pass calls" }),
      ).toBeVisible();
      await expectFloats(page, "Play inspector");
      await page.screenshot({ path: info.outputPath("man.png") });

      await phoneSheet(page).getByRole("button", { name: "Done" }).tap();
      await expectSheetHeight(page, "closed");
      expect(await viewBox(page)).toBe(zoomed);
      await expect(page.locator('[data-scene-player="q"]')).toHaveClass(
        /selected/,
      );

      await showAll(page).tap();
      await sheetSettled(page);
      await expectFloats(page, "Play inspector");
      await page.screenshot({ path: info.outputPath("all-eleven.png") });
    });

    test("Play details floats the same way, and a tap past it puts it away", async ({
      page,
    }, info) => {
      await openSeededEditor(page);
      const details = await openPhoneDetails(page);
      await expectFloats(page, "Play details");
      await page.screenshot({ path: info.outputPath("details.png") });
      await page.touchscreen.tap(size.width / 2, 4);
      await expect(details).toHaveCount(0);

      // A pull on its head does the same.
      await openPhoneDetails(page);
      const head = (await details
        .getByRole("heading", { name: "Play details" })
        .boundingBox())!;
      await page.mouse.move(head.x + 40, head.y + 10);
      await page.mouse.down();
      await page.mouse.move(head.x + 40, head.y + 130, { steps: 6 });
      await page.mouse.up();
      await expect(details).toHaveCount(0);
      await phoneBar(page).getByRole("button", { name: "More" }).tap();
      await expect(page.getByRole("menu", { name: "More" })).toBeVisible();
    });
  });
}

test.describe("on the field", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  /** Presses a finger down, moves it, waits and lifts it. */
  async function finger(
    page: Page,
    from: { x: number; y: number },
    dx: number,
    holdMs: number,
  ): Promise<void> {
    const send = (type: string, x: number) =>
      page.evaluate(
        ({ type, x, y }) => {
          document.elementFromPoint(x, y)!.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerId: 71,
              pointerType: "touch",
              isPrimary: true,
              button: type === "pointermove" ? -1 : 0,
              buttons: type === "pointerup" ? 0 : 1,
              clientX: x,
              clientY: y,
            }),
          );
        },
        { type, x, y: from.y },
      );
    await send("pointerdown", from.x);
    for (let step = 1; dx !== 0 && step <= 6; step += 1)
      await send("pointermove", from.x + (dx * step) / 6);
    if (holdMs) await page.waitForTimeout(holdMs);
    await send("pointerup", from.x + dx);
  }

  test("moving a man or holding a finger on him leaves the field in view", async ({
    page,
  }, info) => {
    await openSeededEditor(page);
    const man = page.locator('[data-scene-player="z"]');
    const before = await man.getAttribute("transform");
    await finger(page, await manOnGlass(page, "z"), -40, 0);
    await expect(man).not.toHaveAttribute("transform", before!);
    await expect(man).toHaveClass(/selected/);
    await expectSheetHeight(page, "closed");

    await finger(page, await manOnGlass(page, "q"), 0, 900);
    await expect(page.locator(".context-panel")).toBeVisible();
    await expectSheetHeight(page, "closed");
    await page.screenshot({ path: info.outputPath("held.png") });
  });

  test("a tap on a line keeps its breaks in reach, and Edit route goes to its rows", async ({
    page,
  }, info) => {
    // The narrowest phone, where the two buttons and playback are closest.
    await page.setViewportSize({ width: 360, height: 780 });
    await openSeededEditor(page);
    const at = await page
      .locator("path[data-scene-path='rz']")
      .evaluate((node) => {
        const path = node as SVGPathElement;
        const point = path.getPointAtLength(path.getTotalLength() * 0.4);
        const spot = new DOMPoint(point.x, point.y).matrixTransform(
          path.getScreenCTM()!,
        );
        return { x: spot.x, y: spot.y };
      });
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.locator("[data-selected-path]")).not.toHaveCount(0);
    await expectSheetHeight(page, "closed");
    await page.screenshot({ path: info.outputPath("line-picked.png") });

    // Paused part way, playback reaches over the row and "Edit route" waits.
    const playback = page.getByRole("group", { name: "Playback" });
    await playback.getByRole("button", { name: "Play" }).tap();
    await expect(playback).toHaveAttribute("data-playback-playing", "true");
    await playback.getByRole("button", { name: "Pause" }).tap();
    await expect(editLine(page)).toBeHidden();
    await expect(playback).toHaveAttribute("data-open", "true");
    await expect
      .poll(async () => Math.round((await playback.boundingBox())!.width))
      .toBe(214);
    const all = (await showAll(page).boundingBox())!;
    expect(all.x + all.width).toBeLessThanOrEqual(
      (await playback.boundingBox())!.x,
    );
    // The count is still whole.
    expect(
      await showAll(page)
        .getByText("5 of 11", { exact: true })
        .evaluate((node) => node.clientWidth >= node.scrollWidth),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath("line-paused.png") });
    await page.touchscreen.tap(at.x, at.y);
    await expect(playback).toHaveAttribute("data-open", "false");

    await editLine(page).tap();
    await expectSheetHeight(page, "man");
    await sheetSettled(page);
    const sheet = phoneSheet(page);
    await expect(
      sheet.getByRole("spinbutton", { name: "Depth", exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath("line.png") });
  });

  test("a short pull on the rows keeps them, and a drag on the head puts them away", async ({
    page,
  }, info) => {
    await openSeededEditor(page);
    await tapManOnPhone(page, "z");
    const rows = (await phoneSheet(page)
      .locator(".next-sheet-body")
      .boundingBox())!;
    await page.mouse.move(rows.x + 150, rows.y + 6);
    await page.mouse.down();
    await page.mouse.move(rows.x + 150, rows.y + 86, { steps: 8 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await sheetSettled(page);
    await expectSheetHeight(page, "man");
    await dragSheet(page, 80);
    await expectSheetHeight(page, "closed");
    await sheetSettled(page);
    await page.screenshot({ path: info.outputPath("put-away.png") });
  });

  test("the rail goes from one man to any other, and a tap past the panel puts it away", async ({
    page,
  }, info) => {
    await openSeededEditor(page);
    await tapManOnPhone(page, "z");
    const sheet = phoneSheet(page);
    const rail = sheet.getByRole("navigation", { name: "Men" });
    await expect(rail.getByRole("button")).toHaveCount(12);
    await rail.getByRole("button", { name: "Q, Quarterback" }).tap();
    await expectSheetHeight(page, "man");
    await expect(
      rail.getByRole("button", { name: "Q, Quarterback" }),
    ).toHaveAttribute("aria-current", "true");
    await expect(
      sheet.getByRole("group", { name: "Quick pass calls" }),
    ).toBeVisible();
    await expect(page.locator('[data-scene-player="q"]')).toHaveClass(
      /selected/,
    );
    await page.screenshot({ path: info.outputPath("rail.png") });

    await rail.getByRole("button", { name: "All 11" }).tap();
    await expectSheetHeight(page, "all");
    await page.touchscreen.tap(195, 120);
    await expectSheetHeight(page, "closed");
    await sheetSettled(page);
    await page.screenshot({ path: info.outputPath("away.png") });
  });

  test("a shift of the front puts the panel down to show it", async ({
    page,
  }, info) => {
    await page.goto("/");
    await addDefense(page);
    await toastGone(page);
    await showAll(page).tap();
    await sheetSettled(page);
    const row = await openDefense(page);
    await row
      .getByRole("button", { name: "Under", exact: true })
      .or(row.getByRole("radio", { name: "Under", exact: true }))
      .first()
      .tap();
    await expectSheetHeight(page, "all");
    await row.getByRole("button", { name: "Shift left", exact: true }).tap();
    await expectSheetHeight(page, "closed");
    await sheetSettled(page);
    await page.screenshot({ path: info.outputPath("shifted.png") });
  });

  test("Back to another Play does not leave it behind the panel", async ({
    page,
  }, info) => {
    await openSeededEditor(page);
    await backToPlays(page);
    await phonePlays(page)
      .locator("[data-play]:not([aria-current=page])")
      .first()
      .tap();
    const title = phoneBar(page).getByRole("heading", { level: 1 });
    await expect(title).not.toHaveText("Stick — Thunder");
    await showAll(page).tap();
    await expectSheetHeight(page, "all");
    await page.goBack();
    await expect(title).toHaveText("Stick — Thunder");
    await expectSheetHeight(page, "closed");
    await sheetSettled(page);
    await page.screenshot({ path: info.outputPath("back.png") });
  });
});
