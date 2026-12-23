import type { PlayDocument } from "@chalk/domain";
import type { Page } from "@playwright/test";

import { addDefense, openDefense, selectPlayers } from "./defense-helpers";
import { expect, test } from "./fixtures";
import {
  inspector,
  newPlayInBrowser,
  openFold,
  pressUndo,
  storedPlay,
} from "./next-inspector";

/**
 * Defensive adjustments are made in the panel beside the field (ADR 0092),
 * for the whole defense with nobody picked and for the defenders picked
 * otherwise. The field with the adjustments on it is each run's artifact.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const defenders = (play: PlayDocument, ...letters: string[]) =>
  play.players.filter(
    (man) => man.unit === "defense" && letters.includes(man.label),
  );
const across = (play: PlayDocument, ...letters: string[]) =>
  defenders(play, ...letters).map((man) => man.position.lateralYards);
const depths = (play: PlayDocument, ...letters: string[]) =>
  defenders(play, ...letters).map((man) => man.position.depthYards);
/** Where each of these men's lines finishes, and the call that drew it. */
const jobs = (play: PlayDocument, ...letters: string[]) => {
  const ids = defenders(play, ...letters).map(({ id }) => id);
  return play.paths
    .filter(({ playerId }) => ids.includes(playerId))
    .map(({ id, preset, points }) => ({ id, preset, end: points.at(-1) }));
};

async function pickCall(page: Page, row: string, title: string, call: string) {
  await inspector(page).locator(`[data-unit-call="${row}"]`).click();
  const list = page.getByRole("dialog", { name: title });
  await list.getByRole("button", { name: call, exact: true }).click();
  await expect(list).toBeHidden();
}

test("the front shifts and the backers show blitz beside the field, and every call stays on", async ({
  page,
}, info) => {
  await page.goto("/");
  const defenses = await newPlayInBrowser(page, "defensive");
  const assignments = defenses.getByRole("button", {
    name: "With assignments",
  });
  if ((await assignments.getAttribute("aria-pressed")) !== "true")
    await assignments.click();
  await defenses.getByText("4-3 Cover 3", { exact: true }).click();
  await expect(defenses).toBeHidden();
  await page.keyboard.press("Escape");
  await pickCall(page, "front", "Front calls", "Slant left");
  await expect
    .poll(async () => (await storedPlay(page)).unitCalls?.front)
    .toBe("slantleft");
  const before = await storedPlay(page);

  const row = await openDefense(page);
  await row.getByRole("button", { name: "Shift left", exact: true }).click();
  await expect
    .poll(async () => across(await storedPlay(page), "E", "T"))
    .toEqual(across(before, "E", "T").map((yards) => yards - 1.5));
  const shifted = await storedPlay(page);
  expect(shifted.unitCalls).toEqual(before.unitCalls);
  expect(jobs(shifted, "E", "T")).toEqual(jobs(before, "E", "T"));
  expect(across(shifted, "W", "M", "S", "C", "F", "$")).toEqual(
    across(before, "W", "M", "S", "C", "F", "$"),
  );

  // Showing blitz walks the backers up and leaves them their drops.
  const show = row.getByRole("button", { name: "Show blitz", exact: true });
  await show.click();
  await expect(show).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(async () => depths(await storedPlay(page), "W", "M", "S"))
    .toEqual([1.5, 1.5, 1.5]);
  expect(jobs(await storedPlay(page), "W", "M", "S")).toEqual(
    jobs(before, "W", "M", "S"),
  );
  await expect(
    inspector(page).locator('[data-unit-call="front"]'),
  ).toContainText("Slant left");
  await expect(page.locator(".toast")).toBeHidden({ timeout: 10_000 });
  await page.screenshot({ path: info.outputPath("defensive-adjustments.png") });

  await show.click();
  await expect(show).toHaveAttribute("aria-pressed", "false");
  await expect
    .poll(async () => depths(await storedPlay(page), "W", "M", "S"))
    .toEqual(depths(before, "W", "M", "S"));

  // Two men picked: the same row changes them and nobody else.
  const [left, right] = defenders(before, "T");
  await selectPlayers(page, [left!.id, right!.id]);
  await expect(row).toContainText("Changes the 2 defenders picked.");
  await expect(row.getByRole("group", { name: "Corners" })).toHaveCount(0);
  await row.getByRole("button", { name: "Widen", exact: true }).click();
  await expect
    .poll(async () => across(await storedPlay(page), "T"))
    .not.toEqual(across(shifted, "T"));
  expect(across(await storedPlay(page), "E")).toEqual(across(shifted, "E"));
});

test("press and back off move every safety, and a technique comes off when it is pressed again", async ({
  page,
}, info) => {
  await page.goto("/");
  // Its strong safety is lettered S, which is also the Sam's letter.
  await addDefense(page, "4-3 Cover 2");
  const before = await storedPlay(page);
  const row = await openDefense(page);
  const secondary = async () => {
    const play = await storedPlay(page);
    return {
      corners: depths(play, "C"),
      safeties: play.players
        .filter((man) => man.unit === "defense" && man.position.depthYards >= 9)
        .map((man) => man.position.depthYards),
    };
  };
  await row.getByRole("button", { name: "Press", exact: true }).click();
  await expect.poll(secondary).toEqual({ corners: [1, 1], safeties: [10, 10] });
  await row.getByRole("button", { name: "Back off", exact: true }).click();
  await expect.poll(secondary).toEqual({ corners: [7, 7], safeties: [16, 16] });
  await expect(
    row.getByRole("spinbutton", { name: "Safeties depth" }),
  ).toHaveValue("16.0");

  const depth = row.getByRole("spinbutton", { name: "Corners depth" });
  await depth.fill("4");
  await depth.press("Enter");
  const width = row.getByRole("spinbutton", { name: "Corners width" });
  await width.fill("18");
  await width.press("Enter");
  await expect
    .poll(async () => {
      const play = await storedPlay(page);
      return [depths(play, "C"), across(play, "C").map(Math.abs)];
    })
    .toEqual([
      [4, 4],
      [18, 18],
    ]);

  const spaced = await storedPlay(page);
  const under = row.getByRole("radio", { name: "Under", exact: true });
  await under.click();
  await expect(under).toBeChecked();
  await expect
    .poll(async () =>
      (await storedPlay(page)).paths.some(
        (path) => path.coverageAdjustment?.depthYards === -3,
      ),
    )
    .toBe(true);
  await expect(page.locator(".toast")).toBeHidden({ timeout: 10_000 });
  await page.screenshot({ path: info.outputPath("zones-shaded-under.png") });
  await under.click();
  await expect(under).not.toBeChecked();
  await expect
    .poll(async () => (await storedPlay(page)).paths)
    .toEqual(spaced.paths);

  // Each was one undo: the shade on and off, the width, the depth, two moves.
  for (let step = 0; step < 6; step += 1) await pressUndo(page);
  await expect
    .poll(async () => (await storedPlay(page)).players)
    .toEqual(before.players);
});

test("a defender's reads and plaster are set in his panel, and survive a reload and a new coverage", async ({
  page,
}, info) => {
  await page.goto("/");
  await addDefense(page);
  const called = await storedPlay(page);
  const corners = defenders(called, "C");
  const corner = corners[0]!;
  const onField = page.locator(`[data-scene-player="${corner.id}"]`);
  const panel = inspector(page);
  await selectPlayers(page, [corner.id]);
  // One man has no whole-defense row. He has a technique and reads.
  await expect(
    panel.getByRole("button", { name: "Defensive adjustments" }),
  ).toHaveCount(0);
  await openFold(panel, "Reads");
  const choose = (name: string) =>
    panel.getByRole("combobox", { name, exact: true });
  await choose("Offense read key").selectOption("rpo");
  // Whom he watches is asked once he has a read, and starts at the QB.
  await expect(choose("Offensive player to watch")).toHaveCount(0);
  await choose("Defensive read").selectOption("pass");
  await expect(choose("Offensive player to watch")).toHaveValue("q");
  await choose("Plaster receiver").selectOption("z");
  await expect(onField).toContainText("O KEY: RPO READ");
  await expect(onField).toContainText("D READ: PASS KEY");
  await expect(onField).toContainText("PLASTER");
  await expect
    .poll(
      async () =>
        (await storedPlay(page)).paths.filter(
          ({ playerId }) => playerId === corner.id,
        ).length,
    )
    .toBe(2);
  const coached = await storedPlay(page);
  const scramble = (play: PlayDocument) =>
    play.paths.filter(({ trigger }) => trigger === "scramble");
  // A plaster is for the scramble. Until then every man has the job he had.
  expect(coached.paths.filter(({ trigger }) => trigger !== "scramble")).toEqual(
    called.paths,
  );
  expect(scramble(coached)[0]!.points.at(-1)).toEqual(
    coached.paths
      .find(({ playerId, kind }) => playerId === "z" && kind === "route")!
      .points.at(-1),
  );
  await page.screenshot({ path: info.outputPath("reads-and-plaster.png") });

  await page.reload();
  await expect(onField).toContainText("PLASTER");
  await selectPlayers(page, [corner.id]);
  await openFold(panel, "Reads");
  await expect(choose("Offense read key")).toHaveValue("rpo");
  await expect(choose("Defensive read")).toHaveValue("pass");
  await expect(choose("Offensive player to watch")).toHaveValue("q");
  await expect(choose("Plaster receiver")).toHaveValue("z");

  // A new coverage for the corners redraws their drops, not the plaster, and
  // a technique they already play carries onto the new zones.
  await selectPlayers(
    page,
    corners.map(({ id }) => id),
  );
  const over = (await openDefense(page)).getByRole("radio", {
    name: "Over",
    exact: true,
  });
  await over.click();
  await expect(over).toBeChecked();
  await page
    .getByRole("combobox", { name: "Selected defensive scheme" })
    .selectOption("cover4");
  await expect
    .poll(async () => {
      const play = await storedPlay(page);
      return {
        drops: play.paths
          .filter(
            ({ playerId, trigger }) =>
              corners.some(({ id }) => id === playerId) &&
              trigger !== "scramble",
          )
          .map(({ coverageAdjustment }) => coverageAdjustment?.depthYards),
        plasters: scramble(play).length,
      };
    })
    .toEqual({ drops: [3, 3], plasters: 1 });

  // With Z's route deleted the plaster follows his stance, and Undo brings
  // both back.
  await page.keyboard.press("Escape");
  const receiver = page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: "Z offense player", exact: true });
  await receiver.focus();
  await page.keyboard.press("Enter");
  await expect(receiver).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Delete selection — ⌫", exact: true })
    .click();
  await expect
    .poll(async () => scramble(await storedPlay(page))[0]?.points.at(-1))
    .toEqual(coached.players.find(({ id }) => id === "z")!.position);
  await pressUndo(page);
  await expect
    .poll(async () => scramble(await storedPlay(page))[0]?.points.at(-1))
    .toEqual(scramble(coached)[0]!.points.at(-1));
});

test("Tips searches and applies a complete defensive setup as one undoable edit", async ({
  page,
}, info) => {
  await page.goto("/");
  await addDefense(page);
  const before = await storedPlay(page);
  await (
    await openDefense(page)
  )
    .getByRole("button", { name: "Defensive tips", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Defensive tips", exact: true }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("Quick flats");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Apply setup", exact: true }).click();
  // Back in the editor, where the row says what the tip turned on.
  await expect(page.getByRole("img", { name: /football play$/ })).toBeVisible();
  const row = await openDefense(page);
  await expect(
    row.getByRole("radio", { name: "Under", exact: true }),
  ).toBeChecked();
  await expect(
    row.getByRole("button", { name: "Aggressive", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(
      async () =>
        (await storedPlay(page)).players.filter(
          (man) =>
            man.defensiveTechnique?.aggressive &&
            man.defensiveTechnique.depthShade === "underneath",
        ).length,
    )
    .toBe(7);
  await pressUndo(page);
  await expect
    .poll(async () => {
      const { players, paths } = await storedPlay(page);
      return { players, paths };
    })
    .toEqual({ players: before.players, paths: before.paths });
  await row
    .getByRole("button", { name: "Defensive tips", exact: true })
    .click();
  await page.screenshot({ path: info.outputPath("defensive-tips.png") });
});
