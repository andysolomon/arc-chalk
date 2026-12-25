import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { openPresent } from "./next-chrome";
import { inspector, openFold } from "./next-inspector";
import {
  openScrubber,
  pillSettled,
  playbackBar,
  playbackPill,
} from "./playback-dock";

test("scrubs with Tab, arrow keys and bounded Home/End keys", async ({
  page,
}) => {
  await page.goto("/");
  const bar = page.getByLabel("Playback controls");
  // The keyboard on the button opens the bar, so Tab goes on to the scrubber.
  await pillSettled(page, false);
  await bar.getByRole("button", { name: "Play", exact: true }).focus();
  await page.keyboard.press("Tab");
  const slider = bar.getByRole("slider", { name: "Scrub the play" });
  await expect(slider).toBeFocused();
  const start = Number(await slider.getAttribute("aria-valuemin"));
  const end = Number(await slider.getAttribute("aria-valuemax"));
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", String(start + 100));
  await expect(slider).toHaveAttribute("aria-valuetext", /seconds/);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", String(end));
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuenow", String(start));
});

test("plays the seeded Play and leaves it editable at a frozen frame", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();

  const bar = page.getByLabel("Playback controls");
  await expect(bar).toBeVisible();
  const x = page.locator('[data-scene-player="x"]');
  const stance = await x.getAttribute("transform");

  await bar.getByRole("button", { name: "Play", exact: true }).click();
  await expect(
    bar.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => x.getAttribute("transform"), { timeout: 4000 })
    .not.toBe(stance);

  await bar.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    bar.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-scene-trail]").first()).toBeVisible();

  await page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: "X route" })
    .press("Enter");
  // The route panel folds its timing under one row.
  await openFold(inspector(page), "Timing");
  await expect(
    inspector(page).getByRole("spinbutton", { name: "Delay" }),
  ).toBeEnabled();

  // The bar folds once the mouse is off it, so the mouse goes back to it.
  await openScrubber(page);
  await pillSettled(page, true);
  await bar
    .getByRole("button", { name: "Reset positions", exact: true })
    .click();
  await expect(x).toHaveAttribute("transform", stance!);
});

for (const view of ["the editor", "Present"] as const) {
  const openSeed = async (page: Page) => {
    await page.goto("/");
    const field = page.getByRole("img", {
      name: "Stick — Thunder football play",
    });
    await expect(field).toBeVisible();
    if (view === "Present") await openPresent(page);
    return field;
  };

  test(`draws a man's trail behind him while the Play runs in ${view}`, async ({
    page,
  }, testInfo) => {
    const field = await openSeed(page);
    await page.getByRole("button", { name: "Play", exact: true }).click();
    // Read off one frame: a pause draws the trails whether or not the run did.
    await expect
      .poll(() =>
        page.evaluate(() => ({
          running:
            document.querySelector('[data-playback-playing="true"]') !== null,
          trail:
            document
              .querySelector('[data-scene-path="rx-trail"]')
              ?.getAttribute("d")
              ?.includes("L") ?? false,
        })),
      )
      .toEqual({ running: true, trail: true });

    // The picture is of one time on the clock, so a rerun draws the same one.
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.getByRole("slider", { name: "Scrub the play" }).focus();
    await page.keyboard.press("End");
    await field.screenshot({ path: testInfo.outputPath("trails.png") });
  });

  test(`puts the men back on a reset while the Play runs in ${view}`, async ({
    page,
  }, testInfo) => {
    const field = await openSeed(page);
    const x = page.locator('[data-scene-player="x"]');
    const stance = await x.getAttribute("transform");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(x).not.toHaveAttribute("transform", stance!);
    await expect(
      page.getByRole("button", { name: "Pause", exact: true }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Reset positions", exact: true })
      .click();
    await expect(x).toHaveAttribute("transform", stance!);
    await expect(page.locator("[data-scene-trail]")).toHaveCount(0);
    await field.screenshot({ path: testInfo.outputPath("after-reset.png") });
  });
}

test("space plays and pauses in Present", async ({ page }) => {
  await page.goto("/");
  const present = await openPresent(page);
  // Present has one bar, unnamed, so its own region holds the playback
  // buttons.
  await page.keyboard.press(" ");
  await expect(
    present.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.keyboard.press(" ");
  await expect(
    present.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
});

test("rewinds to the first frame once the play runs itself out", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();

  const bar = page.getByLabel("Playback controls");
  await expect(bar).toBeVisible();
  const x = page.locator('[data-scene-player="x"]');
  const stance = await x.getAttribute("transform");
  const firstFrameMs = await bar.getAttribute("data-playback-time");

  await bar.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(async () => x.getAttribute("transform"), { timeout: 4000 })
    .not.toBe(stance);

  // Nobody presses anything: the play runs out and puts itself back.
  await expect(
    bar.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible({
    timeout: 20_000,
  });
  await expect(bar).toHaveAttribute("data-playback-time", firstFrameMs!);
  await expect(x).toHaveAttribute("transform", stance!);
});

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("It has no box.");
  return box;
}

test("opens the play button into the whole bar, and folds it when the Play ends", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const bar = playbackBar(page);
  const pill = playbackPill(page);
  // At rest it is one round button in the field's bottom right corner.
  await pillSettled(page, false);
  await expect(bar.getByRole("button")).toHaveCount(1);
  await expect(bar.getByRole("slider")).toHaveCount(0);
  const rest = await boxOf(pill);
  const field = await boxOf(page.locator(".field-wrap"));
  const size = testInfo.project.name === "webkit-ipad" ? 44 : 36;
  expect([rest.width, rest.height]).toEqual([size, size]);
  expect(field.x + field.width - (rest.x + rest.width)).toBeCloseTo(14, 0);
  expect(field.y + field.height - (rest.y + rest.height)).toBeCloseTo(14, 0);
  await page.screenshot({ path: testInfo.outputPath("playback-rest.png") });

  // Each frame of the opening is read for where the button stands.
  await pill.evaluate((node) => {
    const button = node.querySelector(".timeline-play");
    const seen: { left: number; width: number }[] = [];
    Object.assign(window, { pillFrames: seen });
    const read = () => {
      seen.push({
        left: button!.getBoundingClientRect().left,
        width: node.getBoundingClientRect().width,
      });
      if (seen.length < 60) requestAnimationFrame(read);
    };
    read();
  });
  await bar.getByRole("button", { name: "Play", exact: true }).click();
  await bar.getByRole("button", { name: "Pause", exact: true }).click();
  await pillSettled(page, true);
  const frames = await page.evaluate(
    () =>
      (window as unknown as { pillFrames: { left: number; width: number }[] })
        .pillFrames,
  );
  expect(new Set(frames.map(({ width }) => width)).size).toBeGreaterThan(2);
  expect(
    Math.max(...frames.map(({ left }) => Math.abs(left - frames[0]!.left))),
  ).toBeLessThan(0.5);
  const open = await boxOf(pill);
  // An iPad's field is narrower than the bar, which stops at its left edge.
  expect(open.width).toBeCloseTo(Math.min(520, field.width - 28), 0);
  expect(open.x + open.width).toBeCloseTo(rest.x + rest.width, 1);

  // Paused part way it stays open, with the mouse nowhere near it.
  await page.mouse.move(field.x + field.width / 2, field.y + 20);
  await page.waitForTimeout(3_000);
  await pillSettled(page, true);
  await page.screenshot({ path: testInfo.outputPath("playback-paused.png") });

  // Played to its end, it folds back into the corner on its own.
  await bar.getByRole("button", { name: "Play", exact: true }).click();
  await page.mouse.move(field.x + field.width / 2, field.y + 20);
  await expect(
    bar.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await pillSettled(page, false);
  expect(await boxOf(pill)).toEqual(rest);
});

test("a press on the field folds a paused bar, and the mouse on the button brings it back to scrub", async ({
  page,
}) => {
  await page.goto("/");
  const field = await boxOf(page.locator(".field-wrap"));
  const slider = await openScrubber(page);
  // Nothing has played: the scrubber alone moves the men.
  await slider.focus();
  await page.keyboard.press("PageUp");
  const partWay = await slider.getAttribute("aria-valuenow");
  await page.mouse.click(field.x + field.width / 2, field.y + 60);
  await pillSettled(page, false);

  await openScrubber(page);
  await expect(slider).toHaveAttribute("aria-valuenow", partWay!);

  // Back at the first frame, it folds once the mouse has left it.
  await playbackBar(page)
    .getByRole("button", { name: "Reset positions", exact: true })
    .click();
  await page.waitForTimeout(3_000);
  await pillSettled(page, true);
  await page.mouse.move(field.x + field.width / 2, field.y + 60);
  await pillSettled(page, false);
});

test("opens the bar with reduced motion, where the Play goes straight to its end", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await pillSettled(page, false);
  const play = playbackBar(page).getByRole("button", {
    name: "Play",
    exact: true,
  });
  await play.click();
  await pillSettled(page, true);
  await page.mouse.move(700, 100);
  await pillSettled(page, false);
});

test("keeps clear of the field's map, and of a panel over the field", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  // Zoomed in, the map comes up in the same corner, above the button.
  await page.locator("svg.field-diagram").first().hover();
  await page.keyboard.press("ControlOrMeta+=");
  await page.keyboard.press("ControlOrMeta+=");
  await expect(page.locator(".minimap")).toHaveAttribute("data-shown", "true");
  const map = await boxOf(page.locator(".minimap svg"));
  const button = await boxOf(playbackPill(page));
  expect(map.y + map.height).toBeLessThan(button.y);
  await page.screenshot({ path: testInfo.outputPath("playback-map.png") });
  await page.keyboard.press("ControlOrMeta+0");

  // Under 1024 px a man's panel slides over the field's right side.
  await page.setViewportSize({ width: 834, height: 1194 });
  await expect(inspector(page)).toHaveCount(0);
  await page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: /^Y/ })
    .first()
    .press("Enter");
  await expect(inspector(page)).toBeVisible();
  await openScrubber(page);
  await pillSettled(page, true);
  const pill = await boxOf(playbackPill(page));
  const panel = await boxOf(inspector(page));
  const stage = await boxOf(page.locator(".field-wrap"));
  expect(pill.x + pill.width).toBeLessThan(panel.x);
  expect(pill.x).toBeGreaterThan(stage.x);
  await page.screenshot({
    path: testInfo.outputPath("playback-beside-panel.png"),
  });
});
