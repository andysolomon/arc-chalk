import { canonicalStringify } from "./canonical";
import { isLineman } from "./classifications";
import { applyPlayCommand, deletePathsCommand } from "./commands";
import { defensiveFieldOf } from "./defensive-field";
import { holdInsideSidelines } from "./geometry";
import { coverableReceivers } from "./man-coverage";
import { defensivePositions } from "./positions";
import { snapSpotOf } from "./run-game";
import type {
  Coordinate,
  MovementPath,
  PlayDocument,
  Player,
  Protection,
} from "./schema";

/**
 * Pass protection (ADR 0115): one call that gives the whole offensive line
 * its blocks at once, read against the defense on the field. A man call gives
 * each lineman a defender. A slide gives him the gap beside him. The Mike, a
 * double team and a man left free adjust whichever call is on.
 */
export type ProtectionKey =
  | "base"
  | "slideleft"
  | "slideright"
  | "halfleft"
  | "halfright"
  | "max"
  | "empty";

export interface ProtectionCall {
  readonly key: ProtectionKey;
  readonly name: string;
  /** What it asks, in a line, for the catalogue. */
  readonly hint: string;
}

export const protectionCalls: readonly ProtectionCall[] = Object.freeze([
  {
    key: "base",
    name: "Base",
    hint: "Each lineman takes a man: the front first, then the Mike. A back with no job stays in to help.",
  },
  {
    key: "slideleft",
    name: "Slide left",
    hint: "All five step to the gap on their left. A back with no job takes the right edge.",
  },
  {
    key: "slideright",
    name: "Slide right",
    hint: "All five step to the gap on their right. A back with no job takes the left edge.",
  },
  {
    key: "halfleft",
    name: "Half slide left",
    hint: "The center and the left side slide left. The right guard and tackle each take a man.",
  },
  {
    key: "halfright",
    name: "Half slide right",
    hint: "The center and the right side slide right. The left guard and tackle each take a man.",
  },
  {
    key: "max",
    name: "Max protect",
    hint: "Base, with the tight ends and backs kept in to block. Their routes stay on the field, dotted.",
  },
  {
    key: "empty",
    name: "Empty",
    hint: "The line blocks alone. No back or tight end stays in to help.",
  },
] as const);

/** The protection on a Play, if it is one this version knows. */
export function protectionCallOf(
  play: Pick<PlayDocument, "protection">,
): ProtectionCall | undefined {
  return protectionCalls.find(({ key }) => key === play.protection?.call);
}

/** What a protection asks of one man. */
export type ProtectionJob = NonNullable<MovementPath["protection"]>;

/** A defender this near the ball in depth is on the line, whoever he is. */
const ON_THE_LINE_YARDS = 2;
/** How far outside the end man of the line a rusher can stand. */
const EDGE_REACH_YARDS = 4;
/** A defender off the line within this of the ball is in the box. */
const BOX_LATERAL_YARDS = 9;
const BOX_DEPTH_YARDS = 9;
/** A man shaded this little past a lineman is still head up on him. */
const HEAD_UP_YARDS = 0.25;

const across = (player: Player): number => player.position.lateralYards;
const byLateral = (left: Player, right: Player): number =>
  across(left) - across(right);

const isProtectionBlock = (path: MovementPath): boolean =>
  path.protection !== undefined;

/** The offensive line, left to right. */
function lineOf(play: PlayDocument): readonly Player[] {
  return play.players.filter(isLineman).sort(byLateral);
}

const nearestTo = (
  men: readonly Player[],
  lateralYards: number,
): Player | undefined =>
  men.reduce<Player | undefined>(
    (best, man) =>
      best === undefined ||
      Math.abs(across(man) - lateralYards) <
        Math.abs(across(best) - lateralYards)
        ? man
        : best,
    undefined,
  );

/** The defenders a protection accounts for, and how each can be picked. */
export interface ProtectionThreats {
  /** The men on the line of scrimmage, left to right. */
  readonly rushers: readonly Player[];
  /** The men off it in the box, left to right. */
  readonly box: readonly Player[];
  /** The one the line counts from. */
  readonly mike?: Player;
}

export function protectionThreatsOf(play: PlayDocument): ProtectionThreats {
  const line = lineOf(play);
  const ball = defensiveFieldOf(play).ballLateralYards;
  const left = line[0] ? across(line[0]) : ball;
  const right = line.at(-1) ? across(line.at(-1)!) : ball;
  const positions = defensivePositions(play);
  const defense = play.players
    .filter(({ unit }) => unit === "defense")
    .map((player, index) => ({ player, ...positions[index]! }));
  const rushers = defense
    .filter(
      ({ group, player }) =>
        group === "front" ||
        (player.position.depthYards <= ON_THE_LINE_YARDS &&
          across(player) >= left - EDGE_REACH_YARDS &&
          across(player) <= right + EDGE_REACH_YARDS),
    )
    .map(({ player }) => player)
    .sort(byLateral);
  const off = defense.filter(
    ({ group, player }) =>
      !rushers.includes(player) &&
      (group === "linebackers" ||
        (player.position.depthYards <= BOX_DEPTH_YARDS &&
          Math.abs(across(player) - ball) <= BOX_LATERAL_YARDS)),
  );
  const backers = off.filter(({ group }) => group === "linebackers");
  const mike =
    defense.find(({ player }) => player.id === play.protection?.mike)?.player ??
    backers.find(({ name }) => name === "Mike")?.player ??
    nearestTo(
      backers.map(({ player }) => player),
      ball,
    );
  return {
    rushers,
    box: off.map(({ player }) => player).sort(byLateral),
    ...(mike ? { mike } : {}),
  };
}

/**
 * Each defender given to a lineman so that nobody crosses and the line covers
 * the least ground. Both are left to right, with no more defenders than men.
 */
function matched(
  men: readonly Player[],
  defenders: readonly Player[],
): readonly (readonly [Player, Player])[] {
  interface Match {
    readonly cost: number;
    readonly pairs: readonly (readonly [Player, Player])[];
  }
  const none: Match = { cost: 0, pairs: [] };
  // best[n] is the best way to give the first n defenders to the men so far.
  let best: readonly (Match | undefined)[] = defenders.reduce<
    (Match | undefined)[]
  >((row) => [...row, undefined], [none]);
  for (const man of men) {
    best = best.map((without, count) => {
      const before = count > 0 ? best[count - 1] : undefined;
      if (!before) return without;
      const defender = defenders[count - 1]!;
      const cost = before.cost + Math.abs(across(man) - across(defender));
      return without && without.cost <= cost
        ? without
        : { cost, pairs: [...before.pairs, [man, defender]] };
    });
  }
  return best.at(-1)?.pairs ?? [];
}

/** Lines a man has of his own, which keep him from being asked to stay in. */
function hasOwnLine(play: PlayDocument, playerId: string): boolean {
  return play.paths.some(
    (path) =>
      path.playerId === playerId &&
      !isProtectionBlock(path) &&
      path.heldLine === undefined &&
      path.variant !== "alternate" &&
      path.trigger !== "scramble" &&
      path.kind !== "motion" &&
      path.kind !== "ball",
  );
}

/** Who stays in to help the line under this call, job or no job. */
function helpersFor(play: PlayDocument, call: ProtectionKey) {
  if (call === "empty") return [];
  return coverableReceivers(play)
    .filter(
      ({ kind }) => kind === "back" || (call === "max" && kind === "tight"),
    )
    .map(({ player }) => player);
}

const slideSideOf = (call: ProtectionKey): -1 | 0 | 1 =>
  call === "slideleft" || call === "halfleft"
    ? -1
    : call === "slideright" || call === "halfright"
      ? 1
      : 0;

/**
 * What the protection asks of each man, by his id. The defenders are taken in
 * order: the men on the line from the inside out, then the Mike, then the
 * rest of the box. A Mike the Coach picked comes before them all. The line
 * takes as many as it has men for, and the men who stay in take the next.
 */
export function protectionJobsOf(
  play: PlayDocument,
): ReadonlyMap<string, ProtectionJob> {
  const jobs = new Map<string, ProtectionJob>();
  const call = protectionCallOf(play)?.key;
  const line = lineOf(play);
  if (call === undefined) return jobs;

  const ball = defensiveFieldOf(play).ballLateralYards;
  const { rushers, box, mike } = protectionThreatsOf(play);
  const { mike: picked, double, free } = play.protection!;
  const rank = (man: Player): number =>
    man.id === picked ? 0 : rushers.includes(man) ? 1 : man === mike ? 2 : 3;
  const threats = [...new Set([...rushers, ...(mike ? [mike] : []), ...box])]
    .filter(({ id }) => id !== free)
    .sort(
      (left, right) =>
        rank(left) - rank(right) ||
        Math.abs(across(left) - ball) - Math.abs(across(right) - ball),
    );
  const left = new Set(threats);

  // Two neighbors on one man come first, whatever the rest of the line does.
  const doubled = threats.find(
    (man) => man.id === double && rushers.includes(man),
  );
  if (doubled) {
    const reach = (index: number) =>
      Math.abs(across(line[index]!) - across(doubled)) +
      Math.abs(across(line[index + 1]!) - across(doubled));
    const pairs = line.slice(1).map((_, index) => index);
    const at = pairs.reduce<number | undefined>(
      (best, index) =>
        best === undefined || reach(index) < reach(best) ? index : best,
      undefined,
    );
    if (at !== undefined) {
      for (const man of line.slice(at, at + 2)) {
        jobs.set(man.id, { job: "double", on: doubled.id });
      }
      left.delete(doubled);
    }
  }

  const side = slideSideOf(call);
  const center = nearestTo(line, ball);
  const slides = (man: Player): boolean =>
    side !== 0 &&
    (call === "slideleft" ||
      call === "slideright" ||
      (across(man) - across(center!)) * side >= 0);
  const sliding = line.filter(slides);
  // A slide blocks the ground from its last man to the side it goes.
  const edge =
    sliding.length === 0
      ? undefined
      : across(side < 0 ? sliding.at(-1)! : sliding[0]!);
  const isSlideSide = (man: Player): boolean =>
    edge !== undefined && (across(man) - edge) * side >= -HEAD_UP_YARDS;
  const idle = sliding.filter(({ id }) => !jobs.has(id));
  for (const man of idle) jobs.set(man.id, { job: "slide" });
  [...left]
    .filter(isSlideSide)
    .slice(0, idle.length)
    .forEach((man) => left.delete(man));

  const manned = line.filter(({ id }) => !jobs.has(id));
  const theirs = [...left]
    .filter((man) => !isSlideSide(man))
    .slice(0, manned.length)
    .sort(byLateral);
  for (const man of manned) jobs.set(man.id, { job: "set" });
  for (const [man, defender] of matched(manned, theirs)) {
    jobs.set(man.id, { job: "set", on: defender.id });
    left.delete(defender);
  }

  // The men who stay in take who is left, the side nobody slid to first.
  const helpers = new Set(
    helpersFor(play, call).filter(({ id }) => !hasOwnLine(play, id)),
  );
  while (helpers.size > 0) {
    const gapOf = (man: Player) =>
      Math.min(
        ...[...helpers].map((helper) => Math.abs(across(helper) - across(man))),
      );
    const next = [...left].sort(
      (one, other) =>
        rank(one) - rank(other) ||
        Number(isSlideSide(one)) - Number(isSlideSide(other)) ||
        gapOf(one) - gapOf(other) ||
        Math.abs(across(one) - ball) - Math.abs(across(other) - ball),
    )[0];
    const helper = next
      ? nearestTo([...helpers], across(next))!
      : [...helpers][0]!;
    jobs.set(helper.id, { job: "set", ...(next ? { on: next.id } : {}) });
    helpers.delete(helper);
    if (next) left.delete(next);
  }
  return jobs;
}

/** How a set is drawn: how far back, and how far it leans to his man. */
const SET_DEPTH_YARDS = 1.6;
const SET_LEAN_YARDS = 0.9;
/** A back steps up to the line rather than back from it. */
const STEP_UP_YARDS = 1.6;
const SLIDE_LATERAL_YARDS = 1.25;
const SLIDE_DEPTH_YARDS = 0.9;
/** Two men meet the one they double this far to each side of him. */
const DOUBLE_SHOULDER_YARDS = 0.35;
const DOUBLE_SHORT_YARDS = 0.5;

const clamp = (value: number, most: number): number =>
  Math.max(-most, Math.min(most, value));

/** The block a job draws for this man, from where he is at the snap. */
function blockPoints(
  play: PlayDocument,
  player: Player,
  { job, on }: ProtectionJob,
): readonly Coordinate[] {
  const from = snapSpotOf(play, player.id);
  const target = play.players.find(({ id }) => id === on)?.position;
  const lean = target ? target.lateralYards - from.lateralYards : 0;
  const end = (): Coordinate => {
    if (job === "slide") {
      const side = slideSideOf(protectionCallOf(play)!.key);
      return {
        lateralYards: from.lateralYards + side * SLIDE_LATERAL_YARDS,
        depthYards: from.depthYards - SLIDE_DEPTH_YARDS,
      };
    }
    if (job === "double" && target) {
      return {
        lateralYards:
          target.lateralYards - Math.sign(lean) * DOUBLE_SHOULDER_YARDS,
        depthYards: target.depthYards - DOUBLE_SHORT_YARDS,
      };
    }
    const isBack = coverableReceivers(play).some(
      (man) => man.player.id === player.id && man.kind === "back",
    );
    return {
      lateralYards: from.lateralYards + clamp(lean, SET_LEAN_YARDS),
      depthYards: from.depthYards + (isBack ? STEP_UP_YARDS : -SET_DEPTH_YARDS),
    };
  };
  return [from, holdInsideSidelines(play.fieldProfile, end())];
}

const samePoints = (
  left: readonly Coordinate[],
  right: readonly Coordinate[],
): boolean =>
  left.length === right.length &&
  left.every(
    (point, index) =>
      Math.abs(point.lateralYards - right[index]!.lateralYards) < 0.001 &&
      Math.abs(point.depthYards - right[index]!.depthYards) < 0.001,
  );

const withoutLines = (
  play: PlayDocument,
  isGone: (path: MovementPath) => boolean,
): PlayDocument => {
  const gone = play.paths.filter(isGone).map(({ id }) => id);
  return gone.length === 0
    ? play
    : applyPlayCommand(play, deletePathsCommand(play, gone));
};

/** The same Play with its protection as given, or with none. */
function withProtection(
  play: PlayDocument,
  protection: Protection | undefined,
): PlayDocument {
  const rest: Partial<PlayDocument> = { ...play };
  delete rest.protection;
  return {
    ...(rest as PlayDocument),
    ...(protection === undefined ? {} : { protection }),
  };
}

/** A route its man was kept in from, drawn as his route again. */
function runAgain({ heldLine, ...route }: MovementPath): MovementPath {
  delete route.variant;
  return heldLine === undefined
    ? route
    : { ...route, style: { ...route.style, line: heldLine } };
}

/** Every route a man was kept in from goes back to being his route. */
function routesGivenBack(
  play: PlayDocument,
  isBack: (playerId: string) => boolean = () => true,
): PlayDocument {
  if (!play.paths.some(({ heldLine }) => heldLine !== undefined)) return play;
  return {
    ...play,
    paths: play.paths.map((path) => {
      if (path.heldLine === undefined || !isBack(path.playerId)) return path;
      if (!hasOwnLine(play, path.playerId)) return runAgain(path);
      // Given another route in the meantime, he keeps this one dotted as an
      // alternate to it.
      const alternate = { ...path };
      delete alternate.heldLine;
      return alternate;
    }),
  };
}

/** The routes of the men a call keeps in, dotted while they block. */
function routesHeld(play: PlayDocument, call: ProtectionKey): PlayDocument {
  if (call !== "max") return play;
  const staying = new Set(helpersFor(play, call).map(({ id }) => id));
  return {
    ...play,
    paths: play.paths.map((path) =>
      staying.has(path.playerId) &&
      path.kind === "route" &&
      path.variant !== "alternate"
        ? {
            ...path,
            variant: "alternate" as const,
            heldLine: path.style.line,
            style: { ...path.style, line: "dotted" as const },
          }
        : path,
    ),
  };
}

/** Each block a protection drew, redrawn for the job its man has now. */
function redrawn(play: PlayDocument): PlayDocument {
  const jobs = protectionJobsOf(play);
  const kept = withoutLines(
    play,
    (path) =>
      isProtectionBlock(path) &&
      (!jobs.has(path.playerId) || hasOwnBlock(play, path.playerId)),
  );
  const men = new Map(kept.players.map((player) => [player.id, player]));
  let changed = false;
  const paths = kept.paths.map((path) => {
    const job = isProtectionBlock(path) ? jobs.get(path.playerId) : undefined;
    if (!job) return path;
    const points = blockPoints(kept, men.get(path.playerId)!, job);
    const isSame =
      samePoints(points, path.points) &&
      canonicalStringify(job) === canonicalStringify(path.protection);
    if (isSame) return path;
    changed = true;
    return { ...path, points: [...points], protection: job };
  });
  return changed ? { ...kept, paths } : kept;
}

/** Whether the Coach gave this lineman a block of his own. */
const hasOwnBlock = (play: PlayDocument, playerId: string): boolean =>
  play.paths.some(
    (path) =>
      path.playerId === playerId &&
      path.kind === "block" &&
      !isProtectionBlock(path) &&
      path.trigger !== "scramble",
  );

/** Whether a lineman is off the protection on a block of his own. */
export function hasOwnBlocksUnderProtection(play: PlayDocument): boolean {
  return (
    protectionCallOf(play) !== undefined &&
    lineOf(play).some(({ id }) => hasOwnBlock(play, id))
  );
}

/**
 * The Play under this protection: every man it has a job for is given his
 * block, and the men it no longer keeps in get their routes back. A lineman's
 * own block stays unless `replacesOwn` is set.
 */
export function applyProtection(
  play: PlayDocument,
  protection: Protection,
  createId: (prefix: string) => string,
  {
    replacesOwn,
    only,
  }: {
    readonly replacesOwn: boolean;
    /** The one man to give his block back. Left out, everyone gets his. */
    readonly only?: readonly string[];
  },
): PlayDocument {
  const line = new Set(lineOf(play).map(({ id }) => id));
  const call = protectionCallOf({ protection });
  if (line.size === 0 || !call) return play;
  const cleared = replacesOwn
    ? withoutLines(
        play,
        (path) =>
          line.has(path.playerId) &&
          path.kind === "block" &&
          !isProtectionBlock(path) &&
          path.trigger !== "scramble",
      )
    : play;
  const called = redrawn(
    withProtection(routesHeld(routesGivenBack(cleared), call.key), protection),
  );
  const drawn = new Set(
    called.paths.filter(isProtectionBlock).map(({ playerId }) => playerId),
  );
  const added = [...protectionJobsOf(called)].flatMap(
    ([playerId, job]): MovementPath[] => {
      if (drawn.has(playerId) || hasOwnBlock(called, playerId)) return [];
      if (only && !only.includes(playerId)) return [];
      const player = called.players.find(({ id }) => id === playerId)!;
      return [
        {
          id: createId("path"),
          kind: "block",
          playerId,
          points: [...blockPoints(called, player, job)],
          branches: [],
          style: { line: "solid", ending: "bar", color: "ink" },
          protection: job,
        },
      ];
    },
  );
  return added.length === 0
    ? called
    : { ...called, paths: [...called.paths, ...added] };
}

/** The protection taken off: its blocks go and the routes it held come back. */
export function removeProtection(play: PlayDocument): PlayDocument {
  return withProtection(
    routesGivenBack(withoutLines(play, isProtectionBlock)),
    undefined,
  );
}

/** A block's shape apart from where its man stands. */
const shapeOf = ({ points }: MovementPath): readonly Coordinate[] =>
  points.map(({ lateralYards, depthYards }) => ({
    lateralYards: lateralYards - points[0]!.lateralYards,
    depthYards: depthYards - points[0]!.depthYards,
  }));

/**
 * The blocks and the held routes the Coach reshaped, which are his own from
 * then on. A line that moved with its man, or with the whole Play turned
 * over, was not reshaped.
 */
function reshapedByHand(
  before: PlayDocument,
  after: PlayDocument,
): ReadonlySet<string> {
  const same = (left: unknown, right: unknown) =>
    canonicalStringify(left ?? null) === canonicalStringify(right ?? null);
  const spots = (play: PlayDocument) =>
    play.players
      .filter(({ unit }) => unit !== "defense")
      .map(({ id, position }) => ({ id, position }));
  if (
    !same(before.protection, after.protection) ||
    !same(spots(before), spots(after))
  ) {
    return new Set();
  }
  const was = new Map(before.paths.map((path) => [path.id, path]));
  return new Set(
    after.paths
      .filter((path) => {
        const old = was.get(path.id);
        return (
          old !== undefined &&
          ((isProtectionBlock(path) && isProtectionBlock(old)) ||
            (path.heldLine !== undefined && old.heldLine !== undefined)) &&
          (path.kind !== old.kind || !samePoints(shapeOf(old), shapeOf(path)))
        );
      })
      .map(({ id }) => id),
  );
}

/**
 * The protection kept true after an edit, in the same step: a front that
 * moved is blocked where it stands now. A call that gives the whole line
 * other blocks takes the protection off with everything it kept in.
 */
export function settleProtection(
  before: PlayDocument,
  after: PlayDocument,
): PlayDocument {
  const isTouched =
    after.protection !== undefined ||
    after.paths.some(({ heldLine }) => heldLine !== undefined);
  if (!isTouched || before === after) return after;
  const own = reshapedByHand(before, after);
  const play: PlayDocument =
    own.size === 0
      ? after
      : {
          ...after,
          paths: after.paths.map((path) => {
            if (!own.has(path.id)) return path;
            // A route he was kept in from is his to run again.
            if (path.heldLine !== undefined) return runAgain(path);
            const his = { ...path };
            delete his.protection;
            return his;
          }),
        };
  // A call a newer Chalk named is left as that version drew it.
  if (play.protection && !protectionCallOf(play)) return play;
  const line = new Set(lineOf(play).map(({ id }) => id));
  const isBlocking = play.paths.some(
    (path) => isProtectionBlock(path) && line.has(path.playerId),
  );
  if (!play.protection || !isBlocking) return removeProtection(play);

  const onField = new Set(play.players.map(({ id }) => id));
  const { call, double, free, mike } = play.protection;
  const standing = (id: string | undefined) =>
    id !== undefined && onField.has(id) ? id : undefined;
  const settled = redrawn(
    withProtection(
      play,
      protectionWith(call, {
        mike: standing(mike),
        double: standing(double),
        free: standing(free),
      }),
    ),
  );
  const staying = new Set(
    settled.paths.filter(isProtectionBlock).map(({ playerId }) => playerId),
  );
  return routesGivenBack(settled, (playerId) => !staying.has(playerId));
}

/** Whom a protection is adjusted for. */
export type ProtectionTarget = "mike" | "double" | "free";

/** A protection with the targets given, and no field for a target left out. */
export function protectionWith(
  call: string,
  targets: Readonly<Partial<Record<ProtectionTarget, string | undefined>>>,
): Protection {
  const { double, free, mike } = targets;
  return {
    call,
    ...(mike === undefined ? {} : { mike }),
    ...(double === undefined ? {} : { double }),
    ...(free === undefined ? {} : { free }),
  };
}

/**
 * What a protection's block is called: "Slide left", "Double on T", or "Pass
 * set on E" for the man he has. Without the Play it leaves out the man.
 */
export function protectionBlockName(
  path: MovementPath,
  players: readonly Player[] = [],
): string | undefined {
  if (!path.protection) return undefined;
  const { job, on } = path.protection;
  const letter = players.find(({ id }) => id === on)?.label.trim();
  if (job === "slide") {
    const side =
      path.points.at(-1)!.lateralYards < path.points[0]!.lateralYards
        ? "left"
        : "right";
    return `Slide ${side}`;
  }
  const name = job === "double" ? "Double" : "Pass set";
  return letter ? `${name} on ${letter}` : name;
}
