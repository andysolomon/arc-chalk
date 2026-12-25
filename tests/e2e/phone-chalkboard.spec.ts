import type { Locator, Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import { linePanel, openLineCall, storedPlay } from "./next-inspector";
import {
  expectSheetHeight,
  phoneSheet,
  sheetSettled,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

/**
 * The right sidebar's pictures under a finger (ADR 0108). A route is tapped on
 * the tree, by its name or on its own line. Its numbers stand under its
 * drawing, a finger's height tall. The call at the head of its panel opens the
 * tree again in a sheet over it. The Z of the Stick starter Playbook runs the
 * routes, and each test ends on pictures of the phone. The desktop's pictures
 * are chalkboard.spec.
 */
const PHONE = { width: 390, height: 844 };
test.use({ viewport: PHONE });

const tree = (page: Page): Locator =>
  page.getByRole("group", { name: "Quick routes" });

const route = (page: Page, name: string): Locator =>
  tree(page).getByRole("button", { name, exact: true });

const zRoute = async (page: Page) =>
  (await storedPlay(page)).paths.find(
    ({ kind, playerId }) => kind === "route" && playerId === "z",
  )!;

/** Checks that a control is all on the phone and a finger's height tall. */
async function expectReachable(control: Locator, name: string): Promise<void> {
  await expect(control, name).toBeInViewport({ ratio: 1 });
  const box = (await control.boundingBox())!;
  expect(box.height, name).toBeGreaterThanOrEqual(44);
  expect(box.x, name).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, name).toBeLessThanOrEqual(PHONE.width);
}

const shot = async (page: Page, path: string) => {
  await sheetSettled(page);
  await page.screenshot({ animations: "disabled", path });
};

test("gives a receiver a route from the tree, by its name and by its line", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await tapManOnPhone(page, "z");
  await sheetToRows(page);
  await sheetSettled(page);
  // Every route is in view at once.
  for (const name of await tree(page).getByRole("button").allInnerTexts())
    await expectReachable(route(page, name.trim()), name);
  await shot(page, testInfo.outputPath("phone-tree.png"));

  await route(page, "Corner").tap();
  await expectSheetHeight(page, "peek");
  await expect.poll(async () => (await zRoute(page)).preset).toBe("corner");
  await toastGone(page);

  // The branch for a Dig, tapped on its last leg and away from its name.
  await sheetToRows(page);
  await sheetSettled(page);
  await expect(route(page, "Corner")).toHaveAttribute("aria-pressed", "true");
  const leg = await tree(page).evaluate((group) => {
    const names = [...group.querySelectorAll(".next-tree-name")].map(
      (name) => name.textContent,
    );
    const line =
      group.querySelectorAll<SVGPathElement>(".next-tree-press")[
        names.indexOf("Dig")
      ]!;
    const spot = line.getPointAtLength(line.getTotalLength() * 0.6);
    const at = new DOMPoint(spot.x, spot.y).matrixTransform(
      line.getScreenCTM()!,
    );
    return { x: at.x, y: at.y };
  });
  await page.touchscreen.tap(leg.x, leg.y);
  await expectSheetHeight(page, "peek");
  await expect.poll(async () => (await zRoute(page)).preset).toBe("dig");
  await toastGone(page);
  await shot(page, testInfo.outputPath("phone-dig-on-the-field.png"));
});

test("sets a route's depth under its drawing, and changes its call from its head", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await tapManOnPhone(page, "z");
  const sheet = await sheetToRows(page);
  await sheet.getByRole("button", { name: /^Edit Thunder/ }).tap();
  const panel = linePanel(page);
  await expect(panel).toBeVisible();
  await sheetSettled(page);

  // The numbers stand under the drawing, where a thumb does not cover it, and
  // both are in view before the Coach scrolls or pulls the sheet up.
  const depth = panel.getByRole("spinbutton", { name: "Depth", exact: true });
  const picture = (await panel.locator(".next-profile-picture").boundingBox())!;
  const tools = (await page
    .getByRole("navigation", { name: "Drawing tools" })
    .boundingBox())!;
  const wells = panel.locator(".next-profile-number");
  for (const well of await wells.all()) {
    const box = (await well.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(picture.y + picture.height);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(tools.y);
  }
  await depth.fill("9");
  await depth.press("Enter");
  await expect
    .poll(async () =>
      Math.max(
        ...(await zRoute(page)).points.map(({ depthYards }) => depthYards),
      ),
    )
    .toBeCloseTo(9, 1);
  await shot(page, testInfo.outputPath("phone-route-nine-deep.png"));

  // The call at the head opens the tree in a sheet of its own, all of it on
  // the phone.
  const calls = await openLineCall(page);
  await sheetSettled(page);
  await expectReachable(calls.getByRole("button", { name: "Post" }), "Post");
  await shot(page, testInfo.outputPath("phone-change-route.png"));
  await calls.getByRole("button", { name: "Post", exact: true }).tap();
  await expect(calls).toBeHidden();
  await expectSheetHeight(page, "peek");
  await expect.poll(async () => (await zRoute(page)).preset).toBe("post");

  // The Coach is still on the line when the sheet is raised again.
  await toastGone(page);
  await sheetToRows(page);
  await expect(panel).toHaveAccessibleName("Z · Post panel");
  await expect(phoneSheet(page)).toHaveAttribute("data-height", "man");
});
