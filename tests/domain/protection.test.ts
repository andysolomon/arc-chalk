import {
  highSchoolFieldProfile,
  mirrorPlayGeometry,
  playDocumentSchema,
  protectionJobsOf,
  type PlayDocument,
  type Protection,
} from "@chalk/domain";
import { describe, expect, it } from "vitest";

/**
 * Who blocks whom in a protection, written before the code. A wrong reading
 * still draws five tidy blocks, so a picture does not show these:
 *
 * 1. Two linemen cross to reach their men, or the man nobody covers goes to
 *    a lineman beside the one who is free.
 * 2. With five men on the line, the Mike pulls a lineman off a rusher.
 * 3. The Mike the Coach picked is ignored for the one lettered M.
 * 4. The man left free is blocked anyway, by the line or by the back.
 * 5. A half slide slides the wrong half, or leaves the centre on a man.
 * 6. A full slide leaves the edge it slides away from to nobody.
 * 7. A double team is given to two men with another between them, or leaves
 *    a rusher free while a lineman stands idle.
 * 8. With no defense, or with a target who has left the field, there is no
 *    protection at all.
 * 9. Mirrored, a slide still says the side it came from.
 */

const LINE = { lt: -4, lg: -2, c: 0, rg: 2, rt: 4 } as const;
const FOUR_THREE = {
  e1: ["E", -5.2, 1],
  t1: ["T", -1.6, 1],
  t2: ["T", 1.6, 1],
  e2: ["E", 5.2, 1],
  w: ["W", -4, 5],
  m: ["M", 0, 5],
  s: ["S", 4, 5],
} as const;
type Defense = Readonly<Record<string, readonly [string, number, number]>>;

function play(
  protection: Protection,
  defense: Defense = FOUR_THREE,
): PlayDocument {
  const offense = {
    ...Object.fromEntries(
      Object.entries(LINE).map(([id, x]) => [id, [id.toUpperCase(), x, -1]]),
    ),
    q: ["Q", 0, -5],
    f: ["F", 2, -6],
  } as Defense;
  const put = (men: Defense, unit: "offense" | "defense") =>
    Object.entries(men).map(([id, [label, lateralYards, depthYards]]) => ({
      id,
      unit,
      label,
      sublabel: "",
      symbol: unit === "defense" ? "triangle" : "circle",
      fill: "none",
      color: "ink",
      position: { lateralYards, depthYards },
    }));
  return playDocumentSchema.parse({
    schemaVersion: 3,
    id: "play_protection",
    playbookId: "playbook_protection",
    name: "Protection",
    unit: "offense",
    tags: [],
    notes: "",
    fieldProfile: highSchoolFieldProfile,
    players: [...put(offense, "offense"), ...put(defense, "defense")],
    assignments: [],
    paths: [],
    labels: [],
    protection,
  });
}

const jobs = (document: PlayDocument) =>
  Object.fromEntries(
    [...protectionJobsOf(document)].map(([id, { job, on }]) => [
      id,
      on ? `${job} ${on}` : job,
    ]),
  );

describe("who a protection blocks", () => {
  it("gives the uncovered man the Mike and crosses nobody", () => {
    expect(jobs(play({ call: "base" }))).toEqual({
      lt: "set e1",
      lg: "set t1",
      c: "set m",
      rg: "set t2",
      rt: "set e2",
      f: "set s",
    });
  });

  it("keeps the line on a five man front and leaves the Mike to the back", () => {
    const five = { ...FOUR_THREE, n: ["N", 0, 1] } as const;
    expect(jobs(play({ call: "base" }, five))).toMatchObject({
      c: "set n",
      f: "set m",
    });
  });

  it("counts from the Mike the Coach picked", () => {
    expect(jobs(play({ call: "base", mike: "w" }))).toMatchObject({
      lt: "set e1",
      lg: "set w",
      c: "set t1",
      rg: "set t2",
      rt: "set e2",
      f: "set m",
    });
  });

  it("gives nobody the man left free", () => {
    for (const call of ["base", "slideleft", "halfleft", "max"]) {
      for (const free of ["e2", "m"]) {
        expect(
          Object.values(jobs(play({ call, free }))).filter((job) =>
            job.endsWith(` ${free}`),
          ),
        ).toEqual([]);
      }
    }
  });

  it("slides the centre with the half that slides", () => {
    expect(jobs(play({ call: "halfright" }))).toEqual({
      lt: "set e1",
      lg: "set t1",
      c: "slide",
      rg: "slide",
      rt: "slide",
      f: "set w",
    });
  });

  it("gives the back the edge a full slide leaves", () => {
    expect(jobs(play({ call: "slideleft" }))).toEqual({
      lt: "slide",
      lg: "slide",
      c: "slide",
      rg: "slide",
      rt: "slide",
      f: "set e2",
    });
  });

  it("doubles with two neighbors and keeps a man on every other rusher", () => {
    expect(jobs(play({ call: "base", double: "t2" }))).toEqual({
      lt: "set e1",
      lg: "set t1",
      c: "double t2",
      rg: "double t2",
      rt: "set e2",
      f: "set m",
    });
  });

  it("still sets the line with no defense, or with a target who is gone", () => {
    const set = { lt: "set", lg: "set", c: "set", rg: "set", rt: "set" };
    expect(jobs(play({ call: "base" }, {}))).toEqual({ ...set, f: "set" });
    expect(
      jobs(play({ call: "base", mike: "gone", double: "gone", free: "gone" })),
    ).toMatchObject({ c: "set m" });
  });

  it("slides the other way once the Play is mirrored", () => {
    const mirrored = mirrorPlayGeometry(play({ call: "halfright" }));
    expect(mirrored.protection?.call).toBe("halfleft");
    // The same men slide, and they stand on the other side now.
    expect(jobs(mirrored)).toEqual(jobs(play({ call: "halfright" })));
  });
});
