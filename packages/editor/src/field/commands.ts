import {
  applyDefensiveCall,
  applyFormation,
  applyPlayCommand,
  assignRoles,
  backfieldBlockPoints,
  assignmentForPath,
  ballLateralYards,
  ballSpotNames,
  canRunLine,
  depthLimitForUnit,
  flippedPlayerLabels,
  flipStrengthWords,
  canonicalStringify,
  coverableReceivers,
  coverageCallByKey,
  coverageCallOf,
  coverageJobsOf,
  unitJobOf,
  coverageMenOf,
  linebackerCallByKey,
  linebackerCallOf,
  linebackerJobsOf,
  linebackerMenOf,
  coverReceiver,
  defensiveLineKinds,
  deletePathsCommand,
  diffPlayDocuments,
  drawnByStoredCall,
  frontCallByKey,
  frontCallOf,
  frontJobsOf,
  frontMenOf,
  isAcrossTheLine,
  isLineLetter,
  isLineman,
  isManLine,
  isOnTheLine,
  isQuarterback,
  OFF_THE_LINE_YARDS,
  MAX_BACKS,
  MIN_ON_THE_LINE,
  PLAYERS_PER_SIDE,
  scrimmageLine,
  linePresetByKey,
  defensiveFieldOf,
  twistPartnerOf,
  mirrorPlayGeometry,
  offensivePlayers,
  playSideOf,
  recognizeFormation,
  RECOGNITION_THRESHOLD,
  resetAlignment,
  labelRolePresets,
  resolvePathTiming,
  mirroredCallKey,
  motionCallByKey,
  motionCallPoints,
  routeCallName,
  turnedOverCallAssignments,
  routeCallPoints,
  settleManCoverage,
  settleZoneShell,
  snapperOf,
  snapSpotOf,
  spotBall,
  stockConcepts,
  stockFormations,
  tackleBoxOf,
  LEGACY_FIELD_GEOMETRY,
  legacyCanvasToYards,
  legacyDepthSpanToYards,
  legacyLateralSpanToYards,
  routeKindStyle,
  yardsToLegacyCanvas,
  type AlignmentReset,
  type AlignmentResetTarget,
  type ConceptDefinition,
  type ConceptJob,
  type BallSpot,
  type Coordinate,
  type DefensiveCall,
  type DefensiveCallResult,
  type Formation,
  type LabelRole,
  type LinePreset,
  type MotionAtSnap,
  type MovementPath,
  type PathBranch,
  type PathPoint,
  type Player,
  type PlayerSideOfBall,
  type PlaySide,
  type PlayCommand,
  type PlayDocument,
  type PrimitivePlayCommand,
  type RealignmentResult,
  type TextLabel,
  type UnitCalls,
  type UnitJob,
  applyProtection,
  protectionCallOf,
  protectionCalls,
  protectionWith,
  removeProtection,
  type Protection,
  type ProtectionTarget,
} from "@chalk/domain";

import {
  snapPosition,
  type AxisSnapGuide,
  type SnapReference,
} from "../smart-snapping";
import {
  clampToField,
  clampTranslationToField,
  coordinate,
  pathExtentPoints,
  rounded,
} from "./geometry";
import type {
  FieldInteractionContext,
  FieldItemRef,
  FieldMoveReadout,
  HeldTranslation,
} from "./model";

/**
 * Every Coach edit as a semantic command. A gesture previews by running one
 * of these early and commits by running the same one again, which is what
 * keeps one gesture equal to one undo entry (ADR 0012).
 */

// ---------------------------------------------------------------------------
// Command builders
// ---------------------------------------------------------------------------

function translatePoint(point: PathPoint, translation: Coordinate): PathPoint {
  return {
    ...point,
    lateralYards: rounded(point.lateralYards + translation.lateralYards),
    depthYards: rounded(point.depthYards + translation.depthYards),
    ...(point.control === undefined
      ? {}
      : {
          control: coordinate(
            point.control.lateralYards + translation.lateralYards,
            point.control.depthYards + translation.depthYards,
          ),
        }),
  };
}

function translatePath(
  path: MovementPath,
  translation: Coordinate,
): MovementPath {
  return {
    ...path,
    points: path.points.map((point) => translatePoint(point, translation)),
    branches: path.branches.map((branch) => ({
      ...branch,
      points: branch.points.map((point) => translatePoint(point, translation)),
    })),
  };
}

function translateLabel(label: TextLabel, translation: Coordinate): TextLabel {
  // A bound label keeps riding its route; moving it adjusts the offset the
  // binding already applies. The leader endpoint travels with the label.
  const moved = label.binding
    ? {
        ...label,
        binding: {
          ...label.binding,
          offset: coordinate(
            label.binding.offset.lateralYards + translation.lateralYards,
            label.binding.offset.depthYards + translation.depthYards,
          ),
        },
      }
    : {
        ...label,
        position: coordinate(
          label.position.lateralYards + translation.lateralYards,
          label.position.depthYards + translation.depthYards,
        ),
      };
  return moved.leader
    ? {
        ...moved,
        leader: {
          ...moved.leader,
          endpoint: coordinate(
            moved.leader.endpoint.lateralYards + translation.lateralYards,
            moved.leader.endpoint.depthYards + translation.depthYards,
          ),
        },
      }
    : moved;
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

function selectionLabel(verb: string, items: readonly FieldItemRef[]): string {
  const kinds = new Set(items.map(({ kind }) => kind));
  if (kinds.size > 1) return `${verb} selection`;
  const count = items.length;
  if (kinds.has("player"))
    return plural(count, `${verb} Player`, `${verb} Players`);
  if (kinds.has("path"))
    return plural(count, `${verb} route`, `${verb} routes`);
  return plural(count, `${verb} label`, `${verb} labels`);
}

/**
 * Nobody crosses the ball: a move that would carry a man over the line of
 * scrimmage is held at the line instead, and the whole selection with him,
 * so a dragged group keeps its shape. Only the way toward the ball is held;
 * a man somehow already across it may always come back.
 */
function holdOnSideOfBall(
  players: readonly Player[],
  translation: Coordinate,
): Coordinate {
  let held = translation.depthYards;
  for (const player of players) {
    const limit = depthLimitForUnit(player.unit);
    const downfield = Math.max(
      0,
      limit.maxDepthYards - player.position.depthYards,
    );
    const backfield = Math.max(
      0,
      player.position.depthYards - limit.minDepthYards,
    );
    held = Math.max(-backfield, Math.min(downfield, held));
  }
  return coordinate(translation.lateralYards, held);
}

/** Nearer than this, two points of a line are the same point. */
const SAME_POINT_YARDS = 0.05;

function samePoint(a: Coordinate, b: Coordinate): boolean {
  return (
    Math.abs(a.lateralYards - b.lateralYards) <= SAME_POINT_YARDS &&
    Math.abs(a.depthYards - b.depthYards) <= SAME_POINT_YARDS
  );
}

/**
 * The pressure or front call a defender's line was drawn with, when it still
 * is that call — not reshaped by hand since — and so goes where the call
 * says rather than where the man happened to stand: a gap, the edge, the
 * quarterback. Zones are laid out as a shell with the drops beside them
 * (ADR 0059) and are left to travel with the man.
 */
function aimedCallOf(
  document: PlayDocument,
  path: MovementPath,
): LinePreset | undefined {
  if (path.preset === undefined || path.branches.length > 0) return undefined;
  const preset = linePresetByKey(path.preset);
  if (!preset || preset.pull) return undefined;
  if (preset.kind !== "blitz" && preset.kind !== "stunt") return undefined;
  const player = document.players.find(({ id }) => id === path.playerId);
  if (!player || player.unit !== "defense") return undefined;
  const drawn = presetPoints(document, player, preset);
  const untouched =
    drawn.length === path.points.length &&
    drawn.every((point, index) => {
      const own = path.points[index]!;
      if (!samePoint(point, own)) return false;
      if (point.control === undefined || own.control === undefined) {
        return point.control === own.control;
      }
      return samePoint(point.control, own.control);
    });
  return untouched ? preset : undefined;
}

/**
 * Routes attached to a moving Player travel with him, the way the original
 * dragged them as a unit — except a line drawn with a call aimed at the
 * field, which is drawn again from where he now stands, so a man sent
 * through the A gap still goes through the A gap.
 */
function carry(
  document: PlayDocument,
  items: readonly FieldItemRef[],
  translation: Coordinate,
): PrimitivePlayCommand[] {
  if (
    rounded(translation.lateralYards) === 0 &&
    rounded(translation.depthYards) === 0
  ) {
    return [];
  }
  const playerIds = new Set(
    items.filter(({ kind }) => kind === "player").map(({ id }) => id),
  );
  const moving = document.players.filter(({ id }) => playerIds.has(id));
  const pathIds = new Set(
    items.filter(({ kind }) => kind === "path").map(({ id }) => id),
  );
  const labelIds = new Set(
    items.filter(({ kind }) => kind === "label").map(({ id }) => id),
  );

  const commands: PrimitivePlayCommand[] = [];
  const moves = moving.map(({ id, position }) => ({
    playerId: id,
    position: coordinate(
      position.lateralYards + translation.lateralYards,
      position.depthYards + translation.depthYards,
    ),
  }));
  if (moves.length > 0) commands.push({ kind: "move-players", moves });
  const moved =
    moves.length > 0
      ? applyPlayCommand(document, { kind: "move-players", moves })
      : document;

  for (const path of document.paths) {
    // Whoever moved — the man himself, or the linemen whose gaps he is sent
    // through — a line aimed at the field is drawn again where it now aims.
    const call = pathIds.has(path.id) ? undefined : aimedCallOf(document, path);
    const player = moved.players.find(({ id }) => id === path.playerId);
    if (call && player) {
      const points = presetPoints(moved, player, call);
      const unchanged =
        points.length === path.points.length &&
        points.every((point, index) => samePoint(point, path.points[index]!));
      if (!unchanged || playerIds.has(path.playerId)) {
        commands.push({ kind: "update-path", path: { ...path, points } });
      }
      continue;
    }
    if (playerIds.has(path.playerId) || pathIds.has(path.id)) {
      commands.push({
        kind: "update-path",
        path: translatePath(path, translation),
      });
    }
  }
  for (const label of document.labels) {
    if (labelIds.has(label.id)) {
      commands.push({
        kind: "update-label",
        label: translateLabel(label, translation),
      });
    }
  }
  return commands;
}

/** One completed move — however many items it carried — becomes one batch. */
export function buildMoveCommand(
  document: PlayDocument,
  items: readonly FieldItemRef[],
  translation: HeldTranslation,
): PlayCommand | undefined {
  const commands = carry(document, items, translation);
  if (commands.length === 0) return undefined;
  return {
    kind: "batch",
    label: selectionLabel("Move", items),
    commands,
  };
}

/**
 * Men stood on spots a call chose for them, one after another, each carrying
 * his lines the way a move carries them. The call picked spots on the field
 * and on his side of the ball, so it is not a move the field has to hold.
 */
export function placeMen(
  document: PlayDocument,
  spots: ReadonlyMap<string, Coordinate>,
): PlayDocument {
  let placed = document;
  for (const [id, spot] of spots) {
    const man = placed.players.find((candidate) => candidate.id === id);
    if (!man) continue;
    const commands = carry(
      placed,
      [{ kind: "player", id }],
      coordinate(
        spot.lateralYards - man.position.lateralYards,
        spot.depthYards - man.position.depthYards,
      ),
    );
    if (commands.length > 0) {
      placed = applyPlayCommand(placed, {
        kind: "batch",
        label: "Place",
        commands,
      });
    }
  }
  return placed;
}

/**
 * Deleting a mixed selection composes the domain's dependent cleanup: routes
 * take their bound labels and Assignment actions, and what remains is removed
 * directly — one batch, one undo step. Eleven a side is the roster, so a man
 * is never deleted from the field (ADR 0052): deleting him clears what he was
 * given — every line drawn from his stance — and he stays where he stood.
 */
export function buildDeleteCommand(
  document: PlayDocument,
  selection: readonly FieldItemRef[],
): PlayCommand | undefined {
  const playerIds = new Set(
    selection.filter(({ kind }) => kind === "player").map(({ id }) => id),
  );
  const pathIds = [
    ...new Set([
      ...selection.filter(({ kind }) => kind === "path").map(({ id }) => id),
      ...document.paths
        .filter(({ playerId }) => playerIds.has(playerId))
        .map(({ id }) => id),
    ]),
  ];
  const labelIds = selection
    .filter(({ kind }) => kind === "label")
    .map(({ id }) => id);

  const commands: PrimitivePlayCommand[] = [];
  let working = document;
  const remainingPaths = pathIds.filter((id) =>
    working.paths.some((path) => path.id === id),
  );
  if (remainingPaths.length > 0) {
    const batch = deletePathsCommand(working, remainingPaths);
    commands.push(...batch.commands);
    working = applyPlayCommand(working, batch);
    // A drop taken out of the zone shell leaves ground its neighbours close
    // over, in the same step.
    const closing = diffPlayDocuments(
      working,
      settleZoneShell(document, working),
    );
    if (closing.commands.length > 0) {
      commands.push(...closing.commands);
      working = applyPlayCommand(working, closing);
    }
    // A motion taken off a man who keeps his routes: they go back to
    // starting where he is at the snap now (ADR 0080).
    const inMotion = new Set(
      document.paths
        .filter(
          ({ id, kind, playerId }) =>
            kind === "motion" &&
            remainingPaths.includes(id) &&
            !playerIds.has(playerId),
        )
        .map(({ playerId }) => playerId),
    );
    for (const playerId of inMotion) {
      const carried = carryRoutes(
        working,
        playerId,
        snapSpotOf(document, playerId),
        snapSpotOf(working, playerId),
      );
      if (carried.length === 0) continue;
      commands.push(...carried);
      working = applyPlayCommand(working, {
        kind: "batch",
        label: "Carry routes",
        commands: carried,
      });
    }
  }
  const remainingLabels = labelIds.filter((id) =>
    working.labels.some((label) => label.id === id),
  );
  if (remainingLabels.length > 0) {
    commands.push({ kind: "remove-labels", labelIds: remainingLabels });
  }
  if (commands.length === 0) return undefined;
  const men = selection.filter(({ kind }) => kind === "player").length;
  return {
    kind: "batch",
    label:
      men === selection.length
        ? plural(men, "Clear his lines", "Clear their lines")
        : selectionLabel("Delete", selection),
    commands,
  };
}

function formatYards(value: number): string {
  return `${Math.round(value * 10) / 10}`;
}

/**
 * Every point a move carries: the men picked, every line that travels with
 * them — picked itself or attached to a picked man, bubble included — and
 * the notes, where they are drawn, with their leader lines. It is what
 * `buildMoveCommand` translates, gathered so the whole of it can be held on
 * the field as one.
 */
function movingPoints(
  context: FieldInteractionContext,
  items: readonly FieldItemRef[],
): Coordinate[] {
  const ids = (kind: FieldItemRef["kind"]) =>
    new Set(items.filter((item) => item.kind === kind).map(({ id }) => id));
  const playerIds = ids("player");
  const pathIds = ids("path");
  const labelIds = ids("label");
  const points: Coordinate[] = [];
  for (const player of context.document.players) {
    if (playerIds.has(player.id)) points.push(player.position);
  }
  for (const path of context.document.paths) {
    if (!playerIds.has(path.playerId) && !pathIds.has(path.id)) continue;
    // A line aimed at the field is drawn again where it is aimed, not carried.
    if (playerIds.has(path.playerId) && aimedCallOf(context.document, path))
      continue;
    points.push(...pathExtentPoints(path));
  }
  for (const label of context.document.labels) {
    if (!labelIds.has(label.id)) continue;
    // A bound note is drawn where its route puts it, not at its own anchor.
    const drawn = context.scene.labels.find(({ id }) => id === label.id);
    points.push(drawn?.position ?? label.position);
    if (label.leader) points.push(label.leader.endpoint);
  }
  return points;
}

/**
 * Cuts a move back to what keeps everything it carries between the
 * sidelines and inside the drawn frame, and every man on his side of the
 * ball.
 */
function holdOnTheField(
  context: FieldInteractionContext,
  items: readonly FieldItemRef[],
  translation: Coordinate,
): Coordinate {
  const playerIds = new Set(
    items.filter(({ kind }) => kind === "player").map(({ id }) => id),
  );
  return holdOnSideOfBall(
    context.document.players.filter(({ id }) => playerIds.has(id)),
    clampTranslationToField(movingPoints(context, items), translation, context),
  );
}

/**
 * Two of the drawn men's 13-pixel radii, in the frame the field is drawn in:
 * nearer than this, one man's mark covers the other's.
 */
const OVERLAP_PIXELS = 26;

/** How far clear a pushed man lands, so rounding never sets him back on. */
const CLEARANCE_PIXELS = OVERLAP_PIXELS + 0.5;

/**
 * Nobody is dropped on a teammate: a move that would stand a moving man on a
 * man of his own unit who stays put is pushed to the nearest spot where every
 * mark is clear, so the Coach lets go and the man settles beside the one he
 * landed on. Men across the ball are left alone — a defender head-up on a
 * receiver is a press, not a mistake. The push keeps the man on the field and
 * on his side of the ball; where no clear spot is near, the move stands.
 */
function pushOffTeammates(
  context: FieldInteractionContext,
  items: readonly FieldItemRef[],
  translation: Coordinate,
): Coordinate {
  const movingIds = new Set(
    items.filter(({ kind }) => kind === "player").map(({ id }) => id),
  );
  if (movingIds.size === 0) return translation;
  const players = context.document.players;
  const moving = players.filter(({ id }) => movingIds.has(id));
  const defense = (man: Player) => man.unit === "defense";
  // In translation space every moving man and teammate who stays put is a
  // circle the move must end outside of: centred where the move would stand
  // the one on the other, in canvas pixels, where the marks are round.
  const toCanvas = (yards: Coordinate) => ({
    x: yards.lateralYards * LEGACY_FIELD_GEOMETRY.lateralPixelsPerYard,
    y: -yards.depthYards * LEGACY_FIELD_GEOMETRY.depthPixelsPerYard,
  });
  const toYards = (point: { x: number; y: number }) =>
    coordinate(
      legacyLateralSpanToYards(point.x),
      -legacyDepthSpanToYards(point.y),
    );
  const circles: { x: number; y: number }[] = [];
  for (const man of moving) {
    const from = toCanvas(man.position);
    for (const other of players) {
      if (movingIds.has(other.id) || defense(other) !== defense(man)) continue;
      const at = toCanvas(other.position);
      circles.push({ x: at.x - from.x, y: at.y - from.y });
    }
  }
  if (circles.length === 0) return translation;

  const wanted = toCanvas(translation);
  const clear = (point: { x: number; y: number }) =>
    circles.every(
      (circle) =>
        Math.hypot(point.x - circle.x, point.y - circle.y) >=
        OVERLAP_PIXELS - 1e-6,
    );
  if (clear(wanted)) return translation;

  const allowed = (point: { x: number; y: number }) => {
    if (!clear(point)) return false;
    const yards = toYards(point);
    const kept = holdOnTheField(context, items, yards);
    return (
      Math.abs(kept.lateralYards - yards.lateralYards) < 1e-6 &&
      Math.abs(kept.depthYards - yards.depthYards) < 1e-6
    );
  };

  // The nearest clear spot lies on the edge of a circle the drop is inside:
  // straight out from its centre, level with the drop (so a man laid on the
  // line stays on it), or where two circles cross when he is wedged between
  // two men.
  const candidates: { x: number; y: number }[] = [];
  const r = CLEARANCE_PIXELS;
  for (const circle of circles) {
    const dx = wanted.x - circle.x;
    const dy = wanted.y - circle.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 1e-9) {
      candidates.push({
        x: circle.x + (dx / distance) * r,
        y: circle.y + (dy / distance) * r,
      });
    }
    if (Math.abs(dy) < r) {
      const half = Math.sqrt(r * r - dy * dy);
      candidates.push({ x: circle.x - half, y: wanted.y });
      candidates.push({ x: circle.x + half, y: wanted.y });
    }
  }
  for (const [index, a] of circles.entries()) {
    for (const b of circles.slice(index + 1)) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 1e-9 || d >= 2 * r) continue;
      const along = d / 2;
      const across = Math.sqrt(r * r - along * along);
      const mx = a.x + (dx / d) * along;
      const my = a.y + (dy / d) * along;
      candidates.push({ x: mx - (dy / d) * across, y: my + (dx / d) * across });
      candidates.push({ x: mx + (dy / d) * across, y: my - (dx / d) * across });
    }
  }
  const distanceFromWanted = (point: { x: number; y: number }) =>
    Math.hypot(point.x - wanted.x, point.y - wanted.y);
  let best: { x: number; y: number } | undefined;
  for (const candidate of candidates) {
    if (!allowed(candidate)) continue;
    if (!best || distanceFromWanted(candidate) < distanceFromWanted(best)) {
      best = candidate;
    }
  }
  // Packed in too tight for any edge to be clear: walk out in rings.
  for (let ring = r; !best && ring <= 8 * r; ring += r / 4) {
    for (let step = 0; step < 48; step += 1) {
      const angle = (step / 48) * Math.PI * 2;
      const candidate = {
        x: wanted.x + Math.cos(angle) * ring,
        y: wanted.y + Math.sin(angle) * ring,
      };
      if (allowed(candidate)) {
        best = candidate;
        break;
      }
    }
  }
  return best ? toYards(best) : translation;
}

/**
 * Every rule a move obeys, and the one place a move is held: the field
 * first, then off any teammate the move would stand a man on.
 */
export function holdMove(
  context: FieldInteractionContext,
  items: readonly FieldItemRef[],
  requested: Coordinate,
): HeldTranslation {
  return pushOffTeammates(
    context,
    items,
    holdOnTheField(context, items, requested),
  ) as HeldTranslation;
}

export interface MovePreview {
  readonly translation: HeldTranslation;
  readonly guides: readonly AxisSnapGuide[];
  readonly readout?: FieldMoveReadout;
}

/** The names the line goes by, which an unlettered lineman is called by. */
const LINE_ROLES: ReadonlySet<string> = new Set(["LT", "LG", "C", "RG", "RT"]);

/** The spot on the line each unlettered lineman of the offense stands in. */
function lineSpots(players: readonly Player[]): Map<string, string> {
  const offense = players.filter(({ unit }) => unit !== "defense");
  const roles = assignRoles(offense);
  return new Map(
    offense.flatMap((player, index) => {
      const role = roles[index];
      return role && LINE_ROLES.has(role) ? [[player.id, role] as const] : [];
    }),
  );
}

/**
 * The men a dragged man can line up with, each called what the Coach calls
 * him: his letter, or for an unlettered lineman the spot he stands in, so a
 * guide says "Same depth as RG" rather than "Same depth as player".
 */
function snapReferences(
  players: readonly Player[],
  movingId: string,
): SnapReference[] {
  const spot = lineSpots(players);
  return players
    .filter(({ id }) => id !== movingId)
    .map(({ id, position, label }) => {
      const name = label.trim() || spot.get(id);
      return {
        id,
        kind: "player" as const,
        position,
        ...(name ? { label: name } : {}),
      };
    });
}

/**
 * The line a man of the offense is dragged to and from: level with the
 * snapper. A dragged snapper is not his own line — the next man over the
 * ball is — or the line would follow the pointer and never hold him.
 */
function offenseLineFor(
  players: readonly Player[],
  moving: Player,
): number | undefined {
  if (moving.unit === "defense") return undefined;
  return snapperOf(players.filter(({ id }) => id !== moving.id))?.position
    .depthYards;
}

/**
 * A lone Player snaps landmark-first (ADR 0035) and reports his depth the way
 * the original's readout did — a man of the offense also whether he is on
 * the line (ADR 0073). A group keeps its shape and moves raw, and so does a
 * man moved with snapping held off.
 */
export function movePreview(
  context: FieldInteractionContext,
  items: readonly FieldItemRef[],
  start: Coordinate,
  point: Coordinate,
  free = false,
): MovePreview {
  const raw = coordinate(
    point.lateralYards - start.lateralYards,
    point.depthYards - start.depthYards,
  );
  const only = items.length === 1 ? items[0] : undefined;
  const player =
    only?.kind === "player"
      ? context.document.players.find(({ id }) => id === only.id)
      : undefined;
  if (!player) {
    return { translation: holdMove(context, items, raw), guides: [] };
  }

  const lineDepth = offenseLineFor(context.document.players, player);
  const result = snapPosition({
    point: coordinate(
      player.position.lateralYards + raw.lateralYards,
      player.position.depthYards + raw.depthYards,
    ),
    fieldProfile: context.document.fieldProfile,
    references: snapReferences(context.document.players, player.id),
    ...(lineDepth === undefined ? {} : { line: { depthYards: lineDepth } }),
    screenScale: context.screenScale,
    settings: free ? { ...context.snap, enabled: false } : context.snap,
  });
  const snapped = coordinate(
    result.point.lateralYards - player.position.lateralYards,
    result.point.depthYards - player.position.depthYards,
  );
  // The field holds him after the landmarks have claimed him, so a landmark
  // past the sideline cannot pull him off it, nor one under a teammate stand
  // him there. A hold that moved him leaves the guides behind: they pointed
  // at where he is no longer going.
  const translation = holdMove(context, items, snapped);
  const stopped =
    translation.lateralYards !== snapped.lateralYards ||
    translation.depthYards !== snapped.depthYards;
  const landed = coordinate(
    player.position.lateralYards + translation.lateralYards,
    player.position.depthYards + translation.depthYards,
  );
  return {
    translation,
    guides: stopped ? [] : result.guides,
    readout: {
      position: landed,
      text:
        lineDepth === undefined
          ? `${formatYards(landed.depthYards)} yds`
          : `${formatYards(landed.depthYards)} yds · ${
              isOnTheLine(landed.depthYards, lineDepth)
                ? "on the line"
                : "off the line"
            }`,
    },
  };
}
/**
 * Retyping a label is one edit the Coach makes over several keystrokes, so
 * it carries a coalesce key and lands as a single undo entry until he moves
 * on (ADR 0012). Every other label change is its own entry.
 */
export function setLabelTextCommand(
  document: PlayDocument,
  labelId: string,
  text: string,
): PlayCommand | undefined {
  const label = document.labels.find(({ id }) => id === labelId);
  if (!label || label.text === text) return undefined;
  return { kind: "update-label", label: { ...label, text } };
}

export type PlayerAppearance = Partial<
  Pick<Player, "symbol" | "fill" | "color" | "label" | "sublabel">
>;

/**
 * How a man is drawn and what is written on him. One builder covers the
 * appearance and the two pieces of text because they are one update; only the
 * text is dispatched coalescing, so a click on a symbol is its own undo entry
 * while a typed letter joins the keystrokes around it (ADR 0012).
 */
export function setPlayerCommand(
  document: PlayDocument,
  playerId: string,
  appearance: PlayerAppearance,
): PlayCommand | undefined {
  const player = document.players.find(({ id }) => id === playerId);
  if (!player) return undefined;
  const next = { ...player, ...appearance };
  if (canonicalStringify(next) === canonicalStringify(player)) return undefined;
  return { kind: "update-player", player: next };
}

export type LabelAppearance = Partial<
  Pick<
    TextLabel,
    "color" | "size" | "box" | "boxColor" | "caps" | "mono" | "unit"
  >
>;

export function setLabelAppearanceCommand(
  document: PlayDocument,
  labelId: string,
  appearance: LabelAppearance,
): PlayCommand | undefined {
  const label = document.labels.find(({ id }) => id === labelId);
  if (!label) return undefined;
  const next = { ...label, ...appearance };
  // "Belongs to the offense" is the absence of a unit, so clearing it has to
  // drop the key rather than store a value the canonical form would keep.
  if (appearance.unit === "offense") delete next.unit;
  if (canonicalStringify(next) === canonicalStringify(label)) return undefined;
  return { kind: "update-label", label: next };
}

/**
 * Picking a meaning sets the whole look with it: a Landmark reads like every
 * other Landmark on every card the Coach prints.
 */
export function applyLabelRoleCommand(
  document: PlayDocument,
  labelId: string,
  role: LabelRole,
): PlayCommand | undefined {
  const label = document.labels.find(({ id }) => id === labelId);
  if (!label) return undefined;
  const preset = labelRolePresets[role];
  return {
    kind: "update-label",
    label: {
      ...label,
      role,
      color: preset.color,
      box: preset.box,
      boxColor: preset.boxColor,
      size: preset.size,
      mono: preset.mono,
      caps: preset.caps,
    },
  };
}
/** Every id a command brings into existence. */
export function insertedEntityIds(command: PlayCommand): readonly string[] {
  const fromPrimitive = (primitive: PrimitivePlayCommand): string[] => {
    if (primitive.kind === "insert-players") {
      return primitive.players.map(({ item }) => item.id);
    }
    if (primitive.kind === "insert-paths") {
      return primitive.paths.map(({ item }) => item.id);
    }
    if (primitive.kind === "insert-labels") {
      return primitive.labels.map(({ item }) => item.id);
    }
    return [];
  };
  return command.kind === "batch"
    ? command.commands.flatMap(fromPrimitive)
    : fromPrimitive(command);
}

/** The id of the new line a command draws off one man, if it draws him one. */
export function insertedLineOf(
  command: PlayCommand,
  playerId: string,
): string | undefined {
  const primitives = command.kind === "batch" ? command.commands : [command];
  return primitives
    .flatMap((primitive) =>
      primitive.kind === "insert-paths" ? primitive.paths : [],
    )
    .find(({ item }) => item.playerId === playerId)?.item.id;
}

/**
 * Which line of a route an edit is aimed at, and whether it was narrowed to
 * one segment of it. This is what segment selection is for: the original
 * styles the whole line unless the Coach has picked out a piece.
 */
export interface RouteEditScope {
  readonly branchIndex?: number;
  readonly segmentIndex?: number;
}

function lineOfPath(
  path: MovementPath,
  branchIndex?: number,
): readonly PathPoint[] {
  if (branchIndex === undefined) return path.points;
  return path.branches[branchIndex]?.points ?? path.points;
}

function replaceLine(
  path: MovementPath,
  branchIndex: number | undefined,
  points: PathPoint[],
): MovementPath {
  if (branchIndex === undefined) return { ...path, points };
  return {
    ...path,
    branches: path.branches.map((branch, index) =>
      index === branchIndex ? { ...branch, points } : branch,
    ),
  };
}

function styleOfLine(
  path: MovementPath,
  branchIndex?: number,
): MovementPath["style"] {
  if (branchIndex === undefined) return path.style;
  return path.branches[branchIndex]?.style ?? path.style;
}

function replaceLineStyle(
  path: MovementPath,
  branchIndex: number | undefined,
  style: MovementPath["style"],
): MovementPath {
  if (branchIndex === undefined) return { ...path, style };
  return {
    ...path,
    branches: path.branches.map((branch, index) =>
      index === branchIndex ? { ...branch, style } : branch,
    ),
  };
}

/**
 * Restyles a route. With a segment picked out it overrides just that piece,
 * the way the original let a Coach dot one leg of an otherwise solid route;
 * otherwise it restyles the whole line and clears the piecemeal overrides,
 * so the line goes back to reading as one thing. The last leg's ending is the
 * line's own, which is the one drawn there.
 */
export function setRouteStyleCommand(
  document: PlayDocument,
  pathId: string,
  scope: RouteEditScope,
  style: Partial<MovementPath["style"]>,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path) return undefined;
  const line = lineOfPath(path, scope.branchIndex);

  if (scope.segmentIndex !== undefined && line[scope.segmentIndex]) {
    const point = line[scope.segmentIndex]!;
    const endsLine =
      style.ending !== undefined && scope.segmentIndex === line.length - 1;
    const segmentStyle = {
      ...point.segmentStyle,
      ...(style.line === undefined ? {} : { line: style.line }),
      ...(style.ending === undefined ? {} : { ending: style.ending }),
    };
    if (endsLine) delete segmentStyle.ending;
    // Colour has no per-segment form in the contract, so a colour change is
    // always the whole line's — the original behaves the same way.
    if (style.color !== undefined) {
      const next = replaceLineStyle(path, scope.branchIndex, {
        ...styleOfLine(path, scope.branchIndex),
        color: style.color,
      });
      return canonicalStringify(next) === canonicalStringify(path)
        ? undefined
        : { kind: "update-path", path: next };
    }
    const points = [...line];
    const styled = { ...point, segmentStyle };
    if (Object.keys(segmentStyle).length === 0) {
      delete (styled as PathPoint).segmentStyle;
    }
    points[scope.segmentIndex] = styled;
    const pieced = replaceLine(path, scope.branchIndex, points);
    const next = endsLine
      ? replaceLineStyle(pieced, scope.branchIndex, {
          ...styleOfLine(path, scope.branchIndex),
          ending: style.ending!,
        })
      : pieced;
    return restyled(document, path, next);
  }

  const nextStyle = { ...styleOfLine(path, scope.branchIndex), ...style };
  // A whole-line restyle drops the per-segment overrides it supersedes.
  const points = line.map((point) => {
    if (point.segmentStyle === undefined) return point;
    const cleared = { ...point };
    delete cleared.segmentStyle;
    return cleared;
  });
  const next = replaceLineStyle(
    replaceLine(path, scope.branchIndex, points),
    scope.branchIndex,
    nextStyle,
  );
  return restyled(document, path, next);
}

/** The step from a line to the same line restyled, if it changed at all. */
function restyled(
  document: PlayDocument,
  path: MovementPath,
  next: MovementPath,
): PlayCommand | undefined {
  // A defender's zone line is man or a drop by how it ends (ADR 0060), so
  // the ending alone can make it the other one.
  if (isManLine(next) !== isManLine(path)) {
    return turnedInto(document, path, next);
  }
  return canonicalStringify(next) === canonicalStringify(path)
    ? undefined
    : { kind: "update-path", path: next };
}

/**
 * A line turned into another job — a drop into a blitz, a zone into a man
 * call, a route into the ball's flight — with everything that said which call
 * it was taken off it. Left on, a blitz would still be named and lit as the
 * Hook it was, pressing Hook would take it off, and the coverage would go on
 * counting him in his zone: it is his own call now (ADR 0075). The name the
 * old call wrote on the field goes too; the Coach's own words stay.
 */
function turnedInto(
  document: PlayDocument,
  path: MovementPath,
  next: MovementPath,
): PlayCommand {
  const own = { ...next };
  delete own.preset;
  delete own.concept;
  delete own.unitCall;
  delete own.fills;
  delete own.protection;
  delete own.coverageAdjustment;
  delete own.covers;
  const turn: PrimitivePlayCommand = { kind: "update-path", path: own };
  const renamed = renameForCall(document, path, undefined);
  return renamed
    ? { kind: "batch", label: "Edit route", commands: [turn, renamed] }
    : turn;
}

/**
 * Changing what a line is changes how it reads: the kind carries its own
 * look, and the piecemeal overrides go with the meaning they described. A
 * line only becomes what its man can do — a defender's drop never turns into
 * a route, a lineman's block into anything but a block, a receiver's route
 * into a blitz.
 */
export function setRouteKindCommand(
  document: PlayDocument,
  pathId: string,
  kind: MovementPath["kind"],
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path || path.kind === kind) return undefined;
  const owner = document.players.find(({ id }) => id === path.playerId);
  if (!owner || !canRunLine(owner, kind)) return undefined;
  const points = path.points.map((point) => {
    if (point.segmentStyle === undefined) return point;
    const cleared = { ...point };
    delete cleared.segmentStyle;
    return cleared;
  });
  return turnedInto(document, path, {
    ...path,
    kind,
    points,
    style: routeKindStyle(kind, path.style),
  });
}

/** Takes the bends out of the line the Coach is working on. */
export function straightenRouteCommand(
  document: PlayDocument,
  pathId: string,
  scope: RouteEditScope = {},
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path) return undefined;
  const line = lineOfPath(path, scope.branchIndex);
  if (!line.some(({ control }) => control !== undefined)) return undefined;
  const points = line.map((point) => {
    if (point.control === undefined) return point;
    // Dropped rather than cleared, so a straightened line hashes like one
    // that was never bent.
    const straight = { ...point };
    delete straight.control;
    return straight;
  });
  return {
    kind: "update-path",
    path: replaceLine(path, scope.branchIndex, points),
  };
}

// ---------------------------------------------------------------------------
// What a route is for
// ---------------------------------------------------------------------------

/**
 * The original's own limits on the Coaching fields, kept where the Coach
 * types rather than in the contract: they are what fits on a card, not what
 * the model can hold, and a Play read back from anywhere else must not fail
 * validation for running long.
 */
export const ROUTE_COACHING_LIMITS = Object.freeze({
  assignment: 18,
  conversion: 44,
  coachingNote: 90,
  readOrder: 99,
});

type RouteCoachingText = "conversion" | "coachingNote";

/**
 * Clearing one of these drops the key rather than storing an empty string,
 * so a route the Coach has emptied hashes like one he never wrote on.
 */
function setRouteField(
  document: PlayDocument,
  pathId: string,
  edit: (path: MovementPath) => MovementPath,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path) return undefined;
  const next = edit(path);
  if (canonicalStringify(next) === canonicalStringify(path)) return undefined;
  return { kind: "update-path", path: next };
}

export function setRouteCoachingTextCommand(
  document: PlayDocument,
  pathId: string,
  field: RouteCoachingText,
  value: string,
): PlayCommand | undefined {
  const trimmed = value.slice(0, ROUTE_COACHING_LIMITS[field]);
  return setRouteField(document, pathId, (path) => {
    const next = { ...path };
    if (trimmed.trim() === "") delete next[field];
    else next[field] = trimmed;
    return next;
  });
}

/**
 * Where this line falls in the progression. The original takes digits only
 * and two of them, so a read that reaches nothing is no read at all.
 */
export type RouteTimingField = "delay" | "speed" | "hold";

const TIMING_LIMITS = Object.freeze({
  delay: 8,
  speed: 3,
  hold: 8,
});

/**
 * Delay is beats after the snap, speed is a multiplier on the default pace,
 * hold is seconds he sits at the end. Unset values stay unset so a hitch
 * still picks up its default sit-down after a realignment.
 */
export function setRouteTimingCommand(
  document: PlayDocument,
  pathId: string,
  field: RouteTimingField,
  value: number | undefined,
): PlayCommand | undefined {
  return setRouteField(document, pathId, (path) => {
    const player = document.players.find(({ id }) => id === path.playerId);
    const resolved = resolvePathTiming(path, player);
    const nextTiming: NonNullable<MovementPath["timing"]> = {
      delayMs: resolved.delayMs,
      holdMs: resolved.holdMs,
      ...(resolved.speedMultiplier === 1
        ? {}
        : { speedMultiplier: resolved.speedMultiplier }),
    };
    if (field === "delay") {
      const beats = Math.max(0, Math.min(TIMING_LIMITS.delay, value ?? 0));
      nextTiming.delayMs = Math.round(beats * 400);
    } else if (field === "hold") {
      const seconds = Math.max(0, Math.min(TIMING_LIMITS.hold, value ?? 0));
      nextTiming.holdMs = Math.round(seconds * 1000);
    } else if (value === undefined || value <= 0) {
      delete nextTiming.speedMultiplier;
    } else {
      nextTiming.speedMultiplier = Math.max(
        0.1,
        Math.min(TIMING_LIMITS.speed, value),
      );
    }
    return { ...path, timing: nextTiming };
  });
}

export function setRouteReadCommand(
  document: PlayDocument,
  pathId: string,
  readOrder: number | undefined,
): PlayCommand | undefined {
  const clamped =
    readOrder === undefined || !Number.isInteger(readOrder) || readOrder < 1
      ? undefined
      : Math.min(readOrder, ROUTE_COACHING_LIMITS.readOrder);
  return setRouteField(document, pathId, (path) => {
    const next = { ...path };
    if (clamped === undefined) delete next.readOrder;
    else next.readOrder = clamped;
    return next;
  });
}

/**
 * What the man running this line is told to do. The wording belongs to him
 * rather than to the line (ADR 0011), and the movement action naming the
 * route is what says which of his lines it is about. An Assignment the Coach
 * attached to something else is never overwritten: a route with no wording
 * of its own gets a new one.
 */
export function setRouteAssignmentCommand(
  document: PlayDocument,
  pathId: string,
  text: string,
  createId: () => string,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path) return undefined;
  const trimmed = text.slice(0, ROUTE_COACHING_LIMITS.assignment);
  const existing = assignmentForPath(document, pathId);

  if (!existing) {
    if (trimmed.trim() === "") return undefined;
    return {
      kind: "insert-assignments",
      assignments: [
        {
          index: document.assignments.length,
          item: {
            id: createId(),
            playerId: path.playerId,
            text: trimmed,
            actions: [{ id: createId(), kind: "movement", pathId }],
          },
        },
      ],
    };
  }

  if (existing.text === trimmed) return undefined;
  // Emptying the words takes the Assignment with them, unless the Coach has
  // put structured actions on it beyond the one naming this route.
  if (trimmed.trim() === "" && existing.actions.length <= 1) {
    return { kind: "remove-assignments", assignmentIds: [existing.id] };
  }
  return {
    kind: "update-assignment",
    assignment: { ...existing, text: trimmed },
  };
}

// ---------------------------------------------------------------------------
// The other lines he could run
// ---------------------------------------------------------------------------

/**
 * The original's offsets for a new stem, each read on the axis it belongs to:
 * 34 canvas pixels across the field, 36 and 60 of depth, and 150 of depth for
 * the plain stem a man with nothing drawn on him gets.
 */
const ALTERNATE_OFFSET = Object.freeze({
  lateralYards: legacyLateralSpanToYards(34),
  depthYards: legacyDepthSpanToYards(36),
  tipYards: legacyDepthSpanToYards(60),
  plainStemYards: legacyDepthSpanToYards(150),
});

/**
 * Held inside the paint. The original also pinned a stem below the top of its
 * fixed canvas; production's frame follows the camera rather than a pixel
 * row, so depth is left to the drawn frame the way a dragged break is.
 */
function insideSidelines(
  document: PlayDocument,
  point: Coordinate,
): Coordinate {
  const half = document.fieldProfile.widthYards / 2;
  // Rounded before held, so a rounded value cannot cross back over the
  // sideline it was just kept inside.
  const rounded = coordinate(point.lateralYards, point.depthYards);
  return {
    lateralYards: Math.max(-half, Math.min(half, rounded.lateralYards)),
    depthYards: rounded.depthYards,
  };
}

/**
 * A second full line off the same stance: a different call the man could be
 * asked to run, drawn dotted so the base stem still reads first. It is shaped
 * like the last line he has, shifted away from the middle of the field and
 * pushed downfield — and it carries only that shape. The bends, the
 * per-segment styles and the endings of the line it came from are left
 * behind, because this is another call rather than a copy of that one. Only
 * a man who runs routes has one to add. The quarterback is given one call,
 * not a tree to choose from, so he has none either (ADR 0086).
 */
export function addAlternateRouteCommand(
  document: PlayDocument,
  playerId: string,
  createId: () => string,
): PlayCommand | undefined {
  const player = document.players.find(({ id }) => id === playerId);
  if (
    !player ||
    !canRunLine(player, "route") ||
    isQuarterback(document, player)
  ) {
    return undefined;
  }
  // Exactly where he is at the snap, not a rounding of it: the stem starts on
  // the man, or at the end of his motion when he goes in motion first.
  const stance = snapSpotOf(document, playerId);
  // Every line he already has after the snap, not just his routes: any of
  // them means the new one is an alternate to something, which is what makes
  // it dotted. His motion comes before the snap, so it is nothing to be an
  // alternate to.
  const base = document.paths
    .filter(({ playerId: on, kind }) => on === playerId && kind !== "motion")
    .at(-1);
  // Away from the middle of the field, so the new stem clears the old one on
  // the side he has room.
  const side = stance.lateralYards < 0 ? -1 : 1;

  const points: PathPoint[] = base
    ? base.points.map((point, index) =>
        index === 0
          ? stance
          : insideSidelines(document, {
              lateralYards:
                point.lateralYards + side * ALTERNATE_OFFSET.lateralYards,
              depthYards: point.depthYards + ALTERNATE_OFFSET.depthYards,
            }),
      )
    : [
        stance,
        coordinate(
          stance.lateralYards,
          stance.depthYards + ALTERNATE_OFFSET.plainStemYards,
        ),
      ];
  if (base) {
    // The tip runs on past where the base one finished. Held again rather
    // than merely rounded: rounding a value that was just kept inside the
    // sideline can put it back over.
    const tip = points.at(-1)!;
    points[points.length - 1] = insideSidelines(document, {
      lateralYards: tip.lateralYards,
      depthYards: tip.depthYards + ALTERNATE_OFFSET.tipYards,
    });
  }

  const style = routeKindStyle("route", {
    line: "solid",
    ending: "arrow",
    color: "ink",
  });
  return {
    kind: "batch",
    label: "Add alternate route",
    commands: [
      {
        kind: "insert-paths",
        paths: [
          {
            index: document.paths.length,
            item: {
              id: createId(),
              kind: "route",
              playerId,
              points,
              branches: [],
              style: { ...style, ...(base ? { line: "dotted" as const } : {}) },
              ...(base ? { variant: "alternate" as const } : {}),
            },
          },
        ],
      },
    ],
  };
}

/**
 * The original's fork: a little over a quarter turn off the leg the break
 * runs along, and never shorter than 70 canvas pixels. It is never longer
 * than 100 either: a choice is a read at the break, a few yards, and taking
 * the full length of a long leg made it a second route.
 */
const CHOICE_TURN_RADIANS = Math.PI / 2.6;
const CHOICE_MIN_LENGTH_PX = 70;
const CHOICE_MAX_LENGTH_PX = 100;
/** A break reads three ways at most; a fourth is a different route. */
export const MAX_ROUTE_CHOICES_PER_BREAK = 3;
/** Two lines leaving a break closer than this look like one. */
const CHOICE_CLEARANCE_RADIANS = Math.PI / 6;

/** Which break a choice forks at: the one picked, or the end of the line. */
export function routeChoiceBreak(
  path: Pick<MovementPath, "points">,
  fromIndex?: number,
): number {
  const last = path.points.length - 1;
  return Math.max(0, Math.min(last, fromIndex ?? last));
}

/** How many choices already fork at that break. */
export function routeChoicesAt(
  path: Pick<MovementPath, "points" | "branches">,
  fromIndex?: number,
): number {
  const from = routeChoiceBreak(path, fromIndex);
  return path.branches.filter((branch) => branch.fromIndex === from).length;
}

export function canAddRouteChoice(
  path: Pick<MovementPath, "points" | "branches">,
  fromIndex?: number,
): boolean {
  return (
    path.points.length >= 2 &&
    routeChoicesAt(path, fromIndex) < MAX_ROUTE_CHOICES_PER_BREAK
  );
}

function angularGap(a: number, b: number): number {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}

/**
 * A choice forks the same stem at the break the Coach picked: one release,
 * then he reads. Where it points is worked out in the original's own canvas,
 * because that is the frame the turn was measured in — an angle taken in
 * yards would come out somewhere else entirely, the field being 1.525 times
 * denser across than it is deep.
 *
 * One divergence, made deliberately: forking at the end of a line, the
 * original turns off a leg of no length and so sends every such fork the same
 * way whatever the route was doing. Here the leg that reaches the break
 * stands in for the one that would leave it, so a fork off the end continues
 * the line it grew from.
 *
 * Every choice at a break reads a different way: the first turns one side,
 * the second the other, the third runs straight on — always skipping a way
 * the route itself or an earlier choice already goes. A break takes three.
 * Whichever ways those are, the ones heading upfield are tried first.
 *
 * Its tip is held on the drawn frame, as any dragged break is, so a choice
 * off a break near the top or bottom of the page cannot run off it.
 */
export function addRouteChoiceCommand(
  document: PlayDocument,
  pathId: string,
  fromIndex?: number,
  depthWindow?: FieldInteractionContext["depthWindow"],
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path || !canAddRouteChoice(path, fromIndex)) return undefined;
  // A drop, a boot or a handoff is his whole call: the quarterback does not
  // run a stem and read off it, so his lines do not fork (ADR 0086).
  const owner = document.players.find(({ id }) => id === path.playerId);
  if (owner && isQuarterback(document, owner)) return undefined;
  const last = path.points.length - 1;
  const from = routeChoiceBreak(path, fromIndex);
  const anchor = yardsToLegacyCanvas(path.points[from]!);
  const leg = yardsToLegacyCanvas(
    path.points[from + 1] ?? path.points[from - 1]!,
  );
  // Reaching the break rather than leaving it, the leg runs the other way.
  const reversed = from === last;
  const dx = (leg.x - anchor.x) * (reversed ? -1 : 1);
  const dy = (leg.y - anchor.y) * (reversed ? -1 : 1);
  const base = Math.atan2(dy, dx);
  const length = Math.min(
    CHOICE_MAX_LENGTH_PX,
    Math.max(CHOICE_MIN_LENGTH_PX, Math.hypot(dx, dy)),
  );

  // Every way already leaving the break: the route in and out of it, and
  // each choice already forking there.
  const directionTo = (point: Coordinate) => {
    const to = yardsToLegacyCanvas(point);
    return to.x === anchor.x && to.y === anchor.y
      ? undefined
      : Math.atan2(to.y - anchor.y, to.x - anchor.x);
  };
  const taken = [
    path.points[from - 1],
    path.points[from + 1],
    ...path.branches
      .filter((branch) => branch.fromIndex === from)
      .map((branch) => branch.points[0]),
  ].flatMap((point) => {
    const direction = point ? directionTo(point) : undefined;
    return direction === undefined ? [] : [direction];
  });
  // Measured on where the tip actually lands: one held inside a sideline or
  // the frame can swing round onto a way that is already taken, or be cut
  // down to a stub.
  const tipAt = (angle: number) =>
    clampToField(
      legacyCanvasToYards({
        x: anchor.x + Math.cos(angle) * length,
        y: anchor.y + Math.sin(angle) * length,
      }),
      { document, ...(depthWindow ? { depthWindow } : {}) },
    );
  const reach = (tip: Coordinate) => {
    const to = yardsToLegacyCanvas(tip);
    return Math.hypot(to.x - anchor.x, to.y - anchor.y);
  };
  const clearance = (tip: Coordinate) => {
    const direction = directionTo(tip);
    if (direction === undefined) return 0;
    return Math.min(
      Math.PI,
      ...taken.map((other) => angularGap(direction, other)),
    );
  };
  // A choice heads upfield unless nothing upfield is free: the ways that
  // climb go first, each side keeping the order above, so a route that
  // turns back toward the line — a hitch, a comeback — forks away from it.
  const ways = [
    base + CHOICE_TURN_RADIANS,
    base - CHOICE_TURN_RADIANS,
    base,
    base + Math.PI - CHOICE_TURN_RADIANS,
    base - Math.PI + CHOICE_TURN_RADIANS,
  ].map(tipAt);
  const upfield = (tip: Coordinate) =>
    tip.depthYards > path.points[from]!.depthYards;
  const tips = [
    ...ways.filter(upfield),
    ...ways.filter((tip) => !upfield(tip)),
  ];
  const tip =
    tips.find(
      (candidate) =>
        clearance(candidate) >= CHOICE_CLEARANCE_RADIANS &&
        reach(candidate) >= CHOICE_MIN_LENGTH_PX / 2,
    ) ??
    tips.reduce((best, candidate) =>
      clearance(candidate) > clearance(best) ? candidate : best,
    );

  const branch: PathBranch = {
    fromIndex: from,
    points: [tip],
    style: { line: "dashed", ending: "arrow", color: "ink" },
  };
  return {
    kind: "batch",
    label: "Add choice",
    commands: [
      {
        kind: "update-path",
        path: { ...path, branches: [...path.branches, branch] },
      },
    ],
  };
}

export function removeRouteChoiceCommand(
  document: PlayDocument,
  pathId: string,
  branchIndex: number,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path || !path.branches[branchIndex]) return undefined;
  return {
    kind: "batch",
    label: "Remove choice",
    commands: [
      {
        kind: "update-path",
        path: {
          ...path,
          branches: path.branches.filter((_, index) => index !== branchIndex),
        },
      },
    ],
  };
}

/**
 * Takes one break off a route, the way Backspace does on a picked node. The
 * legs either side of it join into one straight leg, and a choice that forked
 * from it forks from the break before instead. The main line's start stays —
 * it is where the man begins — and so does the last leg of a line, so a
 * break is never what takes the whole route away; that is the route's own
 * Delete. A branch down to its one break gives up the choice instead.
 */
export function removeRouteBreakCommand(
  document: PlayDocument,
  pathId: string,
  pointIndex: number,
  branchIndex?: number,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path) return undefined;
  if (branchIndex !== undefined) {
    const branch = path.branches[branchIndex];
    if (!branch || !branch.points[pointIndex]) return undefined;
    if (branch.points.length === 1) {
      return removeRouteChoiceCommand(document, pathId, branchIndex);
    }
  } else if (pointIndex < 1 || pointIndex >= path.points.length) {
    return undefined;
  } else if (path.points.length <= 2) {
    return undefined;
  }
  const line = lineOfPath(path, branchIndex);
  const points = line.filter((_, index) => index !== pointIndex);
  const joined = points[pointIndex];
  if (joined?.control !== undefined) {
    // The bend belonged to the leg that ran into the removed break; the
    // joined leg starts straight rather than keeping a curve drawn for
    // somewhere else.
    const straight = { ...joined };
    delete straight.control;
    points[pointIndex] = straight;
  }
  const edited = replaceLine(path, branchIndex, points);
  return {
    kind: "batch",
    label: "Remove route break",
    commands: [
      {
        kind: "update-path",
        path:
          branchIndex === undefined
            ? {
                ...edited,
                branches: edited.branches.map((branch) =>
                  branch.fromIndex >= pointIndex
                    ? { ...branch, fromIndex: branch.fromIndex - 1 }
                    : branch,
                ),
              }
            : edited,
      },
    ],
  };
}

/**
 * Whether a man can hesitate at this break (ADR 0113): one in the middle of a
 * route or of a choice, so there is somewhere to go on to.
 */
export function canHezzyAt(
  path: Pick<MovementPath, "kind" | "points" | "branches">,
  pointIndex: number,
  branchIndex?: number,
): boolean {
  if (path.kind !== "route") return false;
  const line =
    branchIndex === undefined
      ? path.points
      : path.branches[branchIndex]?.points;
  // A choice's own breaks start after the one it forks from.
  const first = branchIndex === undefined ? 1 : 0;
  return (
    line !== undefined && pointIndex >= first && pointIndex < line.length - 1
  );
}

/** Puts a hezzy on a break, or takes off the one it has. */
export function toggleHezzyCommand(
  document: PlayDocument,
  pathId: string,
  pointIndex: number,
  branchIndex?: number,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path || !canHezzyAt(path, pointIndex, branchIndex)) return undefined;
  const line = lineOfPath(path, branchIndex);
  const had = line[pointIndex]!.hezzy === true;
  const points = line.map((point, index) => {
    if (index !== pointIndex) return point;
    // Dropped rather than cleared, so a route without one hashes as it did.
    const plain = { ...point };
    delete plain.hezzy;
    return had ? plain : { ...plain, hezzy: true };
  });
  return {
    kind: "batch",
    label: had ? "Remove hezzy" : "Add hezzy",
    commands: [
      { kind: "update-path", path: replaceLine(path, branchIndex, points) },
    ],
  };
}

/**
 * Reflects a point, and whatever bend it carries, about a line running
 * downfield. Nothing is rounded on the way through, the way the domain's own
 * mirror leaves the arithmetic exact: turning a line twice has to give back
 * the line, not a rounding of it.
 */
function reflectPoint(point: PathPoint, axisLateralYards: number): PathPoint {
  const across = (value: number) => 2 * axisLateralYards - value;
  return {
    ...point,
    lateralYards: across(point.lateralYards),
    ...(point.control === undefined
      ? {}
      : {
          control: {
            lateralYards: across(point.control.lateralYards),
            depthYards: point.control.depthYards,
          },
        }),
  };
}

function reflectPath(
  path: MovementPath,
  axisLateralYards: number,
): MovementPath {
  return {
    ...path,
    points: path.points.map((point) => reflectPoint(point, axisLateralYards)),
    branches: path.branches.map((branch) => ({
      ...branch,
      points: branch.points.map((point) =>
        reflectPoint(point, axisLateralYards),
      ),
    })),
    ...sidedCall(path),
  };
}

/** A call that names its side is the other side's call once turned over. */
const sidedCall = (path: MovementPath): Pick<MovementPath, "preset"> =>
  path.preset === undefined ? {} : { preset: mirroredCallKey(path.preset) };

/**
 * Turns one line the other way without redrawing it. The axis is where the
 * line starts rather than where the man stands, which is the original's own
 * choice and the one that leaves an unattached-looking line hinged on itself.
 */
export function flipRouteCommand(
  document: PlayDocument,
  pathId: string,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path || path.points.length === 0) return undefined;
  const next = reflectPath(path, path.points[0]!.lateralYards);
  if (canonicalStringify(next) === canonicalStringify(path)) return undefined;
  return {
    kind: "batch",
    label: "Flip route",
    commands: [
      { kind: "update-path", path: next },
      ...renamedForTurn(document, [path]),
    ],
  };
}

/** A turned-over call's own name goes over with it (ADR 0073). */
const renamedForTurn = (
  document: PlayDocument,
  paths: readonly MovementPath[],
): PrimitivePlayCommand[] =>
  turnedOverCallAssignments(document, paths).map((assignment) => ({
    kind: "update-assignment",
    assignment,
  }));

/** Turns every line a man has about his own stance, in one entry. */
export function flipPlayerLinesCommand(
  document: PlayDocument,
  playerId: string,
): PlayCommand | undefined {
  const player = document.players.find(({ id }) => id === playerId);
  if (!player) return undefined;
  const turned = document.paths
    .filter(({ playerId: on }) => on === playerId)
    .map((path) => ({
      path,
      next: reflectPath(path, player.position.lateralYards),
    }))
    .filter(
      ({ next, path }) => canonicalStringify(next) !== canonicalStringify(path),
    );
  if (turned.length === 0) return undefined;
  return {
    kind: "batch",
    label: "Flip his lines",
    commands: [
      ...turned.map(({ next }): PrimitivePlayCommand => ({
        kind: "update-path",
        path: next,
      })),
      ...renamedForTurn(
        document,
        turned.map(({ path }) => path),
      ),
    ],
  };
}

// ---------------------------------------------------------------------------
// Which of them draws on top
// ---------------------------------------------------------------------------

/**
 * One step through the layer. The original swaps neighbours and skips a
 * neighbour that is also picked, so a group of lines keeps its own order as it
 * travels; moving forward walks the list from the back, so two picked lines
 * cannot leapfrog one another on the way.
 */
function reorderLayer<Item extends { readonly id: string }>(
  items: readonly Item[],
  chosen: ReadonlySet<string>,
  direction: 1 | -1,
): Item[] {
  const next = [...items];
  const indices = next.flatMap((item, index) =>
    chosen.has(item.id) ? [index] : [],
  );
  for (const index of direction > 0 ? [...indices].reverse() : indices) {
    const neighbour = index + direction;
    if (neighbour < 0 || neighbour >= next.length) continue;
    if (chosen.has(next[neighbour]!.id)) continue;
    [next[index], next[neighbour]] = [next[neighbour]!, next[index]!];
  }
  return next;
}

/**
 * Brings what the Coach picked forward, or sends it back. Players are not in
 * this: they draw above every line whatever order they are stored in, which is
 * why the original reorders only routes and text.
 */
export function reorderSelectionCommand(
  document: PlayDocument,
  selection: readonly FieldItemRef[],
  direction: 1 | -1,
): PlayCommand | undefined {
  const pathIds = new Set(
    selection.filter(({ kind }) => kind === "path").map(({ id }) => id),
  );
  const labelIds = new Set(
    selection.filter(({ kind }) => kind === "label").map(({ id }) => id),
  );
  const paths =
    pathIds.size > 0
      ? reorderLayer(document.paths, pathIds, direction)
      : document.paths;
  const labels =
    labelIds.size > 0
      ? reorderLayer(document.labels, labelIds, direction)
      : document.labels;
  const order = (items: readonly { readonly id: string }[]) =>
    items.map(({ id }) => id).join(" ");
  if (
    order(paths) === order(document.paths) &&
    order(labels) === order(document.labels)
  ) {
    return undefined;
  }
  // The domain already has an answer for a layer whose order changed: replace
  // it wholesale rather than guess at a move script. Expressing the reorder as
  // an ordinary difference reuses that answer instead of inventing a second.
  return diffPlayDocuments(
    document,
    { ...document, paths, labels },
    direction > 0 ? "Bring forward" : "Send backward",
  );
}

// ---------------------------------------------------------------------------
// Formations
// ---------------------------------------------------------------------------

/**
 * Putting the men in a set. The domain works out who goes where and carries
 * what belongs to each man; expressing the result as an ordinary difference
 * makes it one hash-guarded transaction and one undo entry, whatever it
 * touched — men moved, routes carried, notes taken along, men added.
 */
export function applyFormationCommand(
  document: PlayDocument,
  formation: Formation,
  createId: (prefix: string) => string,
): { readonly command?: PlayCommand; readonly result: RealignmentResult } {
  const result = applyFormation(document, formation, createId);
  const command = diffPlayDocuments(
    document,
    result.play,
    `Applied ${formation.name}`,
  );
  return {
    result,
    ...(command.commands.length > 0 ? { command } : {}),
  };
}

/**
 * Putting a call on the field. As with a set, the domain works out what goes
 * and what arrives, and expressing the result as an ordinary difference makes
 * the whole call — the men, their drops, their blitzes — one transaction and
 * one press of undo.
 */
export function applyDefensiveCallCommand(
  document: PlayDocument,
  call: DefensiveCall,
  createId: (prefix: string) => string,
  options?: { readonly withAssignments?: boolean },
): {
  readonly command?: PlayCommand;
  readonly result: DefensiveCallResult;
} {
  const result = applyDefensiveCall(document, call, createId, options);
  const command = diffPlayDocuments(
    document,
    result.play,
    `Applied ${call.formation.name}`,
  );
  return {
    result,
    ...(command.commands.length > 0 ? { command } : {}),
  };
}

/**
 * Putting one side of the ball back in the set or call the Coach chose, or in
 * the base alignment. The domain works out who goes where and carries each
 * man's lines with him; as with applying a set, the result is expressed as an
 * ordinary difference, so the whole reset is one transaction and one press of
 * undo. Nothing to go back to, or everyone already there, is no command.
 */
export function resetAlignmentCommand(
  document: PlayDocument,
  side: PlayerSideOfBall,
  target: AlignmentResetTarget,
  catalogue: readonly Formation[] = stockFormations,
  calls?: readonly DefensiveCall[],
): { readonly command?: PlayCommand; readonly result?: AlignmentReset } {
  const result = resetAlignment(document, side, target, catalogue, calls);
  if (!result) return {};
  const command = diffPlayDocuments(
    document,
    result.play,
    `Reset ${side} to ${result.alignment.name}`,
  );
  return {
    result,
    ...(command.commands.length > 0 ? { command } : {}),
  };
}

// ---------------------------------------------------------------------------
// The route tree, and the concepts drawn out of it
// ---------------------------------------------------------------------------

/** Held inside the paint, the way a drawn or realigned line is. */
function insidePoints(
  document: PlayDocument,
  points: readonly PathPoint[],
): PathPoint[] {
  return points.map((point) => ({
    ...point,
    ...insideSidelines(document, point),
    ...(point.control
      ? { control: insideSidelines(document, point.control) }
      : {}),
  }));
}

/**
 * Reshaping a line to a call off the route tree. Replacing redraws it from the
 * man's own stance, so the same call lands correctly on a variation that lines
 * him up somewhere else; continuing turns the end of what he has into a real
 * break and runs the shape on from there, which is no longer any one call and
 * so stops being named as one.
 */
export function applyRoutePresetCommand(
  document: PlayDocument,
  pathId: string,
  presetKey: string,
  mode: "replace" | "continue" = "replace",
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path) return undefined;
  const player = document.players.find(({ id }) => id === path.playerId);
  // A call off the route tree is a route, so only a man who runs one takes it.
  if (!player || !canRunLine(player, "route")) return undefined;

  const continuing = mode === "continue" && path.points.length > 1;
  // A route is run from where he is at the snap: the end of his motion, if
  // he has one, and his stance if not (issue #164).
  const snapSpot = snapSpotOf(document, player.id);
  const anchor = continuing ? path.points.at(-1)! : snapSpot;
  const shape = routeCallPoints(document, player.id, presetKey, anchor);
  if (!shape) return undefined;
  // The anchor is left exactly as it is: a man already stands inside the
  // paint, and a break he already has was held there when it was made, so
  // rounding either would only move the line off what it starts on.
  const drawn = [anchor, ...insidePoints(document, shape.slice(1))];

  const next: MovementPath = continuing
    ? {
        ...path,
        points: [...path.points, ...drawn.slice(1)],
        // No longer one call off the tree, so no longer named as one.
        preset: undefined,
      }
    : {
        ...path,
        points: drawn,
        preset: presetKey,
        // Drawn with the arrow the tree shows, and a new route gets: the
        // ending was the old line's, and a Go over a landmark kept its square.
        ...(path.kind === "route"
          ? { style: { ...path.style, ending: "arrow" as const } }
          : {}),
        // A fork hangs off a break, and there may be fewer breaks than before.
        branches: path.branches.map((branch) => ({
          ...branch,
          fromIndex: Math.min(branch.fromIndex, drawn.length - 1),
        })),
      };
  if (next.preset === undefined) delete (next as { preset?: string }).preset;

  if (canonicalStringify(next) === canonicalStringify(path)) return undefined;
  const reshape: PrimitivePlayCommand = { kind: "update-path", path: next };
  const renamed = renameForCall(document, path, next.preset);
  return renamed
    ? { kind: "batch", label: "Edit route", commands: [reshape, renamed] }
    : reshape;
}

/**
 * The name a call gave a route: the call off the tree it was drawn as, or
 * the job a concept put on it. Anything else is the Coach's own wording.
 */
function isCallName(path: MovementPath, text: string): boolean {
  const said = text.trim().toUpperCase();
  if (said === "") return false;
  const preset = routeCallName(path.preset);
  if (preset && preset.toUpperCase() === said) return true;
  const concept = stockConcepts.find(({ key }) => key === path.concept);
  return concept?.assignments.includes(said) ?? false;
}

/**
 * The words a quick route leaves standing on a line: the Coach's own, which
 * a call never overwrites. Nothing when the line has no name or when its
 * name is only the call it was drawn as.
 */
export function keptRouteName(
  document: PlayDocument,
  pathId: string,
): string | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  const text = assignmentForPath(document, pathId)?.text.trim();
  if (!path || !text || isCallName(path, text)) return undefined;
  return text;
}

/**
 * A route reshaped to a new call is named for it (issue #160): a name the
 * last call gave it would otherwise say DIG over a curl. A line continued
 * past its call is no longer any one call, so it loses the name. The
 * Coach's own words stay whichever it is.
 */
function renameForCall(
  document: PlayDocument,
  path: MovementPath,
  presetKey: string | undefined,
): PrimitivePlayCommand | undefined {
  const existing = assignmentForPath(document, path.id);
  if (!existing || !isCallName(path, existing.text)) return undefined;
  const name = routeCallName(presetKey);
  if (name !== undefined) {
    const text = name.toUpperCase();
    return existing.text === text
      ? undefined
      : { kind: "update-assignment", assignment: { ...existing, text } };
  }
  return existing.actions.length <= 1
    ? { kind: "remove-assignments", assignmentIds: [existing.id] }
    : { kind: "update-assignment", assignment: { ...existing, text: "" } };
}

/**
 * The stem a call put on the man himself lands on: the first route he has, in
 * the order he drew them, which is the one the Player panel names his base
 * stem. The rest are alternates — other calls he could be asked to run — so a
 * quick call reshapes what he is actually running rather than the last thing
 * added to him.
 */
export function baseRouteOf(
  document: PlayDocument,
  playerId: string,
): MovementPath | undefined {
  return document.paths.find(
    (path) => path.playerId === playerId && path.kind === "route",
  );
}

/**
 * A call off the tree put on the man rather than on a line he already has.
 * He is what the Coach picked out when he asks for one, so asking gives him
 * that route: his base stem is reshaped where he has one, and where he has
 * none the shape is drawn from his stance. That second case is the whole
 * point of it — without it a man with nothing yet has to be given an
 * alternate first and then redrawn, which is not what the Coach asked for.
 */
export function applyPlayerRoutePresetCommand(
  document: PlayDocument,
  playerId: string,
  presetKey: string,
  createId: () => string,
): PlayCommand | undefined {
  const player = document.players.find(({ id }) => id === playerId);
  if (!player || !canRunLine(player, "route")) return undefined;

  const base = baseRouteOf(document, playerId);
  if (base) return applyRoutePresetCommand(document, base.id, presetKey);

  const snapSpot = snapSpotOf(document, playerId);
  const shape = routeCallPoints(document, playerId, presetKey, snapSpot);
  if (!shape) return undefined;
  const name = routeCallName(presetKey) ?? presetKey;

  return {
    kind: "batch",
    label: `Applied ${name}`,
    commands: [
      {
        kind: "insert-paths",
        paths: [
          {
            index: document.paths.length,
            item: {
              id: createId(),
              kind: "route",
              playerId,
              // Where he sets out from is left exactly as it is — a man
              // already stands inside the paint, and so does the end of his
              // motion — and the rest is held there.
              points: [snapSpot, ...insidePoints(document, shape.slice(1))],
              branches: [],
              style: routeKindStyle("route", {
                line: "solid",
                ending: "arrow",
                color: "ink",
              }),
              preset: presetKey,
            },
          },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Pre-snap motion, by type
// ---------------------------------------------------------------------------

/** How near a route's first break is to a spot to have set out from it. */
const SET_OUT_YARDS = 0.05;

/**
 * What he runs after the snap starts where he is at the snap (issue #164),
 * so when his motion is given, retyped or taken off, the routes that set out
 * from where it used to leave him are carried to where it leaves him now —
 * the whole shape, bends and forks with it, held inside the paint. A route
 * that never started there was drawn that way on purpose, and stays.
 */
function carryRoutes(
  document: PlayDocument,
  playerId: string,
  from: Coordinate,
  to: Coordinate,
): PrimitivePlayCommand[] {
  const translation = {
    lateralYards: to.lateralYards - from.lateralYards,
    depthYards: to.depthYards - from.depthYards,
  };
  if (
    Math.abs(translation.lateralYards) < SET_OUT_YARDS &&
    Math.abs(translation.depthYards) < SET_OUT_YARDS
  ) {
    return [];
  }
  return document.paths.flatMap((path): PrimitivePlayCommand[] => {
    const start = path.points[0];
    if (
      path.playerId !== playerId ||
      path.kind !== "route" ||
      !start ||
      Math.abs(start.lateralYards - from.lateralYards) > SET_OUT_YARDS ||
      Math.abs(start.depthYards - from.depthYards) > SET_OUT_YARDS
    ) {
      return [];
    }
    const moved = translatePath(path, translation);
    return [
      {
        kind: "update-path",
        path: {
          ...moved,
          // Where he sets out from is exactly where the motion leaves him.
          points: [
            {
              ...moved.points[0]!,
              lateralYards: to.lateralYards,
              depthYards: to.depthYards,
            },
            ...insidePoints(document, moved.points.slice(1)),
          ],
          branches: moved.branches.map((branch) => ({
            ...branch,
            points: insidePoints(document, branch.points),
          })),
        },
      },
    ];
  });
}

/** The motion his snap spot is read off: the last one he has. */
export function motionOf(
  document: PlayDocument,
  playerId: string,
): MovementPath | undefined {
  return document.paths
    .filter(
      (path) =>
        path.playerId === playerId &&
        path.kind === "motion" &&
        path.points.length > 1,
    )
    .at(-1);
}

/**
 * A motion type given to the man (ADR 0080): jet, orbit, across, return or
 * shift, drawn from his stance. A man has one motion, so asking again
 * redraws the one he has as the new type rather than adding a second, and
 * the type says whether he is still moving at the snap until the Coach says
 * otherwise. The routes he runs from where the motion left him follow it.
 */
export function applyMotionCallCommand(
  document: PlayDocument,
  playerId: string,
  key: string,
  createId: () => string,
): PlayCommand | undefined {
  const call = motionCallByKey(key);
  const shape = call ? motionCallPoints(document, playerId, key) : undefined;
  if (!call || !shape) return undefined;
  // His stance is left exactly as it is; the breaks are held in the paint.
  const points = [shape[0]!, ...insidePoints(document, shape.slice(1))];
  const existing = motionOf(document, playerId);
  const drawn: MovementPath = {
    ...(existing ?? { id: createId(), kind: "motion", playerId }),
    points,
    branches: [],
    style: routeKindStyle(
      "motion",
      existing?.style ?? { line: "solid", ending: "arrow", color: "ink" },
    ),
    preset: call.key,
  };
  if (call.atSnap === "moving") drawn.atSnap = "moving";
  else delete drawn.atSnap;

  const end = points.at(-1)!;
  const carried = carryRoutes(
    document,
    playerId,
    snapSpotOf(document, playerId),
    { lateralYards: end.lateralYards, depthYards: end.depthYards },
  );
  if (
    existing &&
    carried.length === 0 &&
    canonicalStringify(drawn) === canonicalStringify(existing)
  ) {
    return undefined;
  }
  return {
    kind: "batch",
    label: `Applied ${call.said.toLowerCase()}`,
    commands: [
      existing
        ? { kind: "update-path", path: drawn }
        : {
            kind: "insert-paths",
            paths: [{ index: document.paths.length, item: drawn }],
          },
      ...carried,
    ],
  };
}

/**
 * Whether a man in motion is still moving when the ball is snapped, or set.
 * Set is how a motion plays with nothing chosen, so choosing it drops the
 * key rather than storing it, and a motion set by choice hashes like one
 * the Coach never touched.
 */
export function setMotionAtSnapCommand(
  document: PlayDocument,
  pathId: string,
  atSnap: MotionAtSnap,
): PlayCommand | undefined {
  return setRouteField(document, pathId, (path) => {
    if (path.kind !== "motion") return path;
    const next = { ...path };
    if (atSnap === "moving") next.atSnap = "moving";
    else delete next.atSnap;
    return next;
  });
}

/**
 * Who a concept is about, and what each of them is given. A defender is on
 * the other side of it. A lineman has a job in a run concept and none in a
 * pass concept (ADR 0114), and being a lineman is read off where a man stands
 * rather than off the position he was given, which is what keeps an extra
 * tackle out of a distribution even though a sixth man on the line reads as a
 * slot. The concept reads the rest by alignment — #1, #2 and #3 from the
 * sideline, strong side and weak, backs — and gives the quarterback nothing
 * (issue #162). A man in motion who takes the ball has a job for each.
 */
export function conceptTargets(
  document: PlayDocument,
  concept: ConceptDefinition,
): readonly { readonly player: Player; readonly job: ConceptJob }[] {
  const offense = document.players.filter(
    (player) => player.unit !== "defense",
  );
  const byId = new Map(offense.map((player) => [player.id, player]));
  return concept.jobsFor(offense, ballLateralYards(offense)).flatMap((job) => {
    const player = byId.get(job.playerId);
    return player ? [{ player, job }] : [];
  });
}

/**
 * Whether a concept is on: every man it gives a route is running it. A run
 * is on while its carrier runs it, so a Coach who changes one man's block is
 * still in Power and not in a run of no name.
 */
export function conceptIsOn(
  document: PlayDocument,
  concept: ConceptDefinition,
): boolean {
  const routes = conceptTargets(document, concept).filter(
    ({ job }) => job.kind === "route",
  );
  if (routes.length === 0) return false;
  return routes.every(({ player }) =>
    document.paths.some(
      (path) =>
        path.playerId === player.id &&
        path.kind === "route" &&
        path.concept === concept.key,
    ),
  );
}

export interface ConceptResult {
  readonly command?: PlayCommand;
  /** How many men were given a job, or had one taken away. */
  readonly count: number;
  readonly cleared: boolean;
}

/**
 * Drawing a concept. It is a distribution rather than a route: every man it
 * is about is given his job by where he lines up — which receiver he is,
 * counted from the sideline, on the strong side or the weak. Asking for the one already
 * on takes it off again, which is how the original lets the same button put it up and pull it down.
 */
export function applyConceptCommand(
  document: PlayDocument,
  concept: ConceptDefinition,
  createId: (prefix: string) => string,
): ConceptResult {
  const targets = conceptTargets(document, concept);
  if (targets.length === 0) return { count: 0, cleared: false };

  const owners = new Set(targets.map(({ player }) => player.id));
  const inMotion = new Set(
    targets
      .filter(({ job }) => job.kind === "motion")
      .map(({ player }) => player.id),
  );
  const isOn = conceptIsOn(document, concept);
  // A run gives the line its blocks, so it takes a protection off, as a Line
  // call does (ADR 0115). Taken off itself, it leaves a later protection on.
  const from =
    concept.type === "run" && !isOn ? removeProtection(document) : document;
  // A run also says who each man blocks, so it replaces his blocks. Either
  // kind takes the last concept's lines with it, or a pass called over Power
  // would leave its line pulling.
  const replaced = from.paths.filter(
    (path) =>
      path.concept !== undefined ||
      (owners.has(path.playerId) &&
        (path.kind === "route" ||
          (concept.type === "run" &&
            path.kind === "block" &&
            path.protection === undefined))) ||
      (inMotion.has(path.playerId) && path.kind === "motion"),
  );
  // Removing them through the domain's own delete carries any note pinned to
  // them and unhooks their Assignments, rather than leaving either behind.
  const deleted =
    replaced.length > 0
      ? applyPlayCommand(
          from,
          deletePathsCommand(
            from,
            replaced.map(({ id }) => id),
          ),
        )
      : from;
  // Deleting a line takes the words that named it (issue #160), but a Coach
  // can also have written words for the man himself, about no line at all
  // (ADR 0011). A concept says what each of these men does, so those words
  // go too — which is what the original did by keeping them on the line in
  // the first place.
  const cleared: PlayDocument = {
    ...deleted,
    assignments: deleted.assignments.filter(
      (assignment) =>
        assignment.actions.length > 0 || !owners.has(assignment.playerId),
    ),
  };

  if (isOn) {
    return {
      count: targets.length,
      cleared: true,
      command: diffPlayDocuments(
        document,
        cleared,
        `${concept.name} — cleared`,
      ),
    };
  }

  const paths: MovementPath[] = [];
  const assignments: PlayDocument["assignments"][number][] = [];
  for (const { player, job } of targets) {
    const pathId = createId("path");
    // He sets out from exactly where he is, his stance or his motion's end.
    const [start, ...breaks] = job.points;
    paths.push({
      id: pathId,
      kind: job.kind,
      playerId: player.id,
      points: [start!, ...insidePoints(cleared, breaks)],
      branches: [],
      style: {
        ...routeKindStyle(job.kind, {
          line: "solid",
          ending: job.ending,
          color: "ink",
        }),
        ending: job.ending,
        ...(job.dashed ? { line: "dashed" as const } : {}),
      },
      ...(job.preset === undefined ? {} : { preset: job.preset }),
      ...(job.kind === "motion" ? { atSnap: "moving" as const } : {}),
      ...(job.delayMs === undefined
        ? {}
        : { timing: { delayMs: job.delayMs, holdMs: 0 } }),
      concept: concept.key,
    });
    if (job.assignment === undefined) continue;
    assignments.push({
      id: createId("assignment"),
      playerId: player.id,
      text: job.assignment,
      actions: [{ id: createId("action"), kind: "movement", pathId }],
    });
  }

  return {
    count: paths.length,
    cleared: false,
    command: diffPlayDocuments(
      document,
      {
        ...cleared,
        paths: [...cleared.paths, ...paths],
        assignments: [...cleared.assignments, ...assignments],
      },
      `Applied ${concept.name}`,
    ),
  };
}

// ---------------------------------------------------------------------------
// Blocking, and what a defender is asked to do
// ---------------------------------------------------------------------------

/** Further off the line than this and a man pulls from the backfield. */
const BACKFIELD_OFF_LINE_YARDS = 1;

/**
 * The shape a call draws for this man on this Play. A pull runs to the side
 * the Play says the run is going (issue #164), and from the backfield it runs
 * upfield to the edge rather than back off a line he is not on. With nothing
 * on the Play to say which way, it is drawn to his own side as before.
 */
function presetShape(
  document: PlayDocument,
  player: Player,
  preset: LinePreset,
  toward?: PlaySide,
): readonly PathPoint[] {
  // A call aimed at the field reads the gaps and the quarterback off it.
  const field = defensiveFieldOf(document);
  if (!preset.pull) return preset.pointsFrom(player.position, field);
  const side = toward ?? playSideOf(document, player.id);
  if (side === undefined) return preset.pointsFrom(player.position, field);
  const box = tackleBoxOf(document);
  const fromBackfield =
    box !== undefined &&
    !box.men.some(({ id }) => id === player.id) &&
    player.position.depthYards < box.lineDepthYards - BACKFIELD_OFF_LINE_YARDS;
  return (
    (fromBackfield
      ? backfieldBlockPoints(preset.key, player.position, side, box)
      : undefined) ?? preset.pointsFrom(player.position, field, side)
  );
}

/** The points a call draws for this man where he stands on this Play. */
function presetPoints(
  document: PlayDocument,
  player: Player,
  preset: LinePreset,
  toward?: PlaySide,
): PathPoint[] {
  const drawn = presetShape(document, player, preset, toward);
  // The stance itself is left exactly as it is; the rest is held in the paint.
  return [player.position, ...insidePoints(document, drawn.slice(1))];
}

function presetPath(
  document: PlayDocument,
  player: Player,
  preset: LinePreset,
  id: string,
  toward?: PlaySide,
): MovementPath {
  return {
    id,
    kind: preset.kind,
    playerId: player.id,
    points: presetPoints(document, player, preset, toward),
    branches: [],
    style: {
      ...routeKindStyle(preset.kind, {
        line: preset.style.line,
        ending: preset.style.ending,
        color: preset.kind === "block" ? "ink" : "blue",
      }),
      line: preset.style.line,
      ending: preset.style.ending,
    },
    ...(preset.area
      ? {
          coverageArea: {
            type: preset.area.type,
            radiusLateralYards: preset.area.radiusLateralYards,
            radiusDepthYards: preset.area.radiusDepthYards,
          },
        }
      : {}),
    preset: preset.key,
  };
}

/** Which men a call of this kind replaces the lines of. */
const replacedKindsFor = (kind: LinePreset["kind"]): ReadonlySet<string> =>
  kind === "block" ? new Set(["block"]) : defensiveLineKinds;

/**
 * A call put on the men given. Asking for the one they are all already
 * running takes it off, which is how the same button puts a call on the whole
 * line and pulls it off again. Each man's shape is drawn from where he
 * stands, so one call keeps every one of them his own alignment. A man who
 * cannot run the call — a block asked of a defender, a blitz of a receiver —
 * is left as he was. A zone drop lands where the zone shell puts it, and the
 * drops beside it are re-laid in the same step (ADR 0059).
 */
export function applyLinePresetCommand(
  document: PlayDocument,
  playerIds: readonly string[],
  presetKey: string,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const preset = linePresetByKey(presetKey);
  if (!preset) return undefined;
  // A game is played by two: his partner on the front is given it with him.
  const partners = preset.pair
    ? playerIds.flatMap((id) => {
        const partner = twistPartnerOf(document, id);
        return partner ? [partner.id] : [];
      })
    : [];
  const players = document.players.filter(
    (player) =>
      (playerIds.includes(player.id) || partners.includes(player.id)) &&
      canRunLine(player, preset.kind),
  );
  if (players.length === 0) return undefined;

  const owners = new Set(players.map(({ id }) => id));
  const kinds = replacedKindsFor(preset.kind);
  const already = players.every(({ id }) =>
    document.paths.some(
      (path) => path.playerId === id && path.preset === presetKey,
    ),
  );

  const replaced = document.paths.filter(
    (path) =>
      owners.has(path.playerId) &&
      kinds.has(path.kind) &&
      path.trigger !== "scramble",
  );
  const cleared =
    replaced.length > 0
      ? applyPlayCommand(
          document,
          deletePathsCommand(
            document,
            replaced.map(({ id }) => id),
          ),
        )
      : document;

  // Pressing a man's own call again hands him back to his unit's call,
  // where one is on (ADR 0075); a call his unit gave him comes off as before.
  const handedBack = already
    ? players.flatMap((player) => {
        const unitJob = unitJobOf(document, player.id);
        const own = document.paths.some(
          (path) =>
            path.playerId === player.id &&
            path.preset === presetKey &&
            path.unitCall === undefined,
        );
        return unitJob && own ? [{ player, unitJob }] : [];
      })
    : [];

  const called: PlayDocument = already
    ? {
        ...cleared,
        paths: [
          ...cleared.paths,
          ...handedBack.map(({ player, unitJob }) =>
            unitLine(cleared, player, unitJob, createId),
          ),
        ],
      }
    : {
        ...cleared,
        paths: [
          ...cleared.paths,
          ...players.map((player) =>
            presetPath(cleared, player, preset, createId("path")),
          ),
        ],
      };
  // A lineman whose own block comes off goes back to the protection's.
  const protection =
    already && preset.kind === "block" ? protectionCallOf(document) : undefined;
  const given =
    protection && document.protection
      ? applyProtection(called, document.protection, createId, {
          replacesOwn: false,
          only: playerIds,
        })
      : called;
  const isBackInProtection = given !== called;
  // The defenders already dropping make room for a zone called on one of
  // them, or close over one taken off, at that level of the shell.
  const next = settleZoneShell(document, given);

  const command = diffPlayDocuments(
    document,
    next,
    !already
      ? `Applied ${preset.name}`
      : handedBack.length > 0
        ? `${preset.name} — back to ${handedBack[0]!.unitJob.callName}`
        : isBackInProtection
          ? `${preset.name} — back to ${protection!.name}`
          : `${preset.name} — off`,
  );
  return command.commands.length > 0 ? command : undefined;
}

/** The line a unit call gives a man: his job's quick assignment, marked as its. */
function unitLine(
  document: PlayDocument,
  player: Player,
  { job, unitCall }: Pick<UnitJob, "job" | "unitCall">,
  createId: (prefix: string) => string,
): MovementPath {
  return {
    ...presetPath(document, player, linePresetByKey(job)!, createId("path")),
    unitCall,
  };
}

/** The line a coverage gives a man: his job's quick assignment, marked as its. */
function coverageLine(
  document: PlayDocument,
  player: Player,
  job: string,
  createId: (prefix: string) => string,
): MovementPath {
  return unitLine(document, player, { job, unitCall: "coverage" }, createId);
}

/** A Play with the unit calls given, and none at all when there are none. */
function withUnitCalls(
  document: PlayDocument,
  unitCalls: UnitCalls | undefined,
): PlayDocument {
  const rest: Partial<PlayDocument> = { ...document };
  delete rest.unitCalls;
  return {
    ...(rest as PlayDocument),
    ...(unitCalls && Object.keys(unitCalls).length > 0 ? { unitCalls } : {}),
  };
}

/**
 * The front's call put on the line (ADR 0075, issue #189): every man on the
 * front is given the job it asks of him, drawn as the quick assignment it is
 * and marked as the front's. It redraws the lines a call drew, whichever call
 * that was, so an end's own call stays, through the first front call too
 * (ADR 0093). Pressing the call that is on takes it off: its
 * lines go and the men's own calls stay. A man the coverage has dropped off
 * the front into a zone is the coverage's, and the front call leaves him
 * there. The zone shell settles in the same step, since a call can take an
 * end out of a drop.
 */
export function applyFrontCallCommand(
  document: PlayDocument,
  key: string,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const call = frontCallByKey(key);
  if (!call) return undefined;
  const men = frontMenOf(document);
  if (men.length === 0) return undefined;
  const current = frontCallOf(document);
  const others: UnitCalls = { ...document.unitCalls };
  delete others.front;
  const ids = new Set(men.map(({ id }) => id));
  const removing = (paths: readonly MovementPath[]) =>
    paths.length > 0
      ? applyPlayCommand(
          document,
          deletePathsCommand(
            document,
            paths.map(({ id }) => id),
          ),
        )
      : document;

  if (current?.key === call.key) {
    const cleared = removing(
      document.paths.filter(({ unitCall }) => unitCall === "front"),
    );
    const next = settleZoneShell(document, withUnitCalls(cleared, others));
    const command = diffPlayDocuments(document, next, `${call.name} — off`);
    return command.commands.length > 0 ? command : undefined;
  }

  const storedArt = current === undefined && drawnByStoredCall(document, men);
  const replaced = (path: MovementPath) =>
    ids.has(path.playerId) &&
    defensiveLineKinds.has(path.kind) &&
    path.trigger !== "scramble" &&
    path.unitCall !== "coverage" &&
    (path.unitCall === undefined
      ? storedArt
      : current === undefined || path.unitCall === "front");
  const cleared = removing(document.paths.filter(replaced));
  // A man keeps what the call does not take from him: his own call, or a
  // zone the coverage dropped him into.
  const kept = new Set(
    cleared.paths
      .filter(
        (path) =>
          ids.has(path.playerId) &&
          defensiveLineKinds.has(path.kind) &&
          path.trigger !== "scramble",
      )
      .map(({ playerId }) => playerId),
  );
  const jobs = frontJobsOf(document, call.key);
  const lines = men
    .filter(({ id }) => !kept.has(id))
    .map((man) =>
      unitLine(
        cleared,
        man,
        { job: jobs.get(man.id)!, unitCall: "front" },
        createId,
      ),
    );
  const draft = withUnitCalls(
    { ...cleared, paths: [...cleared.paths, ...lines] },
    { ...others, front: call.key },
  );
  const next = settleZoneShell(document, draft);
  const command = diffPlayDocuments(document, next, `Applied ${call.name}`);
  return command.commands.length > 0 ? command : undefined;
}

/**
 * A coverage put on the defense (ADR 0075): every man who drops is given the
 * job it asks of him, drawn as the quick assignment it is and marked as the
 * coverage's. On a defense with no coverage yet it is every such man's job,
 * whatever he had; changing the coverage redraws only the lines it drew, so
 * a man's own call stays. Pressing the coverage that is on takes it off: its
 * lines go and the men's own calls stay. In man, the men left once every
 * receiver is taken play the hole. The zone shell settles in the same step.
 */
export function applyCoverageCallCommand(
  document: PlayDocument,
  key: string,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const call = coverageCallByKey(key);
  if (!call) return undefined;
  const men = coverageMenOf(document);
  if (men.length === 0) return undefined;
  const current = coverageCallOf(document);
  const others: UnitCalls = { ...document.unitCalls };
  delete others.coverage;
  const removing = (paths: readonly MovementPath[]) =>
    paths.length > 0
      ? applyPlayCommand(
          document,
          deletePathsCommand(
            document,
            paths.map(({ id }) => id),
          ),
        )
      : document;

  if (current?.key === call.key) {
    const cleared = removing(
      document.paths.filter(({ unitCall }) => unitCall === "coverage"),
    );
    const next = settleZoneShell(document, withUnitCalls(cleared, others));
    const command = diffPlayDocuments(document, next, `${call.name} — off`);
    return command.commands.length > 0 ? command : undefined;
  }

  const ids = new Set(men.map(({ id }) => id));
  const own = new Set(
    current === undefined
      ? []
      : document.paths
          .filter(
            (path) =>
              ids.has(path.playerId) &&
              defensiveLineKinds.has(path.kind) &&
              path.trigger !== "scramble" &&
              path.unitCall !== "coverage",
          )
          .map(({ playerId }) => playerId),
  );
  const cleared = removing(
    document.paths.filter(
      (path) =>
        defensiveLineKinds.has(path.kind) &&
        path.trigger !== "scramble" &&
        (current === undefined
          ? ids.has(path.playerId)
          : path.unitCall === "coverage"),
    ),
  );
  const jobs = coverageJobsOf(document, call.key);
  const given = men.filter(({ id }) => !own.has(id));
  const lines = given.map((man) =>
    coverageLine(cleared, man, jobs.get(man.id)!, createId),
  );
  let draft = withUnitCalls(
    { ...cleared, paths: [...cleared.paths, ...lines] },
    { ...others, coverage: call.key },
  );

  // Man match answers for who covers whom; a man it leaves with nobody, while
  // there are receivers to cover, sits in the hole instead.
  const inMan = lines.filter(({ preset }) => preset === "man");
  if (inMan.length > 0 && coverableReceivers(draft).length > 0) {
    const matched = new Map(
      settleManCoverage(undefined, draft).paths.map((path) => [path.id, path]),
    );
    const free = new Set(
      inMan
        .filter(({ id }) => matched.get(id)?.covers === undefined)
        .map(({ id }) => id),
    );
    if (free.size > 0) {
      const byId = new Map(men.map((man) => [man.id, man]));
      draft = {
        ...draft,
        paths: draft.paths.map((path) =>
          free.has(path.id)
            ? {
                ...coverageLine(
                  cleared,
                  byId.get(path.playerId)!,
                  "hook",
                  createId,
                ),
                id: path.id,
              }
            : path,
        ),
      };
    }
  }

  const next = settleZoneShell(document, draft);
  const command = diffPlayDocuments(document, next, `Applied ${call.name}`);
  return command.commands.length > 0 ? command : undefined;
}

/**
 * The linebackers' call (ADR 0075, issue #190): the backers it names are sent
 * through the gap their alignment owns, or put on the quarterback, and marked
 * as the call's; every other backer plays the coverage — his coverage job
 * when a coverage is on, and what he has when there is none. It redraws the
 * lines a call drew, so a backer's own call stays, through the first
 * linebackers' call too (ADR 0093).
 * Pressing the call that is on takes it off, and the men it sent go back to
 * the coverage. The zones the men sent leave are refilled as every edit
 * settles (`settleRefills`), in the same step.
 */
export function applyLinebackerCallCommand(
  document: PlayDocument,
  key: string,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const call = linebackerCallByKey(key);
  if (!call) return undefined;
  const backers = linebackerMenOf(document);
  if (backers.length === 0) return undefined;
  const current = linebackerCallOf(document);
  const takingOff = current?.key === call.key;
  const sends = takingOff
    ? new Map<string, string>()
    : linebackerJobsOf(document, call.key);
  const coverage = coverageCallOf(document);
  const coverageJobs = coverage
    ? coverageJobsOf(document, coverage.key)
    : undefined;
  const others: UnitCalls = { ...document.unitCalls };
  delete others.linebackers;

  const linesOf = (id: string) =>
    document.paths.filter(
      (path) =>
        path.playerId === id &&
        defensiveLineKinds.has(path.kind) &&
        path.trigger !== "scramble",
    );
  const storedArt =
    current === undefined && drawnByStoredCall(document, backers);
  const redrawn = new Map<string, MovementPath | null>();
  for (const backer of backers) {
    const lines = linesOf(backer.id);
    const own = lines.some(({ unitCall }) => unitCall === undefined);
    if (own && !storedArt) continue;
    const sent = sends.get(backer.id);
    if (sent) {
      redrawn.set(
        backer.id,
        unitLine(
          document,
          backer,
          { job: sent, unitCall: "linebackers" },
          createId,
        ),
      );
      continue;
    }
    const wasSent = lines.some(({ unitCall }) => unitCall === "linebackers");
    if (!wasSent && !own) continue;
    const job = coverageJobs?.get(backer.id);
    if (job)
      redrawn.set(backer.id, coverageLine(document, backer, job, createId));
    else if (wasSent) redrawn.set(backer.id, null);
  }

  const kept = document.paths.filter(
    (path) =>
      !(
        redrawn.has(path.playerId) &&
        defensiveLineKinds.has(path.kind) &&
        path.trigger !== "scramble"
      ),
  );
  const drawn = [...redrawn.values()].filter(
    (line): line is MovementPath => line !== null,
  );
  const next = settleZoneShell(
    document,
    withUnitCalls(
      { ...document, paths: [...kept, ...drawn] },
      takingOff ? others : { ...others, linebackers: call.key },
    ),
  );
  const command = diffPlayDocuments(
    document,
    next,
    takingOff ? `${call.name} — off` : `Applied ${call.name}`,
  );
  return command.commands.length > 0 ? command : undefined;
}

/**
 * Gives a defender in man the receiver the Coach picked, or hands him back
 * to the defense's best match. The store settles the rest in the same step
 * (ADR 0060): he lines up on his new man, and the other men in man re-sort
 * around the one taken from them. A receiver he already has, or a man who is
 * not in man, is no command.
 */
export function coverReceiverCommand(
  document: PlayDocument,
  defenderId: string,
  receiverId: string | undefined,
): PlayCommand | undefined {
  const next = coverReceiver(document, defenderId, receiverId);
  if (next === document) return undefined;
  const defender = document.players.find(({ id }) => id === defenderId);
  const receiver = document.players.find(({ id }) => id === receiverId);
  const command = diffPlayDocuments(
    document,
    next,
    receiver
      ? `${defender?.label.trim() || "Defender"} covers ${receiver.label.trim() || "him"}`
      : "Cover the best match",
  );
  return command.commands.length > 0 ? command : undefined;
}

/** Who a line call is about: the men on the ball, whose job is to block. */
export function linemenOf(document: PlayDocument): readonly Player[] {
  return document.players.filter(
    (player) => player.unit !== "defense" && isLineman(player),
  );
}

/** The whole-line Screen's key in the line calls, beside the catalogue's six. */
export const SCREEN_LINE_CALL = "screen";

/**
 * The screen as a line call (ADR 0081): the men on the screen side and the
 * centre set, then release out in front of the catch; the backside men stay
 * in and pass set. The screen side is the side the ball is going — the
 * screen route, else what the Play already says — and the right with nothing
 * drawn yet.
 */
export function screenLineJobs(
  document: PlayDocument,
): readonly { readonly player: Player; readonly key: string }[] {
  const linemen = linemenOf(document);
  if (linemen.length === 0) return [];
  const side: PlaySide = playSideOf(document) ?? 1;
  const ball = ballLateralYards(offensivePlayers(document));
  const centre = linemen.reduce((best, player) =>
    Math.abs(player.position.lateralYards - ball) <
    Math.abs(best.position.lateralYards - ball)
      ? player
      : best,
  );
  return linemen.map((player) => ({
    player,
    key:
      player.id === centre.id ||
      (player.position.lateralYards - ball) * side > 0
        ? "screenrelease"
        : "passset",
  }));
}

/** Whether the line is blocking the screen: every man has the job it gives him. */
export function screenLineIsOn(document: PlayDocument): boolean {
  const jobs = screenLineJobs(document);
  return (
    jobs.length > 0 &&
    jobs.every(({ player, key }) =>
      document.paths.some(
        (path) =>
          path.playerId === player.id &&
          path.kind === "block" &&
          path.preset === key,
      ),
    )
  );
}

/**
 * The screen put on the whole line, or taken off again when it is already
 * blocking it, the way the catalogue's own line calls go on and come off.
 * The release runs to the screen side whichever man it is on, so the centre
 * goes with his play-side guard rather than to his own side of the ball.
 */
export function applyScreenLineCommand(
  document: PlayDocument,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const jobs = screenLineJobs(document);
  if (jobs.length === 0) return undefined;
  const owners = new Set(jobs.map(({ player }) => player.id));
  const replaced = document.paths.filter(
    (path) =>
      owners.has(path.playerId) &&
      path.kind === "block" &&
      path.trigger !== "scramble",
  );
  const cleared =
    replaced.length > 0
      ? applyPlayCommand(
          document,
          deletePathsCommand(
            document,
            replaced.map(({ id }) => id),
          ),
        )
      : document;
  const already = screenLineIsOn(document);
  const side: PlaySide = playSideOf(document) ?? 1;
  const called: PlayDocument = already
    ? cleared
    : {
        ...cleared,
        paths: [
          ...cleared.paths,
          ...jobs.map(({ player, key }) =>
            presetPath(
              cleared,
              player,
              linePresetByKey(key)!,
              createId("path"),
              side,
            ),
          ),
        ],
      };
  const command = diffPlayDocuments(
    document,
    called,
    already ? "Screen — off" : "Applied Screen",
  );
  return command.commands.length > 0 ? command : undefined;
}

/**
 * A pass protection put on the whole line, changed, or taken off (ADR 0115).
 * The first one replaces the line's blocks, as a line call does. Changing it
 * redraws only the blocks a protection drew, so a lineman's own block stays.
 * Pressing the one that is on takes it off with everything it drew, and the
 * men it kept in get their routes back.
 */
export function applyProtectionCommand(
  document: PlayDocument,
  key: string,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const call = protectionCalls.find((each) => each.key === key);
  if (!call) return undefined;
  const current = protectionCallOf(document);
  const isOn = current?.key === call.key;
  return changed(
    document,
    isOn
      ? removeProtection(document)
      : applyProtection(
          document,
          { ...document.protection, call: call.key },
          createId,
          { replacesOwn: current === undefined },
        ),
    isOn ? `${call.name} — off` : `Applied ${call.name}`,
  );
}

const TARGET_SAID: Readonly<Record<ProtectionTarget, string>> = {
  mike: "Picked the Mike",
  double: "Double team",
  free: "Left a man free",
};

/**
 * The protection adjusted for one defender: who the Mike is, who is doubled,
 * or who nobody blocks. With none given the adjustment comes off. A man is
 * never left free and also blocked, so the later pick takes him from the
 * earlier one. With no protection on, it puts Base on first.
 */
export function adjustProtectionCommand(
  document: PlayDocument,
  target: ProtectionTarget,
  defenderId: string | undefined,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const current = protectionCallOf(document);
  if (!current && defenderId === undefined) return undefined;
  const { call, ...targets }: Protection =
    current && document.protection ? document.protection : { call: "base" };
  const without = (other: ProtectionTarget) =>
    defenderId !== undefined &&
    targets[other] === defenderId &&
    (target === "free" || other === "free")
      ? { [other]: undefined }
      : {};
  return changed(
    document,
    applyProtection(
      document,
      protectionWith(call, {
        ...targets,
        ...without("mike"),
        ...without("double"),
        ...without("free"),
        [target]: defenderId,
      }),
      createId,
      { replacesOwn: current === undefined },
    ),
    defenderId === undefined
      ? `${TARGET_SAID[target]} — off`
      : TARGET_SAID[target],
  );
}

/**
 * The changes made on top of a protection taken off: the Mike, the double
 * team, the man left free, and the linemen's own blocks. The call stays on.
 */
export function resetProtectionCommand(
  document: PlayDocument,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const call = protectionCallOf(document);
  if (!call) return undefined;
  return changed(
    document,
    applyProtection(document, { call: call.key }, createId, {
      replacesOwn: true,
    }),
    "Reset protection",
  );
}

/** The difference as one command, or none when nothing changed. */
function changed(
  document: PlayDocument,
  next: PlayDocument,
  label: string,
): PlayCommand | undefined {
  const command = diffPlayDocuments(document, next, label);
  return command.commands.length > 0 ? command : undefined;
}

/** Whether every man given is already running this call. */
export function linePresetIsOn(
  document: PlayDocument,
  playerIds: readonly string[],
  presetKey: string,
): boolean {
  if (playerIds.length === 0) return false;
  return playerIds.every((playerId) =>
    document.paths.some(
      (path) => path.playerId === playerId && path.preset === presetKey,
    ),
  );
}

/**
 * Spotting the ball. The whole Play travels with it, so this is expressed as
 * an ordinary difference and lands as one transaction and one undo entry.
 */
export function spotBallCommand(
  document: PlayDocument,
  spot: BallSpot,
): { readonly command?: PlayCommand; readonly tightened: boolean } {
  const { play, tightened } = spotBall(document, spot);
  const command = diffPlayDocuments(document, play, ballSpotNames[spot]);
  return {
    tightened,
    ...(command.commands.length > 0 ? { command } : {}),
  };
}

// ---------------------------------------------------------------------------
// The verbs the palette names
// ---------------------------------------------------------------------------

/**
 * Flipping the strength: the mirror the domain already does, and with it the
 * language, so a card that read STRONG RIGHT does not end up describing the
 * picture wrongly. A set the Coach is recognisably in flips through its own
 * named counterpart rather than by reflection alone, which is what keeps an
 * unbalanced alignment and its relationship to the hash coming out right.
 */
export function flipStrengthCommand(
  document: PlayDocument,
  catalogue: readonly Formation[] = stockFormations,
): PlayCommand | undefined {
  const reflected = mirrorPlayGeometry(document);
  const worded: PlayDocument = {
    ...reflected,
    players: reflected.players.map((player) => ({
      ...player,
      label: flippedPlayerLabels[player.label] ?? player.label,
      sublabel: flipStrengthWords(player.sublabel),
    })),
    paths: reflected.paths.map((path) => ({
      ...path,
      ...(path.conversion === undefined
        ? {}
        : { conversion: flipStrengthWords(path.conversion) }),
      ...(path.coachingNote === undefined
        ? {}
        : { coachingNote: flipStrengthWords(path.coachingNote) }),
    })),
    assignments: reflected.assignments.map((assignment) => ({
      ...assignment,
      text: flipStrengthWords(assignment.text),
    })),
    labels: reflected.labels.map((label) => ({
      ...label,
      text: flipStrengthWords(label.text),
    })),
  };

  const read = recognizeFormation(document, catalogue);
  const counterpart =
    read.confidence >= RECOGNITION_THRESHOLD &&
    read.formation?.mirrorFormationId
      ? catalogue.find(({ id }) => id === read.formation!.mirrorFormationId)
      : undefined;
  const next = counterpart
    ? applyFormation(worded, counterpart, () => "", {
        addMissingPlayers: false,
      }).play
    : worded;

  const command = diffPlayDocuments(document, next, "Flip strength");
  return command.commands.length > 0 ? command : undefined;
}

export type PlayerAlignment = "depth" | "splits";

/**
 * What lining men up would do: the command, or why there is none — it would
 * leave a formation the rules forbid, or the men already stand that way.
 */
export interface PlayerArrangement {
  readonly command?: PlayCommand;
  readonly reason?: string;
}

/**
 * Lining men up with one another: all to the same depth, or evenly spread
 * between the two widest. Each man's lines travel with him, the way they do
 * when he is dragged. A rearrangement is refused when it would make the
 * formation illegal (see `arrangementFault`), and the offensive line is
 * spaced only on its own: spread between the widest of a pick that reaches
 * past it — the whole team, say — its five would be scattered across the
 * field, so such a pick is refused with the reason.
 */
export function arrangePlayers(
  document: PlayDocument,
  playerIds: readonly string[],
  alignment: PlayerAlignment,
): PlayerArrangement {
  const chosen = document.players.filter(({ id }) => playerIds.includes(id));
  if (chosen.length < 2) return {};

  if (alignment === "splits") {
    const spots = lineSpots(document.players);
    const linemen = chosen.filter(({ id }) => spots.has(id)).length;
    if (linemen > 0 && linemen < chosen.length) {
      return { reason: "The line keeps its splits" };
    }
  }

  const moves = new Map<string, Coordinate>();
  if (alignment === "depth") {
    const depthYards =
      chosen.reduce((total, { position }) => total + position.depthYards, 0) /
      chosen.length;
    for (const player of chosen) {
      moves.set(player.id, {
        lateralYards: 0,
        depthYards: depthYards - player.position.depthYards,
      });
    }
  } else {
    const sorted = [...chosen].sort(
      (left, right) => left.position.lateralYards - right.position.lateralYards,
    );
    const first = sorted[0]!.position.lateralYards;
    const step =
      (sorted.at(-1)!.position.lateralYards - first) / (sorted.length - 1);
    for (const [index, player] of sorted.entries()) {
      moves.set(player.id, {
        lateralYards: first + index * step - player.position.lateralYards,
        depthYards: 0,
      });
    }
  }
  const next = translatedDocument(document, moves);
  const fault = arrangementFault(document.players, next.players);
  if (fault) return { reason: fault };
  const command = diffPlayDocuments(document, next, "Align players");
  if (command.commands.length > 0) return { command };
  return {
    reason: alignment === "depth" ? "Already level" : "Already evenly spaced",
  };
}

export function alignPlayersCommand(
  document: PlayDocument,
  playerIds: readonly string[],
  alignment: PlayerAlignment,
): PlayCommand | undefined {
  return arrangePlayers(document, playerIds, alignment).command;
}

/**
 * What a rearrangement may not do to a formation (ADR 0073, ADR 0081): leave
 * more than four backs, carry a man across the line of scrimmage, stand one
 * man on another, or cover a receiver. Only a fault the rearrangement brings about counts — a scout look
 * already drawn wrong is the Coach's to keep, and a drag may still stand any
 * formation he likes short of one man on a teammate — so the men before are
 * read against the men after,
 * and the first fault found is named.
 */
export function arrangementFault(
  before: readonly Player[],
  after: readonly Player[],
): string | undefined {
  const spots = lineSpots(before);
  const name = (man: Player) =>
    man.label.trim() ||
    spots.get(man.id) ||
    man.role ||
    (man.unit === "defense" ? "a defender" : "a man");
  const sentence = (text: string) =>
    text.charAt(0).toUpperCase() + text.slice(1);
  const was = new Map(before.map((man) => [man.id, man]));

  // The offense stands on its side of the ball, the defense on its own.
  const across = (man: Player) =>
    man.unit === "defense"
      ? man.position.depthYards < -1e-9
      : man.position.depthYards > 1e-9;
  for (const man of after) {
    const old = was.get(man.id);
    if (old && !across(old) && across(man)) {
      return sentence(`${name(man)} would cross the line of scrimmage`);
    }
  }

  const line = scrimmageLine(after);
  const prior = scrimmageLine(before);
  if (
    line &&
    line.backs.length > Math.max(MAX_BACKS, prior?.backs.length ?? 0)
  ) {
    return line.offenseCount === PLAYERS_PER_SIDE
      ? `Needs ${MIN_ON_THE_LINE} on the line`
      : `No more than ${MAX_BACKS} backs`;
  }
  const overlapping = (left: Player, right: Player) => {
    const a = yardsToLegacyCanvas(left.position);
    const b = yardsToLegacyCanvas(right.position);
    return Math.hypot(a.x - b.x, a.y - b.y) < OVERLAP_PIXELS - 1e-6;
  };
  for (const [index, left] of after.entries()) {
    for (const right of after.slice(index + 1)) {
      if (!overlapping(left, right)) continue;
      const oldLeft = was.get(left.id);
      const oldRight = was.get(right.id);
      if (oldLeft && oldRight && overlapping(oldLeft, oldRight)) continue;
      return sentence(`${name(left)} and ${name(right)} would overlap`);
    }
  }

  // A receiver brought level with the man outside him is covered (ADR 0081).
  const coveredBefore = new Set(prior?.covered.map(({ id }) => id));
  const newlyCovered = line?.covered.find(({ id }) => !coveredBefore.has(id));
  if (newlyCovered) {
    const man = after.find(({ id }) => id === newlyCovered.id);
    const end = after.find(({ id }) => id === newlyCovered.byId);
    if (man && end) {
      return sentence(`${name(man)} would be covered by ${name(end)}`);
    }
  }
  return undefined;
}

/** What fixing an illegal formation would do: the command, and the moves in words. */
export interface FormationFix {
  readonly command: PlayCommand;
  /** "Y and Z step off the line", "X steps up on the line". */
  readonly summary: string;
}

/**
 * The fewest moves that make an illegal formation legal (ADR 0084), each
 * one up or down the field so no man changes his split:
 *
 * 1. a man of the offense past the ball comes back to the line;
 * 2. a covered man steps a yard off the line, where the shipped sets stand
 *    their slots (ADR 0081);
 * 3. while there are more than four backs, the lettered back nearest the
 *    line who stands outside an end who is a lineman steps up on the line
 *    and becomes the end — the man a step off, not the wide back behind him.
 *
 * Each man's lines travel with him, as they do when he is dragged. There is
 * no fix for a twelfth man — which one goes is the Coach's call — nor when
 * the moves would still leave a fault or stand one man on another, so a fix
 * offered always lands a legal set.
 */
export function formationFix(document: PlayDocument): FormationFix | undefined {
  const start = scrimmageLine(document.players);
  if (!start || start.legal || isAcrossTheLine(start.depthYards)) {
    return undefined;
  }
  if (start.faults.some(({ kind }) => kind === "too-many-men")) {
    return undefined;
  }
  const lineDepth = start.depthYards;
  const depthOf = new Map(
    document.players.map(({ id, position }) => [id, position.depthYards]),
  );
  const placed = () =>
    document.players.map((player) => ({
      ...player,
      position: { ...player.position, depthYards: depthOf.get(player.id)! },
    }));
  const reread = () => scrimmageLine(placed());
  const back = new Set<string>();
  const off = new Set<string>();
  const up = new Set<string>();

  for (const id of start.acrossTheLine) {
    depthOf.set(id, lineDepth);
    back.add(id);
  }

  for (const { id } of reread()?.covered ?? []) {
    depthOf.set(id, Math.min(depthOf.get(id)!, lineDepth - OFF_THE_LINE_YARDS));
    back.delete(id);
    off.add(id);
  }

  const byId = new Map(document.players.map((player) => [player.id, player]));
  const lettered = (id: string) => {
    const letter = byId.get(id)?.label.trim().toUpperCase() ?? "";
    return letter !== "" && !isLineLetter(letter);
  };
  const passer = (id: string) =>
    ["Q", "QB"].includes(byId.get(id)?.label.trim().toUpperCase() ?? "");
  const lateral = (id: string) => byId.get(id)!.position.lateralYards;
  for (let line = reread(); line && line.backs.length > MAX_BACKS;) {
    const [leftEnd, rightEnd] = [line.onTheLine[0], line.onTheLine.at(-1)];
    const outside = (id: string) =>
      (leftEnd !== undefined &&
        !lettered(leftEnd) &&
        lateral(id) < lateral(leftEnd)) ||
      (rightEnd !== undefined &&
        !lettered(rightEnd) &&
        lateral(id) > lateral(rightEnd));
    const ball = ballLateralYards(document.players);
    const nearest = line.backs
      .filter((id) => lettered(id) && !passer(id) && !off.has(id))
      .filter(outside)
      .sort(
        (left, right) =>
          depthOf.get(right)! - depthOf.get(left)! ||
          Math.abs(lateral(right) - ball) - Math.abs(lateral(left) - ball),
      )[0];
    if (!nearest) break;
    depthOf.set(nearest, lineDepth);
    up.add(nearest);
    line = reread();
  }

  const after = placed();
  if (!scrimmageLine(after)?.legal) return undefined;
  if (arrangementFault(document.players, after)) return undefined;

  const moves = new Map<string, Coordinate>();
  for (const player of document.players) {
    const by = depthOf.get(player.id)! - player.position.depthYards;
    if (Math.abs(by) > 1e-9) {
      moves.set(player.id, { lateralYards: 0, depthYards: by });
    }
  }
  const command = diffPlayDocuments(
    document,
    translatedDocument(document, moves),
    "Fix formation",
  );
  if (command.commands.length === 0) return undefined;

  const spots = lineSpots(document.players);
  const name = (id: string) =>
    byId.get(id)?.label.trim() || spots.get(id) || "a man";
  const listed = (ids: ReadonlySet<string>) => {
    const names = [...ids]
      .sort((left, right) => lateral(left) - lateral(right))
      .map(name);
    return names.length <= 1
      ? (names[0] ?? "")
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  };
  const said = (ids: ReadonlySet<string>, one: string, many: string) =>
    ids.size === 0 ? [] : [`${listed(ids)} ${ids.size === 1 ? one : many}`];
  const summary = [
    ...said(back, "comes back to the line", "come back to the line"),
    ...said(off, "steps off the line", "step off the line"),
    ...said(up, "steps up on the line", "step up on the line"),
  ].join(" · ");
  return { command, summary };
}

/** The Play with the men given moved by the amounts given, and their lines with them. */
function translatedDocument(
  document: PlayDocument,
  moves: ReadonlyMap<string, Coordinate>,
): PlayDocument {
  const shift = (point: Coordinate, by: Coordinate): Coordinate => ({
    lateralYards: point.lateralYards + by.lateralYards,
    depthYards: point.depthYards + by.depthYards,
  });
  return {
    ...document,
    players: document.players.map((player) => {
      const by = moves.get(player.id);
      return by ? { ...player, position: shift(player.position, by) } : player;
    }),
    paths: document.paths.map((path) => {
      const by = moves.get(path.playerId);
      if (!by) return path;
      const move = (point: PathPoint): PathPoint => ({
        ...point,
        ...shift(point, by),
        ...(point.control ? { control: shift(point.control, by) } : {}),
      });
      return {
        ...path,
        points: path.points.map(move),
        branches: path.branches.map((branch) => ({
          ...branch,
          points: branch.points.map(move),
        })),
      };
    }),
  };
}

/**
 * Tying things together so they move as one. What the Coach picked becomes a
 * group; picking any one of them afterwards picks the rest, which is what a
 * group is for.
 */
export function groupSelectionCommand(
  document: PlayDocument,
  selection: readonly FieldItemRef[],
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  if (selection.length < 2) return undefined;
  const group = createId("group");
  const picked = (kind: FieldItemRef["kind"], id: string) =>
    selection.some((item) => item.kind === kind && item.id === id);
  const next: PlayDocument = {
    ...document,
    players: document.players.map((player) =>
      picked("player", player.id)
        ? { ...player, group, groupDesignation: undefined }
        : player,
    ),
    paths: document.paths.map((path) =>
      picked("path", path.id) ? { ...path, group } : path,
    ),
    labels: document.labels.map((label) =>
      picked("label", label.id) ? { ...label, group } : label,
    ),
  };
  const command = diffPlayDocuments(document, next, "Group");
  return command.commands.length > 0 ? command : undefined;
}

/** Which groups the things picked belong to. */
function groupsIn(
  document: PlayDocument,
  selection: readonly FieldItemRef[],
): Set<string> {
  const groups = new Set<string>();
  for (const item of selection) {
    const owner =
      item.kind === "player"
        ? document.players.find(({ id }) => id === item.id)
        : item.kind === "path"
          ? document.paths.find(({ id }) => id === item.id)
          : document.labels.find(({ id }) => id === item.id);
    if (owner?.group) groups.add(owner.group);
  }
  return groups;
}

export function ungroupSelectionCommand(
  document: PlayDocument,
  selection: readonly FieldItemRef[],
): PlayCommand | undefined {
  const groups = groupsIn(document, selection);
  if (groups.size === 0) return undefined;
  const loosen = <Item extends { readonly group?: string }>(
    item: Item,
  ): Item =>
    item.group && groups.has(item.group)
      ? (Object.fromEntries(
          Object.entries(item).filter(
            ([key]) => key !== "group" && key !== "groupDesignation",
          ),
        ) as Item)
      : item;
  const command = diffPlayDocuments(
    document,
    {
      ...document,
      players: document.players.map(loosen),
      paths: document.paths.map(loosen),
      labels: document.labels.map(loosen),
    },
    "Ungroup",
  );
  return command.commands.length > 0 ? command : undefined;
}

/**
 * Everything that travels with what the Coach picked. Picking one member of a
 * group picks the whole of it, which is the only thing a group does.
 */
export function expandSelectionToGroups(
  document: PlayDocument,
  selection: readonly FieldItemRef[],
): readonly FieldItemRef[] {
  const groups = groupsIn(document, selection);
  if (groups.size === 0) return selection;
  const out = [...selection];
  const add = (kind: FieldItemRef["kind"], id: string, group?: string) => {
    if (!group || !groups.has(group)) return;
    if (out.some((item) => item.kind === kind && item.id === id)) return;
    out.push({ kind, id });
  };
  for (const player of document.players) add("player", player.id, player.group);
  for (const path of document.paths) add("path", path.id, path.group);
  for (const label of document.labels) add("label", label.id, label.group);
  return out;
}

/**
 * Running a line the other way. A bend belongs to the break it arrives at, so
 * reversing moves each one back a place; the forks are dropped, because a
 * fork hangs off a break measured from the start and there is a new start.
 *
 * The original also detaches the line from the man running it. Production's
 * schema requires a Player on every line, so it stays his — the same
 * divergence already recorded where a line is pasted without him.
 */
export function reverseRouteCommand(
  document: PlayDocument,
  pathId: string,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path || path.points.length < 2) return undefined;
  const controls = path.points.map(({ control }) => control);
  const reversed = path.points
    .slice()
    .reverse()
    .map((point) => {
      const { control, ...rest } = point;
      void control;
      return rest;
    });
  const points = reversed.map((point, index) => {
    const control = controls[path.points.length - index];
    return control ? { ...point, control } : point;
  });
  return {
    kind: "update-path",
    path: { ...path, points, branches: [] },
  };
}

/**
 * How the number reads on the card: to the nearest half yard, and written the
 * shortest way that says it — twelve rather than twelve point zero. The
 * original tested for a whole number and formatted the two cases separately,
 * which for a half-yard value is the same string either way.
 */
export function depthLabelText(depthYards: number): string {
  return `${Math.round(depthYards * 2) / 2} Yds`;
}

/**
 * A depth marker pinned to one leg of a line, so it says how far downfield
 * the break is and keeps saying it when the line is moved.
 */
export function addDepthLabelCommand(
  document: PlayDocument,
  pathId: string,
  segmentIndex: number | undefined,
  createId: (prefix: string) => string,
): PlayCommand | undefined {
  const path = document.paths.find(({ id }) => id === pathId);
  if (!path || path.points.length < 2) return undefined;
  const last = path.points.length - 1;
  const at = Math.min(Math.max(1, segmentIndex ?? last), last);
  const preset = labelRolePresets.landmark;
  return {
    kind: "insert-labels",
    labels: [
      {
        index: document.labels.length,
        item: {
          id: createId("label"),
          position: path.points[at]!,
          text: depthLabelText(path.points[at]!.depthYards),
          color: preset.color,
          size: preset.size,
          box: preset.box,
          boxColor: preset.boxColor,
          mono: preset.mono,
          role: "landmark",
          unit: "offense",
          binding: {
            pathId: path.id,
            segmentIndex: at - 1,
            progress: 0.55,
            offset: DEPTH_LABEL_OFFSET,
          },
        },
      },
    ],
  };
}

/** Where the marker sits beside its break: the original's 22 and 6 pixels. */
const DEPTH_LABEL_OFFSET = Object.freeze({
  lateralYards: legacyLateralSpanToYards(22),
  depthYards: legacyDepthSpanToYards(6),
});
