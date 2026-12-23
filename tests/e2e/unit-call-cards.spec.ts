import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { newPlayInBrowser } from "./next-inspector";

/**
 * The defense's unit calls as pictures (ADR 0075). The Coverage, Front and
 * Linebackers rows each open their own calls, drawn on the men on the field
 * over the offense's shadow, with no search, filter, Recent list or stars.
 * The call that is on is marked, and pressing it takes it off. A picture of
 * each list, on 4-3 Cover 3 against Gun Doubles Right at a fixed size, is the
 * artifact.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const LISTS = [
  {
    row: "coverage",
    title: "Coverages",
    calls: [
      "Cover 0",
      "Cover 1",
      "Cover 2",
      "Tampa 2",
      "Cover 2 Man",
      "Cover 3",
      "Cover 4",
      "Cover 6",
    ],
  },
  {
    row: "front",
    title: "Front calls",
    calls: ["Rush", "Contain", "Pinch", "Slant left", "Slant right", "Twist"],
  },
  {
    row: "linebackers",
    title: "Linebacker calls",
    calls: ["Base", "Mike", "Will", "Sam", "Fire", "Spy"],
  },
] as const;

const unitRow = (page: Page, row: string) =>
  page
    .getByRole("complementary", { name: "Play inspector" })
    .locator(`.play-call [data-unit-call="${row}"]`);

/** The drawing on each card, as the SVG text it was given. */
const pictures = (page: Page) =>
  page
    .locator(".call-card img")
    .evaluateAll((images) =>
      images.map((image) =>
        decodeURIComponent((image as HTMLImageElement).src),
      ),
    );

test("shows each unit's calls alone, drawn differently, and marks the one that is on", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const defenses = await newPlayInBrowser(page, "defensive");
  await defenses.getByText("4-3 Cover 3", { exact: true }).click();
  await expect(defenses).toBeHidden();
  await page.keyboard.press("Control+Shift+f");
  const formations = page.getByRole("dialog", { name: "Formations" });
  await formations.getByText("Gun Doubles Right", { exact: true }).click();
  await expect(formations).toBeHidden();
  await expect(page.locator("[data-scene-player]")).toHaveCount(22);
  await page.keyboard.press("Escape");

  for (const { calls, row, title } of LISTS) {
    await unitRow(page, row).click();
    const list = page.getByRole("dialog", { name: title });
    await expect(list.locator(".call-card-name")).toHaveText([...calls]);
    await expect(list.getByRole("textbox")).toHaveCount(0);
    // The cards and Close: nothing to filter, star or sort with.
    await expect(list.getByRole("button")).toHaveCount(calls.length + 1);
    const before = await pictures(page);
    expect(new Set(before).size).toBe(calls.length);

    // The second call goes on, whatever was on before it.
    await list.getByRole("button", { name: calls[1], exact: true }).click();
    await expect(list).toBeHidden();
    await expect(unitRow(page, row)).toContainText(calls[1]);

    // It is marked and drawn as it was, and pressing it takes it off.
    await unitRow(page, row).click();
    const on = list.locator('[aria-pressed="true"]');
    await expect(on).toHaveCount(1);
    await expect(on).toHaveText(`${calls[1]}Take off`);
    expect(await pictures(page)).toEqual(before);
    await list.screenshot({ path: testInfo.outputPath(`${row}-calls.png`) });
    await on.click();
    await expect(list).toBeHidden();
    await expect(unitRow(page, row)).toContainText(/No .* yet/);
  }
});
