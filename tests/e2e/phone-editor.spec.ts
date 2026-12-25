import { type Page, test as blankTest } from "@playwright/test";

import { closeFirstStep, expect, headerCommand, test } from "./fixtures";
import {
  expectSheetHeight,
  backToPlays,
  openPhoneDetails,
  openPhoneMore,
  phoneBar,
  phoneDetails,
  phonePlays,
  phoneSheet,
  sheetSettled,
  sheetToPeek,
  sheetToRows,
  tapManOnPhone,
} from "./next-phone";
import { openFold, renamePlay } from "./next-inspector";

/**
 * The editor on a phone (issues #98 and #99): the status bar's controls stay
 * on the glass, and "Fit the field" fits the field to the stage it is in —
 * in both directions, because a phone held sideways is wide and shallow.
 */
const VIEWPORTS = [
  { name: "360×800", width: 360, height: 800 },
  { name: "375×667", width: 375, height: 667 },
  { name: "390×844", width: 390, height: 844 },
  { name: "430×932", width: 430, height: 932 },
  { name: "844×390", width: 844, height: 390 },
  { name: "926×428", width: 926, height: 428 },
];

interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * Where the drawing actually is on the glass, not where its element box is:
 * the frame and the Play drawn on it. An upright phone draws the field's
 * paper and markings past the frame to the card's edges (issue #172); the
 * card clips them, and they are field, not the drawing being fitted.
 */
const renderedFieldRect = (page: Page) =>
  page.evaluate((): Rect => {
    const svg = document.querySelector("svg.field-diagram");
    if (!(svg instanceof SVGSVGElement)) throw new Error("No field on screen.");
    let union: Rect | undefined;
    const toScreen = svg.getScreenCTM();
    if (toScreen) {
      const a = new DOMPoint(0, 0).matrixTransform(toScreen);
      const b = new DOMPoint(1000, 620).matrixTransform(toScreen);
      union = { left: a.x, top: a.y, right: b.x, bottom: b.y };
    }
    for (const node of svg.querySelectorAll("*")) {
      if (node.closest("defs")) continue;
      if (
        node.closest(
          ".field-paper, .yard-numbers, [data-field-yard-line], [data-field-sideline], [data-field-minor-mark]",
        )
      )
        continue;
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      union = union
        ? {
            left: Math.min(union.left, rect.left),
            top: Math.min(union.top, rect.top),
            right: Math.max(union.right, rect.right),
            bottom: Math.max(union.bottom, rect.bottom),
          }
        : {
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
          };
    }
    if (!union) throw new Error("The field drew nothing.");
    return union;
  });

const stageRect = (page: Page) =>
  page.evaluate((): Rect => {
    const stage = document.querySelector(".field-wrap");
    if (!stage) throw new Error("No stage on screen.");
    const rect = stage.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
  });

/** The phone bar's save state says the Play is stored on this device. */
const expectSavedOnThisDevice = (page: Page) =>
  expect(phoneBar(page).getByRole("status")).toHaveAccessibleName("Saved");

/**
 * Where a man stands on the glass: his own origin through the field's
 * transform, which is his centre whatever else is drawn about him — a
 * selection halo, the draw-a-route mark.
 */
const manOnGlass = (page: Page, id: string) =>
  page.evaluate((id) => {
    const man = document.querySelector<SVGGElement>(
      `[data-scene-player='${id}']`,
    );
    const matrix = man?.getScreenCTM();
    if (!matrix) throw new Error(`${id} is not on the field.`);
    const centre = new DOMPoint(0, 0).matrixTransform(matrix);
    return { x: centre.x, y: centre.y };
  }, id);

/**
 * Every viewport here is below the editor's floor, so the phone workspace is
 * what opens. The layout is a media-query effect that runs after mount and
 * the desktop editor renders for a frame before it, so wait for the phone
 * shell itself rather than racing that frame.
 */
const waitForPhoneWorkspace = async (page: Page) => {
  await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole("navigation", { name: "Drawing tools" }),
  ).toBeVisible();
};

const enterEditor = async (page: Page) => {
  await page.goto("/");
  await waitForPhoneWorkspace(page);
};

/**
 * One finger pressed, dragged and lifted. The press goes to whatever is under
 * it — a handle's target included — and the rest to the field, which holds
 * the gesture once it starts.
 */
const fingerDrag = async (
  page: Page,
  pointerId: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
) => {
  const send = (type: string, at: { x: number; y: number }, under: boolean) =>
    page.evaluate(
      ({ type, at, under, pointerId }) => {
        const target = under
          ? document.elementFromPoint(at.x, at.y)
          : document.querySelector("svg.field-diagram");
        if (!target) throw new Error("Nothing under the finger.");
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId,
            pointerType: "touch",
            isPrimary: true,
            button: type === "pointermove" ? -1 : 0,
            buttons: type === "pointerup" ? 0 : 1,
            clientX: at.x,
            clientY: at.y,
          }),
        );
      },
      { type, at, under, pointerId },
    );
  await send("pointerdown", from, true);
  for (let step = 1; step <= 6; step += 1) {
    await send(
      "pointermove",
      {
        x: from.x + ((to.x - from.x) * step) / 6,
        y: from.y + ((to.y - from.y) * step) / 6,
      },
      false,
    );
  }
  await send("pointerup", to, false);
};

for (const viewport of VIEWPORTS) {
  test.describe(`phone editor at ${viewport.name}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });

    test("fits the Play inside the stage", async ({ page }) => {
      await enterEditor(page);
      // A formation comes from Play details (ADR 0096).
      const drawer = await openPhoneDetails(page);
      await drawer.getByRole("button", { name: /^Formation, / }).click();
      await page
        .getByRole("dialog", { name: "Formations" })
        .getByText("Gun Doubles Right", { exact: true })
        .click();
      await expect(page.locator("[data-scene-player]")).toHaveCount(11);
      // The pick was the errand: the drawer puts itself away.
      await expect(phoneDetails(page)).toHaveCount(0);

      // More fits the Play: the field is cut to the men, so its edges may
      // run past the stage while every man stays on it.
      const more = await openPhoneMore(page);
      await more.getByRole("menuitem", { name: "Zoom to fit" }).tap();
      await expect(more).toBeHidden();
      await sheetSettled(page);

      const stage = await stageRect(page);
      const field = await renderedFieldRect(page);
      const slack = 1;
      const men = await page
        .locator("[data-scene-player]")
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const box = node.getBoundingClientRect();
            return { left: box.left, right: box.right };
          }),
        );
      expect(Math.min(...men.map(({ left }) => left))).toBeGreaterThanOrEqual(
        stage.left - slack,
      );
      expect(Math.max(...men.map(({ right }) => right))).toBeLessThanOrEqual(
        stage.right + slack,
      );

      // Fit is a fit, not a sliver: the drawing fills one axis of the stage.
      const stageWidth = stage.right - stage.left;
      const stageHeight = stage.bottom - stage.top;
      const fieldWidth = field.right - field.left;
      const fieldHeight = field.bottom - field.top;
      expect(
        Math.max(fieldWidth / stageWidth, fieldHeight / stageHeight),
      ).toBeGreaterThan(0.85);

      // Both halves of the field are on the glass: a man above the line of
      // scrimmage and a man below it.
      const players = page.locator("[data-scene-player]");
      const boxes = await players.evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().top),
      );
      expect(Math.min(...boxes)).toBeGreaterThanOrEqual(stage.top - slack);
      expect(Math.max(...boxes)).toBeLessThanOrEqual(stage.bottom + slack);
    });
  });
}

/**
 * The phone workspace (issue #92): a Coach on a phone gets the editor laid
 * out for the phone — every action reachable by touch,
 * the field with most of the glass, the draft kept through the inspector's
 * sheet and a turn of the phone.
 */
const WORKSPACES = [
  { name: "360×800", width: 360, height: 800 },
  { name: "390×844", width: 390, height: 844 },
  { name: "430×932", width: 430, height: 932 },
  { name: "844×390", width: 844, height: 390 },
];

const insideViewport = async (
  page: Page,
  locator: import("@playwright/test").Locator,
  viewport: { width: number; height: number },
) => {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  expect(box, await locator.evaluate((node) => node.outerHTML)).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 0.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 0.5);
  return box!;
};

for (const viewport of WORKSPACES) {
  test.describe(`phone workspace at ${viewport.name}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });

    test("puts every action within reach and gives the field the glass", async ({
      page,
    }) => {
      await enterEditor(page);
      await withinReach(page, viewport);
    });

    test("edits by touch and keeps the draft through the sheet and a turn", async ({
      page,
    }) => {
      await enterEditor(page);
      await keepDraft(page, viewport);
    });

    test("picks the man a finger taps, shoulder to shoulder on the line", async ({
      page,
    }) => {
      await enterEditor(page);
      await expect(page.locator("[data-scene-player]")).toHaveCount(11);
      const ids = await page
        .locator("[data-scene-player]")
        .evaluateAll((men) =>
          men.map((man) => man.getAttribute("data-scene-player")!),
        );
      // The quarterback first, so his draw-a-route mark is standing over the
      // center when the center is tapped next — and, held sideways, so the
      // Quick calls tray comes up under the finger that picked him, where
      // WebKit hands it the lift. Then every other man in turn.
      const order = [
        "q",
        "ol2",
        ...ids.filter((id) => id !== "q" && id !== "ol2"),
      ];
      for (const id of order) {
        const at = await manOnGlass(page, id);
        await page.touchscreen.tap(at.x, at.y);
        await expect(
          page.locator("[data-scene-player].selected"),
          `a tap on ${id}`,
        ).toHaveAttribute("data-scene-player", id);
        await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
      }
      // Tapping men moved none of them.
      await expect(headerCommand(page, "Undo")).toBeDisabled();
    });

    test("opens the header's menus over the assignments sheet, not under it", async ({
      page,
    }) => {
      await enterEditor(page);
      await moreOverSheet(page, viewport);
    });

    test("gives a picked man his routes in one tap", async ({ page }) => {
      await enterEditor(page);
      const tray = page.getByRole("navigation", { name: "Quick calls" });
      await expect(tray).toHaveCount(0);

      // Tap the quarterback, who carries no route in the seeded Play.
      const routes = await page.locator("[data-scene-path]").count();
      // No tray comes up. His calls are in his rows of the
      // sheet, and one tap there draws his line.
      await tapManOnPhone(page, "q");
      await expect(tray).toHaveCount(0);
      const sheet = await sheetToRows(page);
      const drop = sheet
        .getByRole("group", { name: "Quick pass calls" })
        .getByRole("button", { name: "3-step drop" });
      const dropBox = await insideViewport(page, drop, viewport);
      expect(dropBox.height).toBeGreaterThanOrEqual(44);
      await drop.tap();
      await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);
      await expectSavedOnThisDevice(page);
      // The call puts the sheet down to the field (ADR 0058). His rows,
      // raised again, mark it as his.
      await expectSheetHeight(page, "peek");
      await sheetToRows(page);
      await openFold(sheet, "Call");
      await expect(drop).toHaveAttribute("aria-pressed", "true");
      await expect(tray).toHaveCount(0);
    });

    test("moves a picked man under a finger that lands a little high, and still draws from his dot", async ({
      page,
    }) => {
      await enterEditor(page);
      const routes = await page.locator("[data-scene-path]").count();
      // The Z, split out alone: nobody stands within a finger's reach of
      // him, so the drag measures only his own handle.
      const man = page.locator("[data-scene-player='z']");
      const centerOf = async () => {
        const at = (await man
          .locator("circle, rect, path")
          .first()
          .boundingBox())!;
        return { x: at.x + at.width / 2, y: at.y + at.height / 2 };
      };
      const picked = await centerOf();
      await page.touchscreen.tap(picked.x, picked.y);
      // Picking him brings up his tray, and the field fits itself to what is
      // left of the stage — so he is found again once it has settled.
      await expect(page.locator('[data-route-dot="z"]')).toHaveCount(1);
      const dot = page.locator(".route-dot");
      await expect(dot).toBeVisible();
      let center = await centerOf();
      await expect
        .poll(async () => {
          const was = center;
          center = await centerOf();
          return Math.hypot(center.x - was.x, center.y - was.y);
        })
        .toBeLessThan(0.5);
      // The dot sits clear of where a finger on him lands, about twice as far
      // up as it used to.
      const mark = (await dot.boundingBox())!;
      expect(center.y - (mark.y + mark.height)).toBeGreaterThanOrEqual(18);

      // A thumb comes down a touch above his middle, under the handle's
      // target, and drags him in from the sideline: he moves, and nothing is
      // drawn.
      const before = await man.getAttribute("transform");
      const press = { x: center.x, y: center.y - 14 };
      expect(
        await page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("class"),
          press,
        ),
      ).toBe("route-dot-hit");
      await fingerDrag(page, 81, press, { x: press.x - 50, y: press.y });
      await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
      await expect(man).not.toHaveAttribute("transform", before!);
      await expect(page.locator("[data-scene-path]")).toHaveCount(routes);

      // The dot itself still starts his route.
      const moved = (await dot.boundingBox())!;
      const grip = {
        x: moved.x + moved.width / 2,
        y: moved.y + moved.height / 2,
      };
      await fingerDrag(page, 82, grip, { x: grip.x + 40, y: grip.y - 60 });
      await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);
    });

    test("puts the blue dot away when a tap on the grass clears the field", async ({
      page,
    }) => {
      await enterEditor(page);
      const routes = await page.locator("[data-scene-path]").count();
      // The Y, not the quarterback: held sideways, the tray that opens for a
      // picked man lands where the quarterback was, under the lifting finger.
      // The Y stands clear of anyone a finger could take for him.
      const symbol = page
        .locator("[data-scene-player='y']")
        .locator("circle, rect, path")
        .first();
      const at = (await symbol.boundingBox())!;
      await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
      const dot = page.locator("[data-route-dot]");
      await expect(page.locator('[data-route-dot="y"]')).toHaveCount(1);

      // A route from his dot: the dot, a break, Done. He is measured again,
      // because the tray moved the field when it opened.
      const moved = (await symbol.boundingBox())!;
      const start = {
        x: moved.x + moved.width / 2,
        y: moved.y + moved.height / 2,
      };
      const handle = (await page.locator(".route-dot").boundingBox())!;
      await page.touchscreen.tap(
        handle.x + handle.width / 2,
        handle.y + handle.height / 2,
      );
      await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);
      await page.touchscreen.tap(start.x + 40, start.y - 50);
      await page.getByRole("button", { name: "Finish the route — ⏎" }).tap();
      await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
      // The new route takes the place of the one he had.
      await expect(page.locator("[data-scene-path]")).toHaveCount(routes);

      // A tap on bare grass puts everything down, the dot with it: a finger
      // never hovered him, so nothing is left offering it. The low corner,
      // because the note that the play changed rides along the top.
      const field = (await page
        .locator("svg.field-diagram")
        .first()
        .boundingBox())!;
      await page.touchscreen.tap(field.x + 16, field.y + field.height - 16);
      await expect(page.locator("[data-selected-path]")).toHaveCount(0);
      await expect(page.locator("[data-scene-player].selected")).toHaveCount(0);
      await expect(dot).toHaveCount(0);
    });

    test("keeps an update notice's action whole inside the width", async ({
      page,
    }) => {
      await enterEditor(page);
      await page.evaluate(() => {
        const stage = document.querySelector(".editor-stage");
        if (!stage) throw new Error("No stage.");
        const host = document.createElement("div");
        host.className = "lifecycle-notices";
        host.innerHTML =
          '<div class="notice update" role="status"><span data-notice-text>A new version of Chalk is ready. Your saved work stays on this device.</span><button type="button">Update now</button></div>';
        stage.prepend(host);
      });
      const text = await insideViewport(
        page,
        page.locator("[data-notice-text]"),
        viewport,
      );
      const action = await insideViewport(
        page,
        page.getByRole("button", { name: "Update now" }),
        viewport,
      );
      const overlap =
        action.x < text.x + text.width &&
        text.x < action.x + action.width &&
        action.y < text.y + text.height &&
        text.y < action.y + action.height;
      expect(overlap).toBe(false);
    });
  });
}

test.describe("phone workspace at 400×496", () => {
  test.use({
    viewport: { width: 400, height: 496 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });

  test("opens straight into the editor with the destinations and the save state on the glass", async ({
    page,
  }) => {
    await enterEditor(page);
    await expect(page.getByText("Read only", { exact: true })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Edit on this screen" }),
    ).toHaveCount(0);
    const viewport = { width: 400, height: 496 };
    // The phone bar, and the list's Playbooks, Game Plans and "New play".
    await insideViewport(page, phoneBar(page), viewport);
    await expectSavedOnThisDevice(page);
    const plays = await backToPlays(page);
    for (const name of ["Playbooks", "Game Plans", "New play"]) {
      await insideViewport(
        page,
        plays.getByRole("button", { name, exact: true }),
        viewport,
      );
    }
    await page.screenshot({
      path: test.info().outputPath("phone-400x496.png"),
    });
  });
});

/**
 * The first launch on a phone (issue #96): no seed, no fixture — a blank
 * device, a formation, a name, a route, a save, a reload, and the Play is
 * there to pick up again.
 */
blankTest.describe("first launch on a phone at 390×844", () => {
  blankTest.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });

  blankTest(
    "saves the first play by touch and finds it after a reload",
    async ({ page }) => {
      const failures: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") failures.push(message.text());
      });
      await page.goto("/");
      // A new device lists the one Play it has, not drawn on yet.
      await phonePlays(page).locator("[data-play]").tap();
      await waitForPhoneWorkspace(page);
      // Formations comes up over a new device's first Play. This test names
      // the Play first, so it puts the browser away and comes back to it.
      await closeFirstStep(page);
      await saveFirstPlay(page);
      expect(failures).toEqual([]);
    },
  );
});

/** The open Play's name, as the phone bar heads itself with it. */
const barTitle = (page: Page) =>
  phoneBar(page).getByRole("heading", { level: 1 });

/** A formation from Play details, its set put down after. */
async function formationFromDrawer(page: Page): Promise<void> {
  const drawer = await openPhoneDetails(page);
  await drawer.getByRole("button", { name: /^Formation, / }).tap();
  await page
    .getByRole("dialog", { name: "Formations" })
    .getByText("Gun Doubles Right", { exact: true })
    .tap();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  // The pick was the errand: the drawer puts itself away.
  await expect(phoneDetails(page)).toHaveCount(0);
  // A set put on picks every man in it; Escape puts the pick down.
  await page.keyboard.press("Escape");
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 15_000 });
}

/**
 * A line by taps: the first man, the Draw button in
 * his rows, a break or two, and Finish in the capsule over the field.
 */
async function lineByTaps(page: Page, breaks: number): Promise<void> {
  const symbol = page
    .locator("[data-scene-player]")
    .first()
    .locator("circle, rect, path")
    .first();
  await sheetSettled(page);
  const at = (await symbol.boundingBox())!;
  await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
  await sheetToRows(page);
  // The first man in the set is a lineman, whose Block row is open while he
  // has no block.
  await phoneSheet(page)
    .getByRole("button", { name: /^Draw / })
    .first()
    .tap();
  // The sheet keeps one row while the line is drawn, and the field takes
  // the room, so the man is measured again.
  await expectSheetHeight(page, "drawing");
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);
  await sheetSettled(page);
  const moved = (await symbol.boundingBox())!;
  const start = { x: moved.x + moved.width / 2, y: moved.y + moved.height / 2 };
  await page.touchscreen.tap(start.x, start.y - 40);
  if (breaks > 1) await page.touchscreen.tap(start.x + 40, start.y - 40);
  await page.getByRole("button", { name: "Finish the route — ⏎" }).tap();
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
}

/**
 * Every action within reach (#280, W-000018): the phone
 * bar, the tool row, the sheet's peek, the list's "New play" and More, and
 * the field with most of the glass, and Play details' Play type row.
 */
async function withinReach(
  page: Page,
  viewport: { width: number; height: number },
) {
  const bar = phoneBar(page);
  expect(
    (await insideViewport(page, bar, viewport)).height,
  ).toBeLessThanOrEqual(60);
  for (const name of ["Back to plays", "Undo", "Redo", "More"]) {
    await insideViewport(page, bar.getByRole("button", { name }), viewport);
  }
  // The row's own buttons. Select and Hand are held to 40 px in
  // phone-select-and-hand.spec.ts.
  const tools = page.locator('nav[aria-label="Drawing tools"] > button');
  const toolCount = await tools.count();
  expect(toolCount).toBeGreaterThanOrEqual(3);
  for (let index = 0; index < toolCount; index += 1) {
    const tool = tools.nth(index);
    if (!(await tool.isVisible())) continue;
    const box = await insideViewport(page, tool, viewport);
    expect(box.width).toBeGreaterThanOrEqual(32);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await insideViewport(
    page,
    phoneSheet(page).getByRole("button", { name: /^Show all \d+$/ }),
    viewport,
  );

  // The list's "New play" starts a Play; Present rides in More.
  const plays = await backToPlays(page);
  await insideViewport(
    page,
    plays.getByRole("button", { name: "New play", exact: true }),
    viewport,
  );
  await plays.locator("[data-play][aria-current=page]").tap();
  const drawer = await openPhoneDetails(page);
  await insideViewport(
    page,
    drawer.locator('[data-row="play-type"] > button'),
    viewport,
  );
  await drawer.getByRole("button", { name: "Close Play details" }).tap();
  const more = await openPhoneMore(page);
  await expect(more.getByRole("menuitem", { name: /^New play/ })).toHaveCount(
    0,
  );
  await expect(more.getByRole("menuitem", { name: "Present" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(more).toBeHidden();

  // The field is most of the glass, not a strip between panels.
  const stage = await insideViewport(
    page,
    page.locator(".field-wrap"),
    viewport,
  );
  expect(stage.height / viewport.height).toBeGreaterThan(0.5);
  expect(stage.width / viewport.width).toBeGreaterThan(0.9);
  await page.screenshot({
    path: test.info().outputPath(`phone-reach-${viewport.width}.png`),
  });
}

/**
 * The draft through the sheet, a turn and a reload: a new
 * name from a tap on the bar's title, its formation and its new line.
 */
async function keepDraft(
  page: Page,
  viewport: { width: number; height: number },
) {
  const sheet = phoneSheet(page);
  await expectSheetHeight(page, "peek");
  // The sheet's box runs on below the glass under its peek, so its head is
  // what has to be on the glass, the full width.
  const head = await insideViewport(
    page,
    sheet.locator(".next-sheet-head").first(),
    viewport,
  );
  expect(head.width).toBeGreaterThan(viewport.width * 0.9);
  const name = "Phone draft";
  await renamePlay(page, name);
  await expectSavedOnThisDevice(page);
  await formationFromDrawer(page);

  // The Play survives the sheet coming and going and the phone turning.
  await sheet.getByRole("button", { name: /^Show all \d+$/ }).tap();
  await expectSheetHeight(page, "all");
  await sheetToPeek(page);
  await expect(barTitle(page)).toHaveText(name);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await page.setViewportSize({
    width: viewport.height,
    height: viewport.width,
  });
  await expect(barTitle(page)).toHaveText(name);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await insideViewport(
    page,
    phoneBar(page).getByRole("button", { name: "More" }),
    { width: viewport.height, height: viewport.width },
  );
  await page.setViewportSize({
    width: viewport.width,
    height: viewport.height,
  });
  await expectSavedOnThisDevice(page);

  // A line by taps.
  const routes = await page.locator("[data-scene-path]").count();
  await lineByTaps(page, 2);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);
  await expectSavedOnThisDevice(page);

  await phoneBar(page).locator('[data-command="undo"]').tap();
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
  await phoneBar(page).locator('[data-command="redo"]').tap();
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);
  await expectSavedOnThisDevice(page);

  // A reload opens on the same Play, ready to draw.
  await page.reload();
  await waitForPhoneWorkspace(page);
  await expect(
    page.getByRole("img", { name: `${name} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Read only", { exact: true })).toHaveCount(0);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);
  await page.screenshot({
    path: test.info().outputPath(`phone-draft-${viewport.width}.png`),
  });
}

/** Every row of More is on top of the sheet's peek. */
async function moreOverSheet(
  page: Page,
  viewport: { width: number; height: number },
) {
  await expectSheetHeight(page, "peek");
  const more = await openPhoneMore(page);
  const items = more.getByRole("menuitem");
  const count = await items.count();
  expect(count).toBeGreaterThan(4);
  for (let index = 0; index < count; index += 1) {
    const item = items.nth(index);
    await item.scrollIntoViewIfNeeded();
    const box = (await item.boundingBox())!;
    if (box.y + box.height / 2 > viewport.height) continue;
    const onTop = await page.evaluate(
      ([x, y]) => {
        const hit = document.elementFromPoint(x!, y!);
        return Boolean(hit?.closest(".next-phone-more"));
      },
      [box.x + box.width / 2, box.y + box.height / 2],
    );
    expect(onTop, await item.innerText()).toBe(true);
  }
  await page.screenshot({
    path: test.info().outputPath(`phone-more-${viewport.width}.png`),
  });
  await page.keyboard.press("Escape");
}

/**
 * The first launch: the first Play opens as "Untitled
 * play", takes a name from a tap on the bar's title, a formation and a
 * line, and keeps all three through a reload.
 */
async function saveFirstPlay(page: Page) {
  await expect(barTitle(page)).toHaveText("Untitled play");
  await expect(page.locator("[data-scene-player]")).toHaveCount(0);
  await renamePlay(page, "First play on a phone");
  await expect(barTitle(page)).toHaveText("First play on a phone");
  await formationFromDrawer(page);
  await expectSavedOnThisDevice(page);
  await lineByTaps(page, 1);
  await expect(page.locator("[data-scene-path]")).toHaveCount(1);
  await expectSavedOnThisDevice(page);

  await page.reload();
  await waitForPhoneWorkspace(page);
  await expect(
    page.getByRole("img", { name: "First play on a phone football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(barTitle(page)).toHaveText("First play on a phone");
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(1);
  await expectSavedOnThisDevice(page);
  await page.screenshot({
    path: blankTest.info().outputPath("phone-first-play.png"),
  });
}
