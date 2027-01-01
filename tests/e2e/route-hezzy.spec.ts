import type { Page } from "@playwright/test";

import { selectPlayers } from "./defense-helpers";
import { expect, openBlankEditor, test, undoCommand } from "./fixtures";
import { openFormations } from "./next-chrome";
import {
  inspector,
  linePanel,
  manPanel,
  putDownSet,
  quickCallButton,
  storedPlay,
} from "./next-inspector";
import { openScrubber } from "./playback-dock";

/**
 * A hezzy at a break in the middle of a route (ADR 0113). Z in Gun Doubles
 * Right runs a Post, which breaks once on its way. The button shows for that
 * break and not for the route's end. A hezzy draws two bars, stops him there
 * in playback, and comes off when it is pressed again. Picking a break leaves
 * it where it stands. The first
 * test ends on a picture.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const hezzy = (page: Page) =>
  linePanel(page).getByRole("button", {
    name: "Hezzy at this break",
    exact: true,
  });

async function pressBreak(page: Page, node: number): Promise<void> {
  const box = (await page
    .locator(`[data-node-handle="${node}"]`)
    .boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function postOnZ(page: Page) {
  await openBlankEditor(page);
  const formations = await openFormations(page);
  await formations.getByText("Gun Doubles Right", { exact: true }).click();
  await expect(formations).toBeHidden();
  await putDownSet(page);
  const z = (await page
    .locator('[aria-label="Z offense player"]')
    .getAttribute("data-scene-player"))!;
  await selectPlayers(page, [z]);
  await expect(manPanel(page)).toBeVisible();
  await quickCallButton(page, "Quick routes", "Post").click();
  const routeOf = async () =>
    (await storedPlay(page)).paths.find(
      ({ kind, playerId }) => kind === "route" && playerId === z,
    );
  await expect.poll(async () => (await routeOf())?.points.length).toBe(3);
  const route = (await routeOf())!;
  await inspector(page)
    .getByRole("button", { name: /^Edit Post/ })
    .click();
  await expect(linePanel(page)).toBeVisible();
  return { route, points: async () => (await routeOf())!.points };
}

test("a hezzy marks a break and comes off again", async ({
  page,
}, testInfo) => {
  const { route, points } = await postOnZ(page);
  const before = await points();

  // Neither the whole route nor its end has a move to give.
  await expect(hezzy(page)).toHaveCount(0);
  await pressBreak(page, 2);
  await expect(hezzy(page)).toHaveCount(0);

  await pressBreak(page, 1);
  await expect(hezzy(page)).toHaveAttribute("aria-pressed", "false");
  await hezzy(page).click();
  await expect(hezzy(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(`[data-scene-tick^="${route.id}-"]`)).toHaveCount(
    2,
  );
  await expect
    .poll(async () => (await points())[1])
    .toMatchObject({
      hezzy: true,
    });
  await page.screenshot({ path: testInfo.outputPath("hezzy.png") });

  // It is all that changed: a click to pick a break does not move it.
  expect(await points()).toEqual([
    before[0],
    { ...before[1], hezzy: true },
    before[2],
  ]);

  // Pressed again it comes off, and Undo puts it back.
  await hezzy(page).click();
  await expect.poll(points).toEqual(before);
  await undoCommand(page).expectTitle("Undo Remove hezzy");
  await undoCommand(page).click();
  await expect.poll(async () => (await points())[1]?.hezzy).toBe(true);
});

test("playback stops him at the hezzy and then sends him on", async ({
  page,
}) => {
  await postOnZ(page);
  await pressBreak(page, 1);
  await hezzy(page).click();
  await expect(hezzy(page)).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Escape");
  const slider = await openScrubber(page);
  await slider.focus();
  await page.keyboard.press("Home");
  const spots: string[] = [];
  for (let atMs = 0; atMs <= 2400; atMs += 100) {
    await expect(slider).toHaveAttribute("aria-valuenow", String(atMs));
    spots.push(
      (await page
        .locator('[aria-label="Z offense player"]')
        .getAttribute("transform"))!,
    );
    await page.keyboard.press("ArrowRight");
  }
  const stops = spots.flatMap((spot, index) =>
    index > 0 && spot === spots[index - 1] ? [index] : [],
  );
  // 400 ms is at least three steps of the scrubber on one spot, mid route.
  const firstRun = stops.filter((at, index) => at === stops[0]! + index);
  expect(firstRun.length).toBeGreaterThanOrEqual(3);
  expect(new Set(spots.slice(firstRun.at(-1)! + 1)).size).toBeGreaterThan(3);
});
