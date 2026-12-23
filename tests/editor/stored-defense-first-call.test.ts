import {
  applyDefensiveCall,
  applyPlayCommand,
  highSchoolFieldProfile,
  playDocumentSchema,
  stockDefensiveCalls,
  type MovementPath,
  type PlayDocument,
} from "@chalk/domain";
import {
  applyFrontCallCommand,
  applyLinebackerCallCommand,
} from "@chalk/editor";
import { describe, expect, it } from "vitest";

/**
 * The first front or linebackers' call on a Play stored before 2 October
 * 2026, when a defensive call's lines were not yet marked as its units' (ADR
 * 0093). A first call keeps a man's own call, and an unmarked line is a man's
 * own, so these are the ways an older Play could go wrong. No journey reaches
 * them, because the app no longer makes such a Play:
 *
 * - every line the old defensive call drew is taken for a man's own call, so
 *   the front call goes on and changes nobody;
 * - the same for the backers, so "Fire" sends nobody;
 * - lines stored before quick assignments were named carry no name, and are
 *   not known for the call's.
 */

let nextId = 0;
const makeId = (prefix: string) => `${prefix}_${(nextId += 1)}`;

/** 4-3 Cover 3 with its lines, stored the way the older version stored it. */
function storedDefense(named: boolean): PlayDocument {
  const blank = playDocumentSchema.parse({
    schemaVersion: 3,
    id: "play_stored_defense",
    playbookId: "playbook_stored_defense",
    name: "Under test",
    unit: "defense",
    tags: [],
    notes: "",
    fieldProfile: highSchoolFieldProfile,
    players: [],
    assignments: [],
    paths: [],
    labels: [],
  });
  const call = stockDefensiveCalls.find(
    ({ formation }) => formation.name === "4-3 Cover 3",
  )!;
  const placed: Partial<PlayDocument> = {
    ...applyDefensiveCall(blank, call, makeId).play,
  };
  delete placed.unitCalls;
  return playDocumentSchema.parse({
    ...placed,
    paths: placed.paths!.map((path) => {
      const line: Partial<MovementPath> = { ...path };
      delete line.unitCall;
      if (!named) delete line.preset;
      return line;
    }),
  });
}

const jobsOf = (play: PlayDocument, labels: readonly string[]) =>
  play.players
    .filter(({ label }) => labels.includes(label))
    .map(
      ({ id }) => play.paths.find(({ playerId }) => playerId === id)?.preset,
    );

describe.each([
  ["named", true],
  ["not named", false],
])("a stored defensive call whose lines are %s", (_, named) => {
  it("gives the whole front its first front call", () => {
    const play = storedDefense(named);
    const command = applyFrontCallCommand(play, "pinch", makeId)!;
    const jobs = jobsOf(applyPlayCommand(play, command), ["E", "T"]);
    expect(jobs).toHaveLength(4);
    expect(new Set(jobs)).toEqual(new Set(["slantin"]));
  });

  it("sends every backer its first linebackers' call names", () => {
    const play = storedDefense(named);
    const command = applyLinebackerCallCommand(play, "fire", makeId)!;
    const jobs = jobsOf(applyPlayCommand(play, command), ["W", "M", "S"]);
    expect(jobs).toHaveLength(3);
    for (const job of jobs) expect(job).toMatch(/gap$/);
  });
});
