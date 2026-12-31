import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addDefense } from "./defense-helpers";
import { storedPlay } from "./next-inspector";
import {
  expectSheetHeight,
  manOnGlass,
  phoneSheet,
  sheetSettled,
  closeSheet,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

/**
 * The selection's bar over the field is for a group (ADR 0052): two men or
 * more. One man picked, offense or defense, has his own sheet, and a lone
 * defender's technique and reads are in it. With two or more defenders picked
 * the bar's Adjust defense opens the sheet on their adjustments (ADR 0092).
 * A shift puts the sheet down, so the field shows it (ADR 0110). That is the
 * run's artifact.
 */
test.use({ viewport: { width: 390, height: 844 } });

const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Selected player actions" });

test("one defender picked has no bar over the field, and two boxed in are adjusted from it", async ({
  page,
}, info) => {
  await page.goto("/");
  // No jobs drawn, so a box around men holds men and no lines.
  await addDefense(page, "4-3 Cover 3", false);
  const play = await storedPlay(page);
  const free = play.players.find(
    (man) => man.unit === "defense" && man.label === "F",
  )!;
  expect(free).toBeDefined();

  await toastGone(page);
  await tapManOnPhone(page, free.id);
  await expect(bar(page)).toHaveCount(0);
  await tapManOnPhone(page, "q");
  await expect(bar(page)).toHaveCount(0);
  await tapManOnPhone(page, free.id);
  await sheetToRows(page);
  for (const name of ["Technique", "Reads"])
    await expect(
      phoneSheet(page).getByRole("button", { name, exact: true }),
    ).toBeVisible();
  await closeSheet(page);
  await sheetSettled(page);

  // A box around the End and the Tackle on the left.
  const front = play.players
    .filter((man) => man.unit === "defense" && ["E", "T"].includes(man.label))
    .sort((a, b) => a.position.lateralYards - b.position.lateralYards);
  const pair = front.slice(0, 2);
  const spots = await Promise.all(pair.map(({ id }) => manOnGlass(page, id)));
  const xs = spots.map(({ x }) => x);
  const y = spots[0]!.y;
  // It starts on open grass, clear of the End's touch target.
  await page.mouse.move(Math.min(...xs) - 26, y - 12);
  await page.mouse.down();
  await page.mouse.move(Math.max(...xs) + 6, y + 4, { steps: 6 });
  await page.mouse.up();
  await expect(bar(page)).toContainText("2 players selected");
  await bar(page)
    .getByRole("button", { name: "Adjust defense", exact: true })
    .tap();
  await expectSheetHeight(page, "all");
  await sheetSettled(page);
  const row = phoneSheet(page).getByRole("group", {
    name: "Defensive adjustments",
    exact: true,
  });
  await expect(row).toContainText("Changes the 2 defenders picked.");
  await row.getByRole("button", { name: "Shift left", exact: true }).tap();
  await expectSheetHeight(page, "closed");
  // The two of them move, and the other side of the line stays.
  await expect
    .poll(async () => {
      const { players } = await storedPlay(page);
      return front.map(
        ({ id }) => players.find((man) => man.id === id)!.position.lateralYards,
      );
    })
    .toEqual(
      front.map(
        (man, index) => man.position.lateralYards - (index < 2 ? 1.5 : 0),
      ),
    );
  await sheetSettled(page);
  await page.screenshot({ path: info.outputPath("phone-front-shifted.png") });
});
