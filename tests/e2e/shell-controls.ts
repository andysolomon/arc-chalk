import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Shared by shell-controls.spec.ts (desktop) and phone-shell-controls.spec.ts
 * (touch): how to open the control gallery (#280, W-000010) and the sizes
 * each density gives its controls, from the Paper kit's tokens.ts.
 */

export interface DensitySizes {
  /** A control, a segment, a scrub number, a tile. */
  readonly ctl: number;
  /** A row that opens with "+". */
  readonly row: number;
  /** The tab bar. */
  readonly bar: number;
  /** The tool rail's width. */
  readonly rail: number;
}

export const POINTER: DensitySizes = { ctl: 28, row: 40, bar: 38, rail: 40 };
export const TOUCH: DensitySizes = { ctl: 44, row: 52, bar: 52, rail: 52 };

export const THEMES = ["Dark", "Light"] as const;
export type ThemeName = (typeof THEMES)[number];

export async function openControlGallery(page: Page): Promise<void> {
  await page.goto("/?shell=next&gallery=controls");
  // The gallery loads in its own chunk, which a cold dev server can take a
  // while to serve.
  await expect(column(page, "Dark")).toBeVisible({ timeout: 30_000 });
  await page.evaluate(async () => document.fonts.ready);
}

/** One theme's column of board 01. */
export function column(page: Page, theme: ThemeName): Locator {
  return page.getByRole("region", { name: `Chalk · Paper chrome (${theme})` });
}

export function mouseCard(scope: Locator): Locator {
  return scope.getByRole("region", { name: "Under a mouse: 28 px" });
}

export function fingerCard(scope: Locator): Locator {
  return scope.getByRole("region", { name: "Under a finger: 44 px" });
}

export function deviceCard(scope: Locator): Locator {
  return scope.getByRole("region", { name: /^On this device/ });
}

/** The well a scrub number's spinbutton sits in. */
export function scrubWell(spinbutton: Locator): Locator {
  return spinbutton.locator("..");
}

/** Whether this browser reports a finger as its pointer. */
export async function coarsePointer(page: Page): Promise<boolean> {
  return page.evaluate(() => matchMedia("(pointer: coarse)").matches);
}

/**
 * A box's size to the hundredth of a pixel. A control at a fractional offset
 * measures 43.99997 px for 44 px on a 2.625× screen.
 */
async function size(locator: Locator): Promise<{ w: number; h: number }> {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("The control has no box.");
  const round = (n: number) => Math.round(n * 100) / 100;
  return { w: round(box.width), h: round(box.height) };
}

async function expectHeights(locators: Locator[], height: number) {
  expect(locators.length).toBeGreaterThan(0);
  for (const locator of locators) {
    expect((await size(locator)).h).toBe(height);
  }
}

/** Every control in a board 01 card: segmented controls, scrub numbers, rows. */
export async function expectCardSizes(card: Locator, ctl: number) {
  await expectHeights(await card.getByRole("radiogroup").all(), ctl);
  const spinbuttons = await card.getByRole("spinbutton").all();
  await expectHeights(spinbuttons.map(scrubWell), ctl);
  await expectHeights(await card.getByRole("button").all(), ctl);
}

/**
 * The parts that take the device's density: the rows that open with "+",
 * the tab bar, the tool rail, and a panel section.
 */
export async function expectDeviceSizes(scope: Locator, sizes: DensitySizes) {
  await expectHeights(
    [
      scope.getByRole("button", { name: "Alternate route" }),
      scope.getByRole("button", { name: "Read progression" }),
    ],
    sizes.row,
  );
  await expectHeights(
    [scope.getByRole("radiogroup", { name: "Read" })],
    sizes.ctl,
  );

  const device = deviceCard(scope);
  const bar = device.getByLabel("Tab bar");
  expect((await size(bar)).h).toBe(sizes.bar);
  await expectHeights(await bar.getByRole("radio").all(), sizes.ctl);
  for (const name of ["App menu", "New Play"]) {
    expect(await size(bar.getByRole("button", { name }))).toEqual({
      w: sizes.ctl,
      h: sizes.ctl,
    });
  }

  const rail = device.getByRole("toolbar", { name: "Tools" });
  expect((await size(rail)).w).toBe(sizes.rail);
  const tiles = await rail.getByRole("button").all();
  expect(tiles).toHaveLength(7);
  for (const tile of tiles) {
    expect(await size(tile)).toEqual({ w: sizes.ctl, h: sizes.ctl });
  }

  const section = device.getByRole("region", { name: "Timing and depth" });
  const spinbuttons = await section.getByRole("spinbutton").all();
  await expectHeights(spinbuttons.map(scrubWell), sizes.ctl);
  await expectHeights(
    [section.getByRole("button", { name: "Add choice branch" })],
    sizes.ctl,
  );
}

function rgb(hex: string): string {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}

/** The item carries a 1 px edge in the colour its theme gives `token`. */
export async function expectEdge(
  item: Locator,
  token: "--color-edge" | "--color-accent-text",
) {
  const border = await item.evaluate((element, name) => {
    const style = getComputedStyle(element);
    return {
      width: style.borderTopWidth,
      style: style.borderTopStyle,
      color: style.borderTopColor,
      token: style.getPropertyValue(name).trim(),
    };
  }, token);
  expect(border.width).toBe("1px");
  expect(border.style).toBe("solid");
  expect(border.color).toBe(rgb(border.token));
}
