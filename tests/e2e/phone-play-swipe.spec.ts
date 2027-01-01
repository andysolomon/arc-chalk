import type { Locator, Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import { phoneBar, phonePlays } from "./next-phone";

/**
 * A row of a phone's list swiped to the left (ADR 0117). A short swipe stops
 * with "Archive" and "Delete" showing. A full swipe stretches "Archive" over
 * "Delete", and archives the Play when the finger lifts. Under "Archived" the
 * same swipe restores it.
 *
 * Ends on phone-play-swipe.png, the two buttons, on phone-play-swipe-full.png,
 * a full swipe before the finger lifts, and on phone-play-archived.png. Every
 * run starts from the Stick starter Playbook with the clock pinned.
 */
test.use({ viewport: { width: 390, height: 844 }, phoneStartsInPlay: false });

const PLAY = "Four Verticals";

const rows = (page: Page) => phonePlays(page).locator("[data-play]");
const row = (page: Page, name: string) =>
  phonePlays(page).locator(`[data-play][title="${name}"]`);
const action = (page: Page, name: string) =>
  phonePlays(page).getByRole("button", { name, exact: true });
const archived = (page: Page) =>
  phonePlays(page).getByRole("button", { name: /^Archived, / });

type Step = "start" | "move" | "end";

/** How long a finger takes over each of a swipe's eight steps. */
const STEP_MS = 20;

/**
 * A finger that goes down on a row, `by` px across and `down` px along, and
 * stays down until the function this returns lifts it. Chromium takes real
 * touches. Playwright has none for WebKit past a tap, so there the page gets
 * the pointer events a finger makes.
 */
async function drag(
  page: Page,
  on: Locator,
  by: number,
  down = 0,
): Promise<() => Promise<void>> {
  const box = (await on.boundingBox())!;
  const from = { x: box.x + box.width - 60, y: box.y + box.height / 2 };
  let touch: (step: Step, x: number, y: number) => Promise<void>;
  if (page.context().browser()?.browserType().name() === "chromium") {
    const session = await page.context().newCDPSession(page);
    const types = {
      start: "touchStart",
      move: "touchMove",
      end: "touchEnd",
    } as const;
    touch = async (step, x, y) => {
      await session.send("Input.dispatchTouchEvent", {
        type: types[step],
        touchPoints: step === "end" ? [] : [{ x, y }],
      });
    };
  } else {
    const types = {
      start: "pointerdown",
      move: "pointermove",
      end: "pointerup",
    } as const;
    touch = (step, clientX, clientY) =>
      on.dispatchEvent(types[step], {
        pointerId: 7,
        pointerType: "touch",
        isPrimary: true,
        bubbles: true,
        clientX,
        clientY,
      });
  }
  await touch("start", from.x, from.y);
  const steps = 8;
  for (let step = 1; step <= steps; step += 1) {
    await page.waitForTimeout(STEP_MS);
    await touch(
      "move",
      from.x + (by * step) / steps,
      from.y + (down * step) / steps,
    );
  }
  return () => touch("end", from.x + by, from.y + down);
}

/**
 * A whole swipe, until the row has stopped. A tap comes next while Chromium
 * would still drop it, had it taken the swipe for a fling.
 */
async function swipe(page: Page, on: Locator, by: number): Promise<void> {
  const lift = await drag(page, on, by);
  await lift();
  await page.waitForTimeout(250);
}

async function openList(page: Page): Promise<void> {
  await pinClock(page);
  await page.goto("/?seed=starter");
  await expect(rows(page)).toHaveCount(8, { timeout: 30_000 });
}

test("a short swipe shows Archive and Delete, and a tap puts the row back", async ({
  page,
}, testInfo) => {
  await openList(page);
  const still = (await row(page, PLAY).boundingBox())!;
  await swipe(page, row(page, PLAY), -90);
  const archive = action(page, `Archive ${PLAY}`);
  const remove = action(page, `Delete ${PLAY}`);
  await expect(archive).toBeVisible();
  // The row has slid by the width of the two buttons, a finger wide each.
  await expect
    .poll(async () => (await row(page, PLAY).boundingBox())!.x)
    .toBe(still.x - 116);
  for (const button of [archive, remove]) {
    const box = (await button.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: testInfo.outputPath("phone-play-swipe.png") });

  // A tap on the open row puts it back, and opens nothing.
  await page.touchscreen.tap(still.x + 60, still.y + still.height / 2);
  await expect(archive).toHaveCount(0);
  await expect(phonePlays(page)).toBeVisible();
  await expect(rows(page)).toHaveCount(8);

  // So does a swipe of another row, which opens in its place.
  await swipe(page, row(page, PLAY), -90);
  await swipe(page, row(page, "Outside Zone — Pull"), -90);
  await expect(action(page, "Archive Outside Zone — Pull")).toBeVisible();
  await expect(archive).toHaveCount(0);
  await swipe(page, row(page, "Outside Zone — Pull"), 90);
  await expect(action(page, "Archive Outside Zone — Pull")).toHaveCount(0);

  // "Delete" asks first, and says what it did with an Undo.
  await swipe(page, row(page, PLAY), -90);
  await remove.tap();
  const ask = page.getByRole("alertdialog", { name: `Delete "${PLAY}"?` });
  await ask.getByRole("button", { name: "Delete play" }).tap();
  await expect(row(page, PLAY)).toHaveCount(0);
  await page
    .getByRole("status")
    .filter({ hasText: `${PLAY} — deleted` })
    .getByRole("button", { name: "Undo" })
    .tap();
  await expect(row(page, PLAY)).toBeVisible();

  // The button archives as the full swipe does.
  await swipe(page, row(page, PLAY), -90);
  await archive.tap();
  await expect(archived(page)).toHaveAccessibleName("Archived, 1 play");
});

test("a full swipe archives a Play, and under Archived it restores it", async ({
  page,
}, testInfo) => {
  await openList(page);

  // Nothing is archived until the finger lifts.
  const lift = await drag(page, row(page, PLAY), -240);
  const actions = phonePlays(page).locator(".swipe-row-actions");
  await expect(actions).toHaveAttribute("data-full", "true");
  const archive = (await action(page, `Archive ${PLAY}`).boundingBox())!;
  expect(archive.width).toBeGreaterThan(150);
  await expect(actions.locator('[data-kind="second"]')).toHaveCSS(
    "opacity",
    "0",
  );
  await page.screenshot({
    path: testInfo.outputPath("phone-play-swipe-full.png"),
  });
  await expect(rows(page)).toHaveCount(8);
  await lift();
  await expect(row(page, PLAY)).toHaveCount(0);
  await expect(archived(page)).toHaveAccessibleName("Archived, 1 play");

  await page
    .getByRole("status")
    .filter({ hasText: `${PLAY} — archived` })
    .getByRole("button", { name: "Undo" })
    .tap();
  await expect(archived(page)).toHaveCount(0);
  await expect(row(page, PLAY)).toBeVisible();

  await swipe(page, row(page, PLAY), -240);
  await archived(page).tap();
  await expect(row(page, PLAY)).toHaveAttribute("data-archived", "true");
  await page.screenshot({
    path: testInfo.outputPath("phone-play-archived.png"),
  });
  await swipe(page, row(page, PLAY), -240);
  await expect(archived(page)).toHaveCount(0);
  await expect(row(page, PLAY)).toBeVisible();
});

test("a drag down the list or across a menu slides no row, and a tap still opens a Play", async ({
  page,
}) => {
  await openList(page);
  await (
    await drag(page, row(page, PLAY), -12, 90)
  )();
  await expect(phonePlays(page).locator(".swipe-row-actions")).toHaveCount(0);

  // Nor does a finger that slides across the row's menu.
  await action(page, `More for ${PLAY}`).tap();
  const menu = page.getByRole("menu", { name: `More for ${PLAY}` });
  await expect(menu).toBeVisible();
  await (
    await drag(page, menu.getByText("Add to playbook…"), -200)
  )();
  await expect(phonePlays(page).locator(".swipe-row-actions")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  await row(page, PLAY).tap();
  await expect(
    phoneBar(page).getByRole("heading", { name: PLAY, exact: true }),
  ).toBeVisible();
});
