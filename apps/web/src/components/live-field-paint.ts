import {
  evaluatePlayAt,
  type PlayAnimationPlan,
  type PlayDocument,
} from "@chalk/domain";
import type { Camera } from "@chalk/editor";
import type { PaintLoopSample } from "@chalk/editor";
import {
  createSvgProjection,
  projectCoordinate,
  type SvgPathStroke,
  type SvgPoint,
  type SvgRenderScene,
} from "@chalk/render";

export interface LiveMovePaint {
  readonly dx: number;
  readonly dy: number;
  readonly playerIds: readonly string[];
  readonly pathIds: readonly string[];
  readonly labelIds: readonly string[];
}

export interface LivePlaybackPaint {
  readonly players: readonly {
    readonly id: string;
    readonly x: number;
    readonly y: number;
  }[];
  readonly trails: readonly { readonly pathId: string; readonly d: string }[];
  readonly ball?: SvgPoint;
}

export interface LiveFieldPaint {
  readonly move?: LiveMovePaint;
  readonly pathStrokes?: readonly SvgPathStroke[];
  readonly camera?: Camera;
  readonly metrics?: PaintLoopSample;
  readonly playback?: LivePlaybackPaint;
}

const PLAYER = "data-scene-player";
const BALL = "data-scene-ball";
const PATH_GROUP = "data-scene-path-group";
const PATH_STROKE = "data-scene-path";
const LABEL = "data-scene-label";
const BASE_X = "data-base-x";
const BASE_Y = "data-base-y";
const BASE_VIEWBOX = "data-base-viewbox";
const LIVE_PAINT = "data-live-paint";

function query(
  svg: SVGSVGElement,
  attribute: string,
  id: string,
): Element | null {
  const escaped =
    typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id;
  return svg.querySelector(`[${attribute}="${escaped}"]`);
}

function writeMetrics(svg: SVGSVGElement, metrics: PaintLoopSample): void {
  svg.setAttribute("data-paint-frames", String(metrics.frames));
  svg.setAttribute("data-fps", metrics.fps.toFixed(2));
  svg.setAttribute("data-frame-p95-ms", metrics.p95FrameMs.toFixed(2));
  svg.setAttribute(
    "data-input-to-paint-p95-ms",
    metrics.p95InputToPaintMs.toFixed(2),
  );
  svg.setAttribute("data-frame-within-budget", String(metrics.sustainedFps));
  svg.setAttribute(
    "data-input-to-paint-within-budget",
    String(metrics.inputToPaintWithinBudget),
  );
}

/** One frame of a running Play, in the drawn frame's own pixels. */
export function livePlaybackPaint(
  play: PlayDocument,
  plan: PlayAnimationPlan,
  atMs: number,
): LivePlaybackPaint {
  const frame = evaluatePlayAt(play, atMs, plan);
  const projection = createSvgProjection(play.fieldProfile);
  return {
    players: play.players.map(({ id, position }) => ({
      id,
      ...projectCoordinate(frame.playerPositions[id] ?? position, projection),
    })),
    trails: frame.trails.map((trail) => ({
      pathId: `${trail.pathId}-trail`,
      d: trail.points
        .map((point, index) => {
          const { x, y } = projectCoordinate(point, projection);
          return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(" "),
    })),
    ...(frame.ball ? { ball: projectCoordinate(frame.ball, projection) } : {}),
  };
}

/** Where a drawn scene has the marks that playback moves. */
export function playbackMarks(scene: SvgRenderScene): LivePlaybackPaint {
  return {
    players: scene.players.map(({ id, position }) => ({ id, ...position })),
    trails: scene.paths
      .filter(({ trail }) => trail)
      .flatMap(({ strokes }) =>
        strokes.map(({ id, d }) => ({ pathId: id, d })),
      ),
    ...(scene.ball ? { ball: scene.ball.position } : {}),
  };
}

function moveMark(mark: Element | null, { x, y }: SvgPoint): void {
  mark?.setAttribute(BASE_X, String(x));
  mark?.setAttribute(BASE_Y, String(y));
  mark?.setAttribute("transform", `translate(${x} ${y})`);
}

/** Moves the marks for good: a gesture's paint is measured from here. */
export function movePlaybackMarks(
  svg: SVGSVGElement,
  { ball, players, trails }: LivePlaybackPaint,
): void {
  for (const player of players) moveMark(query(svg, PLAYER, player.id), player);
  for (const { pathId, d } of trails) {
    query(svg, PATH_STROKE, pathId)?.setAttribute("d", d);
  }
  if (ball) moveMark(svg.querySelector(`[${BALL}]`), ball);
}

/**
 * Clears a previous live translation so a new one is not stacked on it.
 * Players and the ball go back to the base transform they were last drawn
 * at; path and label groups drop the extra translate the last frame applied.
 */
export function clearLiveFieldPaint(svg: SVGSVGElement): void {
  for (const mark of svg.querySelectorAll(`[${PLAYER}], [${BALL}]`)) {
    const x = mark.getAttribute(BASE_X);
    const y = mark.getAttribute(BASE_Y);
    if (x === null || y === null) continue;
    mark.setAttribute("transform", `translate(${x} ${y})`);
  }
  for (const path of svg.querySelectorAll(`[${PATH_GROUP}]`)) {
    path.removeAttribute("transform");
  }
  for (const label of svg.querySelectorAll(`[${LABEL}]`)) {
    label.removeAttribute("transform");
  }
  const baseViewBox = svg.getAttribute(BASE_VIEWBOX);
  if (baseViewBox) svg.setAttribute("viewBox", baseViewBox);
  svg.removeAttribute(LIVE_PAINT);
}

/**
 * Patches only the SVG that a live gesture moved. Camera is a pan/pinch
 * override: omit it so React's committed viewBox (data-base-viewbox) stays
 * in charge of wheel and keyboard zoom.
 */
export function applyLiveFieldPaint(
  svg: SVGSVGElement,
  paint: LiveFieldPaint | undefined,
): void {
  clearLiveFieldPaint(svg);
  if (!paint) return;

  if (paint.camera) {
    svg.setAttribute(
      "viewBox",
      `${paint.camera.x} ${paint.camera.y} ${paint.camera.width} ${paint.camera.height}`,
    );
  }

  if (paint.move) {
    const { dx, dy, playerIds, pathIds, labelIds } = paint.move;
    svg.setAttribute(LIVE_PAINT, "move");
    for (const id of playerIds) {
      const player = query(svg, PLAYER, id);
      if (!player) continue;
      const x = Number(player.getAttribute(BASE_X) ?? 0);
      const y = Number(player.getAttribute(BASE_Y) ?? 0);
      player.setAttribute("transform", `translate(${x + dx} ${y + dy})`);
    }
    const groupTranslate = `translate(${dx} ${dy})`;
    for (const id of pathIds) {
      query(svg, PATH_GROUP, id)?.setAttribute("transform", groupTranslate);
    }
    for (const id of labelIds) {
      query(svg, LABEL, id)?.setAttribute("transform", groupTranslate);
    }
  }

  if (paint.pathStrokes) {
    svg.setAttribute(LIVE_PAINT, svg.getAttribute(LIVE_PAINT) ?? "handle");
    for (const stroke of paint.pathStrokes) {
      query(svg, PATH_STROKE, stroke.id)?.setAttribute("d", stroke.d);
    }
  }

  if (paint.playback) {
    svg.setAttribute(LIVE_PAINT, svg.getAttribute(LIVE_PAINT) ?? "playback");
    movePlaybackMarks(svg, paint.playback);
  }

  if (paint.metrics && paint.metrics.frames > 0) {
    writeMetrics(svg, paint.metrics);
  }
}
