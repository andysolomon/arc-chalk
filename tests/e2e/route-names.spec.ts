import { type Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import {
  jobsLeft,
  meshFromGunTripsRight as meshPlay,
  runHistory,
  showMenWithJobs,
  toast,
} from "./next-inspector";

/**
 * A route's name follows the route (issue #160). A concept names each man's
 * route; picking a quick route renames it, unless the Coach typed the name
 * himself, which stays and is said so. Deleting the route takes the name it
 * carried with it. Undo brings the line and its name back together. The
 * field and the panel after the rename are the run's artifact.
 */

const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Play inspector" });

/**
 * A new offensive Play, lined up in Gun Trips Right and running Mesh, with
 * the men it gives a job unfolded.
 */
async function meshFromGunTripsRight(page: Page): Promise<void> {
  await openSeededEditor(page);
  await meshPlay(page, "Mesh — route names");
  await showMenWithJobs(page);
}

/** Back from a man's panel to all of them. */
async function backToThePlay(page: Page): Promise<void> {
  await inspector(page)
    .getByRole("button", { name: "Back to the play" })
    .click();
}

test("renames a concept's route when a quick route replaces it", async ({
  page,
}, testInfo) => {
  await meshFromGunTripsRight(page);
  await expect(page.getByRole("img", { name: "H route: DIG" })).toHaveCount(1);

  await inspector(page).getByRole("button", { name: "H: DIG — Slot" }).click();
  await inspector(page).getByRole("button", { name: "Curl" }).click();

  // The field, its accessible name and the panel all say what he now runs.
  await expect(page.getByRole("img", { name: "H route: CURL" })).toHaveCount(1);
  await expect(page.getByRole("img", { name: "H route: DIG" })).toHaveCount(0);
  await backToThePlay(page);
  await expect(
    inspector(page).getByRole("button", { name: "H: CURL — Slot" }),
  ).toBeVisible();

  // One undo takes the shape and its name back together.
  await runHistory(page, "Undo Edit route");
  await expect(page.getByRole("img", { name: "H route: DIG" })).toHaveCount(1);
  await expect(
    inspector(page).getByRole("button", { name: "H: DIG — Slot" }),
  ).toBeVisible();
  await runHistory(page, "Redo Edit route");
  await expect(page.getByRole("img", { name: "H route: CURL" })).toHaveCount(1);
  await expect(
    inspector(page).getByRole("button", { name: "H: CURL — Slot" }),
  ).toBeVisible();

  // The toast times out, so the artifact is the same on every run.
  await expect(page.locator(".toast")).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("curl-renamed.png"),
  });
});

test("keeps a name the Coach typed, and says so", async ({ page }) => {
  await meshFromGunTripsRight(page);

  await inspector(page).getByRole("button", { name: "H: DIG — Slot" }).click();
  await inspector(page).getByRole("button", { name: "Edit Dig" }).click();
  const assignment = inspector(page).getByRole("textbox", {
    name: "Assignment",
  });
  await assignment.fill("Sit vs zone");
  await assignment.blur();
  await expect(
    page.getByRole("img", { name: "H route: Sit vs zone" }),
  ).toHaveCount(1);

  // Back to H's panel first, the way the Coach came, then to the Play.
  await inspector(page).getByRole("button", { name: "Back to H" }).click();
  await backToThePlay(page);
  await inspector(page)
    .getByRole("button", { name: "H: Sit vs zone — Slot" })
    .click();
  await inspector(page).getByRole("button", { name: "Curl" }).click();

  // The Coach's words stand, and the toast says they were kept.
  await expect(toast(page)).toContainText("Sit vs zone");
  await expect(toast(page)).toContainText("kept");
  await expect(
    page.getByRole("img", { name: "H route: Sit vs zone" }),
  ).toHaveCount(1);
});

test("takes a deleted route's name off its man, who needs a job again", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const panel = inspector(page);
  await expect(jobsLeft(page)).toHaveText("6 of 11 need a job");
  await showMenWithJobs(page);

  // H's route, named by hand.
  await panel.getByRole("button", { name: /^H: / }).click();
  await panel.getByRole("button", { name: "Edit Check slow" }).click();
  const assignment = panel.getByRole("textbox", { name: "Assignment" });
  await assignment.fill("BUBBLE");
  await assignment.blur();
  await expect(page.getByRole("img", { name: "H route: BUBBLE" })).toHaveCount(
    1,
  );

  // Deleted from his panel with the × on its row.
  await panel.getByRole("button", { name: "Back to H" }).click();
  await backToThePlay(page);
  await panel.getByRole("button", { name: "H: BUBBLE — Back" }).click();
  await panel.getByRole("button", { name: "Delete Bubble" }).click();
  await expect(panel.getByRole("button", { name: /^Edit / })).toHaveCount(0);
  await backToThePlay(page);

  await expect(
    panel.getByRole("button", { name: "H: No route yet — Back" }),
  ).toBeVisible();
  await expect(page.getByText("BUBBLE")).toHaveCount(0);
  await expect(jobsLeft(page)).toHaveText("7 of 11 need a job");

  await page.screenshot({
    path: testInfo.outputPath("deleted-route-name-gone.png"),
  });

  // One undo brings the line and its name back together.
  await runHistory(page, "Undo Delete route");
  await expect(page.getByRole("img", { name: "H route: BUBBLE" })).toHaveCount(
    1,
  );
  await expect(
    panel.getByRole("button", { name: "H: BUBBLE — Back" }),
  ).toBeVisible();
  await expect(jobsLeft(page)).toHaveText("6 of 11 need a job");
});
