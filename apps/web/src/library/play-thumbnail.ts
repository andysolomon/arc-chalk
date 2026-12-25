import {
  coverageForDrop,
  LEGACY_FIELD_GEOMETRY,
  PLAY_THUMBNAIL_RENDERER_VERSION,
  opposingUnit,
  playThumbnailKey,
  type Color,
  type Coordinate,
  type MovementPath,
  type PlayDocument,
  type PlayThumbnailTheme,
  type Player,
} from "@chalk/domain";
import { PLAYER_RADIUS, type SvgCoverageArea } from "@chalk/render";

const tenth = (value: number): number => Number(value.toFixed(1));

/** The card's frame: wide like a play sheet, in the proportions of a field cut. */
const WIDTH = 160;
const HEIGHT = 90;
const INSET = 6;
/** A little more at the sides, where the card's button takes a corner. */
const SIDE_INSET = 7;

/** What a card's picture is painted with. */
interface Palette {
  readonly turf: string;
  readonly yardLine: string;
  readonly tenYardLine: string;
  readonly scrimmage: string;
  readonly offenseMan: string;
  readonly defenseMan: string;
  readonly lines: Readonly<Record<Color, string>>;
  readonly zones: Readonly<Record<SvgCoverageArea["type"], string>>;
}

/**
 * The dark field, as the editor and a Play's Preview paint it under a dark
 * shell. A picture in an `<img>` cannot read the page's stylesheet, so these
 * repeat the dark partners app.css gives each of the scene's colours (ADR
 * 0083). `--pb-turf` in playbooks.css carries the ground past the picture's
 * edge.
 */
const DARK: Palette = Object.freeze({
  turf: "#141415",
  yardLine: "rgba(255, 255, 255, 0.07)",
  tenYardLine: "rgba(255, 255, 255, 0.13)",
  scrimmage: "rgba(255, 255, 255, 0.5)",
  offenseMan: "#f5f5f5",
  defenseMan: "#d7dbe2",
  lines: Object.freeze({
    ink: "#ededed",
    blue: "#52a8ff",
    red: "#ff6369",
    green: "#5dc26f",
    orange: "#ff8a3d",
    gray: "#a3a3a3",
    yellow: "#f5d90a",
  }),
  zones: Object.freeze({
    deep: "#6f8cff",
    curl: "#b48cff",
    hook: "#b8c94a",
    flat: "#3cc9d3",
    spy: "#d99a50",
  }),
});

/**
 * Paper, as the field is under a light shell and wherever the Coach keeps it
 * on paper: the colours @chalk/render prints with.
 */
const PAPER: Palette = Object.freeze({
  turf: "#ffffff",
  yardLine: "rgba(23, 23, 23, 0.08)",
  tenYardLine: "rgba(23, 23, 23, 0.16)",
  scrimmage: "rgba(23, 23, 23, 0.55)",
  offenseMan: "#171717",
  defenseMan: "#3f4652",
  lines: Object.freeze({
    ink: "#171717",
    blue: "#0072f5",
    red: "#e5484d",
    green: "#398e4a",
    orange: "#c2540a",
    gray: "#8f8f8f",
    yellow: "#c9a700",
  }),
  zones: Object.freeze({
    deep: "#1d3fd8",
    curl: "#8b3fe0",
    hook: "#7c8c1e",
    flat: "#00909b",
    spy: "#9a5a16",
  }),
});

const paletteFor = (theme: PlayThumbnailTheme): Palette =>
  theme === "light" ? PAPER : DARK;

/** The other unit under this Play: there, but not what the card is about. */
const SHADOW_OPACITY = 0.3;

/** The biggest a man is drawn, and the line weight that goes with him. */
const MAN_RADIUS = 2.7;
const LINE_WEIGHT = 1.4;
/** A wide Play's lines stop thinning here, so a list row still shows them. */
const MIN_LINE_WEIGHT = 1;

/** A spot on the card's field, in field pixels with downfield as up. */
interface Point {
  readonly x: number;
  readonly y: number;
}

interface Frame {
  readonly project: (x: number, y: number) => Point;
  /** Card units to a field pixel. */
  readonly scale: number;
  /** A man's reach on this card. */
  readonly man: number;
  /** A line's weight on this card. */
  readonly line: number;
}

/** Field pixels to a yard, across the ball and up the field. */
const ACROSS = LEGACY_FIELD_GEOMETRY.lateralPixelsPerYard;
const DEEP = LEGACY_FIELD_GEOMETRY.depthPixelsPerYard;

/** What the Coach sees standing behind the offense, in the editor's proportions. */
const spot = (at: Coordinate): Point => ({
  x: at.lateralYards * ACROSS,
  y: -at.depthYards * DEEP,
});

/**
 * The frame the art is projected in: the editor's own field, cropped to
 * everything on the Play (men, lines and the ground each zone owns) with a
 * little turf around it, and a floor on the crop so a tight formation is not
 * blown up to fill the card. Downfield is up, the way play art reads.
 *
 * A man is never drawn bigger against his neighbours than he is on the field.
 * The linemen stand 36 field pixels apart and a man is 26 across, so a wide
 * Play's line stays five men instead of one bar.
 */
function frameFor(
  points: readonly Point[],
  extents: readonly {
    readonly at: Point;
    readonly rx: number;
    readonly ry: number;
  }[],
): Frame {
  const xs = [
    ...points.map(({ x }) => x),
    ...extents.flatMap(({ at, rx }) => [at.x - rx, at.x + rx]),
  ];
  const ys = [
    ...points.map(({ y }) => y),
    ...extents.flatMap(({ at, ry }) => [at.y - ry, at.y + ry]),
  ];
  const minX = Math.min(...xs, -9 * ACROSS) - PLAYER_RADIUS;
  const maxX = Math.max(...xs, 9 * ACROSS) + PLAYER_RADIUS;
  const minY = Math.min(...ys, -7 * DEEP) - PLAYER_RADIUS;
  const maxY = Math.max(...ys, 2.5 * DEEP) + PLAYER_RADIUS;
  const scale = Math.min(
    (WIDTH - SIDE_INSET * 2) / (maxX - minX),
    (HEIGHT - INSET * 2) / (maxY - minY),
  );
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const man = tenth(Math.min(MAN_RADIUS, PLAYER_RADIUS * scale));
  return {
    scale,
    man,
    line: Math.max(MIN_LINE_WEIGHT, (LINE_WEIGHT * man) / MAN_RADIUS),
    project: (x, y) => ({
      x: tenth(WIDTH / 2 + (x - centerX) * scale),
      y: tenth(HEIGHT / 2 + (y - centerY) * scale),
    }),
  };
}

/**
 * Yard lines every five yards, the scrimmage line brightest. They run past
 * the frame on every side, so a card wider than the art is still all field.
 */
function fieldLines(frame: Frame, palette: Palette): string {
  const lines: string[] = [];
  for (let step = -40; step <= 40; step += 1) {
    const y = frame.project(0, -step * 5 * DEEP).y;
    if (y < -HEIGHT || y > HEIGHT * 2) continue;
    const stroke =
      step === 0
        ? palette.scrimmage
        : step % 2 === 0
          ? palette.tenYardLine
          : palette.yardLine;
    lines.push(
      `<line x1="${-WIDTH}" x2="${WIDTH * 2}" y1="${y}" y2="${y}" stroke="${stroke}" stroke-width="${step === 0 ? 0.9 : 0.6}"/>`,
    );
  }
  return lines.join("");
}

/** A round cap adds the line's weight to every dash, so the gaps allow for it. */
function dashFor(line: MovementPath["style"]["line"], weight: number): string {
  const dash = (on: number, off: number) =>
    ` stroke-dasharray="${tenth(on * weight)} ${tenth(off * weight)}"`;
  switch (line) {
    case "dashed":
      return dash(2, 2.4);
    case "dotted":
      return dash(0.1, 2);
    case "zigzag":
      return dash(1.4, 1.8);
    case "solid":
      return "";
  }
}

/** A small head on the last segment: an arrow, or a blocker's bar. */
function endingMark(
  ending: MovementPath["style"]["ending"],
  from: Point,
  to: Point,
  color: string,
  frame: Frame,
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const stroke = `stroke="${color}" stroke-width="${tenth(frame.line)}" stroke-linecap="round"`;
  if (ending === "arrow" || ending === "chevron") {
    const size = frame.man * 1.2;
    const left = {
      x: tenth(to.x - ux * size - uy * size * 0.6),
      y: tenth(to.y - uy * size + ux * size * 0.6),
    };
    const right = {
      x: tenth(to.x - ux * size + uy * size * 0.6),
      y: tenth(to.y - uy * size - ux * size * 0.6),
    };
    return `<path d="M${left.x} ${left.y} L${to.x} ${to.y} L${right.x} ${right.y}" fill="none" ${stroke} stroke-linejoin="round"/>`;
  }
  if (ending === "bar") {
    // No wider than the man, so a line's pass sets stay five blocks.
    const size = frame.man * 0.8;
    return `<line x1="${tenth(to.x - uy * size)}" y1="${tenth(to.y + ux * size)}" x2="${tenth(to.x + uy * size)}" y2="${tenth(to.y - ux * size)}" ${stroke}/>`;
  }
  if (ending === "dot" || ending === "square" || ending === "diamond") {
    return `<circle cx="${to.x}" cy="${to.y}" r="${tenth(frame.man * 0.55)}" fill="${color}"/>`;
  }
  return "";
}

/** A man on the card, drawn solid as the symbol the Coach gave him. */
function manMark(player: Player, at: Point, color: string, r: number): string {
  switch (player.symbol) {
    case "square":
      return `<rect data-man="" x="${tenth(at.x - r)}" y="${tenth(at.y - r)}" width="${tenth(r * 2)}" height="${tenth(r * 2)}" fill="${color}"/>`;
    case "triangle":
      return `<path data-man="" d="M${at.x} ${tenth(at.y - r - 0.4)} L${tenth(at.x + r + 0.2)} ${tenth(at.y + r * 0.8)} L${tenth(at.x - r - 0.2)} ${tenth(at.y + r * 0.8)} Z" fill="${color}"/>`;
    case "x":
      return `<path data-man="" d="M${tenth(at.x - r)} ${tenth(at.y - r)} L${tenth(at.x + r)} ${tenth(at.y + r)} M${tenth(at.x + r)} ${tenth(at.y - r)} L${tenth(at.x - r)} ${tenth(at.y + r)}" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`;
    case "oval":
      return `<ellipse data-man="" cx="${at.x}" cy="${at.y}" rx="${tenth(r * 1.3)}" ry="${r}" fill="${color}"/>`;
    case "none":
      return "";
    case "circle":
      return `<circle data-man="" cx="${at.x}" cy="${at.y}" r="${r}" fill="${color}"/>`;
  }
}

/**
 * A card-sized picture of a Play, drawn the way its Preview is: the field in
 * the theme that is on, yard lines, the men as their symbols, every line in
 * its colour with its head on, and the ground each zone owns as the field's
 * own tinted ellipse. The Play's unit is drawn full over the other one, which
 * is faded as a whole so the card is about the Play and not the look it was
 * drawn against.
 */
export function playThumbnailSvg(
  play: PlayDocument,
  theme: PlayThumbnailTheme = "dark",
): string {
  const palette = paletteFor(theme);
  const shadow = opposingUnit(play.unit);
  const unitOf = new Map(play.players.map(({ id, unit }) => [id, unit]));

  const men = play.players.map((player) => ({
    player,
    unit: player.unit,
    at: spot(player.position),
  }));
  const lines = play.paths.map((path) => {
    const endpoint = path.points.at(-1);
    const area =
      path.kind === "zone" && path.style.ending === "bubble" && endpoint
        ? (path.coverageArea ?? coverageForDrop(endpoint))
        : undefined;
    return {
      path,
      points: path.points.map((point) => spot(point)),
      unit: unitOf.get(path.playerId) ?? play.unit,
      zone:
        area && endpoint
          ? {
              at: spot(endpoint),
              rx: area.radiusLateralYards * ACROSS,
              ry: area.radiusDepthYards * DEEP,
              fill: palette.zones[area.type],
            }
          : undefined,
    };
  });

  const frame = frameFor(
    [...men.map(({ at }) => at), ...lines.flatMap(({ points }) => points)],
    lines.flatMap(({ zone }) => (zone ? [zone] : [])),
  );

  /** One side of the ball: its zones, its lines over them, its men on top. */
  const side = (shown: (unit: Player["unit"]) => boolean): string => {
    const ours = lines.filter(({ unit }) => shown(unit));
    const zones = ours.map(({ zone }) => {
      if (!zone) return "";
      const at = frame.project(zone.at.x, zone.at.y);
      const rx = tenth(zone.rx * frame.scale);
      const ry = tenth(zone.ry * frame.scale);
      return `<ellipse cx="${at.x}" cy="${at.y}" rx="${rx}" ry="${ry}" fill="${zone.fill}" fill-opacity="0.18" stroke="${zone.fill}" stroke-opacity="0.7" stroke-width="0.7"/>`;
    });
    const strokes = ours.map(({ path, points }) => {
      const drawn = points.map(({ x, y }) => frame.project(x, y));
      if (drawn.length < 2) return "";
      const color = palette.lines[path.style.color];
      const d = drawn
        .map(
          (point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`,
        )
        .join(" ");
      const head = endingMark(
        path.style.ending,
        drawn[drawn.length - 2]!,
        drawn[drawn.length - 1]!,
        color,
        frame,
      );
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${tenth(frame.line)}" stroke-linecap="round" stroke-linejoin="round"${dashFor(path.style.line, frame.line)}/>${head}`;
    });
    const marks = men
      .filter(({ unit }) => shown(unit))
      .map(({ player, unit, at }) =>
        manMark(
          player,
          frame.project(at.x, at.y),
          unit === "defense" ? palette.defenseMan : palette.offenseMan,
          frame.man,
        ),
      );
    return [...zones, ...strokes, ...marks].join("");
  };

  const under = side((unit) => unit === shadow);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}"><rect x="${-WIDTH}" y="${-HEIGHT}" width="${WIDTH * 3}" height="${HEIGHT * 3}" fill="${palette.turf}"/>${fieldLines(frame, palette)}${under ? `<g opacity="${SHADOW_OPACITY}">${under}</g>` : ""}${side((unit) => unit !== shadow)}</svg>`;
}

export function playThumbnailBlob(
  play: PlayDocument,
  theme: PlayThumbnailTheme = "dark",
): Blob {
  return new Blob([playThumbnailSvg(play, theme)], { type: "image/svg+xml" });
}

export function thumbnailKeyForPlay(
  play: PlayDocument,
  documentHash: string,
  theme: PlayThumbnailTheme = "light",
): string {
  return playThumbnailKey({
    playId: play.id,
    revisionHash: documentHash,
    rendererVersion: PLAY_THUMBNAIL_RENDERER_VERSION,
    fieldProfileRevision: play.fieldProfile.revision,
    theme,
  });
}
