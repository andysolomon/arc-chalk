import type { Page } from "@playwright/test";

import {
  expect,
  openBlankEditor,
  openSeededEditor,
  savedOnDevice,
  test,
} from "./fixtures";
import { selectPlayers } from "./defense-helpers";
import {
  choosePlaybooks,
  openFormations,
  openSettingsDialog,
  openSharePanel,
  openTabBarMenu,
  openVersions,
  playDetails,
  tabBar,
} from "./next-chrome";
import {
  inspector,
  linePanel,
  manPanel,
  openFold,
  startLine,
  storedPlay,
} from "./next-inspector";
import { chooseInLibrary, nextTitle } from "./next-library";

/**
 * Verifies the second cleanup pass: dead keys and formats removed, Settings
 * copy updated, Snapshots and Variation wording unified, Formation clearing
 * selection, Group and Mirror kept in one place, Draw route replacing the
 * man's existing route with Undo, and called Concepts filed on the Concepts
 * page.
 */
test.use({ viewport: { width: 1440, height: 900 } });
test.skip(
  ({ isMobile }) => isMobile,
  "Desktop dialogs, inspector panels, and print format rail.",
);

async function clickFieldOffset(
  page: Page,
  playerId: string,
  dx: number,
  dy: number,
) {
  const box = (await page
    .locator(`[data-scene-player="${playerId}"]`)
    .boundingBox())!;
  await page.mouse.click(
    box.x + box.width / 2 + dx,
    box.y + box.height / 2 + dy,
  );
}

test("Shortcuts, Demo, and Settings describe the current controls", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);

  await page.keyboard.press("?");
  const shortcuts = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(shortcuts).toBeVisible();
  await expect(shortcuts.getByText("Player", { exact: true })).toHaveCount(0);
  await expect(
    shortcuts.locator("div", { hasText: "Focus mode — both panels" }).last(),
  ).toContainText("⌘.");
  await expect(
    shortcuts.locator("div", { hasText: "Snapshots · variation" }).last(),
  ).toContainText("⌘S");
  await shortcuts.screenshot({
    path: testInfo.outputPath("shortcuts-current-keys.png"),
  });
  await page.keyboard.press("Escape");

  const menu = await openTabBarMenu(page, "Menu");
  await menu.getByRole("menuitem", { name: "Demo", exact: true }).click();
  const demo = page.getByRole("region", { name: "Demo" });
  await expect(demo).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(demo.getByText("Formations", { exact: true })).toBeVisible();
  await expect(demo.getByText(/Open Formations/)).toBeVisible();
  await expect(demo.getByText(/Press P/)).toHaveCount(0);
  await tabBar(page)
    .getByRole("button", { name: "Stick — Thunder", exact: true })
    .click();

  const settings = await openSettingsDialog(page);
  await settings.getByRole("tab", { name: "History" }).click();
  await expect(settings).toContainText("Snapshots in the app menu");
  await expect(settings).not.toContainText("Versions in the header");

  await settings.getByRole("tab", { name: "Playbook" }).click();
  await expect(settings).toContainText("Play details, under the Play type row");
  await expect(settings).not.toContainText("Unit · Type pill");

  await settings.getByRole("tab", { name: "About" }).click();
  await expect(settings.locator(".settings-badge")).toBeVisible();
  await settings.screenshot({
    path: testInfo.outputPath("settings-about-version.png"),
  });
});

test("Print & export shows only working formats and accurate source notes", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const share = await openSharePanel(page);
  await share.getByRole("menuitem", { name: "Print…" }).click();
  const screen = page.getByRole("region", { name: "Print & export" });
  await expect(screen).toBeVisible();

  const formatGroup = screen.getByRole("radiogroup", { name: "Format" });
  const radios = formatGroup.getByRole("radio");
  await expect(radios).toHaveCount(6);
  for (const radio of await radios.all()) {
    await expect(radio).toBeEnabled();
  }
  await expect(formatGroup).not.toContainText("PNG image");
  await expect(formatGroup).not.toContainText("Practice cards");

  const binder = formatGroup.locator(".pe-format", {
    hasText: "Binder playbook",
  });
  await expect(binder).toContainText("Multiple plays");
  await expect(binder).not.toContainText("Needs a plan");
  await screen.screenshot({
    path: testInfo.outputPath("print-export-six-formats.png"),
  });

  await screen
    .getByRole("radiogroup", { name: "Source" })
    .locator(".pe-radio", { hasText: "Full playbook" })
    .click();
  await expect(binder).toContainText("Letter");
});

test("Snapshots and Variation wording replaces Versions and variant", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const panel = await openVersions(page);
  await expect(panel.getByRole("heading", { name: "Snapshots" })).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Save as variation", exact: true }),
  ).toBeVisible();
  await panel.screenshot({
    path: testInfo.outputPath("snapshots-popover.png"),
  });
});

test("placing a Formation opens Assignments, and Selection panel keeps Group and Mirror once", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  const formations = await openFormations(page);
  await formations.getByText("Gun Doubles Right", { exact: true }).click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await expect(page.locator("[data-scene-player].selected")).toHaveCount(0);
  await expect(inspector(page)).toContainText("Assignments");

  const receivers = (await storedPlay(page)).players
    .filter(({ label }) => label === "X" || label === "Z")
    .map(({ id }) => id);
  expect(receivers).toHaveLength(2);
  await selectPlayers(page, receivers);
  const selectionPanel = inspector(page).getByRole("region", {
    name: "Selection panel",
  });
  await expect(selectionPanel).toBeVisible();
  await expect(
    selectionPanel.getByRole("button", { name: "Mirror selection" }),
  ).toHaveCount(1);
  await expect(
    selectionPanel.getByRole("button", { name: /^Group/ }),
  ).toHaveCount(1);
  await expect(
    selectionPanel.getByRole("region", { name: "Combination actions" }),
  ).toHaveCount(0);
  await selectionPanel.screenshot({
    path: testInfo.outputPath("selection-panel-single-group-mirror.png"),
  });
});

test("Draw route replaces the player's existing route with Undo, while Add alternate route adds", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const before = (await storedPlay(page)).paths.filter(
    ({ playerId, kind }) => playerId === "z" && kind === "route",
  );
  expect(before).toHaveLength(1);
  const previousId = before[0]!.id;

  await selectPlayers(page, ["z"]);
  await expect(manPanel(page, "Z")).toBeVisible();
  await startLine(page, "route");
  await clickFieldOffset(page, "z", -30, -80);
  await clickFieldOffset(page, "z", -110, -120);
  await page.keyboard.press("Enter");

  await expect(linePanel(page)).toBeVisible();
  await expect(linePanel(page)).not.toHaveAccessibleName(/Alternate/);
  await expect
    .poll(async () => {
      const routes = (await storedPlay(page)).paths.filter(
        ({ playerId, kind }) => playerId === "z" && kind === "route",
      );
      return routes.map(({ id, variant, style }) => ({
        changed: id !== previousId,
        variant: variant ?? null,
        line: style.line,
      }));
    })
    .toEqual([{ changed: true, variant: null, line: "solid" }]);
  await page.screenshot({
    path: testInfo.outputPath("draw-route-replaced.png"),
    mask: [page.locator(".sidebar-row-when, .plays-row-when")],
  });

  // One undo puts the previous route back.
  await page.keyboard.press("ControlOrMeta+z");
  await expect
    .poll(async () =>
      (await storedPlay(page)).paths
        .filter(({ playerId, kind }) => playerId === "z" && kind === "route")
        .map(({ id }) => id),
    )
    .toEqual([previousId]);

  // Add alternate route still adds a dotted alternate beside his route.
  await selectPlayers(page, ["z"]);
  await openFold(manPanel(page, "Z"), "Route");
  await manPanel(page, "Z")
    .getByRole("button", { name: "Add alternate route" })
    .click();
  await expect(linePanel(page)).toHaveAccessibleName("Z · Alternate 1 panel");
  await expect
    .poll(
      async () =>
        (await storedPlay(page)).paths.filter(
          ({ playerId, kind }) => playerId === "z" && kind === "route",
        ).length,
    )
    .toBe(2);
});

test("called Concepts file Plays under that Concept on the Concepts page, before and after a Variation", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);

  // Play 1: Gun Trips Right + Mesh, named "Trips Rt Mesh".
  const formations = await openFormations(page);
  await formations.getByText("Gun Trips Right", { exact: true }).click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await page.getByRole("button", { name: "Add or change the concept" }).click();
  await page
    .getByRole("dialog", { name: "Concepts" })
    .getByText("Mesh", { exact: true })
    .click();
  await tabBar(page)
    .getByRole("navigation", { name: "Open Plays" })
    .locator("[aria-current=page]")
    .getByRole("button")
    .first()
    .dblclick();
  const nameInput = tabBar(page).getByRole("textbox", { name: "Play name" });
  await nameInput.fill("Trips Rt Mesh");
  await nameInput.press("Enter");
  await expect(savedOnDevice(page)).toBeVisible();

  // Play 2: Gun Doubles Right + Flood.
  await tabBar(page)
    .getByRole("button", { name: "New play", exact: true })
    .click();
  await page
    .getByRole("menu", { name: "New play" })
    .getByRole("menuitem", { name: "Offensive Play" })
    .click();
  const secondFormations = page.getByRole("dialog", { name: "Formations" });
  await expect(secondFormations).toBeVisible();
  await secondFormations
    .getByText("Gun Doubles Right", { exact: true })
    .click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);
  await page.getByRole("button", { name: "Add or change the concept" }).click();
  await page
    .getByRole("dialog", { name: "Concepts" })
    .getByText("Flood", { exact: true })
    .click();
  await expect(savedOnDevice(page)).toBeVisible();

  // Concepts page shows both Mesh and Flood even with no Variations saved yet.
  await choosePlaybooks(page);
  const main = page.getByRole("main", { name: "Playbooks" });
  await chooseInLibrary(page, /^Concepts/);
  await expect(nextTitle(page)).toHaveText("Concepts");
  await expect(main.locator(".pb-card")).toHaveCount(2);
  await expect(main.locator(".pb-card", { hasText: "Mesh" })).toContainText(
    "1 play",
  );
  await expect(main.locator(".pb-card", { hasText: "Flood" })).toContainText(
    "1 play",
  );
  await page.screenshot({
    path: testInfo.outputPath("concepts-page-called-concepts.png"),
  });

  // Clicking Mesh opens All Plays narrowed to Mesh.
  await main
    .locator(".pb-card", { hasText: "Mesh" })
    .getByRole("button")
    .click();
  await expect(nextTitle(page)).toHaveText("Mesh");
  await expect(
    main.locator(".pb-card", { hasText: "Trips Rt Mesh" }),
  ).toHaveCount(1);

  // Saving a Variation of "Trips Rt Mesh" still files under "Mesh", not "Trips Rt Mesh".
  await main
    .locator(".pb-card", { hasText: "Trips Rt Mesh" })
    .locator(".pb-card-open")
    .click();
  const snapshots = await openVersions(page);
  await snapshots.getByRole("button", { name: "Save as variation" }).click();
  const variation = playDetails(page).getByRole("textbox", {
    name: "Variation name",
  });
  await variation.fill("Trips Lt");
  await variation.press("Enter");
  await expect(savedOnDevice(page)).toBeVisible();

  await choosePlaybooks(page);
  await chooseInLibrary(page, /^Concepts/);
  await expect(main.locator(".pb-card")).toHaveCount(2);
  await expect(main.locator(".pb-card", { hasText: "Mesh" })).toContainText(
    "2 plays",
  );
  await expect(
    main.locator(".pb-card", { hasText: "Trips Rt Mesh" }),
  ).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("concepts-page-mesh-variation.png"),
  });
});
