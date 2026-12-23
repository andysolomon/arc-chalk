import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { openPresent } from "./next-chrome";
import { inspector } from "./next-inspector";

test("scrubs with Tab, arrow keys and bounded Home/End keys", async ({
  page,
}) => {
  await page.goto("/");
  const bar = page.getByLabel("Playback controls");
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
  // The route panel shows its timing in its own section.
  const timing = inspector(page).getByRole("region", {
    name: "Timing and depth",
  });
  await expect(timing).toBeVisible();
  await expect(timing.getByLabel("Delay")).toBeEnabled();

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
