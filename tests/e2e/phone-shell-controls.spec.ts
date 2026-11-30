import { expect, test } from "./fixtures";
import {
  coarsePointer,
  column,
  deviceCard,
  expectCardSizes,
  expectDeviceSizes,
  expectEdge,
  fingerCard,
  mouseCard,
  openControlGallery,
  POINTER,
  THEMES,
  TOUCH,
} from "./shell-controls";

/**
 * The control gallery (#280, W-000010) on a phone. Under a finger the tab
 * bar, the tool rail, the panel and the rows that open with "+" take TOUCH:
 * every control is 44 px. Board 01's two cards keep the density each one
 * names. A tap picks a segment and a tool, and each carries an edge. Ends on
 * shell-controls-phone.png, the device card after the taps. The keyboard
 * checks are in shell-controls.spec.ts.
 */
test("measures each control at 44 px under a finger and picks with a tap", async ({
  page,
}, testInfo) => {
  await openControlGallery(page);
  expect(await coarsePointer(page)).toBe(true);

  for (const theme of THEMES) {
    const scope = column(page, theme);
    await expectCardSizes(mouseCard(scope), POINTER.ctl);
    await expectCardSizes(fingerCard(scope), TOUCH.ctl);
    await expectDeviceSizes(scope, TOUCH);
  }

  const scope = column(page, "Dark");
  const field = fingerCard(scope).getByRole("radio", { name: "Field" });
  await field.scrollIntoViewIfNeeded();
  await field.tap();
  await expect(field).toBeChecked();
  await expectEdge(field, "--color-edge");

  const device = deviceCard(scope);
  const hand = device.getByRole("button", { name: "Hand" });
  await hand.scrollIntoViewIfNeeded();
  await hand.tap();
  await expect(hand).toHaveAttribute("aria-pressed", "true");
  await expect(device.getByRole("button", { name: "Select" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expectEdge(hand, "--color-edge");

  await device.screenshot({
    path: testInfo.outputPath("shell-controls-phone.png"),
    animations: "disabled",
  });
});
