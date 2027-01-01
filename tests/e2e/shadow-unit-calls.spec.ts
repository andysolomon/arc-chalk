import { type Page } from "@playwright/test";

import { addDefense } from "./defense-helpers";
import { expect, openSeededEditor, test, undoCommand } from "./fixtures";
import { inspector, storedPlay, unitCallRow } from "./next-inspector";

/**
 * An offensive Play's shadow defense is given its unit calls without leaving
 * the Play (ADR 0116): the Coverage, Front and Linebackers rows stand under
 * the offense's men while the shadow is on the field. The panel, each list of
 * calls and the field with all three on are the run's artifacts.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const shadowCalls = (page: Page) =>
  inspector(page).getByRole("group", { name: "Shadow defense", exact: true });

/** The offense as the Play stores it: its men and every line they run. */
const offenseOf = async (page: Page) => {
  const { paths, players } = await storedPlay(page);
  const men = players.filter(({ unit }) => unit === "offense");
  const ids = new Set(men.map(({ id }) => id));
  return { men, lines: paths.filter(({ playerId }) => ids.has(playerId)) };
};

const CALLS = [
  { row: "coverage", title: "Coverages", call: "Cover 2" },
  { row: "front", title: "Front calls", call: "Slant left" },
  { row: "linebackers", title: "Linebacker calls", call: "Mike" },
] as const;

test("calls the coverage, the front and the linebackers of a shadow defense", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await page.keyboard.press("Escape");
  await expect(unitCallRow(page, "concept")).toBeVisible();
  await expect(shadowCalls(page)).toHaveCount(0);
  const offense = await offenseOf(page);

  await addDefense(page);
  await page.keyboard.press("Escape");
  await expect(shadowCalls(page)).toBeInViewport({ ratio: 1 });
  await expect(unitCallRow(page, "coverage")).toContainText("Cover 3");
  await inspector(page).screenshot({ path: testInfo.outputPath("panel.png") });

  for (const { call, row, title } of CALLS) {
    await unitCallRow(page, row).click();
    const list = page.getByRole("dialog", { name: title });
    // The defense is what the cards are about, so it is not drawn faint.
    const pictures = await list
      .locator(".call-card img")
      .evaluateAll((images) =>
        images.map((image) =>
          decodeURIComponent((image as HTMLImageElement).src),
        ),
      );
    for (const picture of pictures) {
      const faint = /<g opacity="[^"]+">(.*?)<\/g>/.exec(picture)?.[1] ?? "";
      const men = picture.match(/data-man=""/g)?.length ?? 0;
      const faintMen = faint.match(/data-man=""/g)?.length ?? 0;
      expect(men - faintMen).toBeGreaterThan(0);
    }
    await list.screenshot({ path: testInfo.outputPath(`${row}-calls.png`) });
    await list.getByRole("button", { name: call, exact: true }).click();
    await expect(list).toBeHidden();
    await expect(unitCallRow(page, row)).toContainText(call);
  }
  await expect
    .poll(async () => (await storedPlay(page)).unitCalls)
    .toEqual({ coverage: "cover2", front: "slantleft", linebackers: "mike" });
  await expect(page.locator("[data-defense-status]")).toContainText("COVER 2");

  // The Play is still the offense's, with every route where it was.
  expect((await storedPlay(page)).unit).toBe("offense");
  expect(await offenseOf(page)).toEqual(offense);
  await expect(unitCallRow(page, "concept")).toBeEnabled();
  await page
    .locator(".field-wrap")
    .screenshot({ path: testInfo.outputPath("field.png") });

  // One press takes a call off, and one undo puts it back.
  await unitCallRow(page, "linebackers").click();
  await page.getByRole("button", { name: /^Mike\s*Take off$/ }).click();
  await expect(unitCallRow(page, "linebackers")).toContainText("None yet");
  await undoCommand(page).click();
  await expect(unitCallRow(page, "linebackers")).toContainText("Mike");

  // A hidden shadow cannot be called, so a call never lands unseen.
  await page.keyboard.press("h");
  await expect(shadowCalls(page)).toHaveCount(0);
  await page.keyboard.press("h");
  await expect(unitCallRow(page, "coverage")).toContainText("Cover 2");
});
