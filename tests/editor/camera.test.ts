import {
  cameraForBounds,
  cameraZoom,
  clampCamera,
  fitCamera,
  isAtFit,
  MAX_CAMERA_WIDTH_RATIO,
  MIN_CAMERA_WIDTH_RATIO,
  zoomCamera,
} from "@chalk/editor";
import { editorSvgViewport } from "@chalk/render";
import { describe, expect, it } from "vitest";

/** The editor's own frame, which is what the renderer draws into. */
const frame = {
  width: editorSvgViewport.width,
  height: editorSvgViewport.height,
};
const fit = fitCamera(frame);

describe("where the Coach is looking", () => {
  it("will not go closer than the limit, or further back than it", () => {
    let camera = fit;
    for (let step = 0; step < 20; step += 1)
      camera = zoomCamera(camera, 0.5, frame);
    expect(camera.width).toBeCloseTo(frame.width * MIN_CAMERA_WIDTH_RATIO, 9);

    let out = camera;
    for (let step = 0; step < 20; step += 1) out = zoomCamera(out, 2, frame);
    expect(out.width).toBeCloseTo(frame.width * MAX_CAMERA_WIDTH_RATIO, 9);
    expect(cameraZoom(out, frame)).toBeCloseTo(1 / MAX_CAMERA_WIDTH_RATIO, 9);
    expect(isAtFit(out, frame)).toBe(true);
  });
});

/**
 * Issue #172: on a phone held upright the stage is taller than the frame, and
 * the camera takes the stage's proportion so the field fills it. Each case
 * names the bug it catches.
 */
describe("a camera on a stage taller than the frame", () => {
  // The new shell's iPhone stage at 390 × 844: 374 × 518 CSS px.
  const tall = { ...frame, viewAspect: 518 / 374 };

  it("does not draw the men smaller at fit: the fit is still the frame's width", () => {
    const camera = fitCamera(tall);
    expect(camera.width).toBe(frame.width);
    expect(camera.x).toBe(0);
    expect(cameraZoom(camera, tall)).toBe(1);
    expect(isAtFit(camera, tall)).toBe(true);
  });

  it("does not leave the frame's band off-centre: the extra height splits above and below", () => {
    const camera = fitCamera(tall);
    expect(camera.height).toBeCloseTo(frame.width * tall.viewAspect, 9);
    expect(camera.y).toBeCloseTo((frame.height - camera.height) / 2, 9);
  });

  it("does not snap back to the frame's proportion when clamped", () => {
    const camera = clampCamera(
      { x: 100, y: 50, width: 500, height: 310 },
      tall,
    );
    expect(camera.height / camera.width).toBeCloseTo(tall.viewAspect, 9);
  });

  it("does not move the point under the pinch, or lose the proportion, when zoomed", () => {
    const start = fitCamera(tall);
    // A step the clamp leaves alone: a camera still taller than the frame
    // is held with the frame's band in the middle of it.
    const anchor = { x: 400, y: 300 };
    const zoomed = zoomCamera(start, 0.8, tall, anchor);
    expect(zoomed.height / zoomed.width).toBeCloseTo(tall.viewAspect, 9);
    const before = (anchor.y - start.y) / start.height;
    const after = (anchor.y - zoomed.y) / zoomed.height;
    expect(after).toBeCloseTo(before, 9);
    expect((anchor.x - zoomed.x) / zoomed.width).toBeCloseTo(
      (anchor.x - start.x) / start.width,
      9,
    );
  });

  it("does not crop the wide receivers when fitting a set that spans the field", () => {
    const camera = cameraForBounds(
      { minX: 40, minY: 300, maxX: 960, maxY: 470 },
      tall,
    );
    expect(camera.x).toBeLessThanOrEqual(40);
    expect(camera.x + camera.width).toBeGreaterThanOrEqual(960);
    expect(camera.height / camera.width).toBeCloseTo(tall.viewAspect, 9);
  });

  it("does not let a pan push the frame's band out of sight", () => {
    const camera = clampCamera({ ...fitCamera(tall), y: -5000 }, tall);
    expect(camera.y + camera.height).toBeGreaterThan(0);
    const down = clampCamera({ ...fitCamera(tall), y: 5000 }, tall);
    expect(down.y).toBeLessThan(frame.height);
  });

  it("changes nothing on a stage at the frame's own proportion", () => {
    const same = { ...frame, viewAspect: frame.height / frame.width };
    expect(fitCamera(same)).toEqual(fitCamera(frame));
    const camera = { x: 120, y: 40, width: 600, height: 372 };
    expect(clampCamera(camera, same)).toEqual(clampCamera(camera, frame));
    expect(zoomCamera(camera, 0.8, same)).toEqual(
      zoomCamera(camera, 0.8, frame),
    );
  });
});
