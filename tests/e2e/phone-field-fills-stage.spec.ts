import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  openPhoneMore,
  sheetSettled,
  pickManOnPhone,
  zoomField,
} from "./next-phone";

/**
 * Issue #172, ADR 0089: on a phone held upright the field fills the stage.
 * The camera takes the stage's proportion, so the bands that used to sit
 * empty above and below the 1000 × 620 frame are drawn as field, and the
 * men are drawn at least the size the letterboxed field gave them. Fit shows
 * the Play, so it can be narrower than the frame. Held sideways the stage is
 * wider than the frame and keeps the letterbox.
 *
 * Runs on `phone-chromium` and `phone-webkit` at 360, 390 and 430 wide.
 * Each width ends on `phone-field-fills-<width>.png`, the Stick starter Play
 * in the dark theme at Fit.
 */
test.describe.configure({ timeout: 60_000 });

const PLAY = "Stick — Thunder";
/** The frame the renderer draws into, which a Fit shows whole across. */
const FRAME = { width: 1000, height: 620 } as const;

interface Glass {
  readonly card: DOMRect;
  readonly field: DOMRect;
  readonly camera: { x: number; y: number; width: number; height: number };
  /** Yard lines drawn in sight above the frame's top and below its bottom. */
  readonly linesAbove: number;
  readonly linesBelow: number;
}

async function clearDevice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("fieldFillsStage.cleared")) return;
    sessionStorage.setItem("fieldFillsStage.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    window.localStorage.setItem("chalk.theme", "dark");
  });
}

async function openStarter(page: Page): Promise<void> {
  await clearDevice(page);
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
}

/** What the Coach sees: the card, the field's box and the camera. */
async function glass(page: Page): Promise<Glass> {
  return page.evaluate(() => {
    const field = document.querySelector("svg.field-diagram");
    if (!(field instanceof SVGSVGElement)) throw new Error("No field.");
    const card = field.parentElement;
    if (!card) throw new Error("No card.");
    const [x, y, width, height] = (field.getAttribute("viewBox") ?? "")
      .split(" ")
      .map(Number) as [number, number, number, number];
    const depths = [...field.querySelectorAll("[data-field-yard-line]")].map(
      (line) => Number(line.getAttribute("y1")),
    );
    const inner = card.getBoundingClientRect();
    const border = parseFloat(getComputedStyle(card).borderTopWidth) || 0;
    return {
      card: new DOMRect(
        inner.x + border,
        inner.y + border,
        inner.width - border * 2,
        inner.height - border * 2,
      ),
      field: field.getBoundingClientRect(),
      camera: { x, y, width, height },
      linesAbove: depths.filter((at) => at < 0 && at > y).length,
      linesBelow: depths.filter((at) => at > 620 && at < y + height).length,
    };
  });
}

for (const size of [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
] as const) {
  test.describe(`upright at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size });

    test("the field fills the stage, with the men at their letterboxed size", async ({
      page,
    }, testInfo) => {
      await openStarter(page);
      await expect
        .poll(async () => (await glass(page)).camera.height)
        .toBeGreaterThan(FRAME.height);
      const at = await glass(page);

      // The field's box is the card's: no band above or below it.
      expect(Math.abs(at.field.top - at.card.top)).toBeLessThanOrEqual(1);
      expect(Math.abs(at.field.bottom - at.card.bottom)).toBeLessThanOrEqual(1);
      expect(Math.abs(at.field.width - at.card.width)).toBeLessThanOrEqual(1);

      // The camera has the box's proportion, so nothing is squeezed or
      // letterboxed inside the box.
      expect(at.camera.height / at.camera.width).toBeCloseTo(
        at.field.height / at.field.width,
        2,
      );

      // Fit is the Play: its men and routes with a margin, never wider than
      // the frame and never off its sides, so a man is drawn at least the
      // size the letterbox drew him.
      expect(at.camera.width).toBeLessThanOrEqual(FRAME.width);
      expect(at.camera.width).toBeGreaterThanOrEqual(FRAME.width * 0.65);
      expect(at.camera.x).toBeGreaterThanOrEqual(0);
      expect(at.camera.x + at.camera.width).toBeLessThanOrEqual(FRAME.width);
      // The frame is shorter than the stage, so all of it is in the camera.
      expect(at.camera.y).toBeLessThanOrEqual(0);
      expect(at.camera.y + at.camera.height).toBeGreaterThanOrEqual(
        FRAME.height,
      );

      // The bands are field: yard lines are drawn past the frame both ways.
      expect(at.linesAbove).toBeGreaterThan(0);
      expect(at.linesBelow).toBeGreaterThan(0);

      // Zooming in and back to Fit keeps the stage's proportion.
      await zoomField(page, "in");
      await expect
        .poll(async () => (await glass(page)).camera.width)
        .toBeLessThan(at.camera.width);
      const zoomed = await glass(page);
      expect(zoomed.camera.height / zoomed.camera.width).toBeCloseTo(
        at.camera.height / at.camera.width,
        2,
      );
      const more = await openPhoneMore(page);
      await more.getByRole("menuitem", { name: "Zoom to fit" }).tap();
      await expect(more).toBeHidden();
      await expect
        .poll(async () => (await glass(page)).camera)
        .toEqual(at.camera);

      await expect(page.locator(".toast")).toBeHidden({ timeout: 10_000 });
      await page.screenshot({
        path: testInfo.outputPath(`phone-field-fills-${size.width}.png`),
      });
    });
  });
}

test.describe("upright, coming in from Playbooks", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the field measures the card it opens into, and a tap picks the man under the finger", async ({
    page,
  }, testInfo) => {
    // The editor's card mounts only when the Play opens. A field measured
    // once at start would keep the letterbox's proportion while the card
    // filled, and a tap would land on the wrong man (PR #347 review).
    await clearDevice(page);
    await page.goto("/?seed=starter&page=playbooks");
    const main = page.getByRole("main", { name: "Playbooks" });
    await expect(main).toBeVisible({ timeout: 30_000 });
    await main
      .locator(".pb-card")
      .filter({ has: page.getByText(PLAY, { exact: true }) })
      .locator(".pb-card-open")
      .tap();
    await expect(
      page.getByRole("img", { name: `${PLAY} football play` }),
    ).toBeVisible({ timeout: 30_000 });

    await expect
      .poll(async () => (await glass(page)).camera.height)
      .toBeGreaterThan(FRAME.height);
    const at = await glass(page);
    expect(Math.abs(at.field.top - at.card.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(at.field.bottom - at.card.bottom)).toBeLessThanOrEqual(1);
    expect(at.camera.height / at.camera.width).toBeCloseTo(
      at.field.height / at.field.width,
      2,
    );

    await pickManOnPhone(page, "ol0");
    await page.screenshot({
      path: testInfo.outputPath("phone-field-fills-from-playbooks.png"),
    });
  });
});

test.describe("held sideways at 844×390", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("keeps the letterbox: the stage is wider than the frame", async ({
    page,
  }, testInfo) => {
    await openStarter(page);
    // The camera starts at the frame's Fit, so read it once the layout has
    // settled, when a late switch to the fill would have landed.
    await sheetSettled(page);
    await expect(page.locator(".field-wrap")).not.toHaveAttribute("data-fills");
    const at = await glass(page);
    // Fit is the Play, cut from the frame in the frame's own proportion.
    expect(at.camera.height / at.camera.width).toBeCloseTo(
      FRAME.height / FRAME.width,
      2,
    );
    expect(at.camera.width).toBeLessThanOrEqual(FRAME.width);
    expect(at.camera.width).toBeGreaterThanOrEqual(FRAME.width * 0.65);
    expect(at.camera.x).toBeGreaterThanOrEqual(0);
    expect(at.camera.x + at.camera.width).toBeLessThanOrEqual(FRAME.width);
    expect(at.field.height / at.field.width).toBeCloseTo(
      FRAME.height / FRAME.width,
      2,
    );
    expect(at.linesAbove + at.linesBelow).toBe(0);
    await page.screenshot({
      path: testInfo.outputPath("phone-field-letterbox-sideways.png"),
    });
  });
});
