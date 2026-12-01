import { type Page } from "@playwright/test";

import { expect, openBlankEditor, shellUnderTest, test } from "./fixtures";
import {
  newPlayFromDrawer,
  sheetSettled,
  sheetToRows,
  toastGone,
} from "./next-phone";

/**
 * The tool rail on a phone (ADR 0077, ADR 0085): the row under the field
 * carries Select and Hand, the Formation button, the shadow, the concept
 * (ADR 0078), Text, Clear every line, Clear every player and the trash, each
 * a finger's 44 px tall, at least 32 px wide, and all of them on the glass
 * at 390 px. A new play from More opens on the Formations browser; the rail
 * adds a shadow defense, takes every man off, and puts a set back on. The
 * field with the last set on it is the run's artifact. The new shell (#280)
 * starts a Play from its drawer's "+", draws from the Draw buttons in the
 * man's rows, and finishes a line from the capsule over the field.
 */
test.use({ viewport: { width: 390, height: 844 } });

async function pick(
  page: Page,
  dialog: "Formations" | "Defenses",
  name: string,
) {
  const browser = page.getByRole("dialog", { name: dialog });
  await expect(browser).toBeVisible();
  await browser.getByText(name, { exact: true }).tap();
  await expect(browser).toBeHidden();
}

test("the phone's tool row puts men on and takes them off", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible();
  const tools = page.getByRole("navigation", { name: "Drawing tools" });
  const men = page.locator("[data-scene-player]");

  for (const name of [
    "Add or change the formation — ⇧⌘F",
    "Add a shadow defense — ⇧⌘D",
    "Add or change the concept",
    "Text — T",
    "Clear every line",
    "Clear every player",
    "Delete selection — ⌫",
  ]) {
    const button = tools.getByRole("button", { name, exact: true });
    const box = (await button.boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(390);
  }

  // A new play from the header's plus opens on the set to start from.
  if (shellUnderTest === "next") {
    await newPlayFromDrawer(page);
  } else {
    await page.getByRole("button", { name: "New play", exact: true }).tap();
    await page
      .getByRole("group", { name: "New play" })
      .getByRole("button", { name: /^New offensive play/ })
      .tap();
  }
  await pick(page, "Formations", "Gun Doubles Right");
  await expect(men).toHaveCount(11);

  // The shadow button adds the defense, and is then its on/off.
  await tools.getByRole("button", { name: "Add a shadow defense — ⇧⌘D" }).tap();
  await pick(page, "Defenses", "4-3 Cover 3");
  await expect(men).toHaveCount(22);
  await expect(
    tools.getByRole("button", { name: "Shadow defense — H" }),
  ).toHaveAttribute("aria-pressed", "true");

  // Every man off, both sides; then a set back on from the rail.
  await tools.getByRole("button", { name: "Clear every player" }).tap();
  await expect(men).toHaveCount(0);
  await expect(
    shellUnderTest === "old"
      ? page.getByRole("status")
      : page.locator(".toast"),
  ).toContainText("Clear every player — 22 men off");
  await tools
    .getByRole("button", { name: "Add or change the formation — ⇧⌘F" })
    .tap();
  await pick(page, "Formations", "Gun Trips Right");
  await expect(men).toHaveCount(11);

  await expect(page.locator(".toast")).toBeHidden({ timeout: 10_000 });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    await page.screenshot({
      path: testInfo.outputPath(`phone-toolbar-${colorScheme}.png`),
    });
  }

  // A line still finishes in one tap when Done is the supplied checkmark.
  const symbol = men.first().locator("circle, rect, path").first();
  const at = (await symbol.boundingBox())!;
  let start = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
  if (shellUnderTest === "next") {
    // A set put on picks every man in it; Escape puts the pick down.
    await page.keyboard.press("Escape");
    await toastGone(page);
  }
  await page.touchscreen.tap(start.x, start.y);
  if (shellUnderTest === "next") {
    await sheetToRows(page);
    await page
      .getByRole("complementary", { name: "Play inspector" })
      .getByRole("region", { name: "Draw", exact: true })
      .getByRole("button")
      .first()
      .tap();
    // The sheet keeps one row while a line is drawn, so the field grows and
    // the man is measured again.
    await sheetSettled(page);
    const moved = (await symbol.boundingBox())!;
    start = { x: moved.x + moved.width / 2, y: moved.y + moved.height / 2 };
  } else {
    await page.getByRole("button", { name: "Show all assignments" }).tap();
    await page
      .getByRole("group", { name: "Draw by hand" })
      .getByRole("button")
      .first()
      .tap();
  }
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);
  await page.touchscreen.tap(start.x, start.y - 40);
  await page.touchscreen.tap(start.x + 40, start.y - 40);
  // The new shell keeps Finish in the capsule over the field.
  const finish = (shellUnderTest === "old" ? tools : page).getByRole("button", {
    name: "Finish the route — ⏎",
  });
  const box = (await finish.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(32);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: testInfo.outputPath("phone-finish-route.png"),
  });
  await finish.tap();
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(1);
  await expect(finish).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("phone-finished-route.png"),
  });
});
