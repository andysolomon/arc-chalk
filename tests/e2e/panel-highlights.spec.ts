import type { PlayDocument } from "@chalk/domain";
import type { Locator, Page } from "@playwright/test";

import { selectPlayers } from "./defense-helpers";
import { expect, openSeededEditor, startNewPlay, test } from "./fixtures";
import {
  hisAssignments,
  inspector,
  linePanel,
  openFold,
  pressUndo,
  quickCallButton,
  storedPlay,
  unitCallRow,
} from "./next-inspector";

/**
 * What a panel lights is what is on the field now: the job a defender has,
 * the call a line still is, and the name a group still answers to. Each test
 * changes the thing one way and then another, and leaves a picture of the
 * panel beside the field.
 */
test.use({ viewport: { width: 1440, height: 960 } });

/** The calls lit on the picked defender's map, by name. */
const litCalls = (page: Page): Promise<string[]> =>
  inspector(page)
    .getByRole("group", { name: "Quick assignments", exact: true })
    .getByRole("button", { pressed: true })
    .evaluateAll((calls) =>
      calls.map((call) => call.getAttribute("aria-label") ?? ""),
    );

/** The tags the field draws under men in a group, such as "TRIPS #1". */
const groupTags = (page: Page): Locator =>
  page
    .locator("[data-scene-player] text")
    .filter({ hasText: /^(TRIPS #\d|DOUBLE TEAM|COVER 2 MAN)$/ });

const groupAction = (page: Page, name: string): Locator =>
  inspector(page)
    .getByRole("region", { name: "Combination actions" })
    .getByRole("button", { name, exact: true });

const toolbar = (page: Page): Locator =>
  page.getByRole("toolbar", { name: "Selected player actions" });

async function putOnFourThree(page: Page): Promise<PlayDocument> {
  await openSeededEditor(page);
  await startNewPlay(page, "defensive");
  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses" });
  await browser
    .getByRole("textbox", { name: "Search defenses" })
    .fill("4-3 Cover 3");
  await browser.getByText("4-3 Cover 3", { exact: true }).click();
  await expect(browser).toBeHidden();
  await expect(
    page.locator('[data-scene-player][aria-label$="defense player"]'),
  ).toHaveCount(11);
  return storedPlay(page);
}

const defenders = (play: PlayDocument, letter: string): readonly string[] =>
  play.players
    .filter(({ unit, label }) => unit === "defense" && label === letter)
    .map(({ id }) => id);

/** Puts a call on the whole unit from its row, with nobody picked. */
async function callUnit(
  page: Page,
  row: "coverage" | "line",
  call: RegExp,
): Promise<void> {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await unitCallRow(page, row).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: call })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("lights the call a defender has on his map, and nothing while he has none", async ({
  page,
}, testInfo) => {
  const play = await putOnFourThree(page);
  const [end] = defenders(play, "E");
  const [mike] = defenders(play, "M");
  const [corner] = defenders(play, "C");

  await selectPlayers(page, [end!]);
  await expect(
    quickCallButton(page, "Quick assignments", "Rush"),
  ).toBeVisible();
  expect(await litCalls(page)).toEqual([]);

  // Each call he is given takes the light from the one before it.
  for (const call of ["Rush", "Slant in", "Contain"]) {
    await quickCallButton(page, "Quick assignments", call).click();
    await expect.poll(() => litCalls(page)).toEqual([call]);
  }
  await page.screenshot({ path: testInfo.outputPath("end-in-contain.png") });

  // With a drop in hand there is no call to pick until it is put down.
  await page.keyboard.press("z");
  await expect(
    quickCallButton(page, "Quick assignments", "Contain"),
  ).toHaveCount(0);
  await selectPlayers(page, [end!]);
  await expect.poll(() => litCalls(page)).toEqual(["Contain"]);

  await selectPlayers(page, [mike!]);
  await quickCallButton(page, "Quick assignments", "Hook").click();
  await expect.poll(() => litCalls(page)).toEqual(["Hook"]);

  await selectPlayers(page, [corner!]);
  await quickCallButton(page, "Quick assignments", "Man").click();
  await expect.poll(() => litCalls(page)).toEqual(["Man"]);

  // His line's panel is named "C · Man", and its kind is said the same way.
  const his = await hisAssignments(page);
  await his.getByRole("button", { name: "Edit Man" }).click();
  await expect(linePanel(page)).toHaveAccessibleName("C · Man panel");
  await openFold(linePanel(page), "Line");
  await expect(
    linePanel(page)
      .getByRole("radiogroup", { name: "Kind of line" })
      .getByRole("radio", { checked: true }),
  ).toHaveAccessibleName("Man");
  await page.screenshot({ path: testInfo.outputPath("corner-in-man.png") });
});

test("a drop turned into a blitz is no longer lit or listed as the drop", async ({
  page,
}, testInfo) => {
  const play = await putOnFourThree(page);
  const [mike] = defenders(play, "M");
  const his = async () =>
    (await storedPlay(page)).paths
      .filter(({ playerId }) => playerId === mike)
      .map(({ kind, preset, unitCall }) => ({ kind, preset, unitCall }));

  await callUnit(page, "coverage", /^Cover 3/);
  await selectPlayers(page, [mike!]);
  const hook = quickCallButton(page, "Quick assignments", "Hook");
  await expect(hook).toHaveAttribute("aria-pressed", "true");

  await (
    await hisAssignments(page)
  )
    .getByRole("button", { name: /^Edit / })
    .click();
  await openFold(linePanel(page), "Line");
  await linePanel(page)
    .getByRole("radiogroup", { name: "Kind of line" })
    .getByText("Blitz", { exact: true })
    .click();
  await expect(linePanel(page)).toHaveAccessibleName("M · Blitz panel");

  await selectPlayers(page, [mike!]);
  await expect(hook).toHaveAttribute("aria-pressed", "false");
  expect(await litCalls(page)).toEqual([]);
  await expect(
    (await hisAssignments(page)).getByRole("button", { name: /^Edit / }),
  ).toHaveText("Blitz");
  await page.screenshot({ path: testInfo.outputPath("mike-blitzing.png") });

  // It is his own call now, so another coverage goes around it.
  await callUnit(page, "coverage", /^Cover 2(?! Man)/);
  await expect
    .poll(his)
    .toEqual([{ kind: "blitz", preset: undefined, unitCall: undefined }]);

  // Hook gives him the drop. While it was still lit, this took his line off.
  await selectPlayers(page, [mike!]);
  await hook.click();
  await expect.poll(() => litCalls(page)).toEqual(["Hook"]);
  await expect
    .poll(his)
    .toEqual([{ kind: "zone", preset: "hook", unitCall: undefined }]);
});

test("a back's route turned into the ball's flight is no longer his route", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await selectPlayers(page, ["f"]);
  const wheel = quickCallButton(page, "Quick routes", "Wheel");
  await wheel.click();
  await expect(wheel).toHaveAttribute("aria-pressed", "true");
  await inspector(page)
    .getByRole("button", { name: /^Edit Wheel/ })
    .click();
  await expect(linePanel(page)).toHaveAccessibleName("F · Wheel panel");
  await openFold(linePanel(page), "Line");
  await linePanel(page)
    .getByRole("radiogroup", { name: "Kind of line" })
    .getByText("Ball", { exact: true })
    .click();
  await expect(linePanel(page)).toHaveAccessibleName("F · Ball panel");
  await page.screenshot({ path: testInfo.outputPath("ball-flight.png") });

  await selectPlayers(page, ["f"]);
  await expect(wheel).toHaveAttribute("aria-pressed", "false");
});

test("trips are named for the side they stand on, and not at all once a set splits them", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await selectPlayers(page, ["x", "y", "z"]);
  await groupAction(page, "Trips left").click();
  await expect(groupAction(page, "Trips left")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(groupTags(page)).toHaveCount(3);

  await inspector(page)
    .getByRole("button", { name: "Mirror selection", exact: true })
    .click();
  await expect(groupAction(page, "Trips right")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(groupAction(page, "Trips left")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(toolbar(page).locator(".selection-toolbar-heading")).toHaveText(
    "Trips right",
  );
  // The order is turned round where they stand, not back on the left.
  await toolbar(page).getByRole("button", { name: "Reverse order" }).click();
  await expect
    .poll(async () =>
      (await storedPlay(page)).players
        .filter(({ id }) => ["x", "y", "z"].includes(id))
        .every(({ position }) => position.lateralYards > 0),
    )
    .toBe(true);
  await page.screenshot({ path: testInfo.outputPath("trips-mirrored.png") });

  // Gun Trips Right puts X back on the left, away from Y and Z.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Shift+f");
  const browser = page.getByRole("dialog", { name: "Formations" });
  await browser.getByText("Gun Trips Right", { exact: true }).click();
  await expect(browser).toBeHidden();
  await expect(groupTags(page)).toHaveCount(0);
  await selectPlayers(page, ["x"]);
  for (const side of ["Trips left", "Trips right"]) {
    await expect(groupAction(page, side)).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  }
  await page.screenshot({ path: testInfo.outputPath("trips-split.png") });

  await pressUndo(page);
  await expect(groupTags(page)).toHaveCount(3);
});

test("a scheme is named only for the men still playing it", async ({
  page,
}, testInfo) => {
  const play = await putOnFourThree(page);
  const corners = defenders(play, "C");
  const [safety] = defenders(play, "F");
  const scheme = inspector(page).getByRole("button", { name: /Scheme/ });

  await selectPlayers(page, corners);
  await toolbar(page)
    .getByRole("combobox", { name: "Selected defensive scheme" })
    .selectOption({ label: "Cover 2 Man" });
  await expect(scheme).toContainText("Cover 2 Man");
  await expect(groupTags(page)).toHaveCount(2);

  // The free safety is not in it, so the three of them share no scheme.
  await selectPlayers(page, [corners[0]!, safety!]);
  await expect(scheme).toContainText("Choose coverage…");
  await page.screenshot({ path: testInfo.outputPath("scheme-not-shared.png") });

  // Cover 3 gives both corners a deep third.
  await callUnit(page, "coverage", /^Cover 3/);
  await expect(groupTags(page)).toHaveCount(0);
  await selectPlayers(page, corners);
  await expect(scheme).toContainText("Choose coverage…");
  await page.screenshot({ path: testInfo.outputPath("scheme-replaced.png") });
});

test("two linemen given another block are not still tagged as a double team", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await selectPlayers(page, ["ol0", "ol1"]);
  await groupAction(page, "Double team").click();
  await expect(groupTags(page)).toHaveText(["DOUBLE TEAM", "DOUBLE TEAM"]);
  await callUnit(page, "line", /^Pass set/);
  await expect(groupTags(page)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("pass-set.png") });
});
