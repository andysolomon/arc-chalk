/**
 * Where the Coach is looking. The scene is drawn in one fixed frame — the
 * same one the renderer has always used — and the camera is a rectangle of
 * that frame shown on screen. Nothing about the Play changes when it moves,
 * which is why this lives beside the interaction machine rather than in it:
 * panning is not an edit, and none of it is undoable.
 */

export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CameraFrame {
  readonly width: number;
  readonly height: number;
  /**
   * The height over the width of the element that shows the camera. Absent,
   * it is the frame's own proportion. A phone held upright has a stage taller
   * than the frame, and a camera at the stage's proportion fills it with
   * field instead of leaving bands above and below (issue #172).
   */
  readonly viewAspect?: number;
}

/** How tall a camera is for each unit of its width. */
function aspectOf(frame: CameraFrame): number {
  return frame.viewAspect ?? frame.height / frame.width;
}

/**
 * How far in the Coach can go, as the original had it: a fifth of the frame
 * across.
 */
export const MIN_CAMERA_WIDTH_RATIO = 0.2;

/**
 * How far back he can stand: two and a half frames across, which is 40% on
 * the status bar. The original stopped him at the whole frame, so a play
 * drawn out to the sideline was worked on with its own edge under his hand
 * and nowhere to put a route that ran off it. Past fit the field stops
 * filling the screen and sits on the canvas with room around it, which is
 * what the clamp below already assumed a camera wider than the frame would
 * want — it centres one rather than pinning it to a corner.
 */
export const MAX_CAMERA_WIDTH_RATIO = 2.5;

/**
 * How far past the edge of the frame the camera may be pushed, so a Player
 * standing on the sideline can be brought off it rather than being pinned
 * under the frame's own edge. The original's 30 and 20 pixels of a 1000×620
 * frame, kept as proportions so they hold at any frame size.
 */
const OVERSCROLL = Object.freeze({ x: 30 / 1000, y: 20 / 620 });

/**
 * The whole frame across. On a stage taller than the frame the camera is
 * taller too, and the extra height splits evenly above and below the frame.
 */
export function fitCamera(frame: CameraFrame): Camera {
  const height = frame.width * aspectOf(frame);
  return {
    x: 0,
    y: (frame.height - height) / 2,
    width: frame.width,
    height,
  };
}

/**
 * Whether the camera is showing the whole frame, near enough — which a camera
 * standing back past fit is, with room to spare.
 */
export function isAtFit(camera: Camera, frame: CameraFrame): boolean {
  return camera.width >= frame.width * 0.995;
}

/**
 * Holds a camera to what there is to look at: never narrower and never wider
 * than the limits, and never further off than the overscroll allows — which
 * for a camera wider than the frame is measured from the frame sitting in the
 * middle of it. The height follows the width, because the element showing
 * the camera keeps one proportion: the frame's, or the stage's on a phone.
 */
export function clampCamera(camera: Camera, frame: CameraFrame): Camera {
  const width = Math.max(
    frame.width * MIN_CAMERA_WIDTH_RATIO,
    Math.min(frame.width * MAX_CAMERA_WIDTH_RATIO, camera.width),
  );
  const height = width * aspectOf(frame);
  const marginX =
    Math.max(0, (width - frame.width) / 2) + frame.width * OVERSCROLL.x;
  const marginY =
    Math.max(0, (height - frame.height) / 2) + frame.height * OVERSCROLL.y;
  const hold = (value: number, low: number, high: number) =>
    Math.max(Math.min(low, high), Math.min(Math.max(low, high), value));
  return {
    width,
    height,
    x: hold(camera.x, -marginX, frame.width - width + marginX),
    y: hold(camera.y, -marginY, frame.height - height + marginY),
  };
}

/**
 * Zooms about a point, which stays under the pointer while everything else
 * moves past it. That is what makes scrolling to zoom feel like the field is
 * being pushed and pulled rather than replaced.
 */
export function zoomCamera(
  camera: Camera,
  factor: number,
  frame: CameraFrame,
  anchor?: { readonly x: number; readonly y: number },
): Camera {
  const width = Math.max(
    frame.width * MIN_CAMERA_WIDTH_RATIO,
    Math.min(frame.width * MAX_CAMERA_WIDTH_RATIO, camera.width * factor),
  );
  const height = width * aspectOf(frame);
  const at = anchor ?? {
    x: camera.x + camera.width / 2,
    y: camera.y + camera.height / 2,
  };
  return clampCamera(
    {
      width,
      height,
      x: at.x - (at.x - camera.x) * (width / camera.width),
      y: at.y - (at.y - camera.y) * (height / camera.height),
    },
    frame,
  );
}

export function panCamera(
  camera: Camera,
  byX: number,
  byY: number,
  frame: CameraFrame,
): Camera {
  return clampCamera(
    { ...camera, x: camera.x + byX, y: camera.y + byY },
    frame,
  );
}

export function centreCamera(
  camera: Camera,
  on: { readonly x: number; readonly y: number },
  frame: CameraFrame,
): Camera {
  return clampCamera(
    {
      ...camera,
      x: on.x - camera.width / 2,
      y: on.y - camera.height / 2,
    },
    frame,
  );
}

export interface FrameBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/** The room the original leaves around what it has been asked to show. */
const PADDING = 70 / 1000;

/**
 * A camera that shows what it was given, with room around it. Asked to show
 * something taller than it is wide, it widens to fit the height, because the
 * camera keeps the frame's proportion and the height is what would otherwise
 * be cut off. It stops at the whole frame rather than going on out to the
 * zoom-out limit: the Coach asked to be shown something on the field, and the
 * field is as far back as he needs to stand to see it.
 */
export function cameraForBounds(
  bounds: FrameBounds,
  frame: CameraFrame,
): Camera {
  const padding = frame.width * PADDING;
  const aspect = 1 / aspectOf(frame);
  const width = Math.max(
    frame.width * MIN_CAMERA_WIDTH_RATIO,
    Math.min(
      frame.width,
      Math.max(
        bounds.maxX - bounds.minX + padding * 2,
        (bounds.maxY - bounds.minY + padding * 2) * aspect,
      ),
    ),
  );
  const height = width * aspectOf(frame);
  return clampCamera(
    {
      width,
      height,
      x: (bounds.minX + bounds.maxX) / 2 - width / 2,
      y: (bounds.minY + bounds.maxY) / 2 - height / 2,
    },
    frame,
  );
}

/**
 * A default view cropped to the Play's own men and routes rather than empty
 * grass at the sidelines. Stops zooming in past `PLAY_MIN_WIDTH_RATIO` so a
 * sparse Play stays grounded in the field, and falls back to `fitCamera` on
 * an empty field.
 */
const PLAY_PADDING_X = 48 / 1000;
const PLAY_PADDING_Y = 56 / 620;
const PLAY_MIN_WIDTH_RATIO = 0.65;

export function playCamera(
  bounds: FrameBounds | undefined,
  frame: CameraFrame,
): Camera {
  if (!bounds) return fitCamera(frame);
  const padX = frame.width * PLAY_PADDING_X;
  const padY = frame.height * PLAY_PADDING_Y;
  const aspect = 1 / aspectOf(frame);
  const width = Math.max(
    frame.width * PLAY_MIN_WIDTH_RATIO,
    Math.min(
      frame.width,
      Math.max(
        bounds.maxX - bounds.minX + padX * 2,
        (bounds.maxY - bounds.minY + padY * 2) * aspect,
      ),
    ),
  );
  const height = width * aspectOf(frame);
  return clampCamera(
    {
      width,
      height,
      x: (bounds.minX + bounds.maxX) / 2 - width / 2,
      y: (bounds.minY + bounds.maxY) / 2 - height / 2,
    },
    frame,
  );
}

/**
 * How much bigger one frame unit is drawn than it would be at fit. Anything
 * meant to stay the same size on screen — a handle, a hit tolerance — divides
 * by this, so zooming in does not also make the grab targets bigger.
 */
export function cameraZoom(camera: Camera, frame: CameraFrame): number {
  return frame.width / camera.width;
}
