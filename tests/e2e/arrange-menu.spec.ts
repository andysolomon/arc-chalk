import type { PlayDocument } from "@chalk/domain";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { inspector, storedPlay as savedPlay } from "./next-inspector";

/**
 * The Arrange moves on the selected men (ADR 0073) never leave a formation
 * the rules forbid. The Selection panel keeps them in its "Line up" strip
 * (board 06), always shown while men are picked. Lining X, Y, Z and F up at
 * the depth between them would put six backs behind the line, so Align
 * depth is greyed and its name says why; lining up all eleven would stand
 * the quarterback on the centre, and spacing all eleven evenly would
 * scatter the line between X and Z, so the line keeps its splits and is
 * spaced only on its own. Spacing X, Y and Z evenly is legal and moves only
 * Y. The strip on the whole-team pick is the run's artifact.
 */
test.use({ viewport: { width: 1440, height: 960 } });

async function selectPlayers(page: Page, ids: readonly string[]) {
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

const toolbar = (page: Page) =>
  inspector(page).getByRole("region", { name: "Selection panel" });

/** The Arrange moves, in the Selection panel's Line up strip. */
const arrangeMenu = (page: Page) =>
  toolbar(page).getByRole("group", { name: "Line up" });

/** Checks the Line up strip is showing. */
async function openArrange(page: Page): Promise<void> {
  await expect(arrangeMenu(page)).toBeVisible();
}

/**
 * One move. A refused move is named by why, so it is found by its place in
 * the strip: Align depth first, Space evenly second.
 */
const move = (page: Page, name: "Align depth" | "Space evenly") =>
  arrangeMenu(page)
    .getByRole("button")
    .nth(name === "Align depth" ? 0 : 1);

/** A move greyed out, its name saying why. */
async function expectRefused(button: Locator, why: string): Promise<void> {
  await expect(button).toBeDisabled();
  await expect(button).toHaveAccessibleName(why);
}

const lateral = (play: PlayDocument, id: string) =>
  play.players.find((man) => man.id === id)!.position.lateralYards;

test("Arrange looks like a menu and only offers legal rearrangements", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.locator('[data-scene-player="z"]')).toBeVisible();

  // Every man of the offense: Align depth would put Q where C stands.
  await selectPlayers(page, [
    "ol0",
    "ol1",
    "ol2",
    "ol3",
    "ol4",
    "q",
    "x",
    "f",
    "h",
    "y",
    "z",
  ]);
  await expect(toolbar(page)).toContainText("11 players selected");
  await openArrange(page);
  const menu = arrangeMenu(page);
  const alignDepth = move(page, "Align depth");
  await expectRefused(alignDepth, "C and Q would overlap");
  // Space evenly would spread the line between X and Z: refused, with why.
  const spaceEvenly = move(page, "Space evenly");
  await expectRefused(spaceEvenly, "The line keeps its splits");
  await page.screenshot({
    path: testInfo.outputPath("arrange-menu-illegal.png"),
  });
  // Escape puts the pick down, and the panel with it.
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  // The line on its own is still spaced: RG nudged half a yard wide is
  // brought back to an even split, and nobody else moves.
  await selectPlayers(page, ["ol3"]);
  await page.keyboard.press("ArrowRight");
  const uneven = await savedPlay(page);
  await expect
    .poll(async () => lateral(await savedPlay(page), "ol3"))
    .toBeGreaterThan(lateral(uneven, "ol2") + 0.01);
  await selectPlayers(page, ["ol0", "ol1", "ol2", "ol3", "ol4"]);
  await openArrange(page);
  await expect(spaceEvenly).toBeEnabled();
  await spaceEvenly.click();
  await expect
    .poll(async () => {
      const play = await savedPlay(page);
      return lateral(play, "ol3") - lateral(play, "ol2");
    })
    .toBeCloseTo(lateral(uneven, "ol2") - lateral(uneven, "ol1"), 6);
  const spaced = await savedPlay(page);
  for (const id of ["ol0", "ol4", "q", "x", "y", "z"]) {
    expect(lateral(spaced, id), id).toBeCloseTo(lateral(uneven, id), 6);
  }

  // X, Y, Z and F at one depth leave six backs.
  await selectPlayers(page, ["x", "y", "z", "f"]);
  await openArrange(page);
  await expectRefused(alignDepth, "Needs 7 on the line");
  await expect(page.locator('[data-line-status="illegal"]')).toHaveCount(0);

  // X, Y and Z at one depth would bring X and Y off the line with Z, for
  // six backs; spaced evenly is legal: only Y moves, to the middle.
  const before = await savedPlay(page);
  await selectPlayers(page, ["x", "y", "z"]);
  await openArrange(page);
  await expectRefused(alignDepth, "Needs 7 on the line");
  await spaceEvenly.click();
  await expect
    .poll(async () => {
      const after = await savedPlay(page);
      return lateral(after, "y") - lateral(before, "y");
    })
    .not.toBe(0);
  const after = await savedPlay(page);
  expect(lateral(after, "x")).toBeCloseTo(lateral(before, "x"), 6);
  expect(lateral(after, "z")).toBeCloseTo(lateral(before, "z"), 6);
  expect(lateral(after, "y") - lateral(after, "x")).toBeCloseTo(
    lateral(after, "z") - lateral(after, "y"),
    6,
  );
  await expect(page.locator(".line-count[data-line-count]")).toHaveCount(0);
});
