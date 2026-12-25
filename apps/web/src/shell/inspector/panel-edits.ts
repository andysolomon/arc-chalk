/**
 * The edits the new shell's panels make that today's panels do not
 * (W-000015). Each builds the next Play from the one the save queue hands
 * it and returns the difference as one command, so one Ctrl+Z undoes it.
 */
import {
  ballPosition,
  diffPlayDocuments,
  resetAlignment,
  type Coordinate,
  type MovementPath,
  type PlayCommand,
  type PlayDocument,
  type Player,
} from "@chalk/domain";
import { buildMirrorCommand, placeMen } from "@chalk/editor";

type PathPoint = MovementPath["points"][number];

const YARD_STEP = 0.5;

/** A depth or a split as a well shows it: to the nearest half yard. */
export function toHalfYard(yards: number): number {
  return Math.round(yards / YARD_STEP) * YARD_STEP;
}

/** How deep a line reaches past the line of scrimmage, in yards. */
export function lineDepth(path: MovementPath): number {
  return Math.max(...path.points.map(({ depthYards }) => depthYards));
}

/**
 * The least depth a line can be set to: a half yard past where it starts. A
 * back's flat ends behind the ball, so that can be less than none.
 */
export function leastDepth(path: MovementPath): number {
  return toHalfYard(path.points[0]!.depthYards) + YARD_STEP;
}

/** Closer to the ball than this, a man has no sideline of his own. */
const OVER_BALL_YARDS = 0.5;

/**
 * How far from where it starts a line ends across the field, and which way:
 * in toward the ball or out from it, or left and right for a man over it.
 */
export function acrossFrom(
  document: PlayDocument,
  start: Coordinate,
  end: Coordinate,
): { readonly yards: number; readonly way: "in" | "out" | "left" | "right" } {
  const across = end.lateralYards - start.lateralYards;
  const wide = start.lateralYards - ballPosition(document).lateralYards;
  return {
    yards: Math.abs(across),
    way:
      Math.abs(wide) < OVER_BALL_YARDS
        ? across < 0
          ? "left"
          : "right"
        : across < 0 === wide < 0
          ? "out"
          : "in",
  };
}

/** How far off the ball a man stands, in yards, on either side of it. */
export function manDepth(player: Player): number {
  return Math.abs(player.position.depthYards);
}

/**
 * The difference as one command. A change to one thing is sent as that
 * one update, so a drag's run of them joins into one undo step.
 */
function changed(
  from: PlayDocument,
  to: PlayDocument,
  label: string,
): PlayCommand | undefined {
  const command = diffPlayDocuments(from, to, label);
  if (command.commands.length === 1) return command.commands[0];
  return command.commands.length > 0 ? command : undefined;
}

/** A line with every one of its points, bends and choices moved by `move`. */
function moved(
  document: PlayDocument,
  pathId: string,
  move: (spot: Coordinate) => Coordinate,
): PlayDocument {
  const point = (each: PathPoint): PathPoint => ({
    ...each,
    ...move(each),
    ...(each.control ? { control: move(each.control) } : {}),
  });
  return {
    ...document,
    paths: document.paths.map((each) =>
      each.id === pathId
        ? {
            ...each,
            points: each.points.map(point),
            branches: each.branches.map((branch) => ({
              ...branch,
              points: branch.points.map(point),
            })),
          }
        : each,
    ),
  };
}

/**
 * A line stretched or shortened downfield so its deepest point reaches
 * `depth` yards past the line of scrimmage. Every break keeps its share of
 * the stem, measured from where the line starts, so a Stick at 6 yards
 * becomes the same Stick at 8. A line that never leaves its start's depth
 * has no stem to stretch.
 */
export function setLineDepthCommand(
  document: PlayDocument,
  pathId: string,
  depth: number,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  const start = path?.points[0]?.depthYards;
  if (!path || start === undefined) return undefined;
  const reach = lineDepth(path) - start;
  if (reach <= 0.01 || depth <= start) return undefined;
  const scale = (depth - start) / reach;
  const next = moved(document, pathId, ({ lateralYards, depthYards }) => ({
    lateralYards,
    depthYards: start + (depthYards - start) * scale,
  }));
  return changed(document, next, "Route depth");
}

/**
 * A line widened or narrowed so it ends `yards` across from where it starts,
 * the same way it runs now. Every break keeps its share of the space, as it
 * does its share of the stem. A line that ends straight ahead of its start
 * runs neither way.
 */
export function setLineAcrossCommand(
  document: PlayDocument,
  pathId: string,
  yards: number,
): PlayCommand | undefined {
  const points = document.paths.find(({ id }) => id === pathId)?.points;
  const start = points?.[0]?.lateralYards;
  const end = points?.at(-1)?.lateralYards;
  if (start === undefined || end === undefined) return undefined;
  const reach = Math.abs(end - start);
  if (reach <= 0.01 || yards <= 0) return undefined;
  const scale = yards / reach;
  const next = moved(document, pathId, ({ lateralYards, depthYards }) => ({
    lateralYards: start + (lateralYards - start) * scale,
    depthYards,
  }));
  return changed(document, next, "Route width");
}

/** Men stood on new spots, each carrying his lines, as one edit. */
function placeCommand(
  document: PlayDocument,
  spots: ReadonlyMap<string, { lateralYards: number; depthYards: number }>,
  label: string,
): PlayCommand | undefined {
  return changed(document, placeMen(document, spots), label);
}

/**
 * Men stood `depth` yards off the ball, on their own side of it: behind
 * the line for the offense, past it for the defense.
 */
export function setMenDepthCommand(
  document: PlayDocument,
  playerIds: readonly string[],
  depth: number,
): PlayCommand | undefined {
  const spots = new Map<string, { lateralYards: number; depthYards: number }>();
  for (const man of document.players) {
    if (!playerIds.includes(man.id)) continue;
    const side = man.unit === "defense" ? 1 : -1;
    spots.set(man.id, {
      lateralYards: man.position.lateralYards,
      depthYards: side * depth,
    });
  }
  return placeCommand(document, spots, "Depth");
}

/** How far apart the two widest of the men picked stand, in yards. */
export function menSplit(players: readonly Player[]): number {
  if (players.length < 2) return 0;
  const lateral = players.map(({ position }) => position.lateralYards);
  return Math.max(...lateral) - Math.min(...lateral);
}

/**
 * The men picked spread to `split` yards between the widest two. The man
 * nearest the ball stays put and the rest keep their order and their share
 * of the space. Men stacked on one spot have no spacing to scale.
 */
export function setMenSplitCommand(
  document: PlayDocument,
  playerIds: readonly string[],
  split: number,
  ballLateral: number,
): PlayCommand | undefined {
  const men = document.players.filter(({ id }) => playerIds.includes(id));
  const now = menSplit(men);
  if (men.length < 2 || now <= 0.01 || split < 0) return undefined;
  const anchor = [...men].sort(
    (a, b) =>
      Math.abs(a.position.lateralYards - ballLateral) -
      Math.abs(b.position.lateralYards - ballLateral),
  )[0]!;
  const from = anchor.position.lateralYards;
  const scale = split / now;
  const spots = new Map<string, { lateralYards: number; depthYards: number }>();
  for (const man of men) {
    spots.set(man.id, {
      lateralYards: from + (man.position.lateralYards - from) * scale,
      depthYards: man.position.depthYards,
    });
  }
  return placeCommand(document, spots, "Split");
}

/**
 * One man put back on the spot the set or call the Play remembers gives
 * him. Nobody else moves, and his lines go with him. With no set to go
 * back to, or with him already there, there is nothing to do.
 */
export function resetManCommand(
  document: PlayDocument,
  playerId: string,
): PlayCommand | undefined {
  const man = document.players.find(({ id }) => id === playerId);
  if (!man) return undefined;
  const reset = resetAlignment(document, man.unit, "chosen");
  const spot = reset?.play.players.find(({ id }) => id === playerId)?.position;
  if (
    !spot ||
    (Math.abs(spot.lateralYards - man.position.lateralYards) < 0.01 &&
      Math.abs(spot.depthYards - man.position.depthYards) < 0.01)
  ) {
    return undefined;
  }
  return placeCommand(document, new Map([[playerId, spot]]), "Reset");
}

/** The men picked mirrored across the ball, each with his lines. */
export function mirrorMenCommand(
  document: PlayDocument,
  playerIds: readonly string[],
): PlayCommand | undefined {
  if (playerIds.length === 0) return undefined;
  return buildMirrorCommand(
    document,
    playerIds.map((id) => ({ kind: "player" as const, id })),
  );
}

/** Every line the men picked run, drawn in one colour. */
export function colorMenLinesCommand(
  document: PlayDocument,
  playerIds: readonly string[],
  color: MovementPath["style"]["color"],
): PlayCommand | undefined {
  const next: PlayDocument = {
    ...document,
    paths: document.paths.map((path) =>
      playerIds.includes(path.playerId)
        ? { ...path, style: { ...path.style, color } }
        : path,
    ),
  };
  return changed(document, next, "Line color");
}

/**
 * Where a defender stands against the nearest man on offense within a yard
 * and a half of him: head up, or shaded inside or outside him.
 */
export function shadeWords(
  document: PlayDocument,
  defender: Player,
  ballLateral: number,
): string {
  const across = document.players
    .filter(({ unit }) => unit !== defender.unit)
    .map((man) => ({
      man,
      gap: defender.position.lateralYards - man.position.lateralYards,
    }))
    .filter(({ gap }) => Math.abs(gap) <= 1.5)
    .sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap))[0];
  if (!across) return "Off the ball";
  if (Math.abs(across.gap) < 0.25) return "Head up";
  const outward = Math.sign(across.man.position.lateralYards - ballLateral);
  return Math.sign(across.gap) === outward || outward === 0
    ? "Outside shade"
    : "Inside shade";
}
