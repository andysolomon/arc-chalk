import { type Page } from "@playwright/test";
import {
  expect,
  headerCommand,
  savedOnDevice,
  shellUnderTest,
  test,
  undoCommand,
} from "./fixtures";
import {
  addAlternateRoute,
  addChoiceButton,
  drawLine,
  expectFreeDraw,
  hisRouteNames,
  inShell,
  inspector,
  linePanel,
  linePanelNamed,
  manPanel,
  openFold,
  openNextFold,
} from "./next-inspector";
import { openPresent } from "./next-chrome";

/**
 * Drives real pointer gestures through the production field: the unified
 * input machine behind them must select like the original, commit exactly one
 * undoable transaction per completed gesture, and abandon a cancelled one.
 */

const VIEWBOX_WIDTH = 1000;
const VIEWBOX_HEIGHT = 620;

const field = (page: Page) => page.locator("svg.field-diagram").first();

/**
 * Converts frame coordinates to client coordinates, through whatever part of
 * the frame is currently on screen. Reading the camera rather than assuming
 * the whole frame is what lets the same helper work zoomed in.
 */
async function fieldPoint(
  page: Page,
  x: number,
  y: number,
): Promise<{ x: number; y: number }> {
  const element = field(page);
  const box = await element.boundingBox();
  if (!box) throw new Error("The field is not on screen.");
  const [viewX, viewY, viewWidth, viewHeight] = (
    (await element.getAttribute("viewBox")) ??
    `0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`
  )
    .split(" ")
    .map(Number) as [number, number, number, number];
  return {
    x: box.x + ((x - viewX) / viewWidth) * box.width,
    y: box.y + ((y - viewY) / viewHeight) * box.height,
  };
}

async function playerCenter(
  page: Page,
  id: string,
): Promise<{ x: number; y: number }> {
  const transform = await page
    .locator(`[data-scene-player="${id}"]`)
    .getAttribute("transform");
  const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(transform ?? "");
  if (!match) throw new Error(`Player ${id} has no position.`);
  return fieldPoint(page, Number(match[1]), Number(match[2]));
}

/**
 * Where a man stands on the field, in the frame the field is drawn in. Client
 * pixels move when a panel grows and the field reflows around it; these do
 * not, so they are what to compare a Play against itself with.
 */
async function playerAt(
  page: Page,
  id: string,
): Promise<{ x: number; y: number }> {
  const transform = await page
    .locator(`[data-scene-player="${id}"]`)
    .getAttribute("transform");
  const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(transform ?? "");
  if (!match) throw new Error(`Player ${id} has no position.`);
  return { x: Number(match[1]), y: Number(match[2]) };
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
}

/**
 * Below 1024 px the inspector is a drawer that starts closed (issue #68),
 * so a test that reads the selected object's panel opens it first.
 */
async function revealInspector(page: Page): Promise<void> {
  const stub = page.getByRole("button", { name: "Inspector", exact: true });
  if (!(await stub.isVisible())) return;
  // By key, so an open context menu's backdrop does not take the press.
  await stub.focus();
  await page.keyboard.press("Enter");
}

async function openEditor(page: Page): Promise<void> {
  await page.goto("/");
  // The first load of a cold dev server can take a while to serve.
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
}

/**
 * A point on the choice off Z's stem. The new shell's iPad draws a
 * narrower field, where the choice's "YES / NO" covers the middle of it,
 * so the point there is nearer the choice's tip.
 */
const choicePoint: [number, number] = inShell([899, 208], [910, 135]);

/** What the field says once a step is done, with its own Undo. */
const fieldToast = (page: Page) =>
  page.locator(".editor-stage").getByRole("status");

/**
 * The defensive call on an offensive play is the sidebar's Shadow defense
 * row (issue #64, ADR 0058); its value says what is on the field.
 */
const opponentLook = (page: import("@playwright/test").Page) =>
  page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: /^Shadow defense/ });

test("drags a Player and his route as one undoable step", async ({ page }) => {
  await openEditor(page);

  const before = await page
    .locator('[data-scene-player="x"]')
    .getAttribute("transform");
  const routeBefore = await page
    .locator('[data-scene-path="rx"]')
    .getAttribute("d");

  const start = await playerCenter(page, "x");
  await drag(page, start, { x: start.x + 50, y: start.y + 30 });

  await expect(page.locator('[data-scene-player="x"]')).not.toHaveAttribute(
    "transform",
    before!,
  );
  // The route came along with the man running it.
  await expect(page.locator('[data-scene-path="rx"]')).not.toHaveAttribute(
    "d",
    routeBefore!,
  );
  await expect(savedOnDevice(page)).toBeVisible();

  const undo = undoCommand(page);
  await undo.expectTitle("Undo Move Player");
  await undo.click();
  await expect(page.locator('[data-scene-player="x"]')).toHaveAttribute(
    "transform",
    before!,
  );
  await expect(page.locator('[data-scene-path="rx"]')).toHaveAttribute(
    "d",
    routeBefore!,
  );
});

test("marquee selects the line, and Backspace leaves the men on the field", async ({
  page,
}) => {
  await openEditor(page);

  // A rectangle of empty grass around the five offensive linemen. It starts
  // well clear of the nearest of them, because a finger is owed forty-four
  // pixels of him and on a tablet that is a good deal of the frame.
  await drag(
    page,
    await fieldPoint(page, 400, 400),
    await fieldPoint(page, 600, 458),
  );
  await expect(page.locator("[data-scene-player].selected")).toHaveCount(5);

  // Eleven a side is the roster (ADR 0052): Backspace clears what the line
  // was given, and the linemen have nothing drawn, so the Play is untouched.
  const undo = undoCommand(page);
  await undo.expectNothing();
  await page.keyboard.press("Backspace");
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
  await undo.expectNothing();
});

test("trashes the selection from the tool rail", async ({ page }) => {
  await openEditor(page);

  const rail = page.getByRole("navigation", { name: "Drawing tools" });
  const trash = rail.getByRole("button", { name: "Delete selection — ⌫" });
  await expect(trash).toBeDisabled();

  const start = await playerCenter(page, "x");
  await page.mouse.click(start.x, start.y);
  await expect(page.locator('[data-scene-player="x"]')).toHaveClass(/selected/);
  await expect(trash).toBeEnabled();

  // Eleven a side is the roster (ADR 0052): X keeps his stance and loses
  // what he was given, the route drawn from it.
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
  await trash.click();
  await expect(page.locator('[data-scene-player="x"]')).toHaveCount(1);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(5);
  await expect(trash).toBeDisabled();

  const undo = undoCommand(page);
  await undo.expectTitle("Undo Clear his lines");
  await undo.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
});

test("Escape abandons a drag; arrows nudge as their keyboard alternative", async ({
  page,
}) => {
  await openEditor(page);

  const before = await page
    .locator('[data-scene-player="q"]')
    .getAttribute("transform");
  const undo = undoCommand(page);
  await undo.expectNothing();

  const start = await playerCenter(page, "q");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 80, start.y - 40, { steps: 4 });
  await page.keyboard.press("Escape");
  await page.mouse.up();

  await expect(page.locator('[data-scene-player="q"]')).toHaveAttribute(
    "transform",
    before!,
  );
  await undo.expectNothing();

  // The keyboard route to the same move: select, then nudge.
  await page.mouse.click(start.x, start.y);
  await expect(page.locator('[data-scene-player="q"]')).toHaveClass("selected");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-scene-player="q"]')).not.toHaveAttribute(
    "transform",
    before!,
  );
  await undo.expectTitle("Undo Move Player");
});

test("draws a route from the selected man's inspector and commits it once", async ({
  page,
}) => {
  await openEditor(page);
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);

  // Pick the Quarterback out; his inspector offers the line by hand
  // (ADR 0052), and the field takes the breaks from there.
  const start = await playerCenter(page, "q");
  await page.mouse.click(start.x, start.y);
  await expect(page.locator('[data-scene-player="q"]')).toHaveClass(/selected/);
  await inShell(
    page
      .getByRole("group", { name: "Draw by hand" })
      .getByRole("button", { name: /^Route/ }),
    drawLine(page, "route"),
  ).click();

  // Break downfield, then out. The preview is measured by its path data: a
  // straight vertical line has no bounding box, so visibility would say
  // "hidden" about a preview that is drawing fine.
  const preview = page.locator("[data-drawing-preview]");
  // The stem starts on the Quarterback. The live overlay may round the
  // cursor by a fraction of a pixel, so this is the start, not the exact
  // string of both ends.
  await expect(preview).toHaveAttribute("d", /^M 500 478 L 500 /);

  await page.mouse.move(start.x, start.y - 60);
  // Snap constrains the break to a 10 degree step — here straight
  // downfield, so the preview keeps the Quarterback's lateral position.
  await expect(preview).toHaveAttribute("d", /^M 500 478 L 500 \d/);
  await page.mouse.click(start.x, start.y - 60);
  await page.mouse.click(start.x + 70, start.y - 60);
  await page.keyboard.press("Enter");

  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);
  await expect(savedOnDevice(page)).toBeVisible();

  // Finishing leaves the line picked out, ready to be shaped.
  await expect(page.locator(".field-wrap")).toHaveAttribute(
    "data-tool",
    "select",
  );

  const undo = undoCommand(page);
  await undo.expectTitle("Undo Draw route");
  await undo.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
});

test("leaves a half-drawn route alone when Enter is pressed in Present", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
  const start = await playerCenter(page, "q");
  await page.mouse.click(start.x, start.y);
  await inShell(
    page
      .getByRole("group", { name: "Draw by hand" })
      .getByRole("button", { name: /^Route/ }),
    drawLine(page, "route"),
  ).click();
  await page.mouse.click(start.x, start.y - 60);
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);

  // Enter on a control in Present belongs to that control. It never ends
  // the route left in hand on the editor.
  const present = await openPresent(page);
  await present.getByRole("button", { name: "Reset positions" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(present).toBeHidden();
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);
  await page
    .locator(".field-wrap")
    .screenshot({ path: testInfo.outputPath("route-still-in-hand.png") });
});

test("brings the folded inspector back on the man clicked, not the man dragged", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const inspector = page.getByRole("complementary", {
    name: "Play inspector",
  });
  const fold = () =>
    inspector.getByRole("button", { name: "Hide the inspector" }).click();
  await fold();
  await expect(inspector).toHaveCount(0);

  // A drag only moves him; the panels stay as the Coach left them.
  const quarterback = await playerCenter(page, "q");
  await drag(page, quarterback, { x: quarterback.x + 40, y: quarterback.y });
  await expect(page.locator('[data-scene-player="q"]')).toHaveClass(/selected/);
  await expect(inspector).toHaveCount(0);

  // Picking a man without a pointer brings the inspector back on him
  // (ADR 0016).
  const fieldItem = page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: "Z offense player" });
  await fieldItem.focus();
  await page.keyboard.press("Enter");
  await expect(fieldItem).toHaveAttribute("aria-pressed", "true");
  await expect(
    inspector.getByRole("textbox", { name: "Tag under" }),
  ).toHaveValue(/^thunder$/i);

  // So does a click, which picks him out for his assignment.
  await page.keyboard.press("Escape");
  await fold();
  await expect(inspector).toHaveCount(0);
  const receiver = await playerCenter(page, "x");
  await page.mouse.click(receiver.x, receiver.y);
  await expect(page.locator('[data-scene-player="x"]')).toHaveClass(/selected/);
  await expect(
    inspector.getByRole("textbox", { name: "Tag under" }),
  ).toHaveValue(/^flat$/i);
  await expect(inspector.getByText("Quick routes")).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("inspector-back-on-pick.png"),
  });
});

test("draws from the blue dot and abandons a route on Escape", async ({
  page,
}) => {
  await openEditor(page);

  // Selecting a Player offers his draw-a-route dot.
  const start = await playerCenter(page, "q");
  await page.mouse.click(start.x, start.y);
  const dot = page.locator('[data-route-dot="q"]');
  await expect(dot).toBeVisible();

  await dot.click();
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);
  await page.mouse.move(start.x, start.y - 50);
  await page.mouse.click(start.x, start.y - 50);

  // Escape abandons it: no route, no transaction, nothing to undo.
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
  await undoCommand(page).expectNothing();
});

test("retains a blue-dot drag on release, finishes on Enter, and undoes once", async ({
  page,
}) => {
  await openEditor(page);
  const start = await playerCenter(page, "q");
  await page.mouse.click(start.x, start.y);
  const dot = page.locator('[data-route-dot="q"]');
  const box = (await dot.boundingBox())!;
  await drag(
    page,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    { x: start.x + 80, y: start.y - 120 },
  );
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Draw route");
  await undo.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
});

test("draws a route by hand off the blue dot with Free draw off, and keeps it in hand (ADR 0056)", async ({
  page,
}) => {
  await openEditor(page);
  const start = await playerCenter(page, "z");
  await page.mouse.click(start.x, start.y);
  // The new shell offers Free draw only while a line is in hand; the bar
  // below says it is off.
  if (shellUnderTest === "old") {
    await expect(
      page
        .getByRole("group", { name: "Draw by hand" })
        .getByRole("switch", { name: "Free draw" }),
    ).toHaveAttribute("aria-checked", "false");
  }
  const dot = page.locator('[data-route-dot="z"]');
  const box = (await dot.boundingBox())!;
  const press = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

  // A stem, then a wheel bending in toward the ball — the shape of a hand.
  await page.mouse.move(press.x, press.y);
  await page.mouse.down();
  await page.mouse.move(press.x, press.y - 90, { steps: 8 });
  for (let step = 1; step <= 10; step += 1) {
    const angle = (step / 10) * (Math.PI / 2);
    await page.mouse.move(
      press.x - 80 * (1 - Math.cos(angle)),
      press.y - 90 - 80 * Math.sin(angle),
    );
  }
  // While it is drawn it is ink under the pointer, not a dashed aim line.
  const preview = page.locator("[data-drawing-preview]");
  await expect(preview).toHaveAttribute("data-drawing-mode", "breaks");
  await expect(preview).not.toHaveAttribute("stroke-dasharray", /.+/);
  await page.mouse.up();

  // Lifting keeps the line in hand, shaped as drawn, for Done or a break.
  await expect(preview).toHaveCount(1);
  await expect(preview).toHaveAttribute("d", / L .* L .* L /);
  const bar = page.getByRole("group", { name: "Route in hand" });
  await expectFreeDraw(page, false);
  await bar.getByRole("button", { name: "Finish the route — ⏎" }).click();

  await expect(preview).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);
  // The wheel arrives as a curve, not a single straight stem.
  await expect(page.locator("[data-scene-path]").last()).toHaveAttribute(
    "d",
    / Q /,
  );
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Draw route");
  await undo.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
});

test("keeps every sample of a route drawn off the dot when moves outrun frames (ADR 0056)", async ({
  page,
}) => {
  await openEditor(page);
  const start = await playerCenter(page, "z");
  await page.mouse.click(start.x, start.y);
  const box = (await page.locator('[data-route-dot="z"]').boundingBox())!;
  const press = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // A stem, then a wheel bending in toward the ball.
  const stroke: { x: number; y: number }[] = [];
  for (let step = 1; step <= 8; step += 1) {
    stroke.push({ x: press.x, y: press.y - (90 * step) / 8 });
  }
  for (let step = 1; step <= 10; step += 1) {
    const angle = (step / 10) * (Math.PI / 2);
    stroke.push({
      x: press.x - 80 * (1 - Math.cos(angle)),
      y: press.y - 90 - 80 * Math.sin(angle),
    });
  }

  // A busy tablet hands the page many moves between two frames. Every one is
  // a piece of the shape, so none may be dropped for being early.
  await page.evaluate(
    ({ press, stroke }) => {
      const dot = document.querySelector('[data-route-dot="z"]')!;
      const field = document.querySelector("svg.field-diagram")!;
      const at = (point: { x: number; y: number }, buttons: number) => ({
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 7,
        pointerType: "mouse",
        isPrimary: true,
        button: 0,
        buttons,
        clientX: point.x,
        clientY: point.y,
      });
      dot.dispatchEvent(new PointerEvent("pointerdown", at(press, 1)));
      for (const point of stroke) {
        field.dispatchEvent(new PointerEvent("pointermove", at(point, 1)));
      }
      field.dispatchEvent(new PointerEvent("pointerup", at(stroke.at(-1)!, 0)));
    },
    { press, stroke },
  );

  // Still in hand, and still the shape of the hand: not one straight stem.
  const preview = page.locator("[data-drawing-preview]");
  await expect(preview).toHaveCount(1);
  await expect(preview).toHaveAttribute("d", / L .* L .* L /);
  await page
    .getByRole("group", { name: "Route in hand" })
    .getByRole("button", { name: "Finish the route — ⏎" })
    .click();
  await expect(page.locator("[data-scene-path]").last()).toHaveAttribute(
    "d",
    / Q /,
  );
});

test("puts the blue dot away when a click on the grass clears the field", async ({
  page,
}) => {
  await openEditor(page);
  // A receiver, who can be given a second line: the quarterback has his one
  // call once he has a line, and no dot to draw another (ADR 0086).
  const start = await playerCenter(page, "z");
  await page.mouse.click(start.x, start.y);
  const box = (await page.locator('[data-route-dot="z"]').boundingBox())!;
  await drag(
    page,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    { x: start.x + 80, y: start.y - 120 },
  );
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);

  // The dot left under the pointer as the route began, so its man never
  // heard the pointer leave him. The grass still puts everything down.
  const grass = await fieldPoint(page, 150, 120);
  await page.mouse.click(grass.x, grass.y);
  await expect(page.locator("[data-selected-path]")).toHaveCount(0);
  await expect(page.locator("[data-scene-player].selected")).toHaveCount(0);
  await expect(page.locator("[data-route-dot]")).toHaveCount(0);

  // Hover still offers it: a pointer that comes back over him brings it.
  await page.mouse.move(start.x, start.y);
  await expect(page.locator('[data-route-dot="z"]')).toHaveCount(1);
});

test("ends a route from Done over the field, without Enter or a double click (ADR 0054)", async ({
  page,
}) => {
  await openEditor(page);
  // A receiver, who can be drawn a second line: the quarterback gets one
  // call, and R starts nothing once he has it (ADR 0086).
  const start = await playerCenter(page, "z");
  await page.mouse.click(start.x, start.y);
  await inShell(
    page
      .getByRole("group", { name: "Draw by hand" })
      .getByRole("button", { name: /^Route/ }),
    drawLine(page, "route"),
  ).click();
  const bar = page.getByRole("group", { name: "Route in hand" });
  await expect(bar).toBeVisible();
  await expectFreeDraw(page, false);

  await page.mouse.click(start.x, start.y - 60);
  await page.mouse.click(start.x + 70, start.y - 60);
  await bar.getByRole("button", { name: "Finish the route — ⏎" }).click();

  await expect(bar).toHaveCount(0);
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Draw route");

  // Cancel is Escape: nothing drawn, nothing to undo past the first. The
  // finished route stands selected with a handle on the receiver's stance,
  // so it is put down before he is picked up again.
  await page.keyboard.press("Escape");
  const again = await playerCenter(page, "z");
  await page.mouse.click(again.x, again.y);
  await expect(page.locator('[data-scene-player="z"]')).toHaveClass(/selected/);
  await page.keyboard.press("r");
  await page
    .getByRole("group", { name: "Route in hand" })
    .getByRole("button", { name: "Cancel the route — esc" })
    .click();
  await expect(page.locator("[data-drawing-preview]")).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);
  await undo.expectTitle("Undo Draw route");
});

test("traces a route with Free draw on, finishing the moment the pointer lifts (ADR 0054)", async ({
  page,
}) => {
  await openEditor(page);
  const start = await playerCenter(page, "q");
  await page.mouse.click(start.x, start.y);
  const bar = page.getByRole("group", { name: "Route in hand" });
  if (shellUnderTest === "old") {
    const draw = page.getByRole("group", { name: "Draw by hand" });
    await draw.getByRole("switch", { name: "Free draw" }).click();
    await expect(
      draw.getByRole("switch", { name: "Free draw" }),
    ).toHaveAttribute("aria-checked", "true");
    await draw.getByRole("button", { name: /^Route/ }).click();
  } else {
    // The new shell's Free draw is a check box on the line in hand.
    await drawLine(page, "route").click();
    // Its box is drawn over the input, so the press goes to its words.
    await bar.getByText("Free draw").click();
  }
  await expectFreeDraw(page, true);

  // A stem, then a wheel bending out to the flat — the shape of a hand.
  await page.mouse.move(start.x, start.y - 20);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y - 80, { steps: 6 });
  for (let step = 1; step <= 8; step += 1) {
    const angle = (step / 8) * (Math.PI / 2);
    await page.mouse.move(
      start.x + 90 * Math.sin(angle),
      start.y - 80 - 90 * (1 - Math.cos(angle)),
    );
  }
  const preview = page.locator("[data-drawing-preview]");
  await expect(preview).toHaveAttribute("data-drawing-mode", "free");
  await page.mouse.up();

  // Lifting is the finish: no Enter, no Done, one route, one undo.
  await expect(preview).toHaveCount(0);
  await expect(bar).toHaveCount(0);
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);
  await expect(page.locator(".field-wrap")).toHaveAttribute(
    "data-tool",
    "select",
  );
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Draw route");
  // The bend the hand drew arrives as a curve, not a fan of straight steps.
  await expect(page.locator("[data-scene-path]").last()).toHaveAttribute(
    "d",
    / Q /,
  );
  await undo.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
});

test("edits a route through its handles", async ({ page }) => {
  await openEditor(page);

  // Selecting a route raises its handles; nothing else on the field does.
  await expect(page.locator("[data-node-handle]")).toHaveCount(0);
  const routeBefore = (await page
    .locator('[data-scene-path="rz"]')
    .getAttribute("d"))!;

  // Z's stem runs straight downfield at x 886, from y 460 up to 296.
  const zStem = await fieldPoint(page, 886, 374);
  await page.mouse.click(zStem.x, zStem.y);
  await expect(page.locator("[data-node-handle]")).toHaveCount(2);

  // Drag the end break out and down.
  const endHandle = page.locator('[data-node-handle="1"]');
  const box = (await endHandle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 - 60,
    box.y + box.height / 2 + 40,
    {
      steps: 4,
    },
  );
  await page.mouse.up();

  await expect(page.locator('[data-scene-path="rz"]')).not.toHaveAttribute(
    "d",
    routeBefore,
  );
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Move route break");
  await undo.click();
  await expect(page.locator('[data-scene-path="rz"]')).toHaveAttribute(
    "d",
    routeBefore,
  );
});

test("Backspace on a picked break removes the break, not the route", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const route = page.locator('[data-scene-path="rz"]');
  const straight = (await route.getAttribute("d"))!;

  // Pick Z's route, then double-click its stem to put a break in it.
  const zStem = await fieldPoint(page, 886, 374);
  await page.mouse.click(zStem.x, zStem.y);
  await expect(page.locator("[data-node-handle]")).toHaveCount(2);
  await page.mouse.dblclick(zStem.x, zStem.y);
  await expect(page.locator("[data-node-handle]")).toHaveCount(3);

  // Press the new break, then Backspace: the break goes, the route stays.
  const middle = (await page.locator('[data-node-handle="1"]').boundingBox())!;
  await page.mouse.click(
    middle.x + middle.width / 2,
    middle.y + middle.height / 2,
  );
  await page.keyboard.press("Backspace");
  await expect(route).toHaveCount(1);
  await expect(page.locator("[data-node-handle]")).toHaveCount(2);
  await expect(route).toHaveAttribute("d", straight);
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Remove route break");

  // Pressing again walks back to the start, which stays: a route is never
  // what Backspace takes while one of its breaks is picked.
  await page.keyboard.press("Backspace");
  await expect(route).toHaveCount(1);
  await expect(page.locator("[data-node-handle]")).toHaveCount(2);
  await undo.expectTitle("Undo Remove route break");

  // Undo puts the break back where it was.
  await undo.click();
  await expect(page.locator("[data-node-handle]")).toHaveCount(3);

  await page
    .locator("svg.field-diagram")
    .first()
    .screenshot({ path: testInfo.outputPath("route-break-restored.png") });
});

test("bends a segment with its curve handle", async ({ page }) => {
  await openEditor(page);

  const before = (await page
    .locator('[data-scene-path="rz"]')
    .getAttribute("d"))!;
  expect(before).not.toContain(" Q ");

  const zStem = await fieldPoint(page, 886, 374);
  await page.mouse.click(zStem.x, zStem.y);
  await expect(page.locator("[data-node-handle]")).toHaveCount(2);

  const curve = page.locator('[data-control-handle="1"]');
  const box = (await curve.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, {
    steps: 4,
  });
  await page.mouse.up();

  // A bent segment is drawn as a quadratic, which a straight one never is.
  await expect(page.locator('[data-scene-path="rz"]')).toHaveAttribute(
    "d",
    /Q/,
  );
  await undoCommand(page).expectTitle("Undo Curve segment");
});

test("writes a note with the text tool and types over it", async ({ page }) => {
  await openEditor(page);
  await expect(page.locator("[data-scene-label]")).toHaveCount(12);

  await page.getByRole("button", { name: "Text — T" }).click();
  const spot = await fieldPoint(page, 700, 200);
  await page.mouse.click(spot.x, spot.y);

  // The note appears and the Coach is already typing into it.
  await expect(page.locator("[data-scene-label]")).toHaveCount(13);
  const text = page.getByRole("textbox", { name: "Label text" });
  await expect(text).toBeFocused();
  await expect(text).toHaveValue("5 Yds");
  // The tool handed itself back so the note can be moved.
  await expect(page.getByRole("button", { name: "Text — T" })).not.toHaveClass(
    /active/,
  );
  await expect(page.locator(".field-wrap")).toHaveAttribute(
    "data-tool",
    "select",
  );

  await page.keyboard.type("MAX SPLIT");
  await expect(text).toHaveValue("MAX SPLIT");
  // The note on the field carries the words, not just the input.
  await expect(page.locator("svg.field-diagram")).toContainText("MAX SPLIT");
  await expect(savedOnDevice(page)).toBeVisible();

  // Every keystroke is one entry, so a single undo removes the whole word.
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Edit label");
  await undo.click();
  await expect(page.getByRole("textbox", { name: "Label text" })).toHaveValue(
    "5 Yds",
  );
});

test("gives a note its meaning and takes it away again", async ({ page }) => {
  await openEditor(page);

  // Selecting an existing note opens the Text panel in place of the idle one.
  await expect(page.getByText("Play call", { exact: true })).toBeVisible();
  const note = page.locator('[data-scene-label="l2"]');
  const box = (await note.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect(page.getByRole("textbox", { name: "Label text" })).toHaveValue(
    "2-3 Yds",
  );
  await expect(page.getByText("Play call", { exact: true })).toBeHidden();

  await page.getByRole("button", { name: "Alert", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Alert", exact: true }),
  ).toHaveClass(/active/);
  // An Alert is red, boxed, and shouted.
  await expect(page.locator('[data-scene-label="l2"] text')).toHaveAttribute(
    "fill",
    "#E5484D",
  );

  // Escape steps back to the play and the idle panels return.
  await page.keyboard.press("Escape");
  await expect(page.getByText("Play call", { exact: true })).toBeVisible();
});

test("will not paste a twelfth man onto a full side", async ({ page }) => {
  await openEditor(page);

  // Stick Thunder is eleven deep, and a man cannot be cleared to make room
  // (ADR 0052): the paste finds no place for him and leaves the Play alone.
  const start = await playerCenter(page, "q");
  await page.mouse.click(start.x, start.y);
  await expect(page.locator('[data-scene-player="q"]')).toHaveClass("selected");

  await page.keyboard.press("ControlOrMeta+c");
  await page.keyboard.press("ControlOrMeta+v");

  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator('[data-scene-player="q"]')).toHaveClass("selected");
  await undoCommand(page).expectNothing();
});

test("mirrors the whole Play and back again from the More menu", async ({
  page,
}) => {
  test.skip(
    shellUnderTest === "next",
    "The new shell's app menu takes More's commands in W-000016 (#290).",
  );
  await openEditor(page);

  const before = (await page
    .locator('[data-scene-player="z"]')
    .getAttribute("transform"))!;
  const routeBefore = (await page
    .locator('[data-scene-path="rz"]')
    .getAttribute("d"))!;

  await page.getByTitle("More actions").click();
  await page.getByRole("button", { name: "Mirror", exact: true }).click();

  await expect(page.locator('[data-scene-player="z"]')).not.toHaveAttribute(
    "transform",
    before,
  );
  await undoCommand(page).expectTitle("Undo Mirror Play");

  // Mirroring twice puts the Play back exactly as it was.
  await page.getByTitle("More actions").click();
  await page.getByRole("button", { name: "Mirror", exact: true }).click();
  await expect(page.locator('[data-scene-player="z"]')).toHaveAttribute(
    "transform",
    before,
  );
  await expect(page.locator('[data-scene-path="rz"]')).toHaveAttribute(
    "d",
    routeBefore,
  );
});

test("narrows to one segment of a route, then to a branch", async ({
  page,
}) => {
  await openEditor(page);

  // X's route bends twice; press its second segment.
  const onSegment = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegment.x, onSegment.y);
  await expect(page.locator("[data-node-handle]")).toHaveCount(3);
  // The first click takes the route entire — nothing is picked out yet.
  await expect(page.locator("[data-line-highlight]")).toHaveCount(0);

  // Deliberate clicks, not a double click: a quick one is the gesture that
  // inserts a break, so the pause is what tells the two apart.
  await page.waitForTimeout(600);
  await page.mouse.click(onSegment.x, onSegment.y);
  await expect(page.locator('[data-line-highlight="segment"]')).toHaveCount(1);
  // Narrowing edits nothing, so the route still has the breaks it had.
  await expect(page.locator("[data-node-handle]")).toHaveCount(3);
  await undoCommand(page).expectNothing();

  // Z carries a branch, whose split shows as a marker on his stem.
  const onStem = await fieldPoint(page, 886, 374);
  await page.mouse.click(onStem.x, onStem.y);
  await expect(page.locator("[data-branch-marker]")).toHaveCount(1);

  // Clicking the branch line itself selects that line, handles and all.
  const onBranch = await fieldPoint(page, ...choicePoint);
  await page.mouse.click(onBranch.x, onBranch.y);
  await page.waitForTimeout(600);
  await page.mouse.click(onBranch.x, onBranch.y);
  await expect(page.locator('[data-line-highlight="branch"]')).toHaveCount(1);
  // The branch's own break is the only one it offers to move.
  await expect(page.locator("[data-node-handle]")).toHaveCount(1);
});

test("restyles a route, then one segment of it on its own", async ({
  page,
}) => {
  await openEditor(page);

  // Selecting a route opens the Route panel in place of the idle one.
  const onSegment = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegment.x, onSegment.y);
  await expect(page.getByText("Play call", { exact: true })).toBeHidden();
  // "Route" is both the panel's heading and one of its kind buttons.
  await expect(linePanel(page)).toBeVisible();

  // Line, ending and color fold under Appearance (issue #64); once opened it
  // stays open through the narrowing below. The new shell folds them under
  // Line style and ending.
  if (shellUnderTest === "old") {
    await page.getByRole("button", { name: /^Appearance/ }).click();
  } else {
    await openFold(inspector(page), "Line style and ending");
  }
  // Restyling with nothing picked out takes the whole line.
  await page.getByRole("button", { name: "Dashed" }).click();
  await expect(page.locator('[data-scene-path="rx"]')).toHaveAttribute(
    "stroke-dasharray",
    "8 6",
  );
  await undoCommand(page).expectTitle("Undo Edit route");

  // Narrowing to a segment and restyling leaves the rest of the line alone.
  // The point is measured again because the panel that opened on selection
  // reflows the workspace, and on the narrower iPad layout that moves the
  // field out from under a coordinate taken before it appeared.
  await page.waitForTimeout(600);
  const onSegmentAgain = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegmentAgain.x, onSegmentAgain.y);
  await expect(page.locator('[data-line-highlight="segment"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Dotted" }).click();

  // The route is now drawn in pieces, because one leg reads differently
  // from the rest — the renderer splits a line wherever its style changes.
  await expect(page.locator('[data-scene-path^="rx-segment-"]')).toHaveCount(2);
  await expect(
    page.locator('[data-scene-path^="rx-segment-"][stroke-dasharray="2 6"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-scene-path^="rx-segment-"][stroke-dasharray="8 6"]'),
  ).toHaveCount(1);
});

test("clears the concept and leaves the formation standing", async ({
  page,
}) => {
  test.skip(
    shellUnderTest === "next",
    "The new shell's app menu takes More's commands in W-000016 (#290).",
  );
  await openEditor(page);
  const routes = page.locator("[data-scene-path]");
  const routesBefore = await routes.count();
  expect(routesBefore).toBeGreaterThan(0);

  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Clear a layer" }).click();
  await page.getByRole("button", { name: "Routes", exact: true }).click();

  // The eleven men stay where they are; only their lines come off.
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(routes).toHaveCount(0);
  // The Clear's toast offers its own Undo (issue #153); the header's is the
  // one that names the step.
  const undo = page.getByRole("banner").getByRole("button", { name: "Undo" });
  await expect(undo).toHaveAttribute("title", "Undo Clear offensive routes");

  // One erasure is one step back.
  await undo.click();
  await expect(routes).toHaveCount(routesBefore);
});

test("greys a Clear that would take nothing", async ({ page }) => {
  test.skip(
    shellUnderTest === "next",
    "The new shell's app menu takes More's commands in W-000016 (#290).",
  );
  await openEditor(page);
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Clear a layer" }).click();

  // Stick — Thunder is an offensive Play: there is no call on the field to
  // wipe, so the button offering it cannot be pressed.
  const coverage = page
    .locator(".clear-panel")
    .getByRole("button", { name: "Coverage", exact: true });
  await expect(coverage).toBeDisabled();
  // Clear items fill the panel grid — not the rail's 40px tool size — so
  // labels like Coverage stay inside the cell.
  const coverageBox = await coverage.boundingBox();
  expect(coverageBox?.width).toBeGreaterThan(60);
  await expect(
    page.getByRole("button", { name: "Defense", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Routes", exact: true }),
  ).toBeEnabled();

  // Clearing the offense empties the field, so the Clear that just ran is
  // itself greyed the moment it has nothing left to take.
  await page.getByRole("button", { name: "Offense", exact: true }).click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(0);
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Clear a layer" }).click();
  await expect(
    page.getByRole("button", { name: "Offense", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "All", exact: true }),
  ).toBeDisabled();
});

test("says what a route is for, and prints it at the end of the line", async ({
  page,
}) => {
  await openEditor(page);

  const onSegment = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegment.x, onSegment.y);
  await expect(linePanel(page)).toBeVisible();

  // The read number, the Assignment and its conversion print on the field.
  // Each field is finished before the next is started, which is what typing
  // coalescing until the Coach leaves the field he is in actually describes —
  // and what a person does. Setting three boxes with no gap between them is a
  // harness trick rather than a gesture, and it races the controlled input.
  const write = async (box: string, value: string) => {
    const field = page.getByRole("textbox", { name: box });
    await field.fill(value);
    await field.blur();
  };
  // The new shell folds the Assignment under Coaching note, and picks the
  // read from four numbers.
  await openNextFold(inspector(page), "Coaching note");
  await write("Assignment", "Stick");
  await write("Conversion", "vs man: fade");
  if (shellUnderTest === "old") await write("Read", "2");
  else await page.getByRole("radio", { name: "#2" }).click();

  // Four fields typed one after another are four saves, and each one has to
  // land before the mark it draws appears. Under a full suite on a slower
  // browser that queue has been seen to outlast the default wait, so these
  // are given room rather than left to be flaky.
  const committed = { timeout: 15_000 };
  await expect(page.locator('[data-scene-read="rx-read"]')).toHaveCount(
    1,
    committed,
  );
  await expect(
    page.locator('[data-scene-coaching="rx-assignment"]'),
  ).toHaveText("STICK", committed);
  await expect(
    page.locator('[data-scene-coaching="rx-conversion"]'),
  ).toHaveText("— vs man: fade", committed);

  // The words survive being read back, which is the whole promise: they ride
  // along with the route rather than living in the panel.
  await page.reload();
  await expect(
    page.locator('[data-scene-coaching="rx-assignment"]'),
  ).toHaveText("STICK");
  await expect(page.locator('[data-scene-read="rx-read"]')).toHaveCount(1);

  // Measured again: the panel closed on reload, and the wider field it left
  // behind puts the segment somewhere else.
  const onSegmentAgain = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegmentAgain.x, onSegmentAgain.y);
  await openNextFold(inspector(page), "Coaching note");
  await expect(page.getByRole("textbox", { name: "Assignment" })).toHaveValue(
    "Stick",
  );
  if (shellUnderTest === "old") {
    await expect(page.getByRole("textbox", { name: "Read" })).toHaveValue("2");
  } else {
    await expect(page.getByRole("radio", { name: "#2" })).toBeChecked();
  }
});

test("takes the wording off a route when the Coach empties it", async ({
  page,
}) => {
  await openEditor(page);
  const onSegment = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegment.x, onSegment.y);
  await openNextFold(inspector(page), "Coaching note");

  const assignment = page.getByRole("textbox", { name: "Assignment" });
  await assignment.fill("Stick");
  await assignment.blur();
  await expect(
    page.locator('[data-scene-coaching="rx-assignment"]'),
  ).toHaveText("STICK");

  await assignment.fill("");
  await assignment.blur();
  await expect(
    page.locator('[data-scene-coaching="rx-assignment"]'),
  ).toHaveCount(0);
  // The mark leaving the field cannot tell an emptied Assignment from a
  // removed one, because both stop it drawing. What the Coach can undo says
  // which happened: emptying the words takes the whole Assignment with them.
  await undoCommand(page).expectTitle("Undo Delete Assignment");
});

test("gives a man a second line off his stance and keeps the first", async ({
  page,
}) => {
  await openEditor(page);

  const x = await playerCenter(page, "x");
  await page.mouse.click(x.x, x.y);
  await expect(manPanel(page)).toBeVisible();
  const names = await hisRouteNames(page);
  await expect(names).toHaveCount(1);
  await expect(names.first()).toHaveText("Route");

  await addAlternateRoute(page);

  // He now has two, the new one dotted and named as the alternate it is, and
  // the panel has followed the Coach onto it. The seeded Play draws six lines
  // already — five stems and the choice off Z's.
  await expect(page.locator("[data-scene-path]")).toHaveCount(7);
  await expect(linePanelNamed(page, "Alternate 1")).toBeVisible();
  await page.keyboard.press("Escape");
  // Measured again: closing the panel reflows the field, so the point he was
  // standing on a moment ago is somewhere else now.
  const xAgain = await playerCenter(page, "x");
  await page.mouse.click(xAgain.x, xAgain.y);
  const namesAgain = await hisRouteNames(page);
  await expect(namesAgain).toHaveCount(2);
  await expect(namesAgain.nth(1)).toHaveText("Alternate 1");

  // One press, one undo entry.
  await undoCommand(page).expectTitle("Undo Add alternate route");
  await undoCommand(page).click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
});

test("forks a stem into a choice and takes it away again", async ({ page }) => {
  await openEditor(page);

  const onSegment = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegment.x, onSegment.y);
  await expect(linePanel(page)).toBeVisible();

  await addChoiceButton(page).click();

  // The fork is drawn on the field, and the Coach is narrowed onto it — which
  // is what puts the way back within reach.
  await expect(page.locator('[data-scene-path="rx-branch-0"]')).toHaveCount(1);
  const remove = page.getByRole("button", { name: "Remove this choice" });
  await expect(remove).toBeVisible();

  await remove.click();
  await expect(page.locator('[data-scene-path="rx-branch-0"]')).toHaveCount(0);
  await expect(remove).toBeHidden();
});

test("picks a choice out with one click, then the stem it forks from", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await expect(page.locator('[data-scene-path="rz-branch-0"]')).toHaveCount(1);
  const remove = page.getByRole("button", { name: "Remove this choice" });

  // Nothing is selected; one click on Z's choice takes that choice alone,
  // not his whole route first.
  const onBranch = await fieldPoint(page, ...choicePoint);
  await page.mouse.click(onBranch.x, onBranch.y);
  await expect(page.locator('[data-line-highlight="branch"]')).toHaveCount(1);
  await expect(page.locator("[data-node-handle]")).toHaveCount(1);
  await expect(remove).toBeVisible();
  await undoCommand(page).expectNothing();

  // A click on his stem goes back to the route, whole.
  await page.waitForTimeout(600);
  const onStem = await fieldPoint(page, 886, 374);
  await page.mouse.click(onStem.x, onStem.y);
  await expect(page.locator("[data-line-highlight]")).toHaveCount(0);
  await expect(remove).toBeHidden();

  // And the choice again, straight from there.
  await page.waitForTimeout(600);
  await page.mouse.click(onBranch.x, onBranch.y);
  await expect(page.locator('[data-line-highlight="branch"]')).toHaveCount(1);
  await expect(remove).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("choice-picked-on-its-own.png"),
  });
});

test("Backspace on a picked choice removes the choice, not the route", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const route = page.locator('[data-scene-path="rz"]');
  const choice = page.locator('[data-scene-path="rz-branch-0"]');
  await expect(choice).toHaveCount(1);

  // One click on Z's choice picks the choice alone; Backspace takes it.
  const onBranch = await fieldPoint(page, ...choicePoint);
  await page.mouse.click(onBranch.x, onBranch.y);
  await expect(page.locator('[data-line-highlight="branch"]')).toHaveCount(1);
  await page.keyboard.press("Backspace");
  await expect(choice).toHaveCount(0);
  await expect(route).toHaveCount(1);
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Remove choice");

  // The route stays picked, whole.
  await expect(page.locator("[data-line-highlight]")).toHaveCount(0);
  await expect(linePanel(page)).toBeVisible();

  await page
    .locator("svg.field-diagram")
    .first()
    .screenshot({ path: testInfo.outputPath("choice-removed-route-kept.png") });
});

test("picks an alternate back out from the choice off its end", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const pathIds = () =>
    page
      .locator("[data-scene-path]")
      .evaluateAll((paths) =>
        paths.map((path) => path.getAttribute("data-scene-path")!),
      );
  const before = await pathIds();

  const x = await playerCenter(page, "x");
  await page.mouse.click(x.x, x.y);
  await addAlternateRoute(page);
  await expect(linePanelNamed(page, "Alternate 1")).toBeVisible();
  const alternateId = (await pathIds()).find((id) => !before.includes(id))!;

  // A choice off the end of the alternate, which narrows the Coach onto it.
  await addChoiceButton(page).click();
  await expect(
    page.locator(`[data-scene-path="${alternateId}-branch-0"]`),
  ).toHaveCount(1);
  const remove = page.getByRole("button", { name: "Remove this choice" });
  await expect(remove).toBeVisible();
  await expect(page.locator('[data-line-highlight="branch"]')).toHaveCount(1);

  // Halfway along the alternate's first leg, well clear of the fork.
  const d = await page
    .locator(`[data-scene-path="${alternateId}"]`)
    .getAttribute("d");
  const [x0, y0, x1, y1] = (d ?? "").match(/-?[\d.]+/g)!.map(Number) as [
    number,
    number,
    number,
    number,
  ];
  const onAlternate = await fieldPoint(page, (x0 + x1) / 2, (y0 + y1) / 2);
  await page.mouse.click(onAlternate.x, onAlternate.y);

  // The alternate is back in hand, whole: the choice lets go of the Coach.
  await expect(remove).toBeHidden();
  await expect(page.locator("[data-line-highlight]")).toHaveCount(0);
  await expect(linePanelNamed(page, "Alternate 1")).toBeVisible();
  // Picking out a line edits nothing; the last step is still the choice.
  await undoCommand(page).expectTitle("Undo Add choice");

  await page.screenshot({
    path: testInfo.outputPath("alternate-picked-back-from-choice.png"),
  });
});

test("sends each choice off the end a different way, three at most", async ({
  page,
}, testInfo) => {
  await openEditor(page);

  const onSegment = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegment.x, onSegment.y);
  const addChoice = addChoiceButton(page);
  for (let index = 0; index < 3; index += 1) {
    await addChoice.click();
    await expect(
      page.locator(`[data-scene-path="rx-branch-${index}"]`),
    ).toHaveCount(1);
  }

  // Each fork leaves the end of the stem on its own heading: no two choices
  // draw over one another.
  const headings: number[] = [];
  for (let index = 0; index < 3; index += 1) {
    const d = await page
      .locator(`[data-scene-path="rx-branch-${index}"]`)
      .getAttribute("d");
    const numbers = d!.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const [x0, y0] = numbers;
    const [x1, y1] = numbers.slice(-2);
    headings.push(Math.atan2(y1! - y0!, x1! - x0!));
  }
  for (let a = 0; a < headings.length; a += 1) {
    for (let b = a + 1; b < headings.length; b += 1) {
      const gap = Math.abs(headings[a]! - headings[b]!) % (2 * Math.PI);
      expect(Math.min(gap, 2 * Math.PI - gap)).toBeGreaterThan(Math.PI / 6);
    }
  }

  // Three is all one break takes.
  await expect(addChoice).toBeDisabled();
  await expect(page.locator('[data-scene-path="rx-branch-3"]')).toHaveCount(0);

  await field(page).screenshot({
    path: testInfo.outputPath("three-choices-off-the-end.png"),
  });
});

test("keeps every choice short and on the page, however long the leg", async ({
  page,
}, testInfo) => {
  await openEditor(page);

  // Stretch Z's stem into a long diagonal that ends at the top of the frame.
  const zStem = await fieldPoint(page, 886, 374);
  await page.mouse.click(zStem.x, zStem.y);
  await expect(page.locator("[data-node-handle]")).toHaveCount(2);
  const end = (await page.locator('[data-node-handle="1"]').boundingBox())!;
  await drag(
    page,
    { x: end.x + end.width / 2, y: end.y + end.height / 2 },
    await fieldPoint(page, 560, 20),
  );

  const addChoice = addChoiceButton(page);
  const before = await page.locator('[data-scene-path^="rz-branch-"]').count();
  while (await addChoice.isEnabled()) await addChoice.click();
  // Z already has one choice off the end; a break takes three.
  const branches = page.locator('[data-scene-path^="rz-branch-"]');
  await expect(branches).toHaveCount(3);
  expect(before).toBeLessThan(3);

  const [, , , viewHeight] = (await field(page).getAttribute("viewBox"))!
    .split(" ")
    .map(Number);
  for (let index = before; index < 3; index += 1) {
    const d = (await branches.nth(index).getAttribute("d"))!;
    const numbers = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const [x0, y0] = numbers;
    const [x1, y1] = numbers.slice(-2);
    // A choice is a read at the break, not a second route: a few yards, never
    // the whole length of the leg it forks from.
    expect(Math.hypot(x1! - x0!, y1! - y0!)).toBeLessThanOrEqual(110);
    // And it ends on the drawn frame, never past its top or bottom.
    expect(y1!).toBeGreaterThanOrEqual(0);
    expect(y1!).toBeLessThanOrEqual(viewHeight!);
  }

  await field(page).screenshot({
    path: testInfo.outputPath("choices-off-a-long-leg.png"),
  });
});

test("turns every line a man has the other way, in one step", async ({
  page,
}) => {
  await openEditor(page);

  const tipOf = async () => {
    const d = await page.locator('[data-scene-path="rx"]').getAttribute("d");
    return Number(d!.split(" ").at(-2));
  };
  const before = await tipOf();

  const x = await playerCenter(page, "x");
  await page.mouse.click(x.x, x.y);
  await page.getByRole("button", { name: "Flip his routes" }).click();

  // X breaks in to the middle of the field; flipped, the same route breaks out.
  const flipped = await tipOf();
  expect(flipped).toBeGreaterThan(before);

  await undoCommand(page).click();
  expect(await tipOf()).toBeCloseTo(before, 3);
});

test("opens the menu on a route with a right-click and deletes it", async ({
  page,
}) => {
  await openEditor(page);
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);

  const onSegment = await fieldPoint(page, 262, 405);
  await page.mouse.click(onSegment.x, onSegment.y, { button: "right" });

  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  // The route was picked by the asking, so the panel is about it too.
  await revealInspector(page);
  await expect(linePanel(page)).toBeVisible();

  await menu.getByRole("button", { name: "Delete" }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator("[data-scene-path]")).toHaveCount(5);
  await undoCommand(page).expectTitle("Undo Delete route");
});

test("greys what a man cannot be sent behind, and closes on Escape", async ({
  page,
}) => {
  await openEditor(page);

  const q = await playerCenter(page, "q");
  await page.mouse.click(q.x, q.y, { button: "right" });

  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  // A Player draws above every line whatever order he is stored in, so there
  // is nothing for these two to do and no number to grey them from but that.
  await expect(
    menu.getByRole("button", { name: "Bring forward" }),
  ).toBeDisabled();
  await expect(menu.getByRole("button", { name: "Send back" })).toBeDisabled();
  await expect(menu.getByRole("button", { name: "Duplicate" })).toBeEnabled();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  // Escape closed the menu and left what he had picked alone.
  await revealInspector(page);
  await expect(manPanel(page)).toBeVisible();
});

test("brings a line forward from the menu and from the keyboard", async ({
  page,
}) => {
  await openEditor(page);
  const drawnOrder = () =>
    page
      .locator("[data-scene-path]")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-scene-path")),
      );
  expect(await drawnOrder()).toEqual([
    "rx",
    "rf",
    "ry",
    "rh",
    "rz",
    "rz-branch-0",
  ]);

  const onX = await fieldPoint(page, 262, 405);
  await page.mouse.click(onX.x, onX.y, { button: "right" });
  await page
    .getByRole("menu")
    .getByRole("button", { name: "Bring forward" })
    .click();
  const drawn = page.locator("[data-scene-path]");
  // The reorder is saved before it is painted. A one-shot read loses the race
  // on a busy WebKit and still sees the order from before this step.
  await expect(drawn.nth(1)).toHaveAttribute("data-scene-path", "rx");

  // The same step from the keyboard, which is what ADR 0016 asks of anything
  // a pointer alone can reach.
  await page.keyboard.press("Meta+]");
  await expect(drawn.nth(2)).toHaveAttribute("data-scene-path", "rx");
  await page.keyboard.press("Meta+[");
  await expect(drawn.nth(1)).toHaveAttribute("data-scene-path", "rx");
});

test("opens the same menu on a press held still", async ({ page }) => {
  await openEditor(page);

  const z = await playerCenter(page, "z");
  // Twenty units off his centre, measured in the frame the hit tolerances are
  // measured in rather than in screen pixels, which the field scales.
  const beside = await (async () => {
    const transform = await page
      .locator('[data-scene-player="z"]')
      .getAttribute("transform");
    const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(transform ?? "")!;
    return fieldPoint(page, Number(match[1]) + 20, Number(match[2]));
  })();
  const field = page.locator("svg.field-diagram").first();
  const menu = page.getByRole("menu");
  const press = (type: string, at: { x: number; y: number }) =>
    field.dispatchEvent(type, {
      pointerId: 7,
      pointerType: "touch",
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      isPrimary: true,
      clientX: at.x,
      clientY: at.y,
    });

  // A press that lets go is a tap, and picks him without offering anything.
  await press("pointerdown", z);
  await press("pointerup", z);
  await expect(manPanel(page)).toBeVisible();
  // Waited out rather than checked at once: what is being tested is a timer,
  // and a menu that has not appeared yet looks exactly like one that never will.
  await page.waitForTimeout(700);
  await expect(menu).toBeHidden();

  // Held still, the same press becomes the menu — the touch answer to a
  // right-click, which a device with no right button cannot otherwise reach.
  // Pressed twenty pixels off his centre, which is inside what a finger is
  // allowed everywhere else and outside what a mouse is: the menu must not be
  // the one thing on the field a touch has to be accurate to open.
  await press("pointerdown", beside);
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("button", { name: "Duplicate" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await press("pointerup", z);
  await expect(menu).toBeHidden();

  // A press that travels is a drag, and a man being moved must not have a
  // menu open under him half way.
  await press("pointerdown", z);
  await field.dispatchEvent("pointermove", {
    pointerId: 7,
    pointerType: "touch",
    buttons: 1,
    isPrimary: true,
    clientX: z.x - 40,
    clientY: z.y - 40,
  });
  await page.waitForTimeout(700);
  await expect(menu).toBeHidden();
});

test("puts the men in another set, carries their routes, and takes it all back at once", async ({
  page,
}) => {
  await openEditor(page);
  const before = await playerAt(page, "z");
  const routes = await page.locator("[data-scene-path]").count();

  await page.getByTitle("Browse formations — ⇧⌘F").click();
  const browser = page.getByRole("dialog", { name: "Formations" });
  await expect(browser).toBeVisible();

  // Narrowing is how a Coach finds a set. Typing is the other way, and the
  // two trips sets are the only ones that answer to it.
  await browser
    .getByRole("textbox", { name: "Search formations" })
    .fill("trips");
  await expect(browser.getByText("Gun Trips Right")).toBeVisible();
  await expect(browser.getByText("Gun Doubles Right")).toBeHidden();

  await browser.getByText("Gun Trips Right", { exact: true }).click();
  await expect(browser).toBeHidden();

  // Trips wants exactly the positions this Play already has, so nobody is
  // added and nobody is left over — the men move and their routes go along.
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
  const after = await playerAt(page, "z");
  expect(Math.abs(after.x - before.x)).toBeGreaterThan(1);

  // Said where he is already looking, with one undo within reach.
  const toast = fieldToast(page);
  await expect(toast).toContainText("Gun Trips Right");
  await expect(toast).toContainText("carried");

  await toast.getByRole("button", { name: "Undo" }).click();
  // Polled rather than read once: the undo is a transaction like any other,
  // so it lands a moment after the press that asked for it.
  await expect
    .poll(async () => Math.abs((await playerAt(page, "z")).x - before.x))
    .toBeLessThan(0.5);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
});

test("puts a dragged man back in the set he picked, from under the picker (ADR 0055)", async ({
  page,
}) => {
  await openEditor(page);
  await page.getByTitle("Browse formations — ⇧⌘F").click();
  const browser = page.getByRole("dialog", { name: "Formations" });
  await browser
    .getByRole("textbox", { name: "Search formations" })
    .fill("trips");
  await browser.getByText("Gun Trips Right", { exact: true }).click();
  await expect(browser).toBeHidden();

  // Once a set is picked the row is there to stay, under the sidebar's
  // Formation row (ADR 0058), and says there is nothing to put back while
  // everyone stands where the set put him.
  const sidebar = page.getByRole("navigation", { name: "Sidebar" });
  const reset = sidebar.getByRole("button", {
    name: "Reset offense to Gun Trips Right",
  });
  await expect(reset).toBeDisabled();

  const home = await playerAt(page, "z");
  const start = await playerCenter(page, "z");
  await drag(page, start, { x: start.x - 40, y: start.y + 25 });
  await expect
    .poll(async () => Math.abs((await playerAt(page, "z")).x - home.x))
    .toBeGreaterThan(1);

  // Letting go of him brings the Play's own panel back, reset and all. A Z
  // brought in still reads as Trips — the split is his to tighten — but he
  // is not where the set put him, so there is something to put back.
  await page.keyboard.press("Escape");
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(fieldToast(page)).toContainText("1 man back in place");
  await expect
    .poll(async () => Math.abs((await playerAt(page, "z")).x - home.x))
    .toBeLessThan(0.01);
  await expect(page.locator("[data-formation-status]")).toHaveText(
    "GUN TRIPS RIGHT · 11",
  );
  await expect(reset).toBeDisabled();
});

test("keeps eleven on when a set wants a man the side has no room for", async ({
  page,
}) => {
  await openEditor(page);

  // Gun Spread wants a slot this Play does not have (A) and has no place for
  // the tight end (Y). Eleven are already on and stay on (ADR 0052): the set
  // realigns the men it recognises, leaves Y where he stands, and brings
  // nobody on past the cap.
  const before = await playerAt(page, "z");
  await page.getByTitle("Browse formations — ⇧⌘F").click();
  const browser = page.getByRole("dialog", { name: "Formations" });
  await browser.getByRole("button", { name: "10", exact: true }).click();
  await expect(browser.getByText("Gun Trips Right")).toBeHidden();
  await browser.getByText("Gun Spread Right", { exact: true }).click();

  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  // Y left on the line inside Z is covered, and the count on the line says
  // so beside the toast (ADR 0081); the toast is the one being read here.
  const toast = page.locator(".toast");
  await expect(toast).toContainText("Gun Spread Right");
  await expect(toast).toContainText("left in place");
  await expect(toast).not.toContainText("added");
  await expect(page.locator('[data-scene-player="y"]')).toHaveCount(1);

  // The realignment is one step back.
  await page.keyboard.press("Control+z");
  await expect
    .poll(async () => Math.abs((await playerAt(page, "z")).x - before.x))
    .toBeLessThan(0.5);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
});

test("puts a lineman dragged into the backfield back on the line when another set is picked", async ({
  page,
}) => {
  await openEditor(page);
  const guard = await playerAt(page, "ol1");

  // The left guard stood in the backfield beside the back is still the left
  // guard; he has not become a back.
  await drag(
    page,
    await playerCenter(page, "ol1"),
    await fieldPoint(page, 430, 530),
  );
  await expect
    .poll(async () => (await playerAt(page, "ol1")).y)
    .toBeGreaterThan(500);

  // Let go of him, so the inspector is back on the Play and its set.
  await page.keyboard.press("Escape");
  await page.getByTitle("Browse formations — ⇧⌘F").click();
  const browser = page.getByRole("dialog", { name: "Formations" });
  await browser.getByText("Gun Trips Right", { exact: true }).click();
  await expect(browser).toBeHidden();

  // He goes back to the guard's spot, and the back he was standing beside
  // keeps the back's.
  const toast = fieldToast(page);
  await expect(toast).toContainText("Gun Trips Right");
  await expect(toast).not.toContainText("left in place");
  await expect
    .poll(async () => {
      const at = await playerAt(page, "ol1");
      return Math.hypot(at.x - guard.x, at.y - guard.y);
    })
    .toBeLessThan(0.5);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
});

test("names the set on the field, and shows where another one would put the men", async ({
  page,
}) => {
  await openEditor(page);
  const picker = page.getByTitle("Browse formations — ⇧⌘F");

  // The seeded Play was drawn out of its set — the X is in tight, the back is
  // split out — so it is nobody's stock alignment, and the panel says so
  // rather than naming the nearest thing.
  await expect(picker).toContainText("Custom alignment");

  await page.keyboard.press("Control+Shift+f");
  const browser = page.getByRole("dialog", { name: "Formations" });
  await expect(browser).toBeVisible();
  await expect(page.locator("[data-formation-ghost]")).toHaveCount(0);

  // Reading the picture is the point of the card, and the ghost is that
  // reading laid over what is already there.
  await browser.getByText("Empty Right").hover();
  const ghost = page.locator('[data-formation-ghost="formation_empty_right"]');
  await expect(ghost).toBeVisible();
  await expect(ghost.locator("circle")).toHaveCount(11);

  // Taking one names it: the panel reads the set off the men, and the browser
  // marks the card the Coach is standing in.
  await browser.getByText("Empty Right").click();
  await expect(picker).toContainText("Empty Right");
  await expect(page.locator("[data-formation-ghost]")).toHaveCount(0);

  await page.keyboard.press("Control+Shift+f");
  await expect(
    page.getByRole("dialog", { name: "Formations" }).locator(".on-field"),
  ).toContainText("Empty Right");
  await page.keyboard.press("Escape");
  await expect(browser).toBeHidden();
});

test("puts a call on the field as an alignment, then again with what each man has to do", async ({
  page,
}) => {
  await openEditor(page);
  const routes = await page.locator("[data-scene-path]").count();

  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses" });
  await expect(browser).toBeVisible();

  // A front and a coverage are the two ways a call is found, and picking a
  // front regroups the rest by coverage rather than by the front again.
  await browser.getByRole("button", { name: "Nickel", exact: true }).click();
  await expect(browser.getByText("4-3 Cover 3")).toBeHidden();
  await expect(browser.getByText("Nickel Cover 2")).toBeVisible();

  // Alignment only to begin with, as the original has it.
  const toggle = browser.getByRole("button", { name: "With assignments" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await browser.getByText("Nickel Cover 2", { exact: true }).click();

  await expect(page.locator("[data-scene-player]")).toHaveCount(22);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
  await expect(fieldToast(page)).toContainText("alignment only");
  await expect(opponentLook(page)).toContainText("Nickel Cover 2");

  // Asked for again with the assignments on, the same call arrives drawing
  // itself — and replaces the alignment rather than standing beside it.
  await page.keyboard.press("Control+Shift+d");
  await browser.getByRole("button", { name: "With assignments" }).click();
  await browser.getByText("Nickel Cover 2", { exact: true }).click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(22);
  // Seven drops, and the four linemen's contain and rush (issue #165).
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 11);
  await expect(fieldToast(page)).toContainText("alignment and assignments");

  // All of it — the men and every line they draw — is one step back.
  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
});

test("swaps one call for another without leaving the last one underneath", async ({
  page,
}) => {
  await openEditor(page);
  const routes = await page.locator("[data-scene-path]").count();

  const pick = async (name: string) => {
    await page.keyboard.press("Control+Shift+d");
    const browser = page.getByRole("dialog", { name: "Defenses" });
    await expect(browser).toBeVisible();
    await browser.getByRole("textbox", { name: "Search defenses" }).fill(name);
    await browser.getByText(name, { exact: true }).click();
    await expect(browser).toBeHidden();
  };

  // Assignments on, so each call brings its own lines and the swap has
  // something to leave behind if it gets this wrong.
  await page.keyboard.press("Control+Shift+d");
  await page
    .getByRole("dialog", { name: "Defenses" })
    .getByRole("button", { name: "With assignments" })
    .click();
  await page.keyboard.press("Escape");

  await pick("4-3 Cover 3");
  // Seven drops, and the four linemen's contain and rush (issue #165).
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 11);

  await pick("Fire Zone Blitz");
  // Eleven men, five rush paths and six coverage drops, replacing the old call.
  await expect(page.locator("[data-scene-player]")).toHaveCount(22);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 11);
  await expect(opponentLook(page)).toContainText("Fire Zone Blitz");
});

test("draws a whole concept by position, and takes it off with the same button", async ({
  page,
}) => {
  await openEditor(page);
  const routes = await page.locator("[data-scene-path]").count();

  // A concept is a distribution: the men who play a position in it each get
  // their job, and nobody else is touched. The ten concepts live in the
  // searchable catalogue behind the summary row (issue #64).
  const summary = page.getByRole("button", { name: /Concept ›/ });
  const picker = page.getByRole("dialog", { name: "Concepts and line calls" });
  await expect(summary).toContainText("No concept yet");
  await summary.click();
  await picker
    .getByRole("button", { name: /^4 Verts/ })
    .first()
    .click();
  await expect(fieldToast(page)).toContainText("4 Verts");
  await expect(fieldToast(page)).toContainText("routes drawn");
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  const drawn = await page.locator("[data-scene-path]").count();
  expect(drawn).toBeGreaterThan(0);

  // The summary says which concept is on, and picking it again takes it off.
  await expect(summary).toContainText("4 Verts");
  await summary.click();
  await expect(
    picker.getByRole("button", { name: /^4 Verts/ }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  await picker
    .getByRole("button", { name: /^4 Verts/ })
    .first()
    .click();
  await expect(fieldToast(page)).toContainText("cleared");
  await expect(summary).toContainText("No concept yet");

  // And the whole thing was one step, both ways.
  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-scene-path]")).toHaveCount(drawn);
  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
});

test("redraws one man's line as a call off the route tree", async ({
  page,
}) => {
  await openEditor(page);
  const z = await playerCenter(page, "z");
  await page.mouse.click(z.x, z.y);
  await expect(manPanel(page)).toBeVisible();

  const before = await page.locator('[data-scene-path="rz"]').getAttribute("d");

  if (shellUnderTest === "next") {
    // The new shell offers the tree as his panel's Quick routes, as board
    // 03 draws it, and keeps his panel open after a pick.
    const corner = inspector(page)
      .getByRole("group", { name: "Quick routes" })
      .getByRole("button", { name: "Corner", exact: true });
    await corner.click();
    await expect
      .poll(async () =>
        page.locator('[data-scene-path="rz"]').getAttribute("d"),
      )
      .not.toBe(before);
    await expect(manPanel(page, "Z")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.mouse.click(z.x, z.y);
    await expect(corner).toHaveAttribute("aria-pressed", "true");
    return;
  }

  // The tree is offered on the line itself, where he is already looking.
  const picker = page.getByLabel(/^Quick call for/).first();
  await expect(picker).toBeVisible();
  await picker.selectOption("corner");

  await expect
    .poll(async () => page.locator('[data-scene-path="rz"]').getAttribute("d"))
    .not.toBe(before);
  // Picking it follows him onto the line.
  await expect(linePanel(page)).toBeVisible();

  // And going back to the man, the picker says which call the line now is
  // rather than having forgotten.
  await page.keyboard.press("Escape");
  await page.mouse.click(z.x, z.y);
  await expect(page.getByLabel(/^Quick call for/).first()).toHaveValue(
    "corner",
  );
});

test("puts a call off the tree on the man himself, drawn or redrawn", async ({
  page,
}) => {
  await openEditor(page);
  const routes = await page.locator("[data-scene-path]").count();

  // The quarterback has nothing drawn on him. Picking a man used to leave a
  // Coach with no way to give him a call but to add an alternate first. He
  // is offered his own calls rather than the route tree (ADR 0073).
  const q = await playerCenter(page, "q");
  await page.mouse.click(q.x, q.y);
  await expect(manPanel(page)).toBeVisible();

  const drop = page.getByRole("button", { name: "3-step drop", exact: true });
  await expect(drop).toBeVisible();
  await drop.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);
  // The grid stays up, so the next call is one click away rather than a
  // trip back to the man.
  await expect(drop).toHaveAttribute("aria-pressed", "true");
  await expect(manPanel(page)).toBeVisible();

  // Asking for another reshapes the stem he now has rather than piling a
  // second line on top of it.
  await page.getByRole("button", { name: "Play action", exact: true }).click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);
  await expect(drop).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("button", { name: "Play action", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  // A block sits alongside a receiver's route rather than replacing it, and
  // the same button takes it off again. His blocks are folded (ADR 0058).
  await page.keyboard.press("Escape");
  const z = await playerCenter(page, "z");
  await page.mouse.click(z.x, z.y);
  await page.getByRole("button", { name: /^Quick blocks/ }).click();
  const drive = page.getByRole("button", { name: "Drive", exact: true });
  await drive.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 2);
  await expect(drive).toHaveAttribute("aria-pressed", "true");
  await drive.click();
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);

  // A man who already has a stem is redrawn on it, and the count holds.
  const before = await page.locator('[data-scene-path="rz"]').getAttribute("d");
  await page.getByRole("button", { name: "Wheel", exact: true }).click();
  await expect
    .poll(async () => page.locator('[data-scene-path="rz"]').getAttribute("d"))
    .not.toBe(before);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 1);
});

test("gives the whole line a call at once, and takes it off again", async ({
  page,
}) => {
  await openEditor(page);
  const routes = await page.locator("[data-scene-path]").count();

  // The six calls live in the searchable catalogue now (issue #64): the
  // summary row says which one the line has, and opens the picker.
  const summary = page.getByRole("button", { name: /Line call ›/ });
  const picker = page.getByRole("dialog", { name: "Concepts and line calls" });
  const give = async (name: RegExp) => {
    await summary.click();
    // A call just given is listed under Recent as well; either row will do.
    await picker.getByRole("button", { name }).first().click();
    await expect(picker).toBeHidden();
  };
  await expect(summary).toContainText("No line call yet");
  await give(/^Pass set/);

  // Five linemen, five blocks — each drawn from where he stands, so the call
  // keeps every one of them his own alignment.
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 5);
  await expect(summary).toContainText("Pass set");

  // Another call replaces it rather than piling on top.
  await give(/^Reach/);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 5);
  await expect(summary).toContainText("Reach");

  // And the same call, picked again, takes it off.
  await give(/^Reach/);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
  await expect(summary).toContainText("No line call yet");

  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes + 5);
});

test("spots the ball on a hash and takes the whole Play with it", async ({
  page,
}) => {
  await openEditor(page);
  const before = await playerAt(page, "z");
  const routes = await page.locator("[data-scene-path]").count();

  // The ball's spot is behind the sidebar's Ball on row (ADR 0058).
  await page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: /^Ball on/ })
    .click();
  const middle = page.getByRole("button", { name: "Middle", exact: true });
  const rightHash = page.getByRole("button", { name: "R hash", exact: true });
  await expect(middle).toHaveAttribute("aria-pressed", "true");
  // The spot it is already on has nothing to do, and grey and inert come from
  // that same answer.
  await expect(middle).toBeDisabled();
  await expect(rightHash).toBeEnabled();

  await rightHash.click();
  await expect(rightHash).toHaveAttribute("aria-pressed", "true");
  await expect(middle).toHaveAttribute("aria-pressed", "false");
  await expect(rightHash).toBeDisabled();
  await expect(middle).toBeEnabled();

  // Nobody was lost and nothing was redrawn — the Play travelled with the ball.
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(routes);
  const after = await playerAt(page, "z");
  expect(after.x).not.toBeCloseTo(before.x, 1);

  // This set is too wide for the right hash, so it says what it had to do.
  await expect(fieldToast(page)).toContainText("tightened");

  await page.keyboard.press("Control+z");
  await expect
    .poll(async () => (await playerAt(page, "z")).x)
    .toBeCloseTo(before.x, 1);
});

const cameraOf = async (page: Page) => {
  const box = await field(page).getAttribute("viewBox");
  const [x, y, width, height] = (box ?? "").split(" ").map(Number);
  return { x: x!, y: y!, width: width!, height: height! };
};

test("pushes the field in and out with the wheel, holding the point under the pointer", async ({
  page,
  browserName,
}) => {
  // A wheel is a mouse gesture; a tablet pinches instead, which its own
  // browser will not synthesise either.
  test.skip(browserName === "webkit", "no wheel on mobile WebKit");
  await openEditor(page);
  const fit = await cameraOf(page);
  expect(fit).toMatchObject({ x: 0, y: 0 });

  const at = await fieldPoint(page, 800, 300);
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -120);

  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(fit.width);
  const zoomed = await cameraOf(page);
  // The frame keeps its proportion, so the picture is not stretched.
  expect(zoomed.width / zoomed.height).toBeCloseTo(fit.width / fit.height, 3);
  // And the point under the pointer stayed where it was.
  expect((800 - zoomed.x) / zoomed.width).toBeCloseTo(800 / fit.width, 2);

  // Zooming back out goes on past the whole frame — the Coach can stand off
  // the field — and stops at the far end of the range, which is the frame's
  // own MAX_CAMERA_WIDTH_RATIO of 2.5.
  for (let step = 0; step < 10; step += 1) await page.mouse.wheel(0, 120);
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeCloseTo(fit.width * 2.5, 3);
  const back = await cameraOf(page);
  // The whole field is still in view out there, with room around it.
  expect(back.x).toBeLessThan(0);
  expect(back.x + back.width).toBeGreaterThan(fit.width);
});

test("shows the whole field, or just what the Coach picked, from the keyboard", async ({
  page,
}) => {
  await openEditor(page);
  const fit = await cameraOf(page);

  // Nothing picked, so this shows the whole field rather than nothing at all.
  await page.keyboard.press("Control+2");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeCloseTo(fit.width, 3);

  const z = await playerCenter(page, "z");
  await page.mouse.click(z.x, z.y);
  await page.keyboard.press("Control+2");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(fit.width);

  await page.keyboard.press("Control+0");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeCloseTo(fit.width, 3);
});

test("keeps a grab target the size his finger is, however far in he has zoomed", async ({
  page,
}) => {
  await openEditor(page);
  const z = await playerCenter(page, "z");
  await page.mouse.click(z.x, z.y);
  await page.locator('[data-scene-path="rz"]').click({ force: true });
  // The break handles are round; the zone corner is not, so read the radii
  // that exist rather than whichever element happens to come first.
  const radii = () =>
    page
      .locator(".handle-target")
      .evaluateAll((elements) =>
        elements
          .map((element) => Number(element.getAttribute("r")))
          .filter((value) => value > 0),
      );
  await expect.poll(async () => (await radii()).length).toBeGreaterThan(0);
  const atFit = Math.max(...(await radii()));

  // Handles are drawn in frame units, and a frame unit is bigger on screen
  // the further in he is — so they shrink to stay one size under his finger.
  await page.keyboard.press("Control+Equal");
  await expect
    .poll(async () => Math.max(...(await radii())))
    .toBeLessThan(atFit);

  await page.keyboard.press("Control+0");
  await expect
    .poll(async () => Math.max(...(await radii())))
    .toBeCloseTo(atFit, 3);
});

test("keeps the field under the pointer once the Coach has zoomed in", async ({
  page,
}) => {
  await openEditor(page);
  const q = await playerCenter(page, "q");
  await page.mouse.click(q.x, q.y);
  await expect(manPanel(page)).toBeVisible();

  // Shown on his own, he is now drawn somewhere else on screen entirely.
  await page.keyboard.press("Control+2");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(VIEWBOX_WIDTH);
  await page.keyboard.press("Escape");
  await expect(manPanel(page)).toBeHidden();

  // Pressing where he is drawn must still be pressing him, which it only is
  // if a client pixel is read through the camera rather than the whole frame.
  const zoomedQ = await playerCenter(page, "q");
  await page.mouse.click(zoomedQ.x, zoomedQ.y);
  await expect(manPanel(page)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Letter" })).toHaveValue("Q");

  // And how near his own drawn edge a press has to be does not grow with the
  // picture. Ten frame units off his middle is well outside the seventeen
  // screen pixels a mouse is allowed at this zoom, and well inside what those
  // seventeen pixels would be worth if the camera were left out of the sum.
  const at = await playerAt(page, "q");
  const beside = await fieldPoint(page, at.x + 10, at.y);
  await page.mouse.click(beside.x, beside.y);
  await expect(manPanel(page)).toBeHidden();
});

test("flips the strength, so the picture and the words agree", async ({
  page,
}) => {
  await openEditor(page);
  const before = await playerAt(page, "z");

  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Type a command/).fill("Flip strength");
  await page.keyboard.press("Enter");

  await expect
    .poll(async () => (await playerAt(page, "z")).x)
    .not.toBeCloseTo(before.x, 1);
  // The Z is drawn where the X was, because a letter says which side a man
  // plays, and the tag under him was flipped with him.
  await expect(page.locator('[data-scene-player="z"]')).toBeVisible();
});

test("ties things together so they are picked as one, and unties them again", async ({
  page,
}) => {
  await openEditor(page);
  const z = await playerCenter(page, "z");
  const y = await playerCenter(page, "y");

  await page.mouse.click(z.x, z.y);
  await page.keyboard.down("Shift");
  await page.mouse.click(y.x, y.y);
  await page.keyboard.up("Shift");
  await page.keyboard.press("Control+g");

  // Picking either of them now picks both, which is all a group does.
  await page.keyboard.press("Escape");
  await page.mouse.click(z.x, z.y);
  await expect
    .poll(async () => page.locator("circle.selection-halo").count())
    .toBeGreaterThan(1);

  // And they move as one, which is the other half of what a group is for —
  // from nothing picked, so the same press that takes hold of him is the one
  // that has to take hold of the rest of his group.
  await page.keyboard.press("Escape");
  const yBefore = await playerAt(page, "y");
  const zNow = await playerCenter(page, "z");
  await drag(page, zNow, { x: zNow.x, y: zNow.y - 60 });
  await expect
    .poll(async () => (await playerAt(page, "y")).y)
    .toBeLessThan(yBefore.y - 1);

  await page.keyboard.press("Shift+Control+g");
  await page.keyboard.press("Escape");
  const zAfter = await playerCenter(page, "z");
  await page.mouse.click(zAfter.x, zAfter.y);
  await expect
    .poll(async () => page.locator("circle.selection-halo").count())
    .toBe(1);
});

test("gives a finger the forty-four pixels it is owed, on the screen it is really on", async ({
  page,
  browserName,
}) => {
  // ADR 0016 asks for a 44 CSS pixel touch target. The field is drawn in
  // frame units, and how many pixels one of those is worth depends on how big
  // the screen is — so this is measured on the glass rather than in the frame.
  test.skip(browserName !== "webkit", "the coarse-pointer device");
  await openEditor(page);
  // Picked with the finger it is owed to. The tablet would call itself coarse
  // whatever reached it, which is exactly the answer that cannot be trusted.
  await contact(page, "touch", 41).tap(await routeMidpoint(page, "rz"));

  // Half a pixel of slack, because the browser rounds the box it reports and
  // the arithmetic lands this on the minimum exactly rather than above it.
  expect(await smallestHandle(page)).toBeGreaterThanOrEqual(43.5);
});

test("gives the field to a keyboard, and says what it has picked", async ({
  page,
}) => {
  await openEditor(page);

  // The picture is still a picture; the same field is also an ordinary list,
  // so the tab order a screen reader already gives him is the order he reads
  // the Play in.
  const outline = page.getByRole("list", { name: "Everything on the field" });
  await expect(outline).toBeAttached();
  const items = outline.getByRole("button");
  await expect(items).toHaveCount(28);

  // Named the way a Coach would say it aloud, men first and then their lines.
  await expect(items.first()).toHaveText(/offense player/);
  await expect(outline.getByRole("button", { name: "X route" })).toBeAttached();

  // And every one of them picks what it names, reached the way it is meant
  // to be reached: with the keyboard rather than with a pointer.
  await outline.getByRole("button", { name: "X route" }).press("Enter");
  await expect(
    outline.getByRole("button", { name: "X route" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(linePanel(page)).toBeVisible();

  // What is picked is said out loud, for anybody who cannot see the halo.
  await expect(page.locator('[aria-live="polite"]')).toHaveText(/X route/);
});

test("lets a control the Coach tabbed to have its own Enter and Space", async ({
  page,
}) => {
  await openEditor(page);
  // The field wants both keys — Enter finishes a route, Space pans it — and
  // swallowing them left every button in the app dead to anyone working
  // without a pointer. Shortcuts is in the Help menu at the sidebar's foot
  // (ADR 0074); the new shell's sidebar names it at its foot.
  const sidebar = page.getByRole("navigation", { name: "Sidebar" });
  const openHelp = async () => {
    if (shellUnderTest === "old") {
      await sidebar.getByRole("button", { name: /^Help/ }).click();
    }
  };
  await openHelp();
  const shortcuts =
    shellUnderTest === "old"
      ? page.getByRole("button", { name: "Keyboard shortcuts ?", exact: true })
      : sidebar.getByRole("button", { name: "Shortcuts", exact: true });
  await shortcuts.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  // Choosing Shortcuts put the Help menu away; open it again for Space.
  await openHelp();
  await shortcuts.press(" ");
  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" }),
  ).toBeVisible();
});

/**
 * One pointer of one kind on the glass. The browsers under test will not
 * synthesise a Pencil or a second finger, so the events are made here — the
 * field does its own hit testing from the coordinates, so where they are
 * dispatched does not matter, only where they say they are.
 */
function contact(page: Page, pointerType: string, pointerId: number) {
  const send = (type: string, at: { x: number; y: number }) =>
    field(page).dispatchEvent(type, {
      pointerId,
      pointerType,
      button: 0,
      buttons: type === "pointerdown" || type === "pointermove" ? 1 : 0,
      isPrimary: true,
      clientX: at.x,
      clientY: at.y,
    });
  return {
    down: (at: { x: number; y: number }) => send("pointerdown", at),
    move: (at: { x: number; y: number }) => send("pointermove", at),
    up: (at: { x: number; y: number }) => send("pointerup", at),
    tap: async (at: { x: number; y: number }) => {
      await send("pointerdown", at);
      await send("pointerup", at);
    },
  };
}

/** A point half way along a route, in client pixels. */
async function routeMidpoint(
  page: Page,
  id: string,
): Promise<{ x: number; y: number }> {
  const at = await page
    .locator(`[data-scene-path="${id}"]`)
    .evaluate((element) => {
      const path = element as unknown as SVGPathElement;
      const point = path.getPointAtLength(path.getTotalLength() / 2);
      return { x: point.x, y: point.y };
    });
  return fieldPoint(page, at.x, at.y);
}

/** The smallest grab target on screen, in CSS pixels. */
async function smallestHandle(page: Page): Promise<number> {
  const handles = page.locator("circle.handle-target");
  await expect.poll(async () => handles.count()).toBeGreaterThan(0);
  return Math.min(
    ...(await handles.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().width),
    )),
  );
}

test("gives a Pencil the precision it was reached for, and a finger the room it needs", async ({
  page,
}) => {
  await openEditor(page);
  // A tablet answers `(pointer: coarse)` whichever the Coach picked up, so
  // the field goes by what actually touched it (ADR 0016).
  await contact(page, "touch", 11).tap(await routeMidpoint(page, "rz"));
  await expect(linePanel(page)).toBeVisible();
  // Half a pixel of slack, because the browser rounds the box it reports.
  expect(await smallestHandle(page)).toBeGreaterThanOrEqual(43.5);

  // The same route, now under a Pencil: the tip means what it points at, and
  // a target sized for a fingertip is precision thrown away.
  await contact(page, "pen", 12).tap(await routeMidpoint(page, "rz"));
  await expect.poll(async () => smallestHandle(page)).toBeLessThan(43.5);

  // A handle takes its own press, so the field never sees it. It is still the
  // Pencil, and a Coach who only ever reaches for handles with it must not be
  // handed a fingertip's targets for the rest of the session.
  await contact(page, "touch", 13).tap(await routeMidpoint(page, "rz"));
  await expect.poll(async () => smallestHandle(page)).toBeGreaterThan(43.5);
  await page
    .locator("circle.handle-target")
    .first()
    .dispatchEvent("pointerdown", {
      pointerId: 14,
      pointerType: "pen",
      button: 0,
      buttons: 1,
      isPrimary: true,
    });
  await expect.poll(async () => smallestHandle(page)).toBeLessThan(43.5);
});

test("does not draw with the hand holding the Pencil", async ({ page }) => {
  await openEditor(page);
  const xBefore = await playerAt(page, "x");
  const zBefore = await playerAt(page, "z");

  const pen = contact(page, "pen", 21);
  const palm = contact(page, "touch", 22);

  // The heel of his hand lands before the tip does — on another man, and
  // moving, because a hand settling on glass slides.
  const resting = await playerCenter(page, "z");
  await palm.down(resting);
  await palm.move({ x: resting.x - 40, y: resting.y + 20 });

  // The Pencil arrives, and everything the hand had started stops being a
  // gesture: what it had picked up is put back down where it was.
  const from = await playerCenter(page, "x");
  const looking = await cameraOf(page);
  await pen.down(from);
  await pen.move({ x: from.x + 20, y: from.y + 10 });

  // The hand goes on sliding under the stroke — back the way it came, which
  // is the direction that would show if the field were still following it —
  // and none of it counts.
  await palm.move({ x: resting.x + 90, y: resting.y - 60 });
  await palm.up({ x: resting.x + 90, y: resting.y - 60 });

  // It settles again mid-stroke, on another man, and drags him nowhere: a
  // contact that arrives while the tip is on the glass is the hand, whatever
  // it lands on.
  const heel = contact(page, "touch", 23);
  await heel.down(resting);
  await heel.move({ x: resting.x + 60, y: resting.y - 50 });
  await heel.up({ x: resting.x + 60, y: resting.y - 50 });

  await pen.move({ x: from.x + 40, y: from.y + 20 });
  await pen.up({ x: from.x + 40, y: from.y + 20 });

  await expect
    .poll(async () => (await playerAt(page, "x")).x)
    .toBeGreaterThan(xBefore.x);
  expect(await playerAt(page, "z")).toEqual(zBefore);
  // Nor did the hand move the field out from under the line he was drawing.
  expect(await cameraOf(page)).toEqual(looking);
  // One stroke, one entry: the palm did not leave one of its own.
  const undo = undoCommand(page);
  await undo.expectTitle("Undo Move Player");
  await undo.click();
  await expect.poll(async () => playerAt(page, "x")).toEqual(xBefore);
  await undo.expectNothing();

  // And the hand the Pencil interrupted is off the books. The next finger
  // down is one finger moving the field, not the second half of a pinch with
  // a palm that is no longer there.
  const next = contact(page, "touch", 24);
  const grass = await fieldPoint(page, 900, 120);
  await next.down(grass);
  await next.move({ x: grass.x - 60, y: grass.y });
  await next.up({ x: grass.x - 60, y: grass.y });
  const moved = await cameraOf(page);
  expect(moved.width).toBeCloseTo(VIEWBOX_WIDTH, 3);
  expect(moved.x).toBeGreaterThan(0);
});

test("does not let the resting hand carry a part-drawn route", async ({
  page,
}) => {
  await openEditor(page);
  const pen = contact(page, "pen", 51);
  const palm = contact(page, "touch", 52);

  // A route begun from the Quarterback — picked out, then R — and left
  // part-drawn: the next press puts the next break down, so the line
  // follows the tip between them.
  const start = await playerCenter(page, "q");
  await page.mouse.click(start.x, start.y);
  await expect(page.locator('[data-scene-player="q"]')).toHaveClass(/selected/);
  await page.keyboard.press("r");
  const preview = page.locator("[data-drawing-preview]");
  await expect(preview).toHaveAttribute("d", /^M /);
  await pen.down(start);

  // The hand is on the glass while the tip is, so its press is refused
  // outright. It is still there when the tip comes up, and it slides.
  await palm.down({ x: start.x + 30, y: start.y + 30 });
  await pen.up(start);
  const drawn = await preview.getAttribute("d");
  await palm.move({ x: start.x + 160, y: start.y + 120 });

  // The line still reaches for the tip, not for the hand.
  await expect(preview).toHaveAttribute("d", drawn!);

  // The Coach puts the next break down and holds the tip there, which is how
  // a segment is bent. His hand comes off the glass part way through — and a
  // press the field refused must not be able to end one it accepted.
  await pen.down({ x: start.x - 100, y: start.y });
  await palm.up({ x: start.x + 160, y: start.y + 120 });
  await pen.move({ x: start.x - 100, y: start.y - 60 });
  await expect(preview).toHaveAttribute("d", /Q /);

  await page.keyboard.press("Escape");
});

test("keeps the field moving under the finger a pinch leaves behind", async ({
  page,
}) => {
  await openEditor(page);
  const qBefore = await playerAt(page, "q");
  const first = contact(page, "touch", 61);
  const second = contact(page, "touch", 62);

  // Two fingers on a man: a pinch, not a drag, so he is not going anywhere.
  const at = await playerCenter(page, "q");
  const apart = { x: at.x + 120, y: at.y };
  await first.down(at);
  await second.down(apart);
  // And the rest of the hand landing joins the pinch rather than starting
  // anything of its own: two fingers are what a pinch is measured between,
  // so a third on another man does not reach for him.
  const third = contact(page, "touch", 63);
  const other = await playerCenter(page, "z");
  await third.down(other);
  await second.move({ x: apart.x + 90, y: apart.y });
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(VIEWBOX_WIDTH);
  await expect(page.locator('[data-scene-player="z"].selected')).toHaveCount(0);
  await third.up(other);

  // One finger comes off, which is how a pinch usually ends. The other is
  // still down and still moving, and the field goes with it rather than
  // waiting to be lifted.
  const zoomed = await cameraOf(page);
  await second.up({ x: apart.x + 90, y: apart.y });
  await first.move({ x: at.x - 80, y: at.y });
  await expect
    .poll(async () => (await cameraOf(page)).x)
    .toBeGreaterThan(zoomed.x);
  await first.up({ x: at.x - 80, y: at.y });

  // And through all of it, the man underneath was never picked up.
  expect(await playerAt(page, "q")).toEqual(qBefore);
  await undoCommand(page).expectNothing();
});

test("hands the field to the finger once the Pencil is out", async ({
  page,
}) => {
  await openEditor(page);
  // Until then a finger is the only pointer he has, so it still picks men up.
  const finger = contact(page, "touch", 31);
  const q = await playerCenter(page, "q");
  const qBefore = await playerAt(page, "q");
  await finger.down(q);
  await finger.move({ x: q.x + 60, y: q.y });
  await finger.up({ x: q.x + 60, y: q.y });
  await expect
    .poll(async () => (await playerAt(page, "q")).x)
    .toBeGreaterThan(qBefore.x);
  await undoCommand(page).click();
  await expect.poll(async () => playerAt(page, "q")).toEqual(qBefore);

  // A Pencil touches the field, and the hands change jobs: the tip draws,
  // and the finger moves the field under it.
  await contact(page, "pen", 32).tap(await playerCenter(page, "q"));
  await page.keyboard.press("Control+Equal");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(VIEWBOX_WIDTH);
  const looking = await cameraOf(page);

  const across = contact(page, "touch", 33);
  const grass = await playerCenter(page, "q");
  await across.down(grass);
  await across.move({ x: grass.x - 90, y: grass.y - 30 });
  await across.up({ x: grass.x - 90, y: grass.y - 30 });

  await expect
    .poll(async () => (await cameraOf(page)).x)
    .toBeGreaterThan(looking.x);
  // And the man he dragged across stayed exactly where he was.
  expect(await playerAt(page, "q")).toEqual(qBefore);
  await undoCommand(page).expectNothing();
});

test("boxes in a group under one finger on the grass, and moves the field under the Hand", async ({
  page,
}) => {
  await openEditor(page);
  // Zoomed in, so there is somewhere for the field to go.
  await page.keyboard.press("Control+Equal");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(VIEWBOX_WIDTH);
  const looking = await cameraOf(page);
  const qBefore = await playerAt(page, "q");

  // Under Select a finger on open grass draws a box, as a mouse does (ADR
  // 0079): the five men on the line are picked and the view stays put.
  const finger = contact(page, "touch", 41);
  const from = await fieldPoint(page, 400, 400);
  const to = await fieldPoint(page, 600, 458);
  await finger.down(from);
  await finger.move({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  await finger.move(to);
  await finger.up(to);
  await expect(page.locator("[data-scene-player].selected")).toHaveCount(5);
  expect(await cameraOf(page)).toEqual(looking);
  await undoCommand(page).expectNothing();

  // The Hand takes the same finger, on a man or on the grass, and moves the
  // field: the man stays where he stands and the five stay picked.
  await page
    .getByRole("navigation", { name: "Drawing tools" })
    .getByRole("button", { name: "Hand", exact: true })
    .click();
  const q = await playerCenter(page, "q");
  await finger.down(q);
  await finger.move({ x: q.x - 60, y: q.y - 40 });
  await finger.move({ x: q.x - 120, y: q.y - 80 });
  await expect
    .poll(async () => (await cameraOf(page)).x)
    .toBeGreaterThan(looking.x);
  await finger.up({ x: q.x - 120, y: q.y - 80 });
  const moved = await cameraOf(page);
  expect(moved.y).toBeGreaterThan(looking.y);
  expect(await playerAt(page, "q")).toEqual(qBefore);
  await expect(page.locator("[data-scene-player].selected")).toHaveCount(5);
  await undoCommand(page).expectNothing();

  // Back on Select, the same finger on a man picks him up and moves him, not
  // the view; a tap on the grass clears what was picked.
  await page.keyboard.press("v");
  const qNow = await playerCenter(page, "q");
  await finger.down(qNow);
  await finger.move({ x: qNow.x + 40, y: qNow.y });
  await finger.up({ x: qNow.x + 40, y: qNow.y });
  await expect
    .poll(async () => (await playerAt(page, "q")).x)
    .toBeGreaterThan(qBefore.x);
  expect(await cameraOf(page)).toEqual(moved);
  const open = await fieldPoint(page, 400, 150);
  await finger.tap(open);
  await expect(page.locator("[data-scene-player].selected")).toHaveCount(0);
  expect(await cameraOf(page)).toEqual(moved);
});

/**
 * A phone opens on the editor laid out for it (issue #92), with no read-only
 * stop on the way in. These run at a phone's own size on whichever browser
 * the project names, because what makes a screen a phone here is how big it
 * is, not what it is.
 */
test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test.skip(
    shellUnderTest === "next",
    "The new shell's phone editor is W-000018 (#292).",
  );

  const phoneShell = (page: Page) =>
    page.locator(".chalk-shell.phone-workspace");

  test("opens on the editor, ready to draw, with the Play whole", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("img", { name: "Stick — Thunder football play" }),
    ).toBeVisible();
    await expect(phoneShell(page)).toBeVisible();
    await expect(page.locator("[data-scene-player]")).toHaveCount(11);
    await expect(page.getByText("Read only", { exact: true })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Edit on this screen" }),
    ).toHaveCount(0);
    await expect(page.getByLabel("Drawing tools")).toBeVisible();
    await expect(await headerCommand(page, "Undo")).toBeVisible();
    // The whole field, to begin with.
    await expect
      .poll(async () => (await cameraOf(page)).width)
      .toBeCloseTo(VIEWBOX_WIDTH, 3);

    // And the Play is still readable without sight: every man, line and note
    // is named, in the order a Coach would read them out.
    const outline = page.getByRole("list", { name: "Everything on the field" });
    await expect(outline).toHaveCount(1);
    // Stick — Thunder is eleven men, five lines and twelve notes.
    await expect(outline.getByRole("listitem")).toHaveCount(11 + 5 + 12);

    // A reload — what a phone browser does to a page left in the background —
    // comes back to the editor, not to a screen he has to talk his way past.
    await page.reload();
    await expect(phoneShell(page)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel("Drawing tools")).toBeVisible();
    await expect(page.getByText("Read only", { exact: true })).toHaveCount(0);
  });

  test("gives the full editor back when the screen is big enough again", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(phoneShell(page)).toBeVisible();

    // A phone turned on its side is still a phone: wide enough now, and
    // nowhere near deep enough.
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(phoneShell(page)).toBeVisible();

    // A tablet is not, and its editor comes back without a reload.
    await page.setViewportSize({ width: 834, height: 1194 });
    await expect(page.getByLabel("Drawing tools")).toBeVisible();
    await expect(phoneShell(page)).toHaveCount(0);

    // Gone in for a close look at one man, and then the window is a phone
    // again: the phone starts from the whole field.
    await page.keyboard.press("Control+Equal");
    await expect
      .poll(async () => (await cameraOf(page)).width)
      .toBeLessThan(VIEWBOX_WIDTH);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(phoneShell(page)).toBeVisible();
    await expect
      .poll(async () => (await cameraOf(page)).width)
      .toBeCloseTo(VIEWBOX_WIDTH, 3);

    // A close look taken on the phone is his, and picking the tablet back up
    // does not throw it away.
    const first = contact(page, "touch", 73);
    const second = contact(page, "touch", 74);
    const at = await fieldPoint(page, 500, 260);
    await first.down({ x: at.x - 40, y: at.y });
    await second.down({ x: at.x + 40, y: at.y });
    await second.move({ x: at.x + 130, y: at.y });
    await expect
      .poll(async () => (await cameraOf(page)).width)
      .toBeLessThan(VIEWBOX_WIDTH);
    const close = await cameraOf(page);
    await first.up({ x: at.x - 40, y: at.y });
    await second.up({ x: at.x + 130, y: at.y });

    await page.setViewportSize({ width: 834, height: 1194 });
    await expect(page.getByLabel("Drawing tools")).toBeVisible();
    expect((await cameraOf(page)).width).toBeCloseTo(close.width, 3);

    const qBefore = await playerAt(page, "q");
    const finger = contact(page, "touch", 72);
    const q = await playerCenter(page, "q");
    await finger.down(q);
    await finger.move({ x: q.x + 60, y: q.y });
    await finger.up({ x: q.x + 60, y: q.y });
    await expect
      .poll(async () => (await playerAt(page, "q")).x)
      .toBeGreaterThan(qBefore.x);
  });
});
