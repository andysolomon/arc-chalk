import { type Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import { addDefense, selectPlayers } from "./defense-helpers";
import { storedPlay } from "./next-inspector";

/**
 * The selection's bar over the field is for a group: two men or more. A lone
 * defender is worked from his own panel. Two defenders get the bar with
 * Arrange, and with the inspector folded away it also has Adjust defense,
 * which brings the inspector back on their adjustments (ADR 0092). The field
 * with the pair's bar over it is the run's artifact.
 */

const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Selected player actions" });

test("one defender is worked from his panel; two get the bar", async ({
  page,
}, info) => {
  await openSeededEditor(page);
  await addDefense(page);
  const play = await storedPlay(page);
  const corners = play.players.filter(
    (man) => man.unit === "defense" && man.label === "C",
  );
  expect(corners).toHaveLength(2);

  const inspector = page.getByRole("complementary", { name: "Play inspector" });
  const adjustments = inspector.getByRole("group", {
    name: "Defensive adjustments",
    exact: true,
  });

  // One defender: no bar, and his own technique and reads in his panel.
  await selectPlayers(page, [corners[0]!.id]);
  await expect(
    page.locator(`[data-scene-player="${corners[0]!.id}"]`),
  ).toHaveClass(/selected/);
  await expect(bar(page)).toHaveCount(0);
  for (const name of ["Technique", "Reads"])
    await expect(
      inspector.getByRole("button", { name, exact: true }),
    ).toBeVisible();

  // Two defenders: the bar, with Arrange. Their adjustments are beside it.
  await selectPlayers(
    page,
    corners.map(({ id }) => id),
  );
  await expect(bar(page)).toContainText("2 players selected");
  await expect(
    bar(page).getByRole("button", { name: /^Arrange/ }),
  ).toBeVisible();
  const adjust = bar(page).getByRole("button", {
    name: "Adjust defense",
    exact: true,
  });
  await expect(adjust).toHaveCount(0);
  await expect(
    inspector.getByRole("button", { name: "Defensive adjustments" }),
  ).toHaveAttribute("aria-expanded", "false");

  // With the inspector folded away, the bar has the way to them.
  await page.keyboard.press("Alt+Digit1");
  await expect(inspector).toBeHidden();
  await adjust.click();
  await expect(adjustments).toContainText("Changes the 2 defenders picked.");
  await expect(adjustments).toBeInViewport();

  await page.mouse.move(0, 0);
  await expect(page.locator(".toast")).toBeHidden({ timeout: 10_000 });
  await page.screenshot({ path: info.outputPath("two-defenders-bar.png") });
});
