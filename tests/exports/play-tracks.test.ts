/*
 * A Play written out for a chart tool that draws how men and the ball moved
 * (arc-sport-chart's "tracks"). No screen reaches this export, so it is tested
 * alone. The ways it could fail were written down before the code, and each
 * test below names the one it catches:
 *
 *  1. Motion runs before the snap, so Chalk's clock starts below zero. The
 *     chart tool refuses a point before 0 seconds.
 *  2. A man split to the offense's right comes out on the left of the picture.
 *  3. A man who never moves is left out, and the picture shows ten men.
 *  4. A Play whose length is not a whole number of steps loses its last step,
 *     and every route stops short of where the Coach drew its end.
 *  5. A route runs past the ground the chart is given, and the tool clips it
 *     or refuses it.
 *  6. A Play nobody could have the ball in gets a ball anyway.
 *  7. The Shadow's men are given the Play's own side.
 *  8. A Play nobody moves in becomes a chart the tool refuses, because its
 *     tracks never move.
 *  9. A field that is not 53 1/3 yards wide is drawn at 53 1/3.
 * 10. A long Play has more steps on one track than the chart tool takes.
 */
import {
  evaluatePlayAt,
  planPlay,
  stickThunderPlay,
  type MovementPath,
  type PlayDocument,
  type Player,
} from "@chalk/domain";
import {
  MOST_TRACK_POINTS,
  playTracksFileName,
  playTracksSource,
  type PlayTracksSource,
} from "@chalk/exports";
import { describe, expect, it } from "vitest";

const WIDTH = stickThunderPlay.fieldProfile.widthYards;

const receiver: Player = {
  id: "wr",
  unit: "offense",
  position: { lateralYards: 12, depthYards: 0 },
  symbol: "circle",
  label: "Z",
  sublabel: "",
  fill: "none",
  color: "ink",
};

const quarterback: Player = {
  ...receiver,
  id: "qb",
  label: "QB",
  position: { lateralYards: 0, depthYards: -5 },
};

const safety: Player = {
  ...receiver,
  id: "fs",
  unit: "defense",
  label: "FS",
  position: { lateralYards: 0, depthYards: 12 },
};

function path(
  partial: Partial<MovementPath> & Pick<MovementPath, "points">,
): MovementPath {
  return {
    id: "route-1",
    kind: "route",
    playerId: "wr",
    branches: [],
    style: { line: "solid", ending: "arrow", color: "ink" },
    ...partial,
  };
}

function playOf(
  players: readonly Player[],
  paths: readonly MovementPath[],
): PlayDocument {
  return {
    ...stickThunderPlay,
    id: "play-tracks",
    name: "Tracks fixture",
    players: [...players],
    paths: [...paths],
    labels: [],
    assignments: [],
  };
}

const go = path({
  points: [
    { lateralYards: 12, depthYards: 0 },
    { lateralYards: 12, depthYards: 14 },
  ],
});

function sourceOf(play: PlayDocument): PlayTracksSource {
  const source = playTracksSource(play);
  if (!source) throw new Error("The Play has no tracks.");
  return source;
}

function trackOf(source: PlayTracksSource, label: string) {
  const track = source.tracks.find((each) => each.label === label);
  if (!track) throw new Error(`No track is labelled ${label}.`);
  return track;
}

describe("a Play as tracks", () => {
  it("1. counts time from the first motion, never below zero, and says when the snap is", () => {
    const jet = path({
      id: "jet",
      kind: "motion",
      points: [
        { lateralYards: 12, depthYards: 0 },
        { lateralYards: 4, depthYards: 0 },
      ],
    });
    const after = path({
      id: "go",
      points: [
        { lateralYards: 4, depthYards: 0 },
        { lateralYards: 4, depthYards: 14 },
      ],
    });
    const play = playOf([receiver, quarterback], [jet, after]);
    const plan = planPlay(play);
    expect(plan.startMs).toBeLessThan(0);

    const source = sourceOf(play);
    const times = source.tracks.flatMap((track) =>
      track.points.map((point) => point.t),
    );
    expect(Math.min(...times)).toBe(0);
    expect(source.duration).toBe((plan.endMs - plan.startMs) / 1000);
    expect(Math.max(...times)).toBe(source.duration);
    expect(source.note).toContain(
      `The snap is at ${(-plan.startMs / 1000).toFixed(1)} s.`,
    );
    // With nothing before the snap there is nothing to say about it.
    expect(sourceOf(playOf([receiver], [go])).note).not.toContain("snap");
  });

  it("2. keeps a man on the offense's right on the right, with the offense going up the page", () => {
    const source = sourceOf(playOf([receiver, quarterback], [go]));
    expect(source.orient).toBe("up");
    // Across runs from the left edge as the offense looks downfield.
    const wide = trackOf(source, "Z").points[0]!;
    expect(wide.x).toBe(0);
    expect(wide.y).toBeCloseTo(WIDTH / 2 + 12, 2);
    expect(wide.y).toBeGreaterThan(WIDTH / 2);
    const middle = trackOf(source, "QB").points[0]!;
    expect(middle.x).toBe(-5);
    expect(middle.y).toBeCloseTo(WIDTH / 2, 2);
  });

  it("3. draws a man who never moves, once", () => {
    const source = sourceOf(playOf([receiver, quarterback, safety], [go]));
    expect(source.tracks.filter((track) => !track.ball)).toHaveLength(3);
    const still = trackOf(source, "FS");
    expect(still.points).toHaveLength(1);
    expect(still.points[0]).toMatchObject({ t: 0, x: 12 });
    expect(still.points[0]!.y).toBeCloseTo(WIDTH / 2, 2);
  });

  it("4. ends every man where the Play ends him, whatever its length", () => {
    const play = playOf([receiver, quarterback], [go]);
    const plan = planPlay(play);
    // The fixture is only a test of this when the Play does not end on a step.
    expect((plan.endMs - plan.startMs) % 100).not.toBe(0);
    const end = evaluatePlayAt(play, plan.endMs, plan).playerPositions.wr!;
    const last = trackOf(sourceOf(play), "Z").points.at(-1)!;
    expect(last.t).toBe((plan.endMs - plan.startMs) / 1000);
    expect(last.x).toBeCloseTo(end.depthYards, 2);
    expect(last.y).toBeCloseTo(WIDTH / 2 + end.lateralYards, 2);
  });

  it("5. gives the chart ground that holds every step, in whole fives from the line of scrimmage", () => {
    const deep = path({
      points: [
        { lateralYards: 12, depthYards: 0 },
        { lateralYards: 12, depthYards: 43 },
      ],
    });
    const source = sourceOf(playOf([receiver, quarterback], [deep]));
    const [from, to] = source.plane.x;
    for (const track of source.tracks) {
      for (const point of track.points) {
        expect(point.x).toBeGreaterThanOrEqual(from);
        expect(point.x).toBeLessThanOrEqual(to);
        expect(point.y).toBeGreaterThanOrEqual(source.plane.y[0]);
        expect(point.y).toBeLessThanOrEqual(source.plane.y[1]);
      }
    }
    expect(Math.abs(from % 5)).toBe(0);
    expect(Math.abs(to % 5)).toBe(0);
    expect(from).toBeLessThanOrEqual(-5);
    expect(to).toBeGreaterThanOrEqual(43);
    expect(source.plane.lines).toEqual([{ x: 0, label: "Line of scrimmage" }]);
  });

  it("6. has a ball only when Chalk's own playback has one", () => {
    const defenseOnly = playOf(
      [safety],
      [
        path({
          playerId: "fs",
          kind: "zone",
          points: [
            { lateralYards: 0, depthYards: 12 },
            { lateralYards: 6, depthYards: 16 },
          ],
        }),
      ],
    );
    expect(planPlay(defenseOnly).ball).toBeUndefined();
    expect(sourceOf(defenseOnly).tracks.some((track) => track.ball)).toBe(
      false,
    );

    const play = playOf([receiver, quarterback], [go]);
    const plan = planPlay(play);
    expect(plan.ball).toBeDefined();
    const balls = sourceOf(play).tracks.filter((track) => track.ball);
    expect(balls).toHaveLength(1);
    expect(balls[0]!.side).toBeUndefined();
    const start = evaluatePlayAt(play, plan.startMs, plan).ball!;
    expect(balls[0]!.points[0]!.x).toBeCloseTo(start.depthYards, 2);
    expect(balls[0]!.points[0]!.y).toBeCloseTo(
      WIDTH / 2 + start.lateralYards,
      2,
    );
  });

  it("7. puts each man on his own Unit's side", () => {
    const source = sourceOf(playOf([receiver, quarterback, safety], [go]));
    expect(source.sides).toEqual([
      { id: "O", name: "Offense" },
      { id: "D", name: "Defense" },
    ]);
    expect(trackOf(source, "Z").side).toBe("O");
    expect(trackOf(source, "FS").side).toBe("D");
    // A side nobody is on is not listed.
    expect(sourceOf(playOf([receiver], [go])).sides).toEqual([
      { id: "O", name: "Offense" },
    ]);
  });

  it("8. has nothing to give for a Play nobody moves in", () => {
    expect(
      playTracksSource(playOf([receiver, quarterback], [])),
    ).toBeUndefined();
  });

  it("9. is as wide as the Play's own field", () => {
    const narrow: PlayDocument = {
      ...playOf([receiver, quarterback], [go]),
      fieldProfile: { ...stickThunderPlay.fieldProfile, widthYards: 40 },
    };
    const source = sourceOf(narrow);
    expect(source.plane.y).toEqual([0, 40]);
    expect(trackOf(source, "QB").points[0]!.y).toBe(20);
  });

  it("10. keeps a long Play inside the steps the chart tool takes", () => {
    const slow = path({
      points: go.points,
      // A minute and a half: nine hundred steps of a tenth of a second.
      timing: { delayMs: 0, holdMs: 0, speedMultiplier: 1, durationMs: 90_000 },
    });
    const play = playOf([receiver, quarterback], [slow]);
    const plan = planPlay(play);
    expect((plan.endMs - plan.startMs) / 100).toBeGreaterThan(
      MOST_TRACK_POINTS,
    );
    const source = sourceOf(play);
    for (const track of source.tracks) {
      expect(track.points.length).toBeLessThanOrEqual(MOST_TRACK_POINTS);
    }
    expect(trackOf(source, "Z").points.at(-1)!.t).toBe(source.duration);
  });

  it("writes the seeded Play as plain JSON, named for its file", () => {
    const source = sourceOf(stickThunderPlay);
    expect(JSON.parse(JSON.stringify(source))).toEqual(source);
    expect(source.chart).toBe("tracks");
    expect(source.title).toBe(stickThunderPlay.name);
    expect(source.tracks.filter((track) => !track.ball)).toHaveLength(
      stickThunderPlay.players.length,
    );
    expect(playTracksFileName("Stick — Thunder")).toBe(
      "Stick-Thunder-tracks.json",
    );
  });
});
