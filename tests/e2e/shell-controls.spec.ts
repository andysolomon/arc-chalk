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
 * The control gallery (#280, W-000010), behind `?shell=next&gallery=controls`.
 * It draws board 01 of the Paper kit in both themes with the new shell's
 * controls. Each control is 28 px under POINTER and 44 px under TOUCH, the
 * active segment, tile and row carry an edge, and keyboard focus is a 2 px
 * ring outside a 2 px gap. The scrub number is a spinbutton that steps with
 * the arrow keys and refuses a typed value out of its range.
 *
 * Ends on shell-controls-board-01.png, a baseline at board 01's size, and
 * on the gallery pictures each test saves. The touch checks are in
 * phone-shell-controls.spec.ts.
 */
test.use({ viewport: { width: 1440, height: 820 } });

/** The baseline is drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

test("measures each control at 28 px under a mouse and 44 px under a finger", async ({
  page,
}, testInfo) => {
  await openControlGallery(page);
  const device = (await coarsePointer(page)) ? TOUCH : POINTER;

  for (const theme of THEMES) {
    const scope = column(page, theme);
    await expectCardSizes(mouseCard(scope), POINTER.ctl);
    await expectCardSizes(fingerCard(scope), TOUCH.ctl);
    await expectDeviceSizes(scope, device);
  }

  const card = deviceCard(column(page, "Dark"));
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({
    path: testInfo.outputPath("shell-controls-device.png"),
    animations: "disabled",
  });
});

test("steps the scrub number with the arrow keys and refuses 999", async ({
  page,
}, testInfo) => {
  await openControlGallery(page);
  const card = mouseCard(column(page, "Dark"));
  const depth = card.getByRole("spinbutton", { name: "Depth" });
  await expect(depth).toHaveAttribute("aria-valuemin", "0");
  await expect(depth).toHaveAttribute("aria-valuemax", "100");
  await expect(depth).toHaveAttribute("aria-valuenow", "6");

  await depth.focus();
  await page.keyboard.press("ArrowUp");
  await expect(depth).toHaveAttribute("aria-valuenow", "7");
  await expect(depth).toHaveValue("7");

  // Delay steps by a tenth of a second.
  const delay = card.getByRole("spinbutton", { name: "Delay" });
  await delay.focus();
  await page.keyboard.press("ArrowUp");
  await expect(delay).toHaveAttribute("aria-valuenow", "0.1");
  await expect(delay).toHaveValue("0.1");

  // A value past the range is refused, on Enter and on leaving the field.
  for (const commit of ["Enter", "Tab"]) {
    await depth.fill("999");
    await depth.press(commit);
    await expect(depth).toHaveAttribute("aria-valuenow", "7");
    await expect(depth).toHaveValue("7");
  }

  // A value inside the range is kept.
  await depth.fill("42");
  await depth.press("Enter");
  await expect(depth).toHaveAttribute("aria-valuenow", "42");

  await card.screenshot({
    path: testInfo.outputPath("shell-controls-scrub.png"),
    animations: "disabled",
  });
});

test("tabs through the gallery with a focus ring and matches board 01", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 01 baseline is drawn in Chromium.",
  );
  await openControlGallery(page);

  // Every stop draws a 2 px ring outside a 2 px gap. A scrub number draws it
  // on its well. A group of segments, tabs or tools is one stop.
  const stops: string[] = [];
  for (let press = 0; press < 60; press += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused?.closest(".gallery")) return null;
      const ring = getComputedStyle(focused.closest(".kit-scrub") ?? focused);
      return {
        name:
          focused.getAttribute("aria-label") ??
          focused.textContent?.trim() ??
          "",
        ring: `${ring.outlineStyle} ${ring.outlineWidth} ${ring.outlineOffset}`,
      };
    });
    if (!stop) break;
    expect(stop.ring, stop.name).toBe("solid 2px 2px");
    stops.push(stop.name);
  }
  // Twenty stops in each theme's column.
  expect(stops).toHaveLength(40);

  await page.reload();
  await openControlGallery(page);
  const card = mouseCard(column(page, "Dark"));
  for (const stop of [
    card.getByRole("radio", { name: "Play" }),
    card.getByRole("spinbutton", { name: "Depth" }),
    card.getByRole("spinbutton", { name: "Delay" }),
    card.getByRole("button", { name: /Concept/ }),
    card.getByRole("button", { name: "Draw route" }),
    card.getByRole("button", { name: "Minimize UI to rail" }),
  ]) {
    await page.keyboard.press("Tab");
    await expect(stop).toBeFocused();
  }

  // The active segment, tile and tab carry the edge; the active row a blue one.
  for (const theme of THEMES) {
    const scope = column(page, theme);
    await expectEdge(
      mouseCard(scope).getByRole("radio", { name: "Play" }),
      "--color-edge",
    );
    await expectEdge(
      mouseCard(scope).getByRole("button", { name: "Draw route" }),
      "--color-accent-text",
    );
    const device = deviceCard(scope);
    await expectEdge(
      device.getByRole("button", { name: "Select" }),
      "--color-edge",
    );
    await expectEdge(
      device.getByRole("radio", { name: "Mesh Rail" }),
      "--color-edge",
    );
  }

  // Geist is not bundled, so the picture pins a font both Linux machines have.
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
  await expect(page).toHaveScreenshot("shell-controls-board-01.png", {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
});
