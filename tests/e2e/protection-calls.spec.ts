import type { PlayDocument } from "@chalk/domain";
import type { Page } from "@playwright/test";

import { addDefense, selectPlayers } from "./defense-helpers";
import { expect, openSeededEditor, test } from "./fixtures";
import {
  inspector,
  menInPanel,
  openFold,
  pressUndo,
  quickCallButton,
  showMenWithJobs,
  storedPlay,
  unitCallRow,
} from "./next-inspector";

/**
 * A pass protection is one call for the whole line (ADR 0115). Each lineman's
 * block is read against the defense drawn across from him. The Mike, a double
 * team and a man left free adjust the call, and "Reset protection" takes the
 * adjustments off. The starter play over a 4-3 is the fixed data, and the
 * field under each protection is the artifact.
 */
test.use({ viewport: { width: 1440, height: 960 } });

const PROTECTIONS = [
  "Base",
  "Slide left",
  "Slide right",
  "Half slide left",
  "Half slide right",
  "Max protect",
  "Empty",
];

/** The blocks a protection drew, by the letter and place of the man, left to right. */
function blocks(play: PlayDocument): string[] {
  const named = (id: string | undefined) =>
    play.players.find((man) => man.id === id);
  return play.paths
    .filter(({ protection }) => protection !== undefined)
    .map((path) => ({
      at: named(path.playerId)!.position.lateralYards,
      said: [path.protection!.job, named(path.protection!.on)?.label]
        .filter(Boolean)
        .join(" "),
    }))
    .sort((left, right) => left.at - right.at)
    .map(({ said }) => said);
}

const line = (play: PlayDocument) => {
  const men = play.players
    .filter((man) => man.unit === "offense" && man.position.depthYards > -1.6)
    .filter((man) => Math.abs(man.position.lateralYards) < 4.5)
    .sort(
      (left, right) => left.position.lateralYards - right.position.lateralYards,
    );
  expect(men).toHaveLength(5);
  return men;
};
const defender = (play: PlayDocument, letter: string, nth = 0) =>
  play.players
    .filter((man) => man.unit === "defense" && man.label === letter)
    .sort(
      (left, right) => left.position.lateralYards - right.position.lateralYards,
    )[nth]!;

async function protect(page: Page, name: string): Promise<void> {
  await page.keyboard.press("Escape");
  await unitCallRow(page, "protection").click();
  const cards = page.getByRole("dialog", { name: "Protections" });
  await cards.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await expect(cards).toBeHidden();
}

const shot = async (page: Page, path: string) => {
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 10_000 });
  await page.screenshot({ path });
};

test("offers every protection drawn on the line, and each gives all five their blocks", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await openSeededEditor(page);
  await addDefense(page, "4-3 Cover 3");
  await page.keyboard.press("Escape");
  const before = await storedPlay(page);

  await unitCallRow(page, "protection").click();
  const cards = page.getByRole("dialog", { name: "Protections" });
  await expect(cards.locator(".call-card-name")).toHaveText(PROTECTIONS);
  await cards.screenshot({ path: testInfo.outputPath("protections.png") });
  await page.keyboard.press("Escape");

  await protect(page, "Base");
  await expect(unitCallRow(page, "protection")).toContainText("Base");
  await expect
    .poll(async () => blocks(await storedPlay(page)))
    .toEqual(["set E", "set T", "set M", "set T", "set E"]);
  await showMenWithJobs(page);
  const said = (await menInPanel(page)).map(({ job }) => job);
  expect(said).toContain("Pass set on M");
  await shot(page, testInfo.outputPath("base.png"));

  await protect(page, "Slide left");
  await expect
    .poll(async () => blocks(await storedPlay(page)))
    .toEqual(Array(5).fill("slide"));
  const slid = await storedPlay(page);
  for (const path of slid.paths.filter(({ protection }) => protection)) {
    expect(path.points.at(-1)!.lateralYards).toBeLessThan(
      path.points[0]!.lateralYards,
    );
  }
  await shot(page, testInfo.outputPath("slide-left.png"));

  await protect(page, "Half slide right");
  await expect
    .poll(async () => blocks(await storedPlay(page)))
    .toEqual(["set E", "set T", "slide", "slide", "slide"]);
  await shot(page, testInfo.outputPath("half-slide-right.png"));

  // Pressed again it comes off, and nothing else on the Play has changed.
  await protect(page, "Half slide right");
  await expect(unitCallRow(page, "protection")).toContainText("None yet");
  await expect.poll(async () => blocks(await storedPlay(page))).toEqual([]);
  const after = await storedPlay(page);
  expect(after.protection).toBeUndefined();
  const routes = (play: PlayDocument) =>
    play.paths.filter(({ kind }) => kind !== "block");
  expect(routes(after)).toEqual(routes(before));
});

test("Max protect keeps the back in, and his route comes back with the next call", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await openSeededEditor(page);
  await addDefense(page, "4-3 Cover 3");
  const before = await storedPlay(page);
  await protect(page, "Max protect");
  await expect
    .poll(async () => blocks(await storedPlay(page)).length)
    .toBeGreaterThan(5);
  const max = await storedPlay(page);
  const held = max.paths.filter(({ heldLine }) => heldLine !== undefined);
  expect(held.length).toBeGreaterThan(0);
  for (const path of held) {
    expect(path.style.line).toBe("dotted");
    expect(
      max.paths.some(
        ({ playerId, protection }) => playerId === path.playerId && protection,
      ),
    ).toBe(true);
  }
  await shot(page, testInfo.outputPath("max-protect.png"));

  await protect(page, "Empty");
  await expect.poll(async () => blocks(await storedPlay(page)).length).toBe(5);
  const empty = await storedPlay(page);
  for (const { id } of held) {
    expect(empty.paths.find((path) => path.id === id)).toEqual(
      before.paths.find((path) => path.id === id),
    );
  }
  await shot(page, testInfo.outputPath("empty.png"));
});

test("the Mike, a double team and a man left free change who blocks whom, and reset clears them", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await openSeededEditor(page);
  await addDefense(page, "4-3 Cover 3");
  await protect(page, "Base");
  const play = await storedPlay(page);
  await openFold(inspector(page), "Protection adjustments");
  const well = (name: string) =>
    inspector(page).getByRole("combobox", { name, exact: true });
  const reset = inspector(page).getByRole("button", {
    name: "Reset protection",
  });
  await expect(reset).toBeDisabled();

  await well("Mike").selectOption(defender(play, "W").id);
  await expect
    .poll(async () => blocks(await storedPlay(page)))
    .toEqual(["set E", "set W", "set T", "set T", "set E"]);

  await well("Double team").selectOption(defender(play, "T", 1).id);
  await expect
    .poll(async () => blocks(await storedPlay(page)).join())
    .toContain("double T,double T");
  await shot(page, testInfo.outputPath("mike-and-double.png"));

  // Left free, he is nobody's, though he was the Mike a moment ago.
  await well("Leave free").selectOption(defender(play, "W").id);
  await expect
    .poll(async () => (await storedPlay(page)).protection)
    .toEqual({
      call: "base",
      double: defender(play, "T", 1).id,
      free: defender(play, "W").id,
    });
  expect(blocks(await storedPlay(page)).join()).not.toContain("W");

  await reset.click();
  await expect
    .poll(async () => (await storedPlay(page)).protection)
    .toEqual({ call: "base" });
  expect(blocks(await storedPlay(page))).toEqual(blocks(play));
  await expect(reset).toBeDisabled();

  // One undo brings every adjustment back.
  await pressUndo(page);
  await expect
    .poll(async () => (await storedPlay(page)).protection?.double)
    .toBe(defender(play, "T", 1).id);
});

test("a lineman's own block stays through a new protection, and pressing it again hands him back", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await openSeededEditor(page);
  await addDefense(page, "4-3 Cover 3");
  await protect(page, "Base");
  const tackle = line(await storedPlay(page))[0]!;
  const his = async () =>
    (await storedPlay(page)).paths
      .filter(({ playerId }) => playerId === tackle.id)
      .map(({ preset, protection }) => preset ?? protection?.job);

  await selectPlayers(page, [tackle.id]);
  await quickCallButton(page, "Quick blocks", "Cut").click();
  await expect.poll(his).toEqual(["cut"]);
  await protect(page, "Slide right");
  await expect
    .poll(async () => blocks(await storedPlay(page)))
    .toEqual(Array(4).fill("slide"));
  expect(await his()).toEqual(["cut"]);
  await shot(page, testInfo.outputPath("own-block.png"));

  // His own block pressed again hands him back to the protection.
  await selectPlayers(page, [tackle.id]);
  await quickCallButton(page, "Quick blocks", "Cut").click();
  await expect.poll(his).toEqual(["slide"]);
});

test("a line call takes the protection off", async ({ page }, testInfo) => {
  await openSeededEditor(page);
  await addDefense(page, "4-3 Cover 3");
  await protect(page, "Base");
  await unitCallRow(page, "line").click();
  await page
    .getByRole("dialog", { name: "Line calls" })
    .getByRole("button", { name: "Drive", exact: true })
    .click();
  await expect(unitCallRow(page, "line")).toContainText("Drive");
  await expect(unitCallRow(page, "protection")).toContainText("None yet");
  await expect
    .poll(async () => (await storedPlay(page)).protection)
    .toBeUndefined();
  await shot(page, testInfo.outputPath("line-call-after-protection.png"));
});

test("a run concept takes the protection off, and a protection called over the run outlasts it", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  const power = async () => {
    await page.keyboard.press("Escape");
    await unitCallRow(page, "concept").click();
    const cards = page.getByRole("dialog", { name: "Concepts" });
    await cards.getByRole("button", { name: /^Power/ }).click();
    await expect(cards).toBeHidden();
  };
  const run = async () =>
    (await storedPlay(page)).paths.filter(({ concept }) => concept === "power")
      .length;
  await openSeededEditor(page);
  await addDefense(page, "4-3 Cover 3");
  await protect(page, "Max protect");
  await expect
    .poll(async () => (await storedPlay(page)).protection?.call)
    .toBe("max");

  // The run says who the line blocks, so nothing of the protection is left.
  await power();
  await expect.poll(run).toBeGreaterThan(5);
  const ran = await storedPlay(page);
  expect(ran.protection).toBeUndefined();
  expect(blocks(ran)).toEqual([]);
  expect(ran.paths.filter(({ heldLine }) => heldLine)).toEqual([]);
  await expect(unitCallRow(page, "protection")).toContainText("None yet");
  await shot(page, testInfo.outputPath("power-after-protection.png"));

  // A protection over the run is the line's, and taking the run off leaves it.
  await protect(page, "Slide left");
  await expect
    .poll(async () => blocks(await storedPlay(page)))
    .toEqual(Array(5).fill("slide"));
  await power();
  await expect.poll(run).toBe(0);
  const left = await storedPlay(page);
  expect(left.protection?.call).toBe("slideleft");
  expect(blocks(left).filter((said) => said === "slide")).toHaveLength(5);
});

test("sends the protection to the other variations of the concept", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await protect(page, "Slide left");
  await page
    .getByRole("button", { name: "Send to the other 4 variations" })
    .click();

  const other = "Stick — Thunder — Gun Trips Right";
  await page
    .getByRole("navigation", { name: "Sidebar" })
    .getByText(other, { exact: true })
    .click();
  await expect(unitCallRow(page, "protection")).toContainText("Slide left");
  await expect
    .poll(async () => blocks(await storedPlay(page)))
    .toEqual(Array(5).fill("slide"));
  await shot(page, testInfo.outputPath("sent-to-trips.png"));
});

test("the blocks follow the front when it shifts, and one undo takes both back", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await addDefense(page, "4-3 Cover 3");
  await protect(page, "Base");
  const before = await storedPlay(page);
  /** How far each block leans toward its man, left to right. */
  const leans = (play: PlayDocument) =>
    line(play).map(({ id }) => {
      const path = play.paths.find(
        ({ playerId, protection }) => playerId === id && protection,
      )!;
      return path.points.at(-1)!.lateralYards - path.points[0]!.lateralYards;
    });

  await openFold(inspector(page), "Defensive adjustments");
  const shift = inspector(page).getByRole("button", {
    name: "Shift right",
    exact: true,
  });
  await shift.click();
  await shift.click();
  await expect
    .poll(async () => defender(await storedPlay(page), "E").position)
    .toEqual({
      ...defender(before, "E").position,
      lateralYards: defender(before, "E").position.lateralYards + 3,
    });
  const shifted = await storedPlay(page);
  expect(leans(shifted)).not.toEqual(leans(before));
  // Each man's block still leans to the side his own man is on.
  for (const path of shifted.paths.filter(({ protection }) => protection?.on)) {
    const his = shifted.players.find(({ id }) => id === path.protection!.on)!;
    const from = path.points[0]!.lateralYards;
    expect(Math.sign(path.points.at(-1)!.lateralYards - from)).toBe(
      Math.sign(his.position.lateralYards - from),
    );
  }
  await shot(page, testInfo.outputPath("front-shifted.png"));

  await pressUndo(page);
  await pressUndo(page);
  await expect
    .poll(async () => leans(await storedPlay(page)))
    .toEqual(leans(before));
});
