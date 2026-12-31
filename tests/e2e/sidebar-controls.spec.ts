import type { Locator, Page } from "@playwright/test";

import { menInBand, openZones, selectPlayers } from "./defense-helpers";
import { expect, openSeededEditor, startNewPlay, test } from "./fixtures";
import {
  inspector,
  linePanel,
  manPanel,
  openFold,
  openPanelMore,
  runPanelMore,
  storedPlay,
  unitCallRow,
} from "./next-inspector";

/**
 * What the right sidebar shows first, and what it folds away (ADR 0106, ADR
 * 0108). A defense's panel starts with how many zones are open. A man on
 * offense starts with the words under him. How a man looks, and flipping,
 * moving or clearing him, are behind three dots. A route shows its three
 * common endings, and one folded row holds its timing. No call's name is cut
 * off. The phone's sheet is phone-sidebar-controls.spec, and the pictures
 * themselves are chalkboard.spec. Each test ends on a picture of the panel it
 * is about, from the Stick starter Playbook or 4-3 Cover 3 on a new Play.
 */

/** 4-3 Cover 3 with its jobs, on a new defensive Play with nobody picked. */
async function openCover3(page: Page): Promise<void> {
  await openSeededEditor(page);
  await startNewPlay(page, "defensive");
  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses" });
  const toggle = browser.getByRole("button", { name: "With assignments" });
  if ((await toggle.getAttribute("aria-pressed")) !== "true") {
    await toggle.click();
  }
  await browser
    .getByRole("textbox", { name: "Search defenses" })
    .fill("4-3 Cover 3");
  await browser.getByText("4-3 Cover 3", { exact: true }).click();
  await expect(browser).toBeHidden();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  // A set put on picks every man in it. Escape puts the pick down.
  await page.keyboard.press("Escape");
  await expect(
    inspector(page).getByRole("region", { name: "Selection panel" }),
  ).toBeHidden();
}

/** A defender's id by his letter, the one farthest left when two share it. */
async function defender(page: Page, letter: string): Promise<string> {
  const [man] = (await storedPlay(page)).players
    .filter(({ label, unit }) => unit === "defense" && label === letter)
    .sort((a, b) => a.position.lateralYards - b.position.lateralYards);
  if (!man) throw new Error(`No defender is lettered ${letter}.`);
  return man.id;
}

const more = (page: Page): Locator =>
  page.getByRole("dialog", { name: /^More for / });

/** Opens every row of the panel that is folded. */
async function openEveryFold(page: Page): Promise<void> {
  const rows = inspector(page).locator(".kit-add-row-trigger");
  for (const row of await rows.all()) {
    if ((await row.getAttribute("aria-expanded")) !== "true") await row.click();
    await expect(row).toHaveAttribute("aria-expanded", "true");
  }
}

/**
 * The calls and actions in the open panel, on a picture or under it, each with
 * whether its words run past its button.
 */
const callNames = (page: Page) =>
  inspector(page)
    .locator(
      ".next-call, .next-action, .next-tree-name, .next-block-tile, .next-zone, .next-gap",
    )
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const words = document.createRange();
        words.selectNodeContents(button);
        const text = words.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        return {
          name: button.textContent?.trim() ?? "",
          cutOff:
            button.scrollWidth > button.clientWidth ||
            text.left < box.left ||
            text.right > box.right ||
            text.top < box.top ||
            text.bottom > box.bottom,
        };
      }),
    );

test("starts a defense's panel with how many zones are open, and shows where", async ({
  page,
}, testInfo) => {
  await openCover3(page);
  const panel = inspector(page);
  const warning = panel.getByRole("status");

  // The call plays every zone until the Mike goes through the A gap.
  await expect(unitCallRow(page, "coverage")).toContainText("Cover 3");
  await expect(warning).toHaveCount(0);
  expect(await openZones(page)).toEqual([]);
  await selectPlayers(page, [await defender(page, "M")]);
  await panel
    .getByRole("group", { name: "Quick assignments" })
    .getByRole("button", { name: "A gap", exact: true })
    .click();
  await page.keyboard.press("Escape");

  // The panel says so over the unit's calls, and the hook keeps its place
  // among the men underneath.
  await expect(warning).toHaveText("1 zone is open");
  await expect(warning).toBeInViewport({ ratio: 1 });
  const warningBox = (await warning.boundingBox())!;
  const callBox = (await unitCallRow(page, "coverage").boundingBox())!;
  expect(warningBox.y + warningBox.height).toBeLessThanOrEqual(callBox.y);
  const under = await menInBand(page, "Under");
  const hole = under.findIndex((spot) => spot.startsWith("Open: Hook"));
  expect(hole, under.join(", ")).toBeGreaterThan(0);
  expect(hole, under.join(", ")).toBeLessThan(under.length - 1);

  // The two corners play the same call from the two sides, and say so.
  for (const corner of ["Left corner", "Right corner"]) {
    await expect(
      panel.getByRole("button", { name: new RegExp(`— ${corner}$`) }),
    ).toHaveCount(1);
  }
  await panel.screenshot({ path: testInfo.outputPath("open-zone-first.png") });
});

test("starts a man on offense with his tag, and keeps his looks behind three dots", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await selectPlayers(page, ["y"]);
  const panel = manPanel(page, "Y");
  const y = async () =>
    (await storedPlay(page)).players.find(({ id }) => id === "y")!;
  const before = await y();

  // The words under him are the first thing to type in.
  const first = panel.getByRole("textbox").first();
  await expect(first).toHaveAccessibleName("Tag under");
  await first.fill("CHECK");
  await first.press("Enter");
  await expect(
    page.locator('[data-scene-player="y"]').getByText("CHECK"),
  ).toBeVisible();
  await expect.poll(async () => (await y()).sublabel).toBe("CHECK");

  // His panel has no letter, shape or color until the dots are open.
  for (const name of ["Shape", "Fill", "Color"]) {
    await expect(panel.getByLabel(name, { exact: true })).toHaveCount(0);
  }
  await expect(panel.getByRole("textbox", { name: "Letter" })).toHaveCount(0);
  await panel.screenshot({ path: testInfo.outputPath("tag-first.png") });

  // A color picked there leaves them open, and so does the key that takes it
  // back.
  const dots = await openPanelMore(page);
  await dots.getByRole("button", { name: "red", exact: true }).click();
  await expect.poll(async () => (await y()).color).toBe("red");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(async () => (await y()).color).toBe(before.color);
  await expect(dots).toBeVisible();
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("three-dots.png"),
  });

  // A press on the field puts the dots away. The letter typed there is kept,
  // and he is still picked.
  await dots.getByRole("textbox", { name: "Letter" }).fill("U");
  const field = (await page.locator("svg.field-diagram").boundingBox())!;
  await page.mouse.click(field.x + field.width / 2, field.y + 40);
  await expect(dots).toHaveCount(0);
  await expect(manPanel(page, "U")).toBeVisible();
  await expect.poll(async () => (await y()).label).toBe("U");

  // What it does to him puts it away too.
  await runPanelMore(page, "Mirror him across the ball");
  await expect
    .poll(async () => (await y()).position.lateralYards)
    .not.toBe(before.position.lateralYards);
  await runPanelMore(page, "Clear his lines");
  await expect
    .poll(async () =>
      (await storedPlay(page)).paths.filter(({ playerId }) => playerId === "y"),
    )
    .toEqual([]);
});

test("ends a route in one press, and folds its timing under what was changed", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await selectPlayers(page, ["y"]);
  await inspector(page)
    .getByRole("button", { name: "Edit Over", exact: true })
    .click();
  const panel = linePanel(page);
  const route = async () =>
    (await storedPlay(page)).paths.find(
      ({ kind, playerId }) => kind === "route" && playerId === "y",
    )!;

  const endings = panel.getByRole("group", { name: "Ending", exact: true });
  await expect(endings.getByRole("button")).toHaveText([
    "Arrow",
    "Dot",
    "Stop",
  ]);
  await expect(endings.getByRole("button", { name: "Dot" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await endings.getByRole("button", { name: "Stop" }).click();
  await expect(endings.getByRole("button", { name: "Stop" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect.poll(async () => (await route()).style.ending).toBe("bar");

  // A route on its own timing says when it leaves.
  const timing = panel.getByRole("button", { name: "Timing", exact: true });
  await expect(timing).toHaveAttribute("aria-expanded", "false");
  await expect(timing).toHaveAccessibleDescription("On the snap");
  await openFold(panel, "Timing");
  const delay = panel.getByRole("spinbutton", { name: "Delay" });
  await delay.fill("0.8");
  await delay.press("Enter");
  const speed = panel.getByRole("slider", { name: "Speed" });
  await speed.focus();
  for (const at of ["1.1×", "1.2×", "1.3×", "1.4×", "1.5×"]) {
    await speed.press("ArrowRight");
    await expect(panel.locator(".next-slider-value")).toHaveText(at);
  }
  await timing.click();
  await expect(timing).toHaveAttribute("aria-expanded", "false");
  await expect(timing).toHaveAccessibleDescription(/0\.8 s delay.*1\.5×/);
  await panel.screenshot({
    path: testInfo.outputPath("ending-and-timing.png"),
  });
});

/** Opens every row of the picked man's panel and checks what it holds. */
async function expectWholeNames(page: Page, who: string): Promise<void> {
  await openEveryFold(page);
  const names = await callNames(page);
  expect(names.length, who).toBeGreaterThan(4);
  expect(
    names.filter(({ cutOff }) => cutOff),
    who,
  ).toEqual([]);
}

test("shows every call's name whole for each man on offense", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await openSeededEditor(page);
  // A receiver, a back, a lineman and the quarterback, each with everything
  // he can be given.
  for (const [id, jobs] of [
    ["y", ["Route", "Block", "Motion"]],
    ["f", ["Route", "Block", "Motion"]],
    ["ol1", ["Just him", "All five"]],
    ["q", ["Call"]],
  ] as const) {
    await selectPlayers(page, [id]);
    await expect(manPanel(page)).toBeVisible();
    for (const job of jobs) {
      const tab = inspector(page).getByRole("radio", {
        name: job,
        exact: true,
      });
      await tab.click();
      await expect(tab).toBeChecked();
      await expectWholeNames(page, `${id}, ${job}`);
      await inspector(page).screenshot({
        path: testInfo.outputPath(`calls-${id}-${job.toLowerCase()}.png`),
      });
    }
  }
});

test("shows every call's name whole for each defender, and folds the next man's rows", async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  await openCover3(page);
  const letters = new Set(
    (await storedPlay(page)).players
      .filter(({ unit }) => unit === "defense")
      .map(({ label }) => label),
  );
  for (const letter of letters) {
    await selectPlayers(page, [await defender(page, letter)]);
    await expect(manPanel(page, letter)).toBeVisible();
    // The last man's rows were all left open. His are not.
    await expect(
      inspector(page).getByRole("button", { name: "Reads", exact: true }),
      letter,
    ).toBeVisible();
    await expect(
      inspector(page).locator('.kit-add-row-trigger[aria-expanded="true"]'),
      letter,
    ).toHaveCount(0);
    await expectWholeNames(page, letter);
  }
  await inspector(page).screenshot({
    path: testInfo.outputPath("calls-defender.png"),
  });
});

test.describe("iPad upright", () => {
  test.use({ hasTouch: true, viewport: { width: 834, height: 1194 } });

  test("puts the three dots away without closing the drawer under them", async ({
    page,
  }, testInfo) => {
    await openSeededEditor(page);
    const x = page.locator('[data-scene-player="x"]');
    const at = await x.evaluate((node) => {
      const matrix = (node as SVGGraphicsElement).getScreenCTM()!;
      const point = new DOMPoint(0, 0).matrixTransform(matrix);
      return { x: point.x, y: point.y };
    });
    await page.touchscreen.tap(at.x, at.y);
    const panel = manPanel(page, "X");
    await expect(panel).toBeVisible();

    const dots = await openPanelMore(page);
    for (const button of await dots.getByRole("button").all()) {
      const box = (await button.boundingBox())!;
      if (box.height > 0) expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({
      animations: "disabled",
      path: testInfo.outputPath("ipad-three-dots.png"),
    });
    // A tap on the field beside the drawer closes only the dots. The next one
    // closes the drawer.
    const field = (await page.locator("svg.field-diagram").boundingBox())!;
    await page.touchscreen.tap(field.x + 40, field.y + field.height - 60);
    await expect(more(page)).toHaveCount(0);
    await expect(panel).toBeVisible();
    await page.touchscreen.tap(field.x + 40, field.y + field.height - 60);
    await expect(inspector(page)).toHaveCount(0);
  });
});
