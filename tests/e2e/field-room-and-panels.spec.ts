import { expect, openBlankEditor, openSeededEditor, test } from "./fixtures";
import { selectPlayers } from "./defense-helpers";
import {
  openFormations,
  openPlayDetails,
  playDetails,
  tabBar,
} from "./next-chrome";
import { inspector, manPanel, openFold, storedPlay } from "./next-inspector";

/**
 * Verifies Group 3 ("Give the field the room"): default field cropping and
 * larger men, showing a receiver's real route name and lighting its quick
 * route, shortening the defender panel and folding Defensive adjustments on
 * offensive Plays, and docking Play details in the right panel without moving
 * the rail tools.
 */
test.use({ viewport: { width: 1440, height: 900 } });
test.skip(
  ({ isMobile }) => isMobile,
  "Desktop field, docked Play details, and inspector panels.",
);

test("the field crops to the Play with larger men and hides the minimap at rest", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const svg = page.locator("svg.field-diagram");
  await expect(svg).toBeVisible();

  const viewBox = await svg.getAttribute("viewBox");
  const [, , width] = (viewBox ?? "").split(" ").map(Number);
  expect(width).toBeLessThan(980);
  expect(width).toBeGreaterThanOrEqual(650);

  // Men are drawn larger (radius 15 instead of 13) with larger letters.
  const radius = await page
    .locator('[data-scene-player="x"] circle')
    .first()
    .getAttribute("r");
  expect(Number(radius)).toBeGreaterThanOrEqual(15);
  await expect(page.getByRole("region", { name: "Field map" })).toHaveCount(0);

  await page.screenshot({
    path: testInfo.outputPath("field-cropped-larger-men.png"),
    mask: [page.locator(".sidebar-row-when, .plays-row-when")],
  });
});

test("a man's panel names his called route and lights the matching quick route", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  const formations = await openFormations(page);
  await formations.getByText("Gun Trips Right", { exact: true }).click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  await page.getByRole("button", { name: "Add or change the concept" }).click();
  await page
    .getByRole("dialog", { name: "Concepts" })
    .getByText("Mesh", { exact: true })
    .click();

  const play = await storedPlay(page);
  const pathByAssignment = (name: string) =>
    play.paths.find((path) => {
      const assignment = play.assignments.find((entry) =>
        entry.actions.some(
          (action) => "pathId" in action && action.pathId === path.id,
        ),
      );
      return assignment?.text.toLowerCase() === name;
    });
  const shallowPath = pathByAssignment("shallow");
  const digPath = pathByAssignment("dig");
  expect(shallowPath).toBeDefined();
  expect(digPath).toBeDefined();

  // A called route not in the quick-route grid still shows its real name.
  await selectPlayers(page, [shallowPath!.playerId]);
  const panel = manPanel(page);
  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole("region", { name: "Assignment", exact: true }),
  ).toContainText("Shallow");

  // A called route that matches a quick route names it and lights the match.
  await selectPlayers(page, [digPath!.playerId]);
  await expect(
    panel.getByRole("region", { name: "Assignment", exact: true }),
  ).toContainText("Dig");

  await expect(
    panel
      .getByRole("group", { name: "Quick routes" })
      .getByRole("button", { name: "Dig", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await panel.screenshot({
    path: testInfo.outputPath("receiver-panel-dig-lit.png"),
  });
});

test("a defender's panel puts his lines in one section with his reads folded, and Defensive adjustments stays folded on offensive Plays", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);

  // Open the seeded defensive Play ("Cover 3 — Fire Zone") and open Defensive adjustments.
  await page
    .getByRole("navigation", { name: "Sidebar" })
    .locator('[data-play="play_cover_3_fire_zone"]')
    .click();
  await expect(
    page.getByRole("img", { name: "Cover 3 — Fire Zone football play" }),
  ).toBeVisible();

  await openFold(inspector(page), "Defensive adjustments");
  await expect(
    inspector(page).getByRole("button", { name: "Shift left" }),
  ).toBeVisible();

  // Pick a defender with a line: one Assignment section, and his reads folded.
  const { paths, players } = await storedPlay(page);
  const defender = players.find(
    ({ id, unit }) =>
      unit === "defense" && paths.some(({ playerId }) => playerId === id),
  )!;
  await selectPlayers(page, [defender.id]);
  const defenderPanel = manPanel(page);
  await expect(
    defenderPanel.getByRole("region", { name: "Assignment", exact: true }),
  ).toBeVisible();
  await expect(
    defenderPanel.getByRole("button", { name: "Reads", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await defenderPanel.screenshot({
    path: testInfo.outputPath("defender-panel-short.png"),
  });

  // Switch back to the offensive Play and add a shadow defense: Defensive adjustments starts folded.
  await tabBar(page)
    .getByRole("button", { name: "Stick — Thunder", exact: true })
    .click();
  await page.getByRole("button", { name: /Add a shadow defense/ }).click();
  await page
    .getByRole("dialog", { name: "Defenses" })
    .getByText("4-3 Cover 3", { exact: true })
    .click();
  await expect(
    inspector(page).getByRole("button", { name: /^Defensive adjustments/ }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("Play details docks in the right panel without covering the field or moving the rail tools", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const rail = page.getByRole("navigation", { name: "Drawing tools" });
  const shadowBefore = await rail
    .getByRole("button", { name: /Add a shadow defense/ })
    .boundingBox();
  expect(shadowBefore).not.toBeNull();

  await openPlayDetails(page);
  const details = playDetails(page);
  await expect(details).toBeVisible();

  // Play details sits to the right of the field, never overlapping it.
  const fieldBox = (await page.locator("svg.field-diagram").boundingBox())!;
  const detailsBox = (await details.boundingBox())!;
  expect(detailsBox.x).toBeGreaterThanOrEqual(fieldBox.x + fieldBox.width - 2);

  // The shadow defense button stays in the rail at the same vertical position.
  const shadowAfter = await rail
    .getByRole("button", { name: /Add a shadow defense/ })
    .boundingBox();
  expect(shadowAfter).not.toBeNull();
  expect(Math.abs(shadowAfter!.y - shadowBefore!.y)).toBeLessThanOrEqual(1);

  await page.screenshot({
    path: testInfo.outputPath("play-details-docked.png"),
    mask: [page.locator(".sidebar-row-when, .plays-row-when")],
  });

  // Picking a player switches the right panel to that player's panel.
  await selectPlayers(page, ["z"]);
  await expect(details).toHaveCount(0);
  await expect(manPanel(page, "Z")).toBeVisible();
});
