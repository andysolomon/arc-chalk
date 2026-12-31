import type { Locator, Page } from "@playwright/test";

import { closeNewPlayBrowser, expect, pinClock, test } from "./fixtures";
import {
  choosePlaybooks,
  openPlayDetails,
  panelButton,
  settingRow,
} from "./next-chrome";
import { coarsePointer, POINTER, TOUCH } from "./shell-controls";
import { giveHim, linePanel, openFold, openPanelMore } from "./next-inspector";

/**
 * W-000014 (#288): the desktop editor in the new shell, with nothing
 * selected, drawn from boards 02, 13 and 28 of the Paper kit. The tab bar
 * holds the menu, Playbooks, Game Plans, a tab for each open Play and "+",
 * then the save state, Zoom, Share, the three panels' buttons and the
 * avatar. Zoom, Share and the panels' buttons show only while a Play is
 * open. ⇧. folds the sidebar to the rail and back. Closing
 * every tab leaves board 28's empty state, and twelve tabs with long names
 * keep to one row.
 *
 * Ends on shell-editor-board-02.png and shell-editor-tab-bar.png, baselines
 * at board 02's size, and on many-tabs.png and the pictures each test
 * saves. Every run starts from the Stick starter Playbook in the dark
 * theme.
 */
test.use({ viewport: { width: 1440, height: 960 } });

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

const PLAY = "Stick — Thunder";

const tabBar = (page: Page) => page.getByRole("banner", { name: "Tab bar" });
const openPlays = (page: Page) =>
  tabBar(page).getByRole("navigation", { name: "Open Plays" });
const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Sidebar" });

/** The parts at the tab bar's right end, in order. */
function rightEnd(page: Page) {
  const bar = tabBar(page);
  return {
    save: bar.getByRole("status"),
    zoom: bar.getByRole("button", { name: /^Zoom, \d+%$/ }),
    share: bar.getByRole("button", { name: "Share", exact: true }),
    details: panelButton(page, "Play details"),
    playback: panelButton(page, "Playback bar"),
    inspector: panelButton(page, "Inspector"),
    avatar: bar.getByRole("button", { name: "Account", exact: true }),
  };
}

async function openEditor(page: Page): Promise<void> {
  await pinClock(page);
  // A clean device, in the dark theme the boards are drawn in, once per
  // test; a reload keeps its Plays.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    if (sessionStorage.getItem("shellEditor.cleared")) return;
    sessionStorage.setItem("shellEditor.cleared", "1");
    window.localStorage.clear();
    indexedDB.deleteDatabase("chalk-production-beta");
    window.localStorage.setItem("chalk.theme", "dark");
  });
  await page.goto("/?seed=starter");
  await expect(
    page.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(rightEnd(page).save).toHaveAccessibleName("Saved");
}

async function width(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not on screen.");
  return Math.round(box.width);
}

/** Geist is not bundled, so a picture pins a font both Linux machines have. */
async function pinFonts(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `*, *::before, *::after { font-family: "Liberation Sans", sans-serif !important; }
      code, kbd, .kit-keys { font-family: "Liberation Mono", monospace !important; }`,
  });
  await page.evaluate(async () => document.fonts.ready);
  // Off the field and every control, so nothing is drawn hovered.
  await page.mouse.move(0, 959);
}

test("draws the editor with nothing selected, as board 02 and board 13 at 1440 do", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 02 baseline is drawn in Chromium.",
  );
  await openEditor(page);

  // The four regions board 02 draws, left to right.
  await expect(sidebar(page)).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Drawing tools" }),
  ).toBeVisible();
  await expect(page.locator(".field-wrap")).toBeVisible();
  await expect(page.locator(".inspector")).toBeVisible();
  // The sidebar lists the Plays, with the open one marked (ADR 0094).
  await expect(
    sidebar(page).locator("[data-play][aria-current=page]"),
  ).toHaveAccessibleName(new RegExp(`^${PLAY}, `));

  await pinFonts(page);
  await expect(tabBar(page)).toHaveScreenshot("shell-editor-tab-bar.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
  await expect(page).toHaveScreenshot("shell-editor-board-02.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
});

test("keeps the save state, Zoom, Share and the avatar at the tab bar's right end, and Zoom and Share only on a Play", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const end = rightEnd(page);

  // On a Play: every part, in board 13's order with the panels' buttons
  // before the avatar, past the last tab.
  const parts = Object.values(end);
  for (const part of parts) await expect(part).toBeVisible();
  const lefts = await Promise.all(
    parts.map(async (part) => (await part.boundingBox())?.x ?? 0),
  );
  expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
  const tabs = await openPlays(page).boundingBox();
  expect(lefts[0]).toBeGreaterThan((tabs?.x ?? 0) + (tabs?.width ?? 0));
  await expect(end.zoom).toHaveAccessibleName("Zoom, 105%");

  // On Playbooks: the save state and the avatar, and no Zoom or Share.
  await choosePlaybooks(page);
  await expect(page.getByRole("main", { name: "Playbooks" })).toBeVisible();
  await expect(end.save).toBeVisible();
  await expect(end.avatar).toBeVisible();
  await expect(end.zoom).toHaveCount(0);
  await expect(end.share).toHaveCount(0);
  await expect(end.details).toHaveCount(0);
  await tabBar(page).screenshot({
    path: testInfo.outputPath("tab-bar-on-playbooks.png"),
    animations: "disabled",
  });

  // Back on the Play, by its tab: every part again.
  await openPlays(page)
    .getByRole("button", { name: PLAY, exact: true })
    .click();
  for (const part of parts) await expect(part).toBeVisible();
});

test("folds the sidebar to the rail with ⇧. and opens it again", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const sizes = (await coarsePointer(page)) ? TOUCH : POINTER;
  // The editor's sidebar is 300 px under a mouse too (ADR 0097).
  const sidebarWidth = 300;
  const rail = page.getByRole("navigation", { name: "Drawing tools" });
  const field = page.locator(".field-wrap");

  expect(await width(sidebar(page))).toBe(sidebarWidth);
  expect(await width(rail)).toBe(sizes.rail);
  const fieldOpen = await width(field);

  await page.keyboard.press("Shift+Period");
  await expect(sidebar(page)).toHaveCount(0);
  expect(await width(rail)).toBe(sizes.rail);
  // The field takes the sidebar's room.
  await expect.poll(() => width(field)).toBe(fieldOpen + sidebarWidth);
  await page.screenshot({
    path: testInfo.outputPath("sidebar-folded.png"),
    animations: "disabled",
  });

  await page.keyboard.press("Shift+Period");
  await expect(sidebar(page)).toBeVisible();
  expect(await width(sidebar(page))).toBe(sidebarWidth);
  await expect.poll(() => width(field)).toBe(fieldOpen);
});

test("shows board 28's empty state once every tab is closed", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await openPlays(page)
    .getByRole("button", { name: `Close ${PLAY}` })
    .click();

  const empty = page.getByRole("main", { name: "No Play open" });
  await expect(empty).toBeVisible();
  await expect(
    empty.getByRole("heading", { name: "No Play open" }),
  ).toBeVisible();
  await expect(empty).toContainText(
    "Open one from Playbooks, or start a new Play.",
  );
  await expect(openPlays(page).getByRole("button")).toHaveCount(0);
  await expect(rightEnd(page).zoom).toHaveCount(0);
  await expect(rightEnd(page).share).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("no-play-open.png"),
    animations: "disabled",
  });

  // "+ New play" opens a Play in a tab of its own.
  await empty.getByRole("button", { name: "+ New play" }).click();
  await closeNewPlayBrowser(page, "offensive");
  await expect(empty).toBeHidden();
  await expect(openPlays(page).locator("[aria-current=page]")).toHaveCount(1);
});

test("sends theme and field ground from Show on field to Settings, under Appearance", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const details = await openPlayDetails(page);
  await settingRow(page, "show-on-field").click();
  await expect(
    details.getByRole("region", { name: "Show on field" }),
  ).toBeVisible();
  await details
    .getByRole("button", { name: /^Theme and field ground/ })
    .click();

  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  await expect(
    settings.getByRole("tab", { name: "Appearance" }),
  ).toHaveAttribute("aria-selected", "true");
  await page.screenshot({
    path: testInfo.outputPath("show-on-field-appearance.png"),
    animations: "disabled",
  });
});

/** A Play name of exactly sixty characters, numbered so each tab differs. */
function longName(index: number): string {
  const name =
    `${String(index).padStart(2, "0")} Trips Right Bunch Mesh Rail Wheel Switch Pivot Stick Smash`
      .slice(0, 60)
      .replace(/ $/, "x");
  expect(name).toHaveLength(60);
  return name;
}

async function renameOpenPlay(page: Page, name: string): Promise<void> {
  await openPlays(page)
    .locator("[aria-current=page] .next-tab-open")
    .dblclick();
  const field = openPlays(page).getByRole("textbox", { name: "Play name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(
    openPlays(page).getByRole("button", { name, exact: true }),
  ).toBeVisible();
}

test("keeps twelve tabs with 60-character Play names on one row", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await openEditor(page);
  await renameOpenPlay(page, longName(1));
  for (let index = 2; index <= 12; index += 1) {
    await tabBar(page).getByRole("button", { name: "New play" }).click();
    await page
      .getByRole("menu", { name: "New play" })
      .getByRole("menuitem", { name: "Offensive Play" })
      .click();
    await closeNewPlayBrowser(page, "offensive");
    await renameOpenPlay(page, longName(index));
  }

  const tabs = openPlays(page).locator(".next-tab");
  await expect(tabs).toHaveCount(12);
  // One row: every tab sits on the bar's one line, and the bar keeps its height.
  const bar = await tabBar(page).boundingBox();
  const sizes = (await coarsePointer(page)) ? TOUCH : POINTER;
  expect(Math.round(bar?.height ?? 0)).toBe(sizes.bar);
  const tops = new Set<number>();
  for (const tab of await tabs.all()) {
    const box = await tab.boundingBox();
    expect(box).not.toBeNull();
    tops.add(Math.round(box?.y ?? 0));
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
      (bar?.y ?? 0) + (bar?.height ?? 0),
    );
  }
  expect(tops.size).toBe(1);
  // The right end stays whole.
  for (const part of Object.values(rightEnd(page))) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }

  await page.mouse.move(0, 959);
  await page.screenshot({
    path: testInfo.outputPath("many-tabs.png"),
    animations: "disabled",
  });
});

/*
 * W-000015 (#289): the inspector for each selection and the capsule over
 * the field while a route is drawn, from boards 03, 04, 06, 24, 27, 50 and
 * 51. Each panel ends on a baseline named after its board, at 1440×960.
 */

const field = (page: Page) => page.locator("svg.field-diagram").first();
const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Play inspector" });

/** Picks men on the field by their scene ids, the second and later with Shift. */
async function pickMen(page: Page, ids: readonly string[]): Promise<void> {
  await page.keyboard.press("Escape");
  for (const [index, id] of ids.entries()) {
    await pickAt(page, page.locator(`[data-scene-player="${id}"]`), index > 0);
  }
}

async function pickAt(page: Page, man: Locator, shift = false): Promise<void> {
  const point = await man.evaluate((node) => {
    const matrix = (node as SVGGraphicsElement).getScreenCTM();
    if (!matrix) throw new Error("The man is not drawn.");
    const at = new DOMPoint(0, 0).matrixTransform(matrix);
    return { x: at.x, y: at.y };
  });
  if (shift) await page.keyboard.down("Shift");
  await page.mouse.click(point.x, point.y);
  if (shift) await page.keyboard.up("Shift");
}

/** A point on the field, as fractions of its width and height. */
async function onField(
  page: Page,
  across: number,
  down: number,
): Promise<{ x: number; y: number }> {
  const box = await field(page).boundingBox();
  if (!box) throw new Error("The field is not on screen.");
  return { x: box.x + box.width * across, y: box.y + box.height * down };
}

interface SavedPath {
  readonly id: string;
  readonly kind: string;
  readonly playerId: string;
  readonly points: readonly { readonly depthYards: number }[];
  readonly timing?: { readonly speedMultiplier?: number };
}
interface SavedPlay {
  readonly name: string;
  readonly players: readonly { readonly id: string; readonly label: string }[];
  readonly paths: readonly SavedPath[];
}

/** The Play as this device stored it, read from IndexedDB. */
async function savedPlay(page: Page, name = PLAY): Promise<SavedPlay> {
  return page.evaluate(
    (name) =>
      new Promise<SavedPlay>((resolve, reject) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () => reject(open.error ?? new Error("No database"));
        open.onsuccess = () => {
          const db = open.result;
          const read = db
            .transaction("plays", "readonly")
            .objectStore("plays")
            .getAll();
          read.onerror = () => {
            db.close();
            reject(read.error ?? new Error("No plays"));
          };
          read.onsuccess = () => {
            db.close();
            const rows = read.result as { document: SavedPlay }[];
            const row = rows.find(({ document }) => document.name === name);
            if (row) resolve(row.document);
            else reject(new Error(`${name} is not saved`));
          };
        };
      }),
    name,
  );
}

const routesOf = (play: SavedPlay) =>
  play.paths.filter(({ kind }) => kind === "route").length;
const depthOf = (path: SavedPath | undefined) =>
  Math.max(...(path?.points ?? []).map(({ depthYards }) => depthYards));

async function boardShot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
}

/** Y's route, opened from the row that names it in his panel. */
async function openYRoute(page: Page): Promise<void> {
  await pickMen(page, ["y"]);
  const panel = inspector(page);
  await panel.getByRole("button", { name: "Edit Over", exact: true }).click();
  await expect(linePanel(page)).toHaveAccessibleName(/^Y · /);
}

test("draws a man's panel as board 03", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board baselines are drawn in Chromium.",
  );
  await openEditor(page);
  await pickMen(page, ["y"]);
  const panel = inspector(page);
  await expect(
    panel.getByRole("heading", { name: "Tight end", exact: true }),
  ).toBeVisible();
  // His routes are drawn as a tree, with the line he has under them. His
  // blocks and motions are each a tab away.
  const jobs = panel.getByRole("radiogroup", { name: "Give him" });
  await expect(jobs.getByRole("radio")).toHaveCount(3);
  await expect(jobs.getByRole("radio", { name: "Route" })).toBeChecked();
  await expect(
    panel.getByRole("group", { name: "Quick routes" }).getByRole("button"),
  ).toHaveCount(11);
  await expect(
    panel.getByRole("button", { name: "Edit Over", exact: true }),
  ).toBeVisible();
  await pinFonts(page);
  await boardShot(page, "shell-editor-board-03.png");
});

test("draws a route's panel as board 04, and a man's motions and blocks as boards 50 and 51", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  test.skip(
    testInfo.project.name !== "chromium",
    "The board baselines are drawn in Chromium.",
  );
  await openEditor(page);
  await openYRoute(page);
  const panel = inspector(page);
  // How deep it breaks and what it ends in are in sight. Its timing folds.
  await expect(panel.getByRole("spinbutton", { name: "Depth" })).toBeVisible();
  await expect(
    panel
      .getByRole("group", { name: "Ending" })
      .getByRole("button", { name: "Dot", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    panel.getByRole("button", { name: "Timing", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await pinFonts(page);
  await boardShot(page, "shell-editor-board-04.png");

  // Back on the man, his Motion tab gives him a jet beside his route.
  await panel.getByRole("button", { name: "Back to Y" }).click();
  await giveHim(panel, "Motion");
  await panel
    .getByRole("group", { name: "Add a pre-snap motion" })
    .getByRole("button", { name: "Jet" })
    .click();
  await expect(panel.getByRole("button", { name: /^Edit Jet/ })).toBeVisible();
  await expect
    .poll(async () =>
      (await savedPlay(page)).paths.some(
        ({ kind, playerId }) => kind === "motion" && playerId === "y",
      ),
    )
    .toBe(true);
  await page.mouse.move(0, 959);
  await boardShot(page, "shell-editor-board-50.png");

  await giveHim(panel, "Block");
  await expect(panel.getByRole("button", { name: "Draw block" })).toBeVisible();
  await page.mouse.move(0, 959);
  await boardShot(page, "shell-editor-board-51.png");
});

test("draws two men picked as board 06, with the sidebar folded", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board baselines are drawn in Chromium.",
  );
  await openEditor(page);
  // The key can land before the editor listens; press again until it folds.
  await expect(async () => {
    await page.keyboard.press("Shift+Period");
    await expect(sidebar(page)).toHaveCount(0, { timeout: 2_000 });
  }).toPass();
  await pickMen(page, ["y", "z"]);
  const panel = inspector(page);
  await expect(
    panel.getByRole("heading", { name: "Y and Z", exact: true }),
  ).toBeVisible();
  await expect(panel.getByRole("spinbutton", { name: "Split" })).toBeVisible();
  await expect(panel.getByRole("spinbutton", { name: "Depth" })).toBeVisible();
  await pinFonts(page);
  await boardShot(page, "shell-editor-board-06.png");
});

test("draws a defender's panel as board 27", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  test.skip(
    testInfo.project.name !== "chromium",
    "The board baselines are drawn in Chromium.",
  );
  await openEditor(page);
  await tabBar(page).getByRole("button", { name: "New play" }).click();
  await page
    .getByRole("menu", { name: "New play" })
    .getByRole("menuitem", { name: "Defensive Play" })
    .click();
  const defenses = page.getByRole("dialog", { name: "Defenses" });
  await defenses
    .getByRole("button", { name: /^4-3 Cover 3/ })
    .first()
    .click();
  await expect(defenses).toBeHidden();
  await expect(page.locator(".toast")).toBeHidden({ timeout: 15_000 });
  await pickAt(
    page,
    page.locator('[data-scene-player][aria-label="M defense player"]'),
  );
  const panel = inspector(page);
  await expect(
    panel.getByRole("heading", { name: "Mike", exact: true }),
  ).toBeVisible();
  await panel
    .getByRole("group", { name: "Quick assignments" })
    .getByRole("button", { name: "Hook", exact: true })
    .click();
  await expect(
    panel
      .getByRole("group", { name: "Quick assignments" })
      .getByRole("button", { name: "Hook", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    panel.getByRole("button", { name: "Reads", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await pinFonts(page);
  await boardShot(page, "shell-editor-board-27.png");
});

test("draws a route in hand as board 24, with Free draw as a check box, and Escape leaves the Play as it was", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  test.skip(
    testInfo.project.name !== "chromium",
    "The board baselines are drawn in Chromium.",
  );
  await openEditor(page);
  const routes = routesOf(await savedPlay(page));
  await pinFonts(page);
  await pickMen(page, ["y"]);
  await page.keyboard.press("r");
  for (const [across, down] of [
    [0.62, 0.4],
    [0.55, 0.3],
  ] as const) {
    const point = await onField(page, across, down);
    await page.mouse.click(point.x, point.y);
  }
  const cursor = await onField(page, 0.5, 0.25);
  await page.mouse.move(cursor.x, cursor.y);

  const capsule = page.getByRole("group", { name: "Route in hand" });
  await expect(capsule).toBeVisible();
  await expect(capsule).toContainText("2 breaks");
  const freeDraw = capsule.getByRole("checkbox", { name: "Free draw" });
  await expect(freeDraw).toBeVisible();
  await expect(freeDraw).not.toBeChecked();
  await expect(page.locator(".next-line-chip")).toHaveText(
    "Drawing a route for Y",
  );
  await expect(
    inspector(page).getByRole("heading", { name: "Tight end", exact: true }),
  ).toBeVisible();
  await boardShot(page, "shell-editor-board-24.png");

  // ⌥F ticks the box and the click puts it back.
  await page.keyboard.press("Alt+KeyF");
  await expect(freeDraw).toBeChecked();
  await capsule.getByText("Free draw").click();
  await expect(freeDraw).not.toBeChecked();

  await page.keyboard.press("Escape");
  await expect(capsule).toBeHidden();
  await expect.poll(async () => routesOf(await savedPlay(page))).toBe(routes);
  await page.screenshot({
    path: testInfo.outputPath("route-cancelled.png"),
    animations: "disabled",
  });
});

test("changes a man's letter in his panel, and one Ctrl+Z puts it back", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await pickMen(page, ["y"]);
  const more = await openPanelMore(page);
  const letter = more.getByRole("textbox", { name: "Letter" });
  await expect(letter).toHaveValue("Y");
  await letter.fill("K");
  // Enter is the answer: the dots close, and the next key is the Play's.
  await letter.press("Enter");
  await expect(more).toBeHidden();
  await expect
    .poll(
      async () =>
        (await savedPlay(page)).players.find(({ id }) => id === "y")?.label,
    )
    .toBe("K");
  await expect(page.locator('[data-scene-player="y"]')).toHaveAttribute(
    "aria-label",
    "K offense player",
  );

  await page.keyboard.press("ControlOrMeta+z");
  await expect
    .poll(
      async () =>
        (await savedPlay(page)).players.find(({ id }) => id === "y")?.label,
    )
    .toBe("Y");
  await openPanelMore(page);
  await expect(letter).toHaveValue("Y");
  await page.screenshot({
    path: testInfo.outputPath("letter-undone.png"),
    animations: "disabled",
  });
});

test("drags the Speed slider and scrubs the Depth well, and the Play keeps both", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await openEditor(page);
  const before = (await savedPlay(page)).paths.find(({ id }) => id === "ry");
  const depth = depthOf(before);
  await openYRoute(page);
  const panel = inspector(page);
  await openFold(panel, "Timing");

  // Speed: the handle dragged to the track's right end is the fastest, 2.0×.
  const thumb = panel.locator(".kit-slider-thumb");
  const track = panel.locator(".kit-slider-track");
  const from = await thumb.boundingBox();
  const rail = await track.boundingBox();
  if (!from || !rail) throw new Error("The slider is not on screen.");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(rail.x + rail.width + 20, from.y + from.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(panel.locator(".next-slider-value")).toHaveText("2.0×");

  // Depth: dragging the "yd" of its number 16 px to the right is four
  // half-yard steps, two yards deeper.
  const unit = panel
    .locator(".kit-scrub")
    .filter({ has: page.getByRole("spinbutton", { name: "Depth" }) })
    .locator(".kit-scrub-unit");
  const grip = await unit.boundingBox();
  if (!grip) throw new Error("The Depth well is not on screen.");
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    grip.x + grip.width / 2 + 16,
    grip.y + grip.height / 2,
    {
      steps: 8,
    },
  );
  await page.mouse.up();

  await expect
    .poll(async () => {
      const route = (await savedPlay(page)).paths.find(({ id }) => id === "ry");
      return {
        speed: route?.timing?.speedMultiplier,
        depth: Math.round(depthOf(route) * 2) / 2,
      };
    })
    .toEqual({ speed: 2, depth: Math.round(depth * 2) / 2 + 2 });
  await page.mouse.move(0, 959);
  await page.screenshot({
    path: testInfo.outputPath("speed-and-depth.png"),
    animations: "disabled",
  });

  // The whole scrub is one step back.
  await page.keyboard.press("ControlOrMeta+z");
  await expect
    .poll(
      async () =>
        Math.round(
          depthOf((await savedPlay(page)).paths.find(({ id }) => id === "ry")) *
            2,
        ) / 2,
    )
    .toBe(Math.round(depth * 2) / 2);
});
