import {
  createSharePublication,
  type Coordinate,
  type MovementPath,
  type PlayDocument,
} from "@chalk/domain";
import { offensiveStickThunderPlay } from "@chalk/test-fixtures";
import type { Locator, Page } from "@playwright/test";

import { expect as baseExpect, openSeededEditor, test } from "./fixtures";
import { inspector, openFold, startLine } from "./next-inspector";
import { openScrubber } from "./playback-dock";
import { answerShare, shareLink } from "./share-link";

/**
 * The football while a Play runs. It waits on the line of scrimmage, is
 * snapped to the quarterback, and leaves a man only along a Ball line the
 * Coach drew. The editor, the progression strip and a Share Link are each
 * driven, and each picture is of a fixed time on the clock.
 */

// The Share Link page loads in its own chunk, which a busy dev server can take
// a few seconds to build on first use.
const expect = baseExpect.configure({ timeout: 15_000 });

const football = (scope: Page | Locator): Locator =>
  scope.getByRole("img", { name: "Football", exact: true });

/** How far off a man's own mark he carries it, in frame pixels. */
const CARRIED = { x: 12, y: 9 };

/**
 * Who has the ball on the field as it is drawn: a man's id, or where it is
 * in frame pixels when nobody does.
 */
async function whoHasIt(field: Locator): Promise<string> {
  return field.evaluate((svg, carried) => {
    const spot = (mark: Element | null) => {
      const numbers = mark?.getAttribute("transform")?.match(/-?[\d.]+/g);
      return numbers ? { x: Number(numbers[0]), y: Number(numbers[1]) } : null;
    };
    const ball = spot(svg.querySelector("[data-scene-ball]"));
    if (!ball) return "no ball";
    for (const man of svg.querySelectorAll("[data-scene-player]")) {
      const at = spot(man);
      if (
        at &&
        Math.abs(ball.x - at.x - carried.x) < 0.01 &&
        Math.abs(ball.y - at.y - carried.y) < 0.01
      ) {
        return man.getAttribute("data-scene-player") ?? "";
      }
    }
    return `${Math.round(ball.x)}, ${Math.round(ball.y)}`;
  }, CARRIED);
}

const at = (lateralYards: number, depthYards: number): Coordinate => ({
  lateralYards,
  depthYards,
});

const stance = (id: string): Coordinate =>
  offensiveStickThunderPlay.players.find((player) => player.id === id)!
    .position;

function line(
  id: string,
  playerId: string,
  points: readonly Coordinate[],
  more: Partial<MovementPath> = {},
): MovementPath {
  return {
    id,
    kind: "route",
    playerId,
    points: [...points],
    branches: [],
    style: { line: "solid", ending: "arrow", color: "ink" },
    ...more,
  };
}

const ballLine = (
  id: string,
  playerId: string,
  points: readonly Coordinate[],
  delayMs: number,
): MovementPath =>
  line(id, playerId, points, {
    kind: "ball",
    style: { line: "dotted", ending: "arrow", color: "green" },
    timing: { delayMs, holdMs: 0 },
  });

const playOf = (
  id: string,
  name: string,
  paths: MovementPath[],
): PlayDocument => ({
  ...offensiveStickThunderPlay,
  id,
  name,
  paths,
  labels: [],
  assignments: [],
});

const deep = at(stance("x").lateralYards, 12);
const mesh = at(1, -5);

const shared = createSharePublication({
  id: "publication_football",
  title: "Ball handling",
  publishedAtMs: 1_764_460_800_000,
  entries: [
    playOf("play_throw", "Throw to X", [
      line("go", "x", [stance("x"), deep]),
      ballLine("throw", "q", [stance("q"), deep], 1200),
    ]),
    playOf("play_give", "Handoff behind a jet", [
      line("jet", "z", [stance("z"), at(9, -2.5)], { kind: "motion" }),
      // He leaves on his own count, so he is past the mesh when it gets there.
      line("run", "h", [stance("h"), mesh, at(2, 8)], {
        timing: { delayMs: 0, holdMs: 0 },
      }),
      ballLine("give", "q", [stance("q"), mesh], 600),
    ]),
    playOf("play_open", "Throw to open grass", [
      line("go", "x", [stance("x"), deep]),
      ballLine("away", "q", [stance("q"), at(15, 18)], 400),
    ]),
  ].map((play) => ({
    id: `entry_${play.id}`,
    playRevisionId: `revision_${play.id}`,
    play,
  })),
  presentation: { fieldStyle: "lines", playback: true, downloads: [] },
});

test("snaps the football to the quarterback when no Ball line is drawn", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const field = page.getByRole("img", {
    name: "Stick — Thunder football play",
  });
  await expect(football(field)).toHaveCount(0);

  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => whoHasIt(field)).toBe("q");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(football(field)).toBeVisible();

  await page.getByRole("slider", { name: "Scrub the play" }).focus();
  await page.keyboard.press("End");
  await expect.poll(() => whoHasIt(field)).toBe("q");
  await field.screenshot({ path: testInfo.outputPath("kept-by-q.png") });

  await page
    .getByRole("button", { name: "Reset positions", exact: true })
    .click();
  await expect(football(field)).toHaveCount(0);
});

test("throws the football along the Ball line a Coach draws", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The line is drawn with a mouse; a Share Link checks the throw in WebKit.",
  );
  await openSeededEditor(page);
  const field = page.getByRole("img", {
    name: "Stick — Thunder football play",
  });
  /** Where a point in the drawn frame is on the screen. */
  const onScreen = (x: number, y: number) =>
    field.evaluate(
      (svg, point) => {
        const matrix = (svg as unknown as SVGSVGElement).getScreenCTM()!;
        const { x, y } = new DOMPoint(point.x, point.y).matrixTransform(matrix);
        return { x, y };
      },
      { x, y },
    );
  // Z runs straight up the field, so the throw goes to the end of his route.
  const end = await field.locator('[data-scene-path="rz"]').evaluate((node) => {
    const path = node as unknown as SVGPathElement;
    const { x, y } = path.getPointAtLength(path.getTotalLength());
    return { x, y };
  });

  const quarterback = await onScreen(500, 478);
  await page.mouse.click(quarterback.x, quarterback.y);
  await startLine(page, "route");
  const target = await onScreen(end.x, end.y);
  await page.mouse.move(target.x, target.y);
  await page.mouse.click(target.x, target.y);
  await page.keyboard.press("Enter");
  await openFold(inspector(page), "Kind of line");
  await inspector(page)
    .getByRole("radiogroup", { name: "Kind of line" })
    .getByText("Ball", { exact: true })
    .click();
  await expect(
    field.locator('[data-scene-path-group][aria-label^="Q ball"]'),
  ).toHaveCount(1);

  await (await openScrubber(page)).focus();
  await page.keyboard.press("End");
  await expect.poll(() => whoHasIt(field)).toBe("z");
  await field.screenshot({ path: testInfo.outputPath("thrown-to-z.png") });

  // The progression strip prints the same frames, so all four have it.
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette
    .getByRole("textbox", { name: "Command palette" })
    .fill("Progression strip");
  const popup = page.waitForEvent("popup");
  await palette
    .getByRole("menuitem", { name: "Export: Progression strip — 4 frames" })
    .click();
  const strip = await popup;
  await expect(football(strip)).toHaveCount(4);
  await strip.screenshot({
    path: testInfo.outputPath("progression-strip.png"),
    fullPage: true,
  });
});

test("follows each Ball line on a Share Link", async ({ page }, testInfo) => {
  await answerShare(page, { outcome: "granted" }, shared);
  await page.goto(shareLink());
  const main = page.getByRole("main", { name: "Share Link" });
  const field = main.getByRole("img", { name: / football play$/ });
  const slider = main.getByRole("slider", { name: "Scrub the play" });
  /** Scrubs to `tenths` of a second after the first frame, or to the end. */
  const seek = async (tenths: number | "end") => {
    await slider.focus();
    await page.keyboard.press(tenths === "end" ? "End" : "Home");
    for (let step = 0; step < (tenths === "end" ? 0 : tenths); step += 1) {
      await page.keyboard.press("ArrowRight");
    }
    await expect
      .poll(() =>
        slider.evaluate((node) => {
          const { max, min, value } = node as HTMLInputElement;
          // The last step can stop short of an end that is not a whole tenth.
          return Number(max) - Number(value) < 100
            ? "end"
            : (Number(value) - Number(min)) / 100;
        }),
      )
      .toBe(tenths);
  };
  const open = async (name: string) => {
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.keyboard.press("ArrowRight");
    await expect(
      main.getByRole("img", { name: `${name} football play` }),
    ).toBeVisible();
  };

  // The quarterback holds it for the 1.2 seconds the line asks for.
  await expect(
    main.getByRole("img", { name: "Throw to X football play" }),
  ).toBeVisible();
  await expect(football(field)).toHaveCount(0);
  await seek(12);
  await expect.poll(() => whoHasIt(field)).toBe("q");
  await seek(15);
  await expect.poll(() => whoHasIt(field)).toMatch(/^\d+, \d+$/);
  await field.screenshot({ path: testInfo.outputPath("in-the-air.png") });
  await seek("end");
  await expect.poll(() => whoHasIt(field)).toBe("x");

  // It waits on the line of scrimmage while a man is in motion, and finds a
  // back who has already run through the mesh.
  await open("Handoff behind a jet");
  await seek(5);
  await expect.poll(() => whoHasIt(field)).toBe("500, 430");
  await field.screenshot({ path: testInfo.outputPath("before-the-snap.png") });
  await seek("end");
  await expect.poll(() => whoHasIt(field)).toBe("h");
  await field.screenshot({ path: testInfo.outputPath("handed-off.png") });

  // Nobody is at the end of this line, so nobody is given it.
  await open("Throw to open grass");
  await seek("end");
  await expect.poll(() => whoHasIt(field)).toMatch(/^\d+, \d+$/);
  await field.screenshot({ path: testInfo.outputPath("open-grass.png") });
});

test("holds the frame a Share Link is paused on", async ({
  page,
}, testInfo) => {
  await answerShare(page, { outcome: "granted" }, shared);
  await page.goto(shareLink());
  const main = page.getByRole("main", { name: "Share Link" });
  const field = main.getByRole("img", { name: "Throw to X football play" });
  const x = main.locator('[data-scene-player="x"]');
  await expect(x).toBeVisible();
  const start = await x.getAttribute("transform");

  await main.getByRole("button", { name: "Play" }).click();
  await expect(x).not.toHaveAttribute("transform", start!);
  await expect(main.locator('[data-scene-path="go-trail"]')).toHaveAttribute(
    "d",
    /L/,
  );
  await expect
    .poll(async () => Number(await field.getAttribute("data-playback-time")))
    .toBeGreaterThan(500);
  await main.getByRole("button", { name: "Pause" }).click();
  // The clock is where the run stopped, not back where it started.
  await expect(main.locator(".share-next-clock")).toHaveText(
    /^(0\.[5-9]|[12]\.\d)s \//,
  );
  await expect(x).not.toHaveAttribute("transform", start!);
  await expect(football(main)).toBeVisible();

  await main.getByRole("button", { name: "Reset positions" }).click();
  await expect(x).toHaveAttribute("transform", start!);
  await expect(football(main)).toHaveCount(0);
  await main.screenshot({
    path: testInfo.outputPath("share-after-reset.png"),
    animations: "disabled",
  });
});
