import { expect, openSeededEditor, test } from "./fixtures";
import { linePanel, storedPlay } from "./next-inspector";
import { expectSheetHeight, sheetSettled, toastGone } from "./next-phone";

/**
 * A hezzy under a finger (ADR 0113). The Coach taps a route, taps the
 * break in the middle of it, and opens "Edit route". The sheet goes away when
 * he presses it, and the field shows it. The desktop's is
 * route-hezzy.spec.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("gives a break a hezzy from the sheet", async ({ page }, testInfo) => {
  await openSeededEditor(page);
  const pointsOf = async () =>
    (await storedPlay(page)).paths.find(({ id }) => id === "rh")!.points;
  const before = (await pointsOf()).length;
  expect(before).toBeGreaterThan(2);
  const at = await page
    .locator("path[data-scene-path='rh']")
    .evaluate((node) => {
      const path = node as SVGPathElement;
      const point = path.getPointAtLength(path.getTotalLength() * 0.25);
      const spot = new DOMPoint(point.x, point.y).matrixTransform(
        path.getScreenCTM()!,
      );
      return { x: spot.x, y: spot.y };
    });
  await page.touchscreen.tap(at.x, at.y);
  // Two taps close together add a break, so the second waits its turn.
  await page.waitForTimeout(700);
  const handle = page.locator('[data-node-handle="1"]');
  await expect(handle).toHaveCount(1);
  const box = (await handle.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.getByRole("button", { name: "Edit route" }).tap();
  expect(await pointsOf()).toHaveLength(before);
  await sheetSettled(page);

  const hezzy = linePanel(page).getByRole("button", {
    name: "Hezzy at this break",
    exact: true,
  });
  await hezzy.scrollIntoViewIfNeeded();
  expect((await hezzy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("phone-hezzy-button.png"),
  });
  await hezzy.tap();
  await expectSheetHeight(page, "closed");
  await expect.poll(async () => (await pointsOf())[1]?.hezzy).toBe(true);
  await toastGone(page);
  await sheetSettled(page);
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("phone-hezzy.png"),
  });
});
