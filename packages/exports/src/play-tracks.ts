import {
  evaluatePlayAt,
  planPlay,
  playIsAnimatable,
  PRODUCT_NAME,
  type Coordinate,
  type PlayDocument,
} from "@chalk/domain";

import { playFileBase } from "./animation-export";

/*
 * A Play as a "tracks" chart source: where each man and the ball is at each
 * moment of Chalk's own playback, as one JSON object. The arc-sport-chart
 * tool (andysolomon/arc-skills) draws that as a picture, a page that plays,
 * or a film. Nothing is drawn here.
 *
 * A Play has no yard line of its own: it is drawn from the line of
 * scrimmage. So the ground is a plain rectangle measured from that line, the
 * way the Play is stored, and no part of the field is made up for it.
 */

/** How far apart the moments are, when the Play is short enough to allow it. */
export const PLAY_TRACKS_STEP_MS = 100;

/** The chart tool takes this many points on one track. */
export const MOST_TRACK_POINTS = 600;

/** Grass shown beyond the deepest and the shallowest man. */
const MARGIN_YARDS = 2;

/** The ground's ends, and its lines, fall on whole fives. */
const TICK_YARDS = 5;

export type PlayTrackSide = "O" | "D";

export interface PlayTrackPoint {
  /** Seconds from the start of the playback, which is before the snap when there is motion. */
  readonly t: number;
  /** Yards past the line of scrimmage, below zero behind it. */
  readonly x: number;
  /** Yards from the sideline on the offense's left. */
  readonly y: number;
}

export interface PlayTrack {
  readonly side?: PlayTrackSide;
  readonly label?: string;
  readonly ball?: true;
  readonly points: readonly PlayTrackPoint[];
}

export interface PlayTracksSource {
  readonly chart: "tracks";
  readonly title: string;
  readonly note: string;
  readonly surface: "plane";
  /** The offense goes up the page, as the editor draws it. */
  readonly orient: "up";
  readonly plane: {
    readonly x: readonly [number, number];
    readonly y: readonly [number, number];
    readonly unit: "yd";
    readonly tick: number;
    readonly lines: readonly { readonly x: number; readonly label: string }[];
  };
  readonly duration: number;
  readonly sides: readonly {
    readonly id: PlayTrackSide;
    readonly name: string;
  }[];
  readonly tracks: readonly PlayTrack[];
}

const SIDES: Readonly<
  Record<PlayDocument["players"][number]["unit"], PlayTrackSide>
> = {
  offense: "O",
  defense: "D",
};

const SIDE_NAMES: Readonly<Record<PlayTrackSide, string>> = {
  O: "Offense",
  D: "Defense",
};

/** A hundredth of a yard is a third of an inch, and keeps the file small. */
function rounded(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * The moments to write down: every step from the first motion to the end,
 * and the end itself, which is rarely on a step. A Play too long for the
 * chart tool's limit is stepped more coarsely.
 */
function sampleTimes(startMs: number, endMs: number): readonly number[] {
  const length = endMs - startMs;
  const stepMs = Math.max(
    PLAY_TRACKS_STEP_MS,
    Math.ceil(length / (MOST_TRACK_POINTS - 2)),
  );
  const times: number[] = [];
  for (let atMs = startMs; atMs < endMs; atMs += stepMs) times.push(atMs);
  times.push(endMs);
  return times;
}

function samePlace(left: PlayTrackPoint, right: PlayTrackPoint): boolean {
  return left.x === right.x && left.y === right.y;
}

/**
 * A man standing still needs no point for each moment he stands there: only
 * the moments he stops and starts, or one point if he never moves.
 */
function withoutStandingStill(
  points: readonly PlayTrackPoint[],
): readonly PlayTrackPoint[] {
  const first = points[0];
  if (!first) return points;
  if (points.every((point) => samePlace(point, first))) return [first];
  return points.filter((point, index) => {
    const before = points[index - 1];
    const after = points[index + 1];
    return (
      !before || !after || !samePlace(point, before) || !samePlace(point, after)
    );
  });
}

/**
 * The Play as tracks, or nothing when nobody in it moves: a chart of tracks
 * that never move is not a chart, and the still picture is a diagram export.
 */
export function playTracksSource(
  play: PlayDocument,
): PlayTracksSource | undefined {
  if (!playIsAnimatable(play)) return undefined;
  const plan = planPlay(play);
  if (plan.endMs <= plan.startMs) return undefined;

  const half = play.fieldProfile.widthYards / 2;
  const seconds = (atMs: number) => (atMs - plan.startMs) / 1000;
  const at = (atMs: number, place: Coordinate): PlayTrackPoint => ({
    t: seconds(atMs),
    x: rounded(place.depthYards),
    y: rounded(half + place.lateralYards),
  });

  const byPlayer = new Map<string, PlayTrackPoint[]>(
    play.players.map((player) => [player.id, []]),
  );
  const ball: PlayTrackPoint[] = [];
  for (const atMs of sampleTimes(plan.startMs, plan.endMs)) {
    const frame = evaluatePlayAt(play, atMs, plan);
    for (const player of play.players) {
      const place = frame.playerPositions[player.id];
      if (place) byPlayer.get(player.id)?.push(at(atMs, place));
    }
    if (frame.ball) ball.push(at(atMs, frame.ball));
  }

  const tracks: PlayTrack[] = play.players.map((player) => {
    const label = player.label.trim();
    return {
      side: SIDES[player.unit],
      ...(label ? { label } : {}),
      points: withoutStandingStill(byPlayer.get(player.id) ?? []),
    };
  });
  if (ball.length > 0) {
    tracks.push({ ball: true, points: withoutStandingStill(ball) });
  }

  const everyPoint = tracks.flatMap((track) => track.points);
  const depths = everyPoint.map((point) => point.x);
  const across = everyPoint.map((point) => point.y);
  const from =
    Math.floor((Math.min(0, ...depths) - MARGIN_YARDS) / TICK_YARDS) *
    TICK_YARDS;
  const to =
    Math.ceil((Math.max(0, ...depths) + MARGIN_YARDS) / TICK_YARDS) *
    TICK_YARDS;

  const used = new Set(tracks.map((track) => track.side));
  const snap =
    plan.startMs < 0 ? ` The snap is at ${seconds(0).toFixed(1)} s.` : "";

  return {
    chart: "tracks",
    title: play.name || "Play",
    note: `From ${PRODUCT_NAME}. Yards from the line of scrimmage, the offense going up the page.${snap}`,
    surface: "plane",
    orient: "up",
    plane: {
      x: [from, to],
      // A man the Coach drew past a sideline is still on the picture.
      y: [
        Math.min(0, Math.floor(Math.min(...across))),
        Math.max(play.fieldProfile.widthYards, Math.ceil(Math.max(...across))),
      ],
      unit: "yd",
      tick: TICK_YARDS,
      lines: [{ x: 0, label: "Line of scrimmage" }],
    },
    duration: seconds(plan.endMs),
    sides: (["O", "D"] as const)
      .filter((id) => used.has(id))
      .map((id) => ({ id, name: SIDE_NAMES[id] })),
    tracks,
  };
}

export function playTracksFileName(playName: string): string {
  return `${playFileBase(playName)}-tracks.json`;
}
