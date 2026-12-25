import { type Page } from "@playwright/test";

import { expect, openBlankEditor, openSeededEditor, test } from "./fixtures";

/**
 * The offense's calls as pictures. "Concept ›" opens the ten Concepts and
 * "Line call ›" the seven Line calls, each drawn on the men on the field,
 * with no search, filter, Recent list or stars. The call that is on is
 * marked, and pressing it takes it off. Pictures of both, from the starter
 * play at a fixed size, are the artifacts.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const CONCEPTS = [
  "Mesh",
  "Stick",
  "Smash",
  "Flood",
  "Dagger",
  "Drive",
  "Y-Cross",
  "Levels",
  "Spacing",
  "4 Verts",
];
const LINE_CALLS = [
  "Pass set",
  "Set left",
  "Set right",
  "Drive",
  "Reach",
  "Cut",
  "Screen",
];

const row = (page: Page, name: RegExp) =>
  page
    .getByRole("complementary", { name: "Play inspector" })
    .getByRole("button", { name });
const dialog = (page: Page, name: "Concepts" | "Line calls") =>
  page.getByRole("dialog", { name });

/** The drawing on each card, as the SVG text it was given. */
const pictures = (page: Page) =>
  page
    .locator(".call-card img")
    .evaluateAll((images) =>
      images.map((image) =>
        decodeURIComponent((image as HTMLImageElement).src),
      ),
    );

test("shows the Concepts alone, each drawn differently, and marks the one that is on", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await row(page, /Concept ›/).click();
  const concepts = dialog(page, "Concepts");
  await expect(concepts.locator(".call-card-name")).toHaveText(CONCEPTS);
  await expect(concepts.getByRole("textbox")).toHaveCount(0);
  // Ten cards and Close: nothing to filter, star or sort with.
  await expect(concepts.getByRole("button")).toHaveCount(CONCEPTS.length + 1);
  await expect(concepts.locator('[aria-pressed="true"]')).toHaveCount(0);

  const before = await pictures(page);
  expect(new Set(before).size).toBe(CONCEPTS.length);
  for (const picture of before) expect(picture).toContain("<path");

  await concepts.getByRole("button", { name: "Smash", exact: true }).click();
  await expect(concepts).toBeHidden();
  await expect(row(page, /Concept ›/)).toContainText("Smash");

  // The one that is on is marked and still drawn, and only it can come off.
  await row(page, /Concept ›/).click();
  const on = concepts.locator('[aria-pressed="true"]');
  await expect(on).toHaveCount(1);
  await expect(on).toHaveText("SmashTake off");
  expect(await pictures(page)).toEqual(before);
  await concepts.screenshot({ path: testInfo.outputPath("concepts.png") });
  await on.click();
  await expect(row(page, /Concept ›/)).toContainText("No concept yet");
});

test("shows the Line calls alone behind their own row", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await row(page, /Line call ›/).click();
  const calls = dialog(page, "Line calls");
  await expect(calls.locator(".call-card-name")).toHaveText(LINE_CALLS);
  expect(new Set(await pictures(page)).size).toBe(LINE_CALLS.length);
  await calls.screenshot({ path: testInfo.outputPath("line-calls.png") });

  await page.keyboard.press("Escape");
  await expect(calls).toBeHidden();
  await expect(row(page, /Line call ›/)).toContainText("No line call yet");
});

test("keeps the Concept and Line call rows off until there is somebody to call", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  for (const name of [/Concept ›/, /Line call ›/]) {
    await expect(row(page, name)).toBeDisabled();
    await expect(row(page, name)).toHaveAttribute(
      "title",
      /^Add a formation first/,
    );
  }
  await page
    .getByRole("complementary", { name: "Play inspector" })
    .screenshot({ path: testInfo.outputPath("call-rows-blank-field.png") });
});
