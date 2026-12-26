import { expect, test } from "./fixtures";
import { addDefense, assignmentButton, callsOnMap } from "./defense-helpers";
import { storedPlay } from "./next-inspector";
import {
  expectSheetHeight,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

/**
 * On a phone, a picked defender has the same map of calls as beside the field
 * on a desktop (ADR 0108), each a finger's height tall: the deep zones, the
 * underneath ones, the gaps and a man. The Mike is given a deep third, which
 * is not one of his own calls, straight from his sheet. The sheet with his map
 * is the run's artifact.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("gives a picked Mike any call from the map in his sheet", async ({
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
  expect([...(await callsOnMap(page))].sort()).toEqual([
    "A gap",
    "B gap",
    "C gap",
    "Curl / flat",
    "D gap",
    "Deep 1/2",
    "Deep 1/3",
    "Deep 1/4",
    "Hook",
    "Man",
    "Middle 1/3",
    "QB spy",
    "Robber",
  ]);
  for (const call of ["Deep 1/3", "Hook", "D gap", "Man"]) {
    const box = (await (await assignmentButton(page, call)).boundingBox())!;
    expect(box.height, call).toBeGreaterThanOrEqual(44);
    expect(box.x, call).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, call).toBeLessThanOrEqual(390);
  }
  await page.screenshot({ path: info.outputPath("phone-mike-calls.png") });

  // His call puts the sheet down to the field, and lights when it is raised.
  await (await assignmentButton(page, "Deep 1/3")).tap();
  await expectSheetHeight(page, "closed");
  await tapManOnPhone(page, mike.id);
  await expect(await assignmentButton(page, "Deep 1/3")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
