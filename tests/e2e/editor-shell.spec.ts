import {
  expect,
  openViewAndLibrary,
  savedOnDevice,
  shellUnderTest,
  startNewPlay,
  test,
} from "./fixtures";
import {
  backToEditor,
  historyCommand,
  openFieldControls,
  openLibraryControls,
  openPresent,
  openSettingsDialog,
  openSharePanel,
  openTabBarMenu,
  openVersions,
  paletteCommand,
  sidebarRow,
  tabBar,
  zoomMenu,
} from "./next-chrome";
import { expectPlayName, renamePlay } from "./next-inspector";

const LOCAL_SAVE_BUDGET_MS = 50;

/**
 * The 50 ms budget is a Coach-device guarantee, and plan item 4.6 owns proving
 * it on the target devices. Shared CI runners are several times slower than any
 * supported device, so there they guard against gross regressions instead.
 */
const acknowledgementCeilingMs = process.env.CI ? 400 : LOCAL_SAVE_BUDGET_MS;

const cameraOf = async (page: import("@playwright/test").Page) => {
  const viewBox = await page
    .locator("svg.field-diagram")
    .getAttribute("viewBox");
  const [x, y, width, height] = (viewBox ?? "").split(" ").map(Number);
  return { x, y, width, height };
};

/**
 * What the device really has under a preference key. A star is written
 * without blocking the Coach, so a test that reloads must wait for the write
 * rather than for a moment — and waiting on the record is also the proof that
 * the star was kept on the device at all.
 */
const storedIds = (page: import("@playwright/test").Page, key: string) =>
  page.evaluate(
    (preferenceKey) =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () => resolve([]);
        open.onsuccess = () => {
          const database = open.result;
          const request = database
            .transaction("preferences", "readonly")
            .objectStore("preferences")
            .get(preferenceKey);
          const finish = (ids: string[]) => {
            database.close();
            resolve(ids);
          };
          request.onerror = () => finish([]);
          request.onsuccess = () => {
            const record = request.result as { value?: string[] } | undefined;
            finish(record?.value ?? []);
          };
        };
      }),
    key,
  );

/** Opens the sidebar's Library row (issue #64, ADR 0058, ADR 0074). */
const unfoldLibrary = async (page: import("@playwright/test").Page) => {
  if (shellUnderTest === "next") await openLibraryControls(page);
  else await openViewAndLibrary(page);
  const toggle = page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: /^Library/ });
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute("aria-expanded")) === "false") {
    await toggle.click();
  }
};

/**
 * Opens the sidebar's Shadow defense row on an offensive play (issue #64,
 * ADR 0053, ADR 0058). Scoped to the sidebar: the rail's Shadow button
 * answers to the same name.
 */
const unfoldOpponentLook = async (page: import("@playwright/test").Page) => {
  const toggle = page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: /^Shadow defense/ });
  if ((await toggle.getAttribute("aria-expanded")) === "false") {
    await toggle.click();
  }
};

/**
 * The guided tour: today's sidebar Help, or the new shell's app menu.
 */
const openDemo = async (page: import("@playwright/test").Page) => {
  if (shellUnderTest === "next") {
    const menu = await openTabBarMenu(page, "Menu");
    await menu.getByRole("menuitem", { name: "Demo" }).click();
  } else {
    await page.getByRole("button", { name: "Help", exact: true }).click();
    await page
      .getByRole("button", { name: "Demo — guided tour", exact: true })
      .click();
  }
  const demo = page.getByRole("region", { name: "Demo" });
  await expect(demo).toBeVisible();
  return demo;
};

/** Where Present says which variation is up, such as "1 / 5". */
const presentPosition = (page: import("@playwright/test").Page) =>
  page.locator(
    shellUnderTest === "old" ? ".present-pos" : ".next-present-position",
  );

test("opens the original field-first editor shell and its modes", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Chalk");
  await expect(
    shellUnderTest === "old"
      ? page.getByRole("navigation", { name: "Workspace views" })
      : tabBar(page),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-path]")).toHaveCount(6);
  await expect(page.locator("[data-scene-label]")).toHaveCount(12);
  await expect(page.locator("[data-field-yard-line]")).toHaveCount(9);
  await expect(page.locator("[data-field-sideline]")).toHaveCount(2);
  await expect(page.locator("[data-field-minor-mark]")).toHaveCount(128);
  await expect(page.locator("[data-field-number]")).toHaveCount(8);
  await expect(
    page.getByRole("complementary", { name: "Play inspector" }),
  ).toBeVisible();

  const present = await openPresent(page);
  await expect(
    present.getByText("Stick — Thunder", { exact: true }),
  ).toBeVisible();
  await expect(presentPosition(page)).toContainText("1 / 5");
  // The new shell's Present drops its keys' hint under a finger.
  const fingerInNewShell =
    shellUnderTest === "next" &&
    (await page.evaluate(() => matchMedia("(pointer: coarse)").matches));
  if (fingerInNewShell) {
    await expect(present.getByText("← → variations")).toBeHidden();
  } else {
    await expect(present.getByText("← → variations")).toBeVisible();
  }
  await expect(
    page.getByRole("button", { name: "Back to the editor" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Back to the editor" }).click();
  await expect(
    page.getByRole("navigation", { name: "Drawing tools" }),
  ).toBeVisible();

  const demo = await openDemo(page);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(demo.getByText("Player tool")).toBeVisible();
  await expect(page.getByText("Drawing tools — guided tour")).toBeVisible();
  if (shellUnderTest === "old") {
    await page.getByRole("button", { name: "Editor", exact: true }).click();
  } else {
    // The Play's tab leaves the tour.
    await backToEditor(page, "Stick — Thunder");
  }
  await expect(
    page.getByRole("navigation", { name: "Drawing tools" }),
  ).toBeVisible();

  const localSave = savedOnDevice(page);

  // The first save of a session also pays for module evaluation and opening
  // IndexedDB. The budget describes ongoing editing, so warm up first and
  // measure the save after that.
  await renamePlay(page, "Warm-up save");
  await expect(localSave).toBeVisible();

  await renamePlay(page, "Mesh — Alert");
  // The renamed Play paints when its commit starts, so waiting for it and then
  // for Saved reads this save's acknowledgement rather than the warm-up's.
  await expect(
    page.getByRole("img", { name: "Mesh — Alert football play" }),
  ).toBeVisible();
  await expect(localSave).toBeVisible();

  const durationMs = Number(
    await localSave.getAttribute("data-save-duration-ms"),
  );
  expect(durationMs).toBeGreaterThan(0);
  // Chalk always classifies its own acknowledgement against the 50 ms budget.
  await expect(localSave).toHaveAttribute(
    "data-save-within-budget",
    String(durationMs < LOCAL_SAVE_BUDGET_MS),
  );
  expect(durationMs).toBeLessThan(acknowledgementCeilingMs);

  await page.reload();
  await expectPlayName(page, "Mesh — Alert");
  await expect(
    page.getByRole("img", { name: "Mesh — Alert football play" }),
  ).toBeVisible();
});

test("opens Print & export on the letter-landscape sheet and leaves on Escape", async ({
  page,
}) => {
  await page.goto("/");
  if (shellUnderTest === "next") {
    // The new shell's Print & export (W-000024), from the Share panel,
    // opens on the field sheet of the open Play.
    const share = await openSharePanel(page);
    await share.getByRole("menuitem", { name: "Print…" }).click();
    const screen = page.getByRole("region", { name: "Print & export" });
    await expect(screen).toBeVisible();
    const paper = screen.getByRole("region", { name: "Paper" });
    const sheet = paper.getByRole("img", { name: "Field sheet" });
    await expect(sheet).toContainText("Stick — Thunder");
    await expect(sheet).toContainText("Offense · Pass");
    await expect(paper).toContainText(
      "letter landscape · half-inch margins · Coach type",
    );
    // The source and the paper are stated before anything prints.
    await expect(
      screen.getByRole("radio", { name: "Current play Stick — Thunder" }),
    ).toBeChecked();
    await expect(
      screen.getByRole("region", { name: "What prints" }),
    ).toContainText("Stick — Thunder · Offense");
    await expect(screen.getByRole("button", { name: "Print…" })).toBeEnabled();

    await page.keyboard.press("Escape");
    await expect(screen).toHaveCount(0);
    await expect(
      page.getByRole("navigation", { name: "Drawing tools" }),
    ).toBeVisible();
    return;
  }

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Print & export", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Print preview", exact: true })
    .click();

  const workspace = page.getByRole("region", { name: "Print & export" });
  await expect(workspace).toBeVisible();
  const sheet = workspace.getByRole("region", { name: "Print preview" });
  await expect(sheet.getByText("Stick — Thunder")).toBeVisible();
  await expect(sheet.getByText("Offense · Pass")).toBeVisible();
  await expect(
    sheet.getByText("letter landscape · half-inch margins · coach type"),
  ).toBeVisible();
  await expect(page.locator(".print-diagram svg.field-diagram")).toBeVisible();
  // The source and the paper are stated before anything prints.
  await expect(workspace.getByRole("status")).toContainText(
    "Current play: Stick — Thunder · Offense · 1 play",
  );
  await expect(workspace.getByRole("button", { name: "Print…" })).toBeEnabled();
  await expect(
    page.getByText(
      "letter landscape, half-inch margins — this is what export → print produces · esc returns to the editor",
    ),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(workspace).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Drawing tools" }),
  ).toBeVisible();
});

test("opens a demo into a new Play and leaves the previous Play unchanged", async ({
  page,
}) => {
  await page.goto("/");
  await expectPlayName(page, "Stick — Thunder");

  const demo = await openDemo(page);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await demo.getByRole("button", { name: "Defense" }).click();
  await expect(demo.getByText("Offense in gray")).toBeVisible();
  await demo
    .getByRole("button", { name: "Open this play in the editor" })
    .click();

  await expectPlayName(page, "Cover 3 — Fire Zone");
  await expect(savedOnDevice(page)).toBeVisible();

  const stored = await page.evaluate(
    () =>
      new Promise<Array<{ id: string; name: string }>>((resolve) => {
        const open = indexedDB.open("chalk-production-beta");
        open.onerror = () => resolve([]);
        open.onsuccess = () => {
          const database = open.result;
          const request = database
            .transaction("plays", "readonly")
            .objectStore("plays")
            .getAll();
          request.onerror = () => {
            database.close();
            resolve([]);
          };
          request.onsuccess = () => {
            const rows =
              (request.result as Array<{
                id: string;
                document?: { name?: string };
              }>) ?? [];
            database.close();
            resolve(
              rows.map((row) => ({
                id: row.id,
                name: row.document?.name ?? "",
              })),
            );
          };
        };
      }),
  );

  expect(stored).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "play-8lkpvgj",
        name: "Stick — Thunder",
      }),
      expect.objectContaining({ name: "Cover 3 — Fire Zone" }),
    ]),
  );
  expect(
    stored.find((play) => play.name === "Cover 3 — Fire Zone")?.id,
  ).not.toBe("play-8lkpvgj");
});

test("changes the markings and the words from the inspector without moving the Play", async ({
  page,
}) => {
  await page.goto("/");
  const sidebar = page.getByRole("navigation", { name: "Sidebar" });

  // Page and type moved into the Settings overlay (along with Field,
  // Playbook settings and History), under its Print & export tab. The
  // layers are the sidebar's Show on field row (ADR 0058), under View &
  // library (ADR 0074).
  const settings = await openSettingsDialog(page);
  await settings.getByRole("tab", { name: "Print & export" }).click();
  await expect(settings.getByText("Page", { exact: true })).toBeVisible();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-label]")).toHaveCount(12);
  await expect(page.locator("[data-field-yard-line]")).toHaveCount(9);

  await settings.getByRole("button", { name: "Half field" }).click();
  await expect(page.locator("[data-field-yard-line]")).toHaveCount(7);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  await settings.getByRole("button", { name: "Blank" }).click();
  await expect(page.locator("[data-field-yard-line]")).toHaveCount(0);
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  await settings.getByRole("button", { name: "Full field" }).click();
  await expect(page.locator("[data-field-yard-line]")).toHaveCount(9);
  // The overlay sits over the sidebar; put it away before using the row.
  await settings.getByRole("button", { name: "Close" }).click();
  await expect(settings).toHaveCount(0);

  await openFieldControls(page);
  // The new shell's layers stand on the sidebar's Field page, unfolded.
  if (shellUnderTest === "old") {
    await sidebar.getByRole("button", { name: /^Show on field/ }).click();
  }
  await sidebar.getByRole("button", { name: "Text" }).click();
  await expect(page.locator("[data-scene-label]")).toHaveCount(0);
  await sidebar.getByRole("button", { name: "Text" }).click();
  await expect(page.locator("[data-scene-label]")).toHaveCount(12);
});

/**
 * The same camera in the new shell, from its Zoom menu at the tab bar's
 * right end, whose trigger reads the zoom and whose Snap to grid row reads
 * the snap. Zoomed in, the note under the line chip says the grass moves
 * the view.
 */
async function newShellCamera(
  page: import("@playwright/test").Page,
  testInfo: import("@playwright/test").TestInfo,
) {
  const zoom = tabBar(page).getByRole("button", { name: /^Zoom, \d+%$/ });
  const snapRow = async () => {
    // The menu stays open once its Snap to grid row is pressed.
    const menu = page.getByRole("menu", { name: "Zoom" });
    if (!(await menu.isVisible())) await zoom.click();
    const row = menu.getByRole("menuitem", { name: "Snap to grid" });
    await expect(row).toBeVisible();
    return row;
  };
  const closeZoom = async () => {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu", { name: "Zoom" })).toHaveCount(0);
  };

  // Snap has no rail button (ADR 0052); S is its switch and the Zoom
  // menu's Snap to grid row reads it back.
  await expect(
    page.getByRole("button", { name: "Angle snap 45 degrees — S" }),
  ).toHaveCount(0);
  await expect(await snapRow()).toContainText("On · S");
  await closeZoom();
  await expect(page.locator("[data-formation-status]")).toHaveText(
    "CUSTOM ALIGNMENT",
  );
  await expect(zoom).toHaveAccessibleName("Zoom, 100%");

  await page.keyboard.press("s");
  await expect(await snapRow()).toContainText("Off · S");
  await closeZoom();
  await page.keyboard.press("s");
  await expect(await snapRow()).toContainText("On · S");

  // The row is a switch too: a press flips it as S does.
  await (await snapRow()).click();
  const row = await snapRow();
  await expect(row).toContainText("Off · S");
  await page
    .getByRole("menu", { name: "Zoom" })
    .screenshot({ path: testInfo.outputPath("status-bar-snap-off.png") });
  await row.click();
  await expect(await snapRow()).toContainText("On · S");
  await closeZoom();

  const fit = await cameraOf(page);

  // Fit is the middle of the range, not the back of it.
  await zoomMenu(page, "Zoom out");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeGreaterThan(fit.width!);
  await expect(zoom).toHaveAccessibleName("Zoom, 80%");
  await zoomMenu(page, "Zoom to fit");
  await expect.poll(async () => (await cameraOf(page)).width).toBe(fit.width!);

  await zoomMenu(page, "Zoom in");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(fit.width!);
  await expect(zoom).toHaveAccessibleName("Zoom, 125%");
  await expect(page.locator(".next-field-note")).toContainText(
    "drag the grass to move the view",
  );
  await expect(page.locator(".minimap")).toHaveAttribute("data-shown", "true");
  const zoomed = await cameraOf(page);

  const fieldItem = page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: "Q offense player" });
  await fieldItem.focus();
  await page.keyboard.press("Enter");
  await expect(fieldItem).toHaveAttribute("aria-pressed", "true");
  await zoomMenu(page, "Zoom to selection");
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(zoomed.width!);
  const selection = await cameraOf(page);
  // The new shell takes the formation's line away while a man is picked.
  await expect(page.locator("[data-formation-status]")).toHaveCount(0);

  await zoomMenu(page, "Center on the ball");
  await expect.poll(async () => (await cameraOf(page)).y).not.toBe(selection.y);

  await page.keyboard.press("Escape");
  await expect(page.locator("[data-formation-status]")).toHaveText(
    "CUSTOM ALIGNMENT",
  );
  await page.getByTitle("Browse formations — ⇧⌘F").click();
  await page.getByText("Empty Right", { exact: true }).click();
  await expect(page.locator("[data-formation-status]")).toHaveText(
    "EMPTY RIGHT · 11",
  );
}

test("drives the snap key and live status-bar camera controls", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  if (shellUnderTest === "next") {
    await newShellCamera(page, testInfo);
    return;
  }

  // Snap has no rail button any more (ADR 0052); S is its switch and the
  // status bar reads it back.
  await expect(
    page.getByRole("button", { name: "Angle snap 45 degrees — S" }),
  ).toHaveCount(0);
  await expect(page.locator(".status-controls")).not.toContainText("SNAP OFF");
  await expect(page.locator("[data-formation-status]")).toHaveText(
    "CUSTOM ALIGNMENT",
  );
  await expect(
    page.getByRole("button", { name: "Fit the field — 100% zoom" }),
  ).toBeVisible();

  await page.keyboard.press("s");
  await expect(page.locator(".status-controls")).toContainText("SNAP OFF");
  await page.keyboard.press("s");
  await expect(page.locator(".status-controls")).not.toContainText("SNAP OFF");

  // The readout is a switch too: a click flips it as S does.
  const snap = page.getByRole("button", { name: "Snapping" });
  await expect(snap).toHaveAttribute("aria-pressed", "true");
  await snap.click();
  await expect(snap).toHaveText("SNAP OFF");
  await expect(snap).toHaveAttribute("aria-pressed", "false");
  await page.locator(".status-controls").screenshot({
    path: testInfo.outputPath("status-bar-snap-off.png"),
  });
  await snap.click();
  await expect(snap).toHaveText("SNAP ON");

  const fit = await cameraOf(page);

  // Fit is the middle of the range, not the back of it: he can stand off the
  // field and then step straight back onto it.
  await page.getByRole("button", { name: "Zoom out" }).click();
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeGreaterThan(fit.width!);
  await expect(
    page.getByRole("button", { name: "Fit the field — 80% zoom" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fit the field — 80% zoom" }).click();
  await expect.poll(async () => (await cameraOf(page)).width).toBe(fit.width!);

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(fit.width!);
  await expect(
    page.getByRole("button", { name: "Fit the field — 125% zoom" }),
  ).toBeVisible();
  await expect(page.locator(".statusbar")).toContainText(
    "drag the grass to move the view",
  );
  await expect(page.locator(".minimap")).toHaveAttribute("data-shown", "true");
  const zoomed = await cameraOf(page);

  const fieldItem = page
    .getByRole("list", { name: "Everything on the field" })
    .getByRole("button", { name: "Q offense player" });
  await fieldItem.focus();
  await page.keyboard.press("Enter");
  await expect(fieldItem).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Fit to selection" }).click();
  await expect
    .poll(async () => (await cameraOf(page)).width)
    .toBeLessThan(zoomed.width!);
  const selection = await cameraOf(page);
  await expect(page.locator("[data-formation-status]")).toBeEmpty();

  await page.getByRole("button", { name: "Center on the ball" }).click();
  await expect.poll(async () => (await cameraOf(page)).y).not.toBe(selection.y);

  await page.keyboard.press("Escape");
  await expect(page.locator("[data-formation-status]")).toHaveText(
    "CUSTOM ALIGNMENT",
  );
  await page.getByTitle("Browse formations — ⇧⌘F").click();
  await page.getByText("Empty Right", { exact: true }).click();
  await expect(page.locator("[data-formation-status]")).toHaveText(
    "EMPTY RIGHT · 11",
  );
});

test("stars a set, keeps the offense as one of his own, and reopens both", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByTitle("Browse formations — ⇧⌘F").click();
  const book = page.getByRole("dialog", { name: "Formations" });

  await book.getByRole("tab", { name: "Favorites" }).click();
  await expect(
    book.getByText("No favorites yet — star a formation to keep it here."),
  ).toBeVisible();

  await book.getByRole("tab", { name: "Mine" }).click();
  await expect(
    book.getByText(
      "Nothing saved yet. Set an offense on the field and save it below.",
    ),
  ).toBeVisible();

  // The offense that is already on the field, kept under a name of his own.
  const name = book.getByRole("textbox", {
    name: "Save the offense on the field as",
  });
  await expect(book.getByRole("button", { name: "Save" })).toBeDisabled();
  await name.fill("Andy's Empty");
  await book.getByRole("button", { name: "Save" }).click();

  await expect(book.getByText("Andy's Empty")).toBeVisible();
  await expect(name).toHaveValue("");
  // Naming it stars it, so it is under Favorites without being starred again.
  await book.getByRole("tab", { name: "Favorites" }).click();
  await expect(book.getByText("Andy's Empty")).toBeVisible();

  // Star a set Chalk ships, so both kinds are kept.
  await book.getByRole("tab", { name: "All" }).click();
  await book.getByRole("button", { name: "Add to favorites" }).first().click();
  await page.keyboard.press("Escape");

  // A call is starred in its own book.
  await unfoldOpponentLook(page);
  await page.getByTitle("Browse defenses — ⇧⌘D").click();
  const calls = page.getByRole("dialog", { name: "Defenses" });
  await calls.getByRole("button", { name: "Add to favorites" }).first().click();
  await page.keyboard.press("Escape");

  // Everything survives closing Chalk, because it is on the device — and it
  // is on the device before the reload, which is the thing being claimed.
  await expect
    .poll(() => storedIds(page, "formations.favorites.v1"))
    .toHaveLength(2);
  await expect
    .poll(() => storedIds(page, "defenses.favorites.v1"))
    .toHaveLength(1);
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  await expectPlayName(page, "Stick — Thunder");

  await page.getByTitle("Browse formations — ⇧⌘F").click();
  const reopened = page.getByRole("dialog", { name: "Formations" });
  await reopened.getByRole("tab", { name: "Mine" }).click();
  await expect(reopened.getByText("Andy's Empty")).toBeVisible();
  await reopened.getByRole("tab", { name: "Favorites" }).click();
  await expect(
    reopened.getByRole("button", { name: "Remove from favorites" }),
  ).toHaveCount(2);

  // His own set can be let go again, and the letting go also lasts.
  await reopened.getByRole("tab", { name: "Mine" }).click();
  await reopened.getByRole("button", { name: "Remove Andy's Empty" }).click();
  await expect(
    reopened.getByText(
      "Nothing saved yet. Set an offense on the field and save it below.",
    ),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await page.reload();
  await page.getByTitle("Browse formations — ⇧⌘F").click();
  await page
    .getByRole("dialog", { name: "Formations" })
    .getByRole("tab", { name: "Mine" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Formations" }).getByText("Andy's Empty"),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");

  await unfoldOpponentLook(page);
  await page.getByTitle("Browse defenses — ⇧⌘D").click();
  const reopenedCalls = page.getByRole("dialog", { name: "Defenses" });
  await reopenedCalls.getByRole("tab", { name: "Favorites" }).click();
  await expect(
    reopenedCalls.getByRole("button", { name: "Remove from favorites" }),
  ).toHaveCount(1);
});

test("reaches a saved set from the command palette and pans from the map", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByTitle("Browse formations — ⇧⌘F").click();
  const book = page.getByRole("dialog", { name: "Formations" });
  await book
    .getByRole("textbox", { name: "Save the offense on the field as" })
    .fill("Andy's Empty");
  await book.getByRole("button", { name: "Save" }).click();
  await expect(book.getByText("Andy's Empty")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette
    .getByPlaceholder("Type a command — formation, defense, export, clear…")
    .fill("andy");
  // The new shell's palette names a formation by its name alone.
  await paletteCommand(
    page,
    shellUnderTest === "old" ? "Formation: Andy's Empty" : "Andy's Empty",
  ).click();
  await expect(page.locator("[data-formation-status]")).toHaveText(
    /ANDY'S EMPTY/,
  );

  const before = await cameraOf(page);
  if (shellUnderTest === "old") {
    await page.getByRole("button", { name: "Zoom in" }).click();
  } else {
    await zoomMenu(page, "Zoom in");
  }
  await expect(page.locator(".minimap")).toHaveAttribute("data-shown", "true");
  const map = page.locator(".minimap svg");
  const box = await map.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.click(box!.x + 8, box!.y + 8);
  await expect.poll(async () => (await cameraOf(page)).x).not.toBe(before.x);
});

test("undoes and redoes a Play edit across a reload", async ({ page }) => {
  await page.goto("/");

  const undo = historyCommand(page, "Undo");
  const redo = historyCommand(page, "Redo");

  await undo.expectNothing();
  await redo.expectNothing();

  await renamePlay(page, "Mesh — Alert");
  await expect(savedOnDevice(page)).toBeVisible();
  await undo.expectSomething();
  await undo.expectTitle("Undo Rename Play");

  await undo.click();
  await expectPlayName(page, "Stick — Thunder");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  await redo.expectSomething();
  await expect(savedOnDevice(page)).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  await expectPlayName(page, "Stick — Thunder");
  const redoAfterReload = historyCommand(page, "Redo");
  await redoAfterReload.expectSomething();
  await redoAfterReload.expectTitle("Redo Rename Play");

  await redoAfterReload.click();
  await expectPlayName(page, "Mesh — Alert");
  await expect(savedOnDevice(page)).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("img", { name: "Mesh — Alert football play" }),
  ).toBeVisible();
  await expectPlayName(page, "Mesh — Alert");
  await historyCommand(page, "Undo").expectSomething();
});

test("names a version and restores it after a reload", async ({ page }) => {
  await page.goto("/");

  const versions = await openVersions(page);
  await versions.getByRole("button", { name: "Snapshot" }).click();
  await page
    .getByRole("textbox", { name: "Snapshot name" })
    .fill("Install week");
  // Naming replaces the menu with the original's snapshot form, whose commit
  // button carries the same word.
  await versions.getByRole("button", { name: "Snapshot" }).click();
  await expect(versions.getByText("Install week")).toBeVisible();
  if (shellUnderTest === "next") {
    // The new shell's Versions is a dialog; Escape puts it away.
    await page.keyboard.press("Escape");
    await expect(versions).toHaveCount(0);
  }

  // History lives in the Settings overlay now, with the same words.
  const settings = await openSettingsDialog(page);
  await settings.getByRole("tab", { name: "History" }).click();
  await expect(settings.getByText("Install week")).toBeVisible();
  await expect(settings.getByText("just now")).toBeVisible();
  await settings.getByRole("button", { name: "Close" }).click();
  await expect(settings).toHaveCount(0);

  await renamePlay(page, "Thursday rewrite");
  await expect(
    page.getByRole("img", { name: "Thursday rewrite football play" }),
  ).toBeVisible();
  await expect(savedOnDevice(page)).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("img", { name: "Thursday rewrite football play" }),
  ).toBeVisible();
  await expectPlayName(page, "Thursday rewrite");

  // The named version outlived the session it was created in.
  const again = await openVersions(page);
  await expect(again.getByText("Install week")).toBeVisible();
  await again.getByRole("button", { name: "Restore" }).click();

  await expectPlayName(page, "Stick — Thunder");
  await expect(savedOnDevice(page)).toBeVisible();

  // A restore is an ordinary edit, so the Coach can undo it.
  const undo = historyCommand(page, "Undo");
  await undo.expectTitle("Undo Restore version");
  await undo.click();
  await expectPlayName(page, "Thursday rewrite");
});

test("opens a library variation, searches the Playbook, and restores browser scroll", async ({
  page,
}) => {
  await page.goto("/");
  await unfoldLibrary(page);
  await expect(page.getByText("Gun Doubles Left")).toBeVisible();

  await page.getByText("Gun Doubles Left").click();
  await expectPlayName(page, "Stick — Thunder — Gun Doubles Left");

  await page.getByRole("button", { name: "Browse Playbook" }).click();
  const book = page.getByRole("dialog", { name: "Playbook" });
  await expect(book).toBeVisible();
  await book.getByLabel("Search plays").fill("red zone");
  await expect(book.getByText("Stick — Thunder — Red zone")).toBeVisible();
  await book.getByText("Stick — Thunder — Red zone").click();
  await expectPlayName(page, "Stick — Thunder — Red zone");

  await openPresent(page);
  await expect(presentPosition(page)).toContainText("/ 5");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("region", { name: "Present" })).toBeVisible();
});

/**
 * Issue #63: the header said Pass whatever Play was open, because the
 * original's category control was never bound to the document. The pill now
 * reads the Play — Unit, and the Type inside it — and writes back through a
 * command that survives a reload.
 */
test("shows a defensive play's real unit in the header and keeps a chosen type across reload", async ({
  page,
}) => {
  if (shellUnderTest === "next") {
    await newShellPlayType(page);
    return;
  }
  await page.goto("/");
  await unfoldLibrary(page);
  const pill = page.getByRole("button", { name: "Play type" });
  await expect(pill).toHaveText("Offense · Pass");

  await page.getByRole("button", { name: "Browse Playbook" }).click();
  const book = page.getByRole("dialog", { name: "Playbook" });
  await expect(book).toBeVisible();
  // Defense is a unit, not a type: the chip finds every defensive play,
  // classified or not, and offers only defensive types beside it.
  await book.getByRole("button", { name: "Defense", exact: true }).click();
  await expect(
    book.getByRole("button", { name: "Pass", exact: true }),
  ).toHaveCount(0);
  await expect(
    book.getByRole("button", { name: "Coverage", exact: true }),
  ).toBeVisible();
  await expect(book.locator("[data-play-id]")).toHaveCount(1);
  const card = book.getByRole("button", { name: /Cover 3 — Fire Zone/ });
  await expect(card).toContainText("Defense");
  await card.click();

  await expect(page.getByRole("textbox", { name: "Play name" })).toHaveValue(
    "Cover 3 — Fire Zone",
  );
  await expect(pill).toHaveText("Defense");

  await pill.click();
  const panel = page.getByRole("group", { name: "Play classification" });
  await expect(panel.getByRole("button", { name: "Run" })).toHaveCount(0);
  await panel.getByRole("button", { name: "Coverage" }).click();
  await expect(pill).toHaveText("Defense · Coverage");
  await expect(page.getByRole("button", { name: "Undo" })).toHaveAttribute(
    "title",
    "Undo Change Play Type",
  );
  await expect(
    page.getByRole("button", { name: "Saved on this device" }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Play name" })).toHaveValue(
    "Cover 3 — Fire Zone",
    { timeout: 30_000 },
  );
  await expect(page.getByRole("button", { name: "Play type" })).toHaveText(
    "Defense · Coverage",
  );
});

/**
 * The same in the new shell, from the Play type row at the head of the
 * sidebar's Play page. A new defensive Play reads "Defense", its panel
 * offers only defensive types, and the type chosen is kept on a reload.
 */
async function newShellPlayType(page: import("@playwright/test").Page) {
  await page.goto("/");
  const side = await openLibraryControls(page);
  const row = sidebarRow(page, "play-type");
  await expect(row.locator(".next-sidebar-value")).toHaveText("Offense · Pass");

  await startNewPlay(page, "defensive");
  await openLibraryControls(page);
  await expect(row.locator(".next-sidebar-value")).toHaveText("Defense");
  await row.click();
  const panel = side.getByRole("group", { name: "Play classification" });
  await expect(panel.getByRole("button", { name: "Run" })).toHaveCount(0);
  await panel.getByRole("button", { name: "Coverage" }).click();
  await expect(panel).toBeHidden();
  await expect(row.locator(".next-sidebar-value")).toHaveText(
    "Defense · Coverage",
  );
  await expect(savedOnDevice(page)).toBeVisible();

  await page.reload();
  await openLibraryControls(page);
  await expect(
    sidebarRow(page, "play-type").locator(".next-sidebar-value"),
  ).toHaveText("Defense · Coverage", { timeout: 30_000 });
}

test("keeps undo and redo inside the Play after saving it and starting a new one", async ({
  page,
}) => {
  await page.goto("/");

  const undo = historyCommand(page, "Undo");
  const redo = historyCommand(page, "Redo");

  await renamePlay(page, "Mesh — Alert");
  await expect(savedOnDevice(page)).toBeVisible();
  await undo.expectTitle("Undo Rename Play");

  await startNewPlay(page, "offensive");
  await expectPlayName(page, "Untitled play");

  // The new Play has nothing to undo, and nothing here leads back to the
  // saved one or on to another (ADR 0038).
  await undo.expectNothing();
  await redo.expectNothing();
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expectPlayName(page, "Untitled play");
  await undo.expectNothing();
  await redo.expectNothing();

  // The saved Play kept its own history for when it is opened again.
  await unfoldLibrary(page);
  await page.getByRole("button", { name: "Browse Playbook" }).click();
  const book = page.getByRole("dialog", { name: "Playbook" });
  await book.getByRole("button", { name: /Mesh — Alert/ }).click();
  await expectPlayName(page, "Mesh — Alert");
  await undo.expectSomething();
  await undo.expectTitle("Undo Rename Play");
});
