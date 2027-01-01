import { type Page } from "@playwright/test";

import { expect, openBlankEditor, openSeededEditor, test } from "./fixtures";
import { jobsLeft, playPanel, unitCallRow } from "./next-inspector";

/**
 * The offense's calls as pictures. The Concept row opens the Concepts, ten
 * passes and then ten runs (ADR 0114), and the Line row the seven Line calls, each drawn on the men on the field, with
 * no search, filter, Recent list or stars. The call that is on is
 * marked, and pressing it takes it off. Pictures of both, from the starter
 * play at a fixed size, are the artifacts.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const PASSES = [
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
const RUNS = [
  "Inside Zone",
  "Outside Zone",
  "Duo",
  "Power",
  "Counter",
  "Trap",
  "Iso",
  "Toss",
  "Jet Sweep",
  "Draw",
];
const CONCEPTS = [...PASSES, ...RUNS];
const LINE_CALLS = [
  "Pass set",
  "Set left",
  "Set right",
  "Drive",
  "Reach",
  "Cut",
  "Screen",
];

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
  await unitCallRow(page, "concept").click();
  const concepts = dialog(page, "Concepts");
  await expect(concepts.locator(".call-card-name")).toHaveText(CONCEPTS);
  for (const [name, listed] of [
    ["Pass", PASSES],
    ["Run", RUNS],
  ] as const) {
    await expect(
      concepts.getByRole("region", { name }).locator(".call-card-name"),
    ).toHaveText(listed);
  }
  await expect(concepts.getByRole("textbox")).toHaveCount(0);
  // The cards and Close: nothing to filter, star or sort with.
  await expect(concepts.getByRole("button")).toHaveCount(CONCEPTS.length + 1);
  await expect(concepts.locator('[aria-pressed="true"]')).toHaveCount(0);

  const before = await pictures(page);
  expect(new Set(before).size).toBe(CONCEPTS.length);
  // The starter Play has one back, and an Iso needs two.
  const off = concepts.locator(".call-card:disabled .call-card-name");
  await expect(off).toHaveText(["Iso"]);
  await expect(concepts.locator(".call-card-why")).toHaveText(
    "Needs two backs",
  );
  for (const [index, picture] of before.entries()) {
    if (CONCEPTS[index] !== "Iso") expect(picture).toContain("<path");
  }

  await concepts.getByRole("button", { name: "Smash", exact: true }).click();
  await expect(concepts).toBeHidden();
  await expect(unitCallRow(page, "concept")).toContainText("Smash");

  // The one that is on is marked and still drawn, and only it can come off.
  await unitCallRow(page, "concept").click();
  const on = concepts.locator('[aria-pressed="true"]');
  await expect(on).toHaveCount(1);
  await expect(on).toHaveText("SmashTake off");
  expect(await pictures(page)).toEqual(before);
  await concepts.screenshot({ path: testInfo.outputPath("concepts.png") });
  await on.click();
  await expect(unitCallRow(page, "concept")).toContainText("None yet");
});

test("shows the Line calls alone behind their own row", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await unitCallRow(page, "line").click();
  const calls = dialog(page, "Line calls");
  await expect(calls.locator(".call-card-name")).toHaveText(LINE_CALLS);
  expect(new Set(await pictures(page)).size).toBe(LINE_CALLS.length);
  await calls.screenshot({ path: testInfo.outputPath("line-calls.png") });

  await page.keyboard.press("Escape");
  await expect(calls).toBeHidden();
  await expect(unitCallRow(page, "line")).toContainText("None yet");
});

test("asks for a formation in place of the calls while the field is blank", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await expect(jobsLeft(page)).toHaveText("Nobody on the field yet");
  await expect(unitCallRow(page, "concept")).toHaveCount(0);
  await expect(unitCallRow(page, "line")).toHaveCount(0);
  await page
    .getByRole("complementary", { name: "Play inspector" })
    .screenshot({ path: testInfo.outputPath("blank-field.png") });

  // Its one button opens the sets, and with men on the calls are there.
  await playPanel(page)
    .getByRole("button", { name: "Pick a formation" })
    .click();
  const formations = page.getByRole("dialog", { name: "Formations" });
  await formations.getByText("Gun Doubles Right", { exact: true }).click();
  await expect(formations).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(unitCallRow(page, "concept")).toBeEnabled();
  await expect(unitCallRow(page, "line")).toBeEnabled();
});
