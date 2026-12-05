import { expect, test } from "./fixtures";
import { addDefense } from "./defense-helpers";
import {
  assignmentGrid,
  otherAssignmentsToggle,
  storedPlay,
} from "./next-inspector";
import { sheetToRows, tapManOnPhone, toastGone } from "./next-phone";

/**
 * On a phone, a picked defender is offered his own position's calls. The
 * sheet raises to his rows, where his panel's Quick assignments give the
 * Mike a backer's hook, curl/flat, man, spy and gaps, not the safeties' deep
 * zones beside them. The rest of the defense's calls are folded under Other
 * assignments, where a deep third is still his to be given. His sheet with
 * the fold open is the run's artifact. The quick tray still draws under the
 * sheet's chips, so the test reads his calls in his panel;
 * phone-controls-reachable marks the covered tray as a bug.
 */
test.use({ viewport: { width: 390, height: 844 } });

const MIKE = [
  "Hook",
  "Curl / flat",
  "Man",
  "QB spy",
  "A gap",
  "B gap",
  "C gap",
  "D gap",
];
const OTHERS = ["Deep 1/3", "Deep 1/2", "Middle 1/3", "Robber", "Deep 1/4"];

test("gives a picked Mike a Mike's calls, and folds the rest in his sheet", async ({
  page,
}, info) => {
  await page.goto("/");
  await addDefense(page);
  const play = await storedPlay(page);
  const mike = play.players.find(
    (man) => man.unit === "defense" && man.label === "M",
  )!;
  expect(mike).toBeDefined();

  await toastGone(page);
  await tapManOnPhone(page, mike.id);
  await sheetToRows(page);
  await expect(assignmentGrid(page, "Quick assignments")).toHaveText(MIKE);
  const toggle = otherAssignmentsToggle(page);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(assignmentGrid(page, "Other assignments")).toHaveCount(0);
  await toggle.tap();
  await expect(assignmentGrid(page, "Other assignments")).toHaveText(OTHERS);
  await assignmentGrid(page, "Other assignments")
    .first()
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: info.outputPath("phone-mike-other-assignments.png"),
  });
});
