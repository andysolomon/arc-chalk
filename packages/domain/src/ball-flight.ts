import { isLineman } from "./classifications";
import { assignRoles, offensivePlayers } from "./formations";
import {
  distance,
  legacyDepthSpanToYards,
  legacyLateralSpanToYards,
  pointAtGeometryDistance,
  type PathGeometry,
} from "./geometry";
import { snapperOf } from "./line-of-scrimmage";
import type { Color, Coordinate, PlayDocument, Player } from "./schema";

/**
 * Where the football is while a Play runs.
 *
 * It waits on the line of scrimmage, goes to the man taking the snap, and
 * rides with whoever has it. It only ever leaves a man along a Ball line the
 * Coach drew: Chalk does not guess who a throw is for, because a ball in the
 * wrong hands teaches the wrong Play.
 *
 * All of it is settled when the Play is planned, so any time on the timeline
 * can be asked for directly (ADR 0028).
 */

/**
 * Where a man carries it, off his own mark: low on one side, so it covers
 * neither the letter on him nor the words under him.
 */
const CARRY: Coordinate = Object.freeze({
  lateralYards: legacyLateralSpanToYards(12),
  depthYards: -legacyDepthSpanToYards(9),
});

/** How near the end of a Ball line a man has to be to have the ball. */
const REACH_YARDS = 2;

/** How long he takes to gather a ball that got there before he did. */
const GATHER_MS = 150;

/** Shortest a snap can take, so one from under centre still reads. */
const MIN_SNAP_MS = 120;

/**
 * How lately he can have run through the spot and still be the man it is for.
 * A back leaves on his own count, so by the time a snap and a handoff have
 * reached the mesh he is usually a stride or two past it.
 */
const JUST_LEFT_MS = 1000;

/** How finely the times either side of the ball getting there are searched. */
const SEARCH_STEP_MS = 20;

export type BallStage =
  | {
      readonly kind: "resting";
      readonly startMs: number;
      readonly position: Coordinate;
    }
  | {
      readonly kind: "held";
      readonly startMs: number;
      readonly playerId: string;
    }
  | {
      readonly kind: "travelling";
      readonly startMs: number;
      readonly durationMs: number;
      readonly from: Coordinate;
      readonly to: Coordinate;
      /** The line it follows. Absent, it goes straight there. */
      readonly along?: PathGeometry;
    };

export interface BallPlan {
  /** In time order; the last one that has started is the one showing. */
  readonly stages: readonly BallStage[];
  /** The colour of the first line it leaves on, and ink if it never does. */
  readonly color: Color;
  /**
   * When each Ball line it follows actually starts. A Delay is counted from
   * the snap, but nobody can throw a ball that has not reached him yet.
   */
  readonly releaseMs: ReadonlyMap<string, number>;
  /** When it last changes hands or comes to rest. */
  readonly settledMs: number;
}

/** A Ball line, timed as the Coach asked for it. */
export interface BallLine {
  readonly pathId: string;
  readonly playerId: string;
  readonly color: Color;
  readonly geometry: PathGeometry;
  readonly startMs: number;
  readonly durationMs: number;
}

export interface BallPlanInput {
  readonly play: PlayDocument;
  readonly lines: readonly BallLine[];
  readonly positionAt: (player: Player, atMs: number) => Coordinate;
  readonly startMs: number;
  /** When the last man on the field stops moving. */
  readonly playersSettledMs: number;
  readonly yardsPerSecond: number;
}

const add = (left: Coordinate, right: Coordinate): Coordinate => ({
  lateralYards: left.lateralYards + right.lateralYards,
  depthYards: left.depthYards + right.depthYards,
});

const isDefender = ({ unit }: Player): boolean => unit === "defense";

export function planBall(input: BallPlanInput): BallPlan | undefined {
  const { play, positionAt, startMs, playersSettledMs, yardsPerSecond } = input;
  const offense = offensivePlayers(play);
  const roles = assignRoles(offense);
  const center = snapperOf(offense);
  const quarterback = offense.find((_, index) => roles[index] === "QB");
  // A blocker standing at the mesh is not the man the handoff is for.
  const canReceive = (player: Player): boolean =>
    !isLineman(player) && player.id !== center?.id;
  const waiting = input.lines
    .flatMap((line) => {
      const owner = play.players.find(({ id }) => id === line.playerId);
      return owner ? [{ ...line, owner }] : [];
    })
    .sort((left, right) => left.startMs - right.startMs);

  // The quarterback takes the snap unless the only offensive Ball lines
  // belong to somebody else, in which case it was snapped to that man.
  const offensive = waiting.filter(({ owner }) => !isDefender(owner));
  const taker =
    quarterback &&
    (offensive.length === 0 ||
      offensive.some(({ owner }) => owner.id === quarterback.id))
      ? quarterback
      : (offensive[0]?.owner ?? (center ? undefined : waiting[0]?.owner));
  if (!center && !taker) return undefined;

  const carriedBy = (player: Player, atMs: number): Coordinate =>
    add(positionAt(player, atMs), CARRY);

  const stages: BallStage[] = [];
  const releaseMs = new Map<string, number>();
  let color: Color | undefined;
  let holder: Player | undefined;
  let sinceMs = 0;
  let ball: ((atMs: number) => Coordinate) | undefined;

  const give = (player: Player, atMs: number): void => {
    stages.push({ kind: "held", startMs: atMs, playerId: player.id });
    holder = player;
    sinceMs = atMs;
    ball = (whenMs) => carriedBy(player, whenMs);
  };

  if (center) {
    const spot: Coordinate = {
      lateralYards: center.position.lateralYards,
      depthYards: 0,
    };
    stages.push({ kind: "resting", startMs, position: spot });
    if (offensive.some(({ owner }) => owner.id === center.id)) {
      // The Coach drew the snap himself, so it goes where he drew it.
      holder = center;
      ball = () => spot;
    } else if (taker) {
      const durationMs = Math.max(
        MIN_SNAP_MS,
        Math.round(
          (distance(spot, carriedBy(taker, 0)) / yardsPerSecond) * 1000,
        ),
      );
      stages.push({
        kind: "travelling",
        startMs: 0,
        durationMs,
        from: spot,
        to: carriedBy(taker, durationMs),
      });
      give(taker, durationMs);
    }
  } else if (taker) {
    give(taker, startMs);
  }

  while (holder && ball) {
    const thrower: Player = holder;
    const next = waiting.findIndex(({ owner }) => owner.id === thrower.id);
    if (next < 0) break;
    const line = waiting.splice(next, 1)[0]!;
    const leavesMs = Math.max(line.startMs, sinceMs);
    const arrivesMs = leavesMs + line.durationMs;
    const landing = line.geometry.points.at(-1)!;
    const inReach = (atMs: number): Player | undefined =>
      play.players
        .filter(
          (player) =>
            player.id !== thrower.id &&
            isDefender(player) === isDefender(thrower) &&
            canReceive(player),
        )
        .map((player) => ({
          player,
          yards: distance(positionAt(player, atMs), landing),
        }))
        .filter(({ yards }) => yards <= REACH_YARDS)
        .sort((left, right) => left.yards - right.yards)[0]?.player;

    // Whoever is at the end of the line nearest in time to the ball getting
    // there: already there, about to be, or just gone through.
    let receiver: Player | undefined;
    let offsetMs = 0;
    const searchMs = Math.max(playersSettledMs - arrivesMs, 0) + JUST_LEFT_MS;
    for (
      let gapMs = 0;
      !receiver && gapMs <= searchMs;
      gapMs += SEARCH_STEP_MS
    ) {
      receiver = inReach(arrivesMs + gapMs);
      offsetMs = gapMs;
      if (!receiver && gapMs <= JUST_LEFT_MS) {
        receiver = inReach(arrivesMs - gapMs);
        offsetMs = -gapMs;
      }
    }

    const met = receiver !== undefined && offsetMs <= 0;
    stages.push({
      kind: "travelling",
      startMs: leavesMs,
      durationMs: line.durationMs,
      from: ball(leavesMs),
      to: receiver && met ? carriedBy(receiver, arrivesMs) : landing,
      along: line.geometry,
    });
    releaseMs.set(line.pathId, leavesMs);
    color ??= line.color;
    if (receiver && met) {
      give(receiver, arrivesMs);
      continue;
    }

    // Nobody is there yet, so it waits where the line ends.
    stages.push({ kind: "resting", startMs: arrivesMs, position: landing });
    holder = undefined;
    sinceMs = arrivesMs;
    if (receiver) {
      const reachedMs = arrivesMs + offsetMs;
      stages.push({
        kind: "travelling",
        startMs: reachedMs,
        durationMs: GATHER_MS,
        from: landing,
        to: carriedBy(receiver, reachedMs + GATHER_MS),
      });
      give(receiver, reachedMs + GATHER_MS);
    }
  }

  return { stages, color: color ?? "ink", releaseMs, settledMs: sinceMs };
}

/**
 * Where the ball is at an absolute time. The man holding it is looked up
 * rather than planned, so it is wherever that frame has put him.
 */
export function ballAt(
  plan: BallPlan,
  atMs: number,
  playerPositions: Readonly<Record<string, Coordinate>>,
): Coordinate | undefined {
  const stage =
    plan.stages.filter(({ startMs }) => startMs <= atMs).at(-1) ??
    plan.stages[0];
  if (!stage) return undefined;
  if (stage.kind === "resting") return stage.position;
  if (stage.kind === "held") {
    const position = playerPositions[stage.playerId];
    return position && add(position, CARRY);
  }

  const progress = Math.min(1, (atMs - stage.startMs) / stage.durationMs);
  const { from, to, along } = stage;
  const start = along?.points[0] ?? from;
  const end = along?.points.at(-1) ?? to;
  const point = along
    ? pointAtGeometryDistance(along, along.lengthYards * progress)
    : {
        lateralYards:
          from.lateralYards + (to.lateralYards - from.lateralYards) * progress,
        depthYards:
          from.depthYards + (to.depthYards - from.depthYards) * progress,
      };
  // The line was drawn from where he lined up to where the Coach aimed. The
  // ball leaves from the hand it is actually in and arrives in the one it
  // reaches. What those are off by is cubed away, so it is made up close to
  // each hand and the ball is on the line the Coach drew in between.
  const ease = (axis: keyof Coordinate): number =>
    point[axis] +
    (from[axis] - start[axis]) * (1 - progress) ** 3 +
    (to[axis] - end[axis]) * progress ** 3;
  return { lateralYards: ease("lateralYards"), depthYards: ease("depthYards") };
}
