import {
  assignRoles,
  classifyZoneCoverage,
  DEFAULT_ZONE_COVERAGE_RADII,
  LEGACY_FIELD_GEOMETRY,
  type Color,
  type Coordinate,
  type FieldProfile,
  type PathLine,
  type PathPoint,
  type PathStyle,
  type Player,
} from "@chalk/domain";

import type { RenderScene, ScenePath } from "./index";
import {
  labelFontSize,
  type FieldMarkingStyle,
  type TypeDensity,
  type TypePresetId,
} from "./presentation";

/**
 * The frame the field is drawn into. Depth scale is fixed here; the lateral
 * scale is not, because it follows the Field Profile's width — see
 * {@link createSvgProjection}.
 */
export interface SvgViewport {
  readonly width: number;
  readonly height: number;
  readonly midfieldX: number;
  readonly lineOfScrimmageY: number;
  readonly depthPixelsPerYard: number;
  readonly fieldInsetX: number;
}

/**
 * A viewport resolved against one Field Profile.
 *
 * The field is drawn anisotropically, as the original draws it: a full 53 1/3
 * yard width fits across the frame while depth stays at a readable scale, so
 * a yard across the field and a yard downfield are different numbers of
 * pixels. Every projection — players, paths, labels, and field markings alike
 * — must go through this one object. Projecting positions with the depth
 * scale on both axes is what put the seeded Play's split end out of bounds
 * while the stretched sidelines hid it.
 */
export interface SvgProjection extends SvgViewport {
  readonly lateralPixelsPerYard: number;
}

export function createSvgProjection(
  profile: FieldProfile,
  viewport: SvgViewport = editorSvgViewport,
): SvgProjection {
  return {
    ...viewport,
    lateralPixelsPerYard:
      (viewport.width - viewport.fieldInsetX * 2) / profile.widthYards,
  };
}

export interface SvgPoint {
  readonly x: number;
  readonly y: number;
}

export const svgColors: Readonly<Record<Color, string>> = Object.freeze({
  ink: "#171717",
  blue: "#0072F5",
  red: "#E5484D",
  green: "#398E4A",
  orange: "#C2540A",
  gray: "#8F8F8F",
  yellow: "#F5D90A",
});

/** Print type swaps every palette colour for ink so a copier keeps the Play. */
function paint(hex: string, flat: boolean): string {
  return flat ? svgColors.ink : hex;
}

export type SvgShapePrimitive =
  | {
      readonly kind: "circle";
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly fill: string;
      readonly stroke?: string;
      readonly strokeWidth?: number;
    }
  | {
      readonly kind: "rect";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly rx?: number;
      readonly fill: string;
      readonly stroke?: string;
      readonly strokeWidth?: number;
    }
  | {
      readonly kind: "ellipse";
      readonly cx: number;
      readonly cy: number;
      readonly rx: number;
      readonly ry: number;
      readonly fill: string;
      readonly stroke?: string;
      readonly strokeWidth?: number;
    }
  | {
      readonly kind: "path";
      readonly d: string;
      readonly fill: string;
      readonly stroke?: string;
      readonly strokeWidth?: number;
      readonly strokeLinecap?: "round";
      readonly strokeLinejoin?: "round";
    };

export interface SvgTextPrimitive {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly fill: string;
  readonly fontFamily: "Geist, sans-serif" | "Geist Mono, monospace";
  readonly fontSize: number;
  readonly fontWeight: number;
  readonly letterSpacing: number;
  /**
   * Which end of the line sits at `x`. Absent, the line is centred there,
   * which is how everything but a route's words is set. A route's words
   * hang off their anchor away from a vertical line, and inward from the
   * paper's edge when the line ends beside it.
   */
  readonly textAnchor?: "start" | "middle" | "end";
}

/**
 * The original's own frame. Yard space stays the source of truth; this is
 * only how that space is shown, and it has to be the same rectangle the
 * original drew into or the Play sits in a different picture.
 */
export const editorSvgViewport: SvgViewport = Object.freeze({
  width: LEGACY_FIELD_GEOMETRY.viewWidth,
  height: LEGACY_FIELD_GEOMETRY.viewHeight,
  midfieldX: LEGACY_FIELD_GEOMETRY.midfieldX,
  lineOfScrimmageY: LEGACY_FIELD_GEOMETRY.lineOfScrimmageY,
  depthPixelsPerYard: LEGACY_FIELD_GEOMETRY.depthPixelsPerYard,
  fieldInsetX: LEGACY_FIELD_GEOMETRY.fieldInsetX,
});

export function projectCoordinate(
  coordinate: Coordinate,
  projection: SvgProjection,
): SvgPoint {
  return {
    x: projectLateral(coordinate.lateralYards, projection),
    y: projectDepth(coordinate.depthYards, projection),
  };
}

/**
 * A yard-space translation as a frame offset. Depth grows up the field, so
 * a positive depth shift moves up the SVG (negative y).
 */
export function projectTranslation(
  translation: Coordinate,
  projection: SvgProjection,
): SvgPoint {
  return {
    x: translation.lateralYards * projection.lateralPixelsPerYard,
    y: -translation.depthYards * projection.depthPixelsPerYard,
  };
}

/** Recovers field yards from a point in the drawn frame. */
export function unprojectPoint(
  point: SvgPoint,
  projection: SvgProjection,
): Coordinate {
  return {
    lateralYards:
      (point.x - projection.midfieldX) / projection.lateralPixelsPerYard,
    depthYards:
      (projection.lineOfScrimmageY - point.y) / projection.depthPixelsPerYard,
  };
}

function projectLateral(
  lateralYards: number,
  projection: SvgProjection,
): number {
  return projection.midfieldX + lateralYards * projection.lateralPixelsPerYard;
}

function projectDepth(depthYards: number, projection: SvgProjection): number {
  return (
    projection.lineOfScrimmageY - depthYards * projection.depthPixelsPerYard
  );
}

function formatNumber(value: number): string {
  return Number(value.toFixed(3)).toString();
}

function pointCommand(point: SvgPoint): string {
  return `${formatNumber(point.x)} ${formatNumber(point.y)}`;
}

function standardPathData(
  points: readonly PathPoint[],
  viewport: SvgProjection,
): string {
  const first = points[0];
  if (!first) throw new RangeError("Cannot project an empty movement path.");

  const startPoint = projectCoordinate(first, viewport);
  let data = `M ${pointCommand(startPoint)}`;

  for (let index = 1; index < points.length; index += 1) {
    const point = points[index]!;
    const projected = projectCoordinate(point, viewport);
    data += point.control
      ? ` Q ${pointCommand(projectCoordinate(point.control, viewport))} ${pointCommand(projected)}`
      : ` L ${pointCommand(projected)}`;
  }

  return data;
}

/** How far apart a zigzag's teeth are along the line, and how far off it. */
const ZIGZAG_PITCH_PX = 11;
const ZIGZAG_REACH_PX = 4.5;

/**
 * A zigzag's teeth along a bent leg (ADR 0080). A motion that bends — an
 * orbit behind the quarterback — is drawn round the bend the way a solid
 * line is, each tooth square to the curve where it stands, rather than
 * chord to chord through whoever the bend was going round.
 */
function zigzagBend(start: SvgPoint, control: SvgPoint, end: SvgPoint): string {
  const rough =
    Math.hypot(control.x - start.x, control.y - start.y) +
    Math.hypot(end.x - control.x, end.y - control.y);
  const steps = Math.min(512, Math.max(8, Math.ceil(rough / 3)));
  const curve: SvgPoint[] = [];
  const along: number[] = [0];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const u = 1 - t;
    const point = {
      x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
      y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
    };
    if (step > 0) {
      const previous = curve[step - 1]!;
      along.push(
        along[step - 1]! +
          Math.hypot(point.x - previous.x, point.y - previous.y),
      );
    }
    curve.push(point);
  }
  const length = along.at(-1)!;
  if (length < 1) return "";

  const samples = Math.min(
    4096,
    Math.max(2, Math.round(length / ZIGZAG_PITCH_PX)),
  );
  let data = "";
  let chord = 1;
  for (let sample = 1; sample <= samples; sample += 1) {
    const target = (length * sample) / samples;
    while (chord < steps && along[chord]! < target) chord += 1;
    const from = curve[chord - 1]!;
    const to = curve[chord]!;
    const span = along[chord]! - along[chord - 1]! || 1;
    const share = (target - along[chord - 1]!) / span;
    const unitX = (to.x - from.x) / span;
    const unitY = (to.y - from.y) / span;
    const offset =
      sample === samples
        ? 0
        : sample % 2 === 1
          ? ZIGZAG_REACH_PX
          : -ZIGZAG_REACH_PX;
    data += ` L ${pointCommand({
      x: Math.round(from.x + (to.x - from.x) * share - unitY * offset),
      y: Math.round(from.y + (to.y - from.y) * share + unitX * offset),
    })}`;
  }
  return data;
}

function zigzagPathData(
  points: readonly PathPoint[],
  viewport: SvgProjection,
): string {
  const first = points[0];
  if (!first) throw new RangeError("Cannot project an empty movement path.");

  const projected = points.map((point) => projectCoordinate(point, viewport));
  let data = `M ${pointCommand(projected[0]!)}`;
  for (let index = 1; index < projected.length; index += 1) {
    const start = projected[index - 1]!;
    const end = projected[index]!;
    const control = points[index]!.control;
    if (control) {
      data += zigzagBend(start, projectCoordinate(control, viewport), end);
      continue;
    }
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (length < 1) continue;

    const samples = Math.min(4096, Math.max(2, Math.round(length / 11)));
    const unitX = (end.x - start.x) / length;
    const unitY = (end.y - start.y) / length;
    const perpendicularX = -unitY;
    const perpendicularY = unitX;
    for (let sample = 1; sample <= samples; sample += 1) {
      const progress = sample / samples;
      const offset = sample === samples ? 0 : sample % 2 === 1 ? 4.5 : -4.5;
      data += ` L ${pointCommand({
        x: Math.round(
          start.x + unitX * length * progress + perpendicularX * offset,
        ),
        y: Math.round(
          start.y + unitY * length * progress + perpendicularY * offset,
        ),
      })}`;
    }
  }
  return data;
}

function pathData(
  points: readonly PathPoint[],
  line: PathLine,
  viewport: SvgProjection,
): string {
  return line === "zigzag"
    ? zigzagPathData(points, viewport)
    : standardPathData(points, viewport);
}

export interface SvgTick {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/**
 * How far before its break each bar of a hezzy crosses the line, in pixels.
 * Two bars, so a hezzy is not read as the one tick of a block or a chip.
 */
export const HEZZY_BARS_PX = [10, 16] as const;

/** Whether this break is a hezzy to draw: one he goes on from. */
export const isHezzyAt = (
  points: readonly Pick<PathPoint, "hezzy">[],
  index: number,
): boolean =>
  index > 0 && index < points.length - 1 && points[index]?.hezzy === true;

function buildTicks(
  points: readonly PathPoint[],
  viewport: SvgProjection,
): readonly SvgTick[] {
  return points.flatMap((point, index) => {
    const isHezzy = isHezzyAt(points, index);
    if ((!point.tick && !isHezzy) || index === 0) return [];

    const current = projectCoordinate(point, viewport);
    const barFrom = (from: Coordinate, backPx: number): SvgTick => {
      const previous = projectCoordinate(from, viewport);
      const angle = Math.atan2(current.y - previous.y, current.x - previous.x);
      const x = current.x - Math.cos(angle) * backPx;
      const y = current.y - Math.sin(angle) * backPx;
      const perpendicularX = -Math.sin(angle) * 9;
      const perpendicularY = Math.cos(angle) * 9;
      return {
        x1: x - perpendicularX,
        y1: y - perpendicularY,
        x2: x + perpendicularX,
        y2: y + perpendicularY,
      };
    };

    return [
      ...(point.tick ? [barFrom(points[index - 1]!, 0)] : []),
      // A bent leg arrives from its control, not from the break before.
      ...(isHezzy
        ? HEZZY_BARS_PX.map((back) =>
            barFrom(point.control ?? points[index - 1]!, back),
          )
        : []),
    ];
  });
}

/**
 * What a route says about itself at the end of the line: the number the
 * quarterback reads it on, and the words stacked the other way — the man's
 * Assignment, what it converts to, and the point the Coach makes off it.
 */
export interface SvgRouteCoaching {
  readonly read?: {
    readonly id: string;
    readonly center: SvgPoint;
    readonly radius: number;
    readonly text: SvgTextPrimitive;
  };
  readonly notes: readonly {
    readonly id: string;
    readonly text: SvgTextPrimitive;
    /**
     * A white card under words that landed on somebody else's and could
     * not slide clear — the original's backing, so the line on top reads.
     */
    readonly backing?: SvgShapePrimitive;
  }[];
}

export interface SvgScenePath {
  readonly id: string;
  readonly kind: ScenePath["kind"];
  /** The unit of the man whose line this is, when he is on the field. */
  readonly unit?: Player["unit"];
  /** What this line is, said the way a Coach would say it aloud. */
  readonly ariaLabel: string;
  readonly variant?: ScenePath["variant"];
  readonly coaching?: SvgRouteCoaching;
  readonly strokes: readonly SvgPathStroke[];
  readonly ticks: readonly (SvgTick & { readonly color: Color })[];
  readonly coverageArea?: SvgCoverageArea;
  readonly opacity?: number;
  readonly trail?: boolean;
  readonly branches: readonly {
    readonly id: string;
    readonly strokes: readonly SvgPathStroke[];
    readonly ticks: readonly (SvgTick & { readonly color: Color })[];
  }[];
}

export interface SvgPathStroke {
  readonly id: string;
  readonly d: string;
  readonly style: PathStyle;
}

export interface SvgCoverageArea {
  readonly id: string;
  readonly type: NonNullable<ScenePath["coverageArea"]>["type"];
  readonly center: SvgPoint;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly fill: string;
}

/**
 * What each level of coverage is drawn in. Exported because a thumbnail of a
 * call has to colour its areas the same way the field does — a Coach reading
 * the card and reading the field must be reading the same picture.
 */
/**
 * What a line is, for anybody who cannot see it: the man running it, what
 * kind of line it is, and what he is told to do if the Coach has written it
 * down. This is the only description of the picture a screen reader gets, so
 * it says the football rather than the geometry.
 */
/** A man call, and the receiver it follows when it follows one (ADR 0060). */
function manCallName(path: ScenePath, scene: RenderScene): string {
  const coveredId = path.covers?.playerId;
  const man =
    coveredId === undefined
      ? undefined
      : scene.players.find(({ id }) => id === coveredId);
  if (!man) return "man";
  return `man on ${man.label.trim() || `${man.unit} player`}`;
}

function pathAriaLabel(path: ScenePath, scene: RenderScene): string {
  const player = scene.players.find(({ id }) => id === path.playerId);
  const who = player?.label.trim()
    ? player.label.trim()
    : player
      ? `${player.unit} player`
      : "somebody";
  const what =
    path.kind === "zone" && path.coverageArea
      ? `${path.coverageArea.type} zone`
      : path.kind === "zone" && path.style.ending === "arrow"
        ? manCallName(path, scene)
        : path.kind;
  const told = path.assignment?.trim();
  const order = path.readOrder === undefined ? "" : `, read ${path.readOrder}`;
  return `${who} ${what}${told ? `: ${told}` : ""}${order}`;
}

export const coverageFills: Readonly<Record<SvgCoverageArea["type"], string>> =
  {
    deep: "#1D3FD8",
    curl: "#8B3FE0",
    hook: "#7C8C1E",
    flat: "#00909B",
    spy: "#9A5A16",
  };

function hasSegmentOverrides(points: readonly PathPoint[]): boolean {
  return points.some(
    (point, index) =>
      index > 0 &&
      (point.segmentStyle?.line !== undefined ||
        point.segmentStyle?.ending !== undefined),
  );
}

export function buildPathStrokes(
  id: string,
  points: readonly PathPoint[],
  style: PathStyle,
  viewport: SvgProjection,
): readonly SvgPathStroke[] {
  if (points.length < 2)
    throw new RangeError(`Movement path ${id} needs at least two points.`);

  if (!hasSegmentOverrides(points)) {
    return [{ id, d: pathData(points, style.line, viewport), style }];
  }

  return points.slice(1).map((point, segmentIndex) => {
    const isLast = segmentIndex === points.length - 2;
    const line = point.segmentStyle?.line ?? style.line;
    return {
      id: `${id}-segment-${segmentIndex + 1}`,
      d: pathData([points[segmentIndex]!, point], line, viewport),
      style: {
        line,
        ending: isLast ? style.ending : (point.segmentStyle?.ending ?? "none"),
        color: style.color,
      },
    };
  });
}

export interface SvgLine {
  readonly id: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface SvgFieldScene {
  readonly style: FieldMarkingStyle;
  readonly sidelines: readonly SvgLine[];
  readonly yardLines: readonly (SvgLine & {
    readonly isLineOfScrimmage: boolean;
  })[];
  readonly hashMarks: readonly SvgLine[];
  readonly sidelineMarks: readonly SvgLine[];
  readonly numbers: readonly {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly value: number;
    readonly fontSize: number;
  }[];
}

export interface SvgRenderScene {
  readonly schemaVersion: 2;
  readonly playId: string;
  readonly playName: string;
  readonly typePreset: TypePresetId;
  /** Route stroke width in frame pixels; absent draws the editor's 2.5. */
  readonly lineWeight?: number;
  readonly viewport: SvgProjection;
  readonly field: SvgFieldScene;
  /** The unit this Play is not about, which a screen sets back. */
  readonly shadowUnit?: Player["unit"];
  readonly players: readonly (Omit<
    RenderScene["players"][number],
    "position" | "color" | "label" | "sublabel" | "fill" | "symbol"
  > & {
    readonly position: SvgPoint;
    readonly ariaLabel: string;
    readonly shapes: readonly SvgShapePrimitive[];
    readonly texts: readonly SvgTextPrimitive[];
  })[];
  readonly paths: readonly SvgScenePath[];
  readonly labels: readonly (Pick<
    RenderScene["labels"][number],
    "id" | "role" | "unit"
  > & {
    readonly position: SvgPoint;
    readonly ariaLabel: string;
    readonly box?: SvgShapePrimitive;
    readonly leader?: {
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly stroke: string;
      readonly strokeWidth: number;
      readonly strokeDasharray?: string;
      readonly opacity: number;
      readonly endpointRadius: number;
    };
    readonly text: SvgTextPrimitive;
  })[];
  readonly ball?: {
    readonly position: SvgPoint;
    readonly shape: SvgShapePrimitive;
  };
}

/**
 * How far a man's circle reaches from where he stands, in field pixels. The
 * library's small pictures size their men from it, so men who stand clear of
 * each other on the field stand clear on a card (`play-thumbnail.ts`).
 */
export const PLAYER_RADIUS = 15;

function buildSvgPlayer(
  player: RenderScene["players"][number],
  viewport: SvgProjection,
  flat: boolean,
  /** Where he lines up, such as "LT", for a man with no letter of his own. */
  spot?: string,
): SvgRenderScene["players"][number] {
  const color = paint(svgColors[player.color], flat);
  const base = player.fill === "solid" ? color : "#FFFFFF";
  const shapes: SvgShapePrimitive[] = [];

  switch (player.symbol) {
    case "circle":
      shapes.push({
        kind: "circle",
        cx: 0,
        cy: 0,
        r: PLAYER_RADIUS,
        fill: base,
        stroke: color,
        strokeWidth: 1.7,
      });
      break;
    case "square":
      shapes.push({
        kind: "rect",
        x: -14,
        y: -14,
        width: 28,
        height: 28,
        fill: base,
        stroke: color,
        strokeWidth: 1.7,
      });
      break;
    case "oval":
      shapes.push({
        kind: "ellipse",
        cx: 0,
        cy: 0,
        rx: 18,
        ry: 12.5,
        fill: base,
        stroke: color,
        strokeWidth: 1.7,
      });
      break;
    case "triangle":
      shapes.push({
        kind: "path",
        d: "M0 -16 L16 12.5 L-16 12.5 Z",
        fill: base,
        stroke: color,
        strokeWidth: 1.7,
        strokeLinejoin: "round",
      });
      break;
    case "x":
      shapes.push(
        { kind: "circle", cx: 0, cy: 0, r: 14, fill: "#FFFFFF" },
        {
          kind: "path",
          d: "M-10.5 -10.5 L10.5 10.5 M-10.5 10.5 L10.5 -10.5",
          fill: "none",
          stroke: color,
          strokeWidth: 2.4,
          strokeLinecap: "round",
        },
      );
      break;
    case "none":
      break;
  }

  if (
    player.fill === "half" &&
    player.symbol !== "x" &&
    player.symbol !== "none"
  ) {
    shapes.push({
      kind: "path",
      d:
        player.symbol === "square"
          ? "M0 -14 L14 -14 L14 14 L0 14 Z"
          : "M0 -15 A15 15 0 0 1 0 15 Z",
      fill: color,
    });
  }

  const isBare = player.symbol === "none";
  const texts: SvgTextPrimitive[] = [];
  if (player.label && player.symbol !== "x") {
    texts.push({
      text: player.label,
      x: 0,
      y: isBare ? 6.5 : player.symbol === "triangle" ? 8.5 : 5.2,
      fill: isBare
        ? color
        : player.fill === "solid"
          ? "#FFFFFF"
          : svgColors.ink,
      fontFamily: "Geist, sans-serif",
      fontSize: isBare ? 19 : 15,
      fontWeight: 600,
      letterSpacing: 0,
    });
  }
  if (player.sublabel) {
    texts.push({
      text: player.sublabel.toUpperCase(),
      x: 0,
      y: 33,
      fill: paint("#4D4D4D", flat),
      fontFamily: "Geist Mono, monospace",
      fontSize: 10.5,
      fontWeight: 500,
      letterSpacing: 0.7,
    });
  }

  if (player.groupDesignation) {
    texts.push({
      text:
        player.groupDesignation.kind === "trips"
          ? `TRIPS #${player.groupDesignation.order}`
          : player.groupDesignation.name.toUpperCase(),
      x: 0,
      y: player.sublabel ? 46 : 33,
      fill: paint("#4D4D4D", flat),
      fontFamily: "Geist Mono, monospace",
      fontSize: 8.5,
      fontWeight: 500,
      letterSpacing: 0,
    });
  }

  for (const [index, mark] of (player.coachingMarks ?? []).entries()) {
    texts.push({
      text: mark,
      x: 0,
      y:
        (player.sublabel ? 46 : 33) +
        (player.groupDesignation ? 12 : 0) +
        index * 10,
      fill: paint("#3267A8", flat),
      fontFamily: "Geist Mono, monospace",
      fontSize: 7.5,
      fontWeight: 500,
      letterSpacing: 0,
    });
  }

  const description =
    player.label || player.sublabel || player.role || spot || "player";
  return {
    id: player.id,
    unit: player.unit,
    ...(player.role === undefined ? {} : { role: player.role }),
    ...(player.group === undefined ? {} : { group: player.group }),
    ...(player.groupDesignation === undefined
      ? {}
      : { groupDesignation: player.groupDesignation }),
    ...(player.opacity === undefined ? {} : { opacity: player.opacity }),
    position: projectCoordinate(player.position, viewport),
    ariaLabel: `${description} ${player.unit} player`,
    shapes,
    texts,
  };
}

function buildSvgLabel(
  label: RenderScene["labels"][number],
  viewport: SvgProjection,
  type: TypeDensity,
): SvgRenderScene["labels"][number] {
  const position = projectCoordinate(label.position, viewport);
  const text = label.caps ? label.text.toUpperCase() : label.text;
  const size = labelFontSize(label.size, type.label);
  const width = Math.max(20, text.length * size * 0.6) + 14;
  const height = size + 10;
  const color = paint(svgColors[label.color], type.flat);
  const boxColor = paint(svgColors[label.boxColor], type.flat);
  const centerY = position.y - size * 0.35;
  let box: SvgShapePrimitive | undefined;

  if (label.box === "circle") {
    box = {
      kind: "circle",
      cx: position.x,
      cy: centerY,
      r: size * 0.95,
      fill: "#FFFFFF",
      stroke: boxColor,
      strokeWidth: 1.6,
    };
  } else if (label.box !== "none") {
    box = {
      kind: "rect",
      x: position.x - width / 2,
      y: position.y - size - 4,
      width,
      height,
      rx: 2,
      fill: label.box === "fill" ? boxColor : "#FFFFFF",
      ...(label.box === "outline"
        ? { stroke: boxColor, strokeWidth: 1.6 }
        : {}),
    };
  }

  let leader: SvgRenderScene["labels"][number]["leader"];
  if (label.leader) {
    const endpoint = projectCoordinate(label.leader.endpoint, viewport);
    const dx = endpoint.x - position.x;
    const dy = endpoint.y - centerY;
    const magnitude = Math.hypot(dx, dy) || 1;
    const distance = Math.min(magnitude, width / 2 + 3);
    const verticalDistance = Math.min(magnitude, height / 2 + 3);
    leader = {
      x1: position.x + (dx / magnitude) * distance,
      y1: centerY + (dy / magnitude) * verticalDistance,
      x2: endpoint.x,
      y2: endpoint.y,
      stroke: boxColor || color,
      strokeWidth: 1.3,
      ...(label.leader.line === "dashed" ? { strokeDasharray: "4 3" } : {}),
      opacity: 0.8,
      endpointRadius: 2.6,
    };
  }

  return {
    id: label.id,
    ...(label.role === undefined ? {} : { role: label.role }),
    ...(label.unit === undefined ? {} : { unit: label.unit }),
    position,
    ariaLabel: label.role ? `${label.role}: ${text}` : text,
    ...(box === undefined ? {} : { box }),
    ...(leader === undefined ? {} : { leader }),
    text: {
      text,
      x: position.x,
      y: position.y,
      fill: color,
      fontFamily: label.mono ? "Geist Mono, monospace" : "Geist, sans-serif",
      fontSize: size,
      fontWeight: 500,
      letterSpacing: label.mono ? 0.6 : 0,
    },
  };
}

function emptyField(style: FieldMarkingStyle): SvgFieldScene {
  return {
    style,
    sidelines: [],
    yardLines: [],
    hashMarks: [],
    sidelineMarks: [],
    numbers: [],
  };
}

function buildSvgField(
  scene: RenderScene,
  viewport: SvgProjection,
): SvgFieldScene {
  const style = scene.field.style;
  if (style === "blank") return emptyField(style);

  const { landmarks, profile } = scene.field;
  const top = projectDepth(landmarks.window.maxDepthYards, viewport);
  const bottom = projectDepth(landmarks.window.minDepthYards, viewport);
  // Markings share the Play's projection, so a Player standing on the sideline
  // is drawn on the sideline.
  const leftSideline = projectLateral(-profile.widthYards / 2, viewport);
  const rightSideline = projectLateral(profile.widthYards / 2, viewport);
  const lateralScale = viewport.lateralPixelsPerYard;

  const yardLines = landmarks.yardLines.map(
    ({ depthYards, isLineOfScrimmage }) => {
      const y = projectDepth(depthYards, viewport);
      return {
        id: `yard-line-${depthYards}`,
        x1: leftSideline,
        y1: y,
        x2: rightSideline,
        y2: y,
        isLineOfScrimmage,
      };
    },
  );

  if (style === "los") {
    return {
      ...emptyField(style),
      yardLines: yardLines.filter(({ isLineOfScrimmage }) => isLineOfScrimmage),
    };
  }

  if (style === "light") {
    return { ...emptyField(style), yardLines };
  }

  return {
    style,
    sidelines: landmarks.sidelines.map(({ lateralYards }, index) => {
      const x = projectLateral(lateralYards, viewport);
      return {
        id: `sideline-${index}`,
        x1: x,
        y1: top,
        x2: x,
        y2: bottom,
      };
    }),
    yardLines,
    hashMarks: landmarks.hashMarks.map(
      ({ lateralYards, depthYards, lengthYards }, index) => {
        const x = projectLateral(lateralYards, viewport);
        const halfLength = (lengthYards * lateralScale) / 2;
        const y = projectDepth(depthYards, viewport);
        return {
          id: `hash-${index}`,
          x1: x - halfLength,
          y1: y,
          x2: x + halfLength,
          y2: y,
        };
      },
    ),
    sidelineMarks: landmarks.sidelineMarks.map(
      ({ side, depthYards, lengthYards }, index) => {
        const y = projectDepth(depthYards, viewport);
        const length = lengthYards * lateralScale;
        const x = side === "left" ? leftSideline : rightSideline;
        return {
          id: `sideline-mark-${index}`,
          x1: side === "left" ? x : x - length,
          y1: y,
          x2: side === "left" ? x + length : x,
          y2: y,
        };
      },
    ),
    numbers: landmarks.numbers.map(
      ({ lateralYards, depthYards, value, heightYards }, index) => ({
        id: `field-number-${index}`,
        x: projectLateral(lateralYards, viewport),
        y:
          projectDepth(depthYards, viewport) +
          (heightYards * viewport.depthPixelsPerYard) / 2 -
          1,
        value,
        // A number's height is a downfield dimension.
        fontSize: heightYards * viewport.depthPixelsPerYard,
      }),
    ),
  };
}

/**
 * The original measures these offsets in its own canvas pixels. The editor
 * frame is that canvas, so the factor is 1; it stays a ratio so a different
 * frame would still keep each mark the distance from the line the original
 * put it rather than a fixed count of pixels nearer.
 */
const MARK_SCALE =
  editorSvgViewport.depthPixelsPerYard /
  LEGACY_FIELD_GEOMETRY.depthPixelsPerYard;
const READ_OFFSET = 20 * MARK_SCALE;
const NOTE_OFFSET = 22 * MARK_SCALE;

/**
 * How far a line of words may run on the field before it is cut short: a
 * quarter of the paper, about the split from a wide receiver to the numbers.
 * A line on the field is a call, not a paragraph; the whole note is on the
 * install page and in the inspector (issue #158).
 */
const FIELD_WORDS_MAX_WIDTH = 260 * MARK_SCALE;
/** How near the paper's edge a line of words may come. */
const PAPER_MARGIN = 6 * MARK_SCALE;
/** How far words slide, either way, to get clear of a neighbour. */
const SLIDE_STEPS = [4, 9, 14].map((step) => step * MARK_SCALE);
/** How far words slide to get off a man, who is 30 px across. */
const MAN_SLIDE_STEPS = [4, 9, 14, 20, 27, 34].map((step) => step * MARK_SCALE);
/** A route is beside its words, not over or under them, past this slope. */
const BESIDE = 0.5;

/**
 * Type on the field is estimated, not measured: the renderer has no font
 * metrics, so a line is taken at the original's 0.62 em a character plus
 * its tracking. That overshoots Geist a little, which is the safe side —
 * words are pushed clear of a line, and turned in from an edge, a few
 * pixels sooner than they had to be.
 */
export function estimateTextWidth(
  text: string,
  fontSize: number,
  letterSpacing = 0,
): number {
  return text.length * (fontSize * 0.62 + letterSpacing);
}

/** The words cut to what fits one line on the field, between words when it can. */
function fitWordsOnField(
  text: string,
  fontSize: number,
  letterSpacing: number,
): string {
  const perCharacter = fontSize * 0.62 + letterSpacing;
  const limit = Math.floor(FIELD_WORDS_MAX_WIDTH / perCharacter);
  if (text.length <= limit) return text;
  let kept = text.slice(0, limit - 1);
  const space = kept.lastIndexOf(" ");
  if (space >= limit * 0.6) kept = kept.slice(0, space);
  return `${kept.replace(/[\s,;:]+$/u, "")}…`;
}

/**
 * The normal to the last leg of a line at its tip: the side the read number
 * goes on. The words go the other way.
 */
function endNormal(
  path: ScenePath,
  viewport: SvgProjection,
):
  | { readonly tip: SvgPoint; readonly nx: number; readonly ny: number }
  | undefined {
  const end = path.points.at(-1);
  const before = path.points.at(-2);
  if (!end || !before) return undefined;
  const tip = projectCoordinate(end, viewport);
  const tail = projectCoordinate(before, viewport);
  const angle = Math.atan2(tip.y - tail.y, tip.x - tail.x);
  return { tip, nx: -Math.sin(angle), ny: Math.cos(angle) };
}

/**
 * Every mark hangs off the last leg of the line, so it reads as belonging to
 * where the route finishes: the read number to one side of it and the words
 * to the other, as the original arranges them.
 *
 * The original stepped each further line of words out along the normal.
 * Across the field that stacks them up the page; beside a vertical route it
 * laid the Assignment, the conversion and the note on one baseline, each 17
 * px further from the line, and the long ones ran off the paper (issue #158).
 * Lines of type run across the page whatever the route does, so here they
 * stack up or down it — away from the line when the words sit over or under
 * it, down the page when they sit beside it — hang off their anchor away
 * from a vertical line so a long name never straddles a Go, and turn in from
 * the paper's edge rather than run past it. The block reads top to bottom
 * whichever way it grows, and a conversion that fits shares the
 * Assignment's line.
 */
function buildRouteCoaching(
  path: ScenePath,
  viewport: SvgProjection,
  type: TypeDensity,
): SvgRouteCoaching | undefined {
  const geometry = endNormal(path, viewport);
  if (!geometry) return undefined;

  const hasRead = path.readOrder !== undefined;
  if (!hasRead && !path.assignment && !path.conversion && !path.coachingNote) {
    return undefined;
  }

  const { tip, nx, ny } = geometry;
  const noteSize = Math.max(10, type.label - 1);
  const noteStep = (type.label + 5) * MARK_SCALE;

  const read =
    path.readOrder === undefined
      ? undefined
      : {
          id: `${path.id}-read`,
          center: {
            x: tip.x + nx * READ_OFFSET,
            y: tip.y + ny * READ_OFFSET,
          },
          radius: type.read * 0.68 * MARK_SCALE,
          text: {
            text: String(path.readOrder),
            x: tip.x + nx * READ_OFFSET,
            y: tip.y + ny * READ_OFFSET,
            fill: paint("#0072F5", type.flat),
            fontFamily: "Geist Mono, monospace" as const,
            fontSize: type.read,
            fontWeight: 500,
            letterSpacing: 0,
          },
        };

  interface Words {
    readonly kind: string;
    readonly value: string;
    readonly fill: string;
    readonly mono: boolean;
    readonly size: number;
    readonly track: number;
  }
  const assignment: Words | undefined = path.assignment
    ? {
        kind: "assignment",
        value: path.assignment.toUpperCase(),
        fill: paint("#4D4D4D", type.flat),
        mono: true,
        size: type.label,
        track: 0.7,
      }
    : undefined;
  const conversion: Words | undefined = path.conversion
    ? {
        kind: "conversion",
        value: path.conversion,
        fill: paint("#8F8F8F", type.flat),
        mono: true,
        size: noteSize,
        track: 0,
      }
    : undefined;
  const note: Words | undefined = path.coachingNote
    ? {
        kind: "note",
        value: path.coachingNote,
        fill: paint("#8F8F8F", type.flat),
        mono: false,
        size: noteSize,
        track: 0,
      }
    : undefined;

  const fitted = (words: Words): Words => ({
    ...words,
    value: fitWordsOnField(words.value, words.size, words.track),
  });
  const widthOf = (words: Words): number =>
    estimateTextWidth(words.value, words.size, words.track);

  // A conversion is what the Assignment becomes against a coverage, so it
  // reads on the Assignment's own line — STICK — vs man: fade — the way the
  // install table sets it. One too long to share the line takes the line
  // under it instead.
  const rows: (readonly Words[])[] = [];
  if (assignment && conversion) {
    const name = fitted(assignment);
    const tail = { ...conversion, value: `— ${conversion.value}` };
    const shared =
      name.value === assignment.value &&
      widthOf(name) + estimateTextWidth(" ", tail.size) + widthOf(tail) <=
        FIELD_WORDS_MAX_WIDTH;
    if (shared) rows.push([name, tail]);
    else rows.push([name], [fitted(conversion)]);
  } else if (assignment) {
    rows.push([fitted(assignment)]);
  } else if (conversion) {
    rows.push([fitted(conversion)]);
  }
  if (note) rows.push([fitted(note)]);

  // The words' side of the line, and the anchor the block hangs off.
  const wx = -nx;
  const wy = -ny;
  const anchorX = tip.x + wx * NOTE_OFFSET;
  const anchorY = tip.y + wy * NOTE_OFFSET;
  // Over the line the block grows up the page from the anchor, otherwise
  // down it — which takes in beside it, where either way is clear of the
  // line. Either way it reads top to bottom: Assignment, conversion, note.
  const stackDown = wy > -0.01;
  const anchor: NonNullable<SvgTextPrimitive["textAnchor"]> =
    wx <= -BESIDE ? "end" : wx >= BESIDE ? "start" : "middle";

  const lines = rows.flatMap((row, index) => {
    const y = stackDown
      ? anchorY + index * noteStep
      : anchorY - (rows.length - 1 - index) * noteStep;
    const gap = row.length > 1 ? estimateTextWidth(" ", row[1]!.size) : 0;
    const width = row.reduce((sum, words) => sum + widthOf(words), 0) + gap;
    let textAnchor = anchor;
    let x = anchorX;
    let left =
      textAnchor === "start"
        ? x
        : textAnchor === "end"
          ? x - width
          : x - width / 2;
    // At the paper's edge the line turns to hang inward from the margin.
    if (left < PAPER_MARGIN) {
      textAnchor = "start";
      x = PAPER_MARGIN;
      left = PAPER_MARGIN;
    } else if (left + width > viewport.width - PAPER_MARGIN) {
      textAnchor = "end";
      x = viewport.width - PAPER_MARGIN;
      left = x - width;
    }
    if (row.length === 1) return [{ ...row[0]!, x, textAnchor, y }];
    // A shared line is set from its left end, one run after the other.
    const [first, second] = row as readonly [Words, Words];
    return [
      { ...first, x: left, textAnchor: "start" as const, y },
      {
        ...second,
        x: left + widthOf(first) + gap,
        textAnchor: "start" as const,
        y,
      },
    ];
  });
  // The whole block stays on the paper, top and bottom.
  const top = Math.min(...lines.map((line) => line.y - line.size * 0.8));
  const bottom = Math.max(...lines.map((line) => line.y + line.size * 0.25));
  const lift =
    lines.length === 0
      ? 0
      : top < PAPER_MARGIN
        ? PAPER_MARGIN - top
        : bottom > viewport.height - PAPER_MARGIN
          ? viewport.height - PAPER_MARGIN - bottom
          : 0;

  return {
    ...(read === undefined ? {} : { read }),
    notes: lines.map((line) => ({
      id: `${path.id}-${line.kind}`,
      text: {
        text: line.value,
        x: line.x,
        y: line.y + lift,
        fill: line.fill,
        fontFamily: line.mono
          ? ("Geist Mono, monospace" as const)
          : ("Geist, sans-serif" as const),
        fontSize: line.size,
        fontWeight: 500,
        letterSpacing: line.track,
        ...(line.textAnchor === "middle"
          ? {}
          : { textAnchor: line.textAnchor }),
      },
    })),
  };
}

interface WordsBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

const boxesOverlap = (a: WordsBox, b: WordsBox): boolean =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

const shiftedBox = (box: WordsBox, dx: number, dy: number): WordsBox => ({
  x0: box.x0 + dx,
  y0: box.y0 + dy,
  x1: box.x1 + dx,
  y1: box.y1 + dy,
});

/** The paper a line of words covers, from its anchor and estimated width. */
function textBox(text: SvgTextPrimitive): WordsBox {
  const width = estimateTextWidth(text.text, text.fontSize, text.letterSpacing);
  const x0 =
    text.textAnchor === "start"
      ? text.x
      : text.textAnchor === "end"
        ? text.x - width
        : text.x - width / 2;
  return {
    x0,
    x1: x0 + width,
    y0: text.y - text.fontSize * 0.8,
    y1: text.y + text.fontSize * 0.25,
  };
}

const whiteCard = (box: WordsBox, pad: number): SvgShapePrimitive => ({
  kind: "rect",
  x: box.x0 - pad,
  y: box.y0 - 1,
  width: box.x1 - box.x0 + pad * 2,
  height: box.y1 - box.y0 + 2,
  rx: 2,
  fill: "#FFFFFF",
});

/**
 * Every word on the field placed in one pass, the original's way. The read
 * number holds its spot over the Assignment, the Assignment over the
 * conversion, that over the note, and all of them over a free label. Words
 * that land on some already placed slide along their line's normal up to 14
 * px either way; if they still cannot get clear they go on a white card, so
 * the line on top reads. A label the Coach placed by hand is never moved —
 * a boxless one is given the card instead, and one he boxed keeps his box.
 */
function settleFieldWords(
  scene: RenderScene,
  paths: readonly SvgScenePath[],
  labels: SvgRenderScene["labels"],
  viewport: SvgProjection,
): {
  readonly paths: readonly SvgScenePath[];
  readonly labels: SvgRenderScene["labels"];
} {
  interface Slot {
    readonly priority: number;
    readonly box: WordsBox;
    readonly slide?: SvgPoint;
    readonly settle: (dx: number, dy: number, backed: boolean) => void;
  }
  const slots: Slot[] = [];

  const drafts = paths.map((path, index) => {
    const coaching = path.coaching;
    if (!coaching) return { path };
    const geometry = endNormal(scene.paths[index]!, viewport);
    const normal = geometry
      ? { x: geometry.nx, y: geometry.ny }
      : { x: 0, y: 1 };
    const draft = {
      read: coaching.read ? { ...coaching.read } : undefined,
      notes: coaching.notes.map((note) => ({ ...note })),
    };
    const read = draft.read;
    if (read) {
      const reach = read.radius + 1;
      slots.push({
        priority: 5,
        box: {
          x0: read.center.x - reach,
          y0: read.center.y - reach,
          x1: read.center.x + reach,
          y1: read.center.y + reach,
        },
        slide: normal,
        settle: (dx, dy) => {
          read.center = { x: read.center.x + dx, y: read.center.y + dy };
          read.text = {
            ...read.text,
            x: read.text.x + dx,
            y: read.text.y + dy,
          };
        },
      });
    }
    // Words set on one baseline are one line — an Assignment and the
    // conversion sharing it — and slide, or go on a card, together.
    const rows = new Map<number, (typeof draft.notes)[number][]>();
    for (const note of draft.notes) {
      rows.set(note.text.y, [...(rows.get(note.text.y) ?? []), note]);
    }
    for (const row of rows.values()) {
      const boxes = row.map((note) => textBox(note.text));
      slots.push({
        priority: Math.max(
          ...row.map((note) =>
            note.id.endsWith("-assignment")
              ? 4
              : note.id.endsWith("-conversion")
                ? 3
                : 2,
          ),
        ),
        box: {
          x0: Math.min(...boxes.map((box) => box.x0)),
          y0: Math.min(...boxes.map((box) => box.y0)),
          x1: Math.max(...boxes.map((box) => box.x1)),
          y1: Math.max(...boxes.map((box) => box.y1)),
        },
        slide: { x: -normal.x, y: -normal.y },
        settle: (dx, dy, backed) => {
          for (const note of row) {
            note.text = {
              ...note.text,
              x: note.text.x + dx,
              y: note.text.y + dy,
            };
            if (backed) note.backing = whiteCard(textBox(note.text), 4);
          }
        },
      });
    }
    return { path, draft };
  });

  const labelDrafts = labels.map((label) => ({ ...label }));
  /**
   * A label's backing, cut back to where the words of the labels stacked on
   * it end. Players' type is large enough that a whole one covers them.
   */
  const betweenLabels = (
    label: (typeof labelDrafts)[number],
    box: WordsBox,
  ): WordsBox => {
    const own = textBox(label.text);
    let { y0, y1 } = box;
    for (const other of labelDrafts) {
      const words = textBox(other.text);
      if (other === label || words.x0 >= box.x1 || words.x1 <= box.x0) continue;
      if (other.text.y < label.text.y) y0 = Math.max(y0, words.y1 + 1);
      if (other.text.y > label.text.y) y1 = Math.min(y1, words.y0 - 1);
    }
    // Its own words always have paper behind them.
    return { ...box, y0: Math.min(y0, own.y0), y1: Math.max(y1, own.y1) };
  };
  for (const label of labelDrafts) {
    const size = label.text.fontSize;
    const width = Math.max(20, label.text.text.length * size * 0.6) + 14;
    const box: WordsBox = {
      x0: label.position.x - width / 2,
      y0: label.position.y - size - 4,
      x1: label.position.x + width / 2,
      y1: label.position.y + 6,
    };
    slots.push({
      priority: 1,
      box,
      settle: (_dx, _dy, backed) => {
        if (backed && label.box === undefined) {
          label.box = whiteCard(betweenLabels(label, box), 0);
        }
      },
    });
  }

  // Where the men stand. Words slide off a man as they slide off other
  // words, and a little farther, because a man is wider than a line of type.
  const men: WordsBox[] = scene.players
    .filter(({ symbol }) => symbol !== "none")
    .map((player) => {
      const at = projectCoordinate(player.position, viewport);
      return {
        x0: at.x - PLAYER_RADIUS,
        y0: at.y - PLAYER_RADIUS,
        x1: at.x + PLAYER_RADIUS,
        y1: at.y + PLAYER_RADIUS,
      };
    });
  const offMen = (box: WordsBox): boolean =>
    !men.some((man) => boxesOverlap(box, man));
  // Words pushed off a man stay on the paper.
  const onPaper = (box: WordsBox): boolean =>
    box.x0 >= PAPER_MARGIN &&
    box.y0 >= PAPER_MARGIN &&
    box.x1 <= viewport.width - PAPER_MARGIN &&
    box.y1 <= viewport.height - PAPER_MARGIN;

  const placed: WordsBox[] = [];
  const clear = (box: WordsBox): boolean =>
    !placed.some((other) => boxesOverlap(box, other));
  // Ties keep document order: the man drawn first holds his spot.
  for (const slot of [...slots].sort((a, b) => b.priority - a.priority)) {
    let box = slot.box;
    let dx = 0;
    let dy = 0;
    const slide = slot.slide;
    if (slide && !(clear(box) && offMen(box))) {
      const slid = (
        steps: readonly number[],
        fits: (moved: WordsBox) => boolean,
      ): boolean => {
        for (const step of steps) {
          for (const sign of [1, -1]) {
            const moved = shiftedBox(
              slot.box,
              slide.x * step * sign,
              slide.y * step * sign,
            );
            if (!fits(moved)) continue;
            box = moved;
            dx = slide.x * step * sign;
            dy = slide.y * step * sign;
            return true;
          }
        }
        return false;
      };
      // Clear of words and men first. Words that cannot get off a man still
      // get clear of other words, as they did before men were counted.
      if (
        !slid(
          MAN_SLIDE_STEPS,
          (moved) => clear(moved) && offMen(moved) && onPaper(moved),
        ) &&
        !clear(box)
      ) {
        slid(SLIDE_STEPS, clear);
      }
    }
    slot.settle(dx, dy, !clear(box));
    placed.push(box);
  }

  return {
    paths: drafts.map(({ path, draft }) =>
      draft
        ? {
            ...path,
            coaching: {
              ...(draft.read === undefined ? {} : { read: draft.read }),
              notes: draft.notes,
            },
          }
        : path,
    ),
    labels: labelDrafts,
  };
}

export function buildSvgRenderScene(
  scene: RenderScene,
  frame: SvgViewport = editorSvgViewport,
): SvgRenderScene {
  // Resolved once against this Play's Field Profile, then shared by every
  // projection in the scene.
  const viewport = createSvgProjection(scene.field.profile, frame);
  const type = scene.type;
  const strokeColor = type.flat ? ("ink" as const) : undefined;
  const withFlatColor = <T extends { style: { color: Color } }>(
    stroke: T,
  ): T =>
    strokeColor
      ? { ...stroke, style: { ...stroke.style, color: strokeColor } }
      : stroke;
  const unitOf = new Map(scene.players.map(({ id, unit }) => [id, unit]));
  // A lineman carries no letter, so his spot on the line names him.
  const offense = scene.players.filter(({ unit }) => unit === "offense");
  const spots = new Map(
    assignRoles(offense).flatMap((role, index) =>
      role ? [[offense[index]!.id, role] as const] : [],
    ),
  );
  const paths: readonly SvgScenePath[] = scene.paths.map((path) => {
    const endpoint = path.points.at(-1);
    // A zone drop that was never sized still owns its default bubble, the
    // way the original draws one until the Coach drags it out.
    const coverage =
      path.coverageArea ??
      (endpoint
        ? {
            type: classifyZoneCoverage(endpoint),
            ...DEFAULT_ZONE_COVERAGE_RADII,
          }
        : undefined);
    const coverageArea =
      path.kind === "zone" &&
      path.style.ending === "bubble" &&
      coverage &&
      endpoint
        ? {
            id: `${path.id}-coverage`,
            type: coverage.type,
            center: projectCoordinate(endpoint, viewport),
            radiusX:
              coverage.radiusLateralYards * viewport.lateralPixelsPerYard,
            radiusY: coverage.radiusDepthYards * viewport.depthPixelsPerYard,
            fill: paint(coverageFills[coverage.type], type.flat),
          }
        : undefined;
    const strokes = (
      path.trail && path.points.length < 2
        ? // A trail nobody has left yet: a mark with nothing to draw.
          [{ id: path.id, d: "", style: path.style }]
        : buildPathStrokes(path.id, path.points, path.style, viewport)
    ).map((stroke, index, all) => {
      const ended =
        coverageArea &&
        index === all.length - 1 &&
        stroke.style.ending === "bubble"
          ? { ...stroke, style: { ...stroke.style, ending: "none" as const } }
          : stroke;
      return withFlatColor(ended);
    });

    const coaching = buildRouteCoaching(path, viewport, type);
    const ink = strokeColor ?? path.style.color;

    return {
      id: path.id,
      kind: path.kind,
      ...(unitOf.get(path.playerId) === undefined
        ? {}
        : { unit: unitOf.get(path.playerId)! }),
      ariaLabel: pathAriaLabel(path, scene),
      ...(path.variant === undefined ? {} : { variant: path.variant }),
      ...(path.trail ? {} : coaching === undefined ? {} : { coaching }),
      ...(path.opacity === undefined ? {} : { opacity: path.opacity }),
      ...(path.trail === undefined ? {} : { trail: path.trail }),
      strokes,
      ticks: buildTicks(path.points, viewport).map((tick) => ({
        ...tick,
        color: ink,
      })),
      ...(coverageArea === undefined ? {} : { coverageArea }),
      branches: path.branches.map((branch, index) => {
        const branchStart = path.points[branch.fromIndex];
        if (!branchStart) {
          throw new RangeError(
            `Movement path ${path.id} branch ${index} has no start point.`,
          );
        }

        const id = `${path.id}-branch-${index}`;
        const points = [branchStart, ...branch.points];
        return {
          id,
          strokes: buildPathStrokes(id, points, branch.style, viewport).map(
            withFlatColor,
          ),
          ticks: buildTicks(points, viewport).map((tick) => ({
            ...tick,
            color: strokeColor ?? branch.style.color,
          })),
        };
      }),
    };
  });
  // Words are placed once everything that can be in their way is drawn.
  const words = settleFieldWords(
    scene,
    paths,
    scene.labels.map((label) => buildSvgLabel(label, viewport, type)),
    viewport,
  );
  return {
    schemaVersion: 2,
    playId: scene.playId,
    playName: scene.playName,
    typePreset: scene.typePreset,
    ...(scene.lineWeight === undefined ? {} : { lineWeight: scene.lineWeight }),
    viewport,
    field: buildSvgField(scene, viewport),
    ...(scene.shadowUnit === undefined ? {} : { shadowUnit: scene.shadowUnit }),
    players: scene.players.map((player) =>
      buildSvgPlayer(player, viewport, type.flat, spots.get(player.id)),
    ),
    paths: words.paths,
    labels: words.labels,
    ...(scene.ball === undefined
      ? {}
      : {
          ball: {
            position: projectCoordinate(scene.ball.position, viewport),
            shape: {
              kind: "ellipse" as const,
              cx: 0,
              cy: 0,
              rx: 5.5,
              ry: 3.6,
              fill: "#FFFFFF",
              stroke: paint(svgColors[scene.ball.color], type.flat),
              strokeWidth: 1.6,
            },
          },
        }),
  };
}
