import { ballPosition } from "./ball-spot";
import { defensiveLineKinds } from "./classifications";
import { coverageCalls, coverageJobsOf } from "./coverage-calls";
import type { PlayDocument, Player } from "./schema";

type GroupDesignation = NonNullable<Player["groupDesignation"]>;

/**
 * What a man's group is called as the Play stands now, or undefined when it
 * no longer is what it was named. The stored name is only what the Coach
 * asked for: the men can be mirrored, moved by a new set or given another
 * call since, and none of those edits knows about the group. So the panel,
 * the bar under the field and the tag drawn on it all read it from here.
 */
export function groupDesignationOf(
  play: PlayDocument,
  man: Player,
): GroupDesignation | undefined {
  const designation = man.groupDesignation;
  if (!designation) return undefined;
  const holds = {
    trips: () => tripsAsTheyStand(play, man, designation),
    "double-team": () =>
      menNamedWith(play, man).every(({ id }) => sharesTheBlock(play, id))
        ? designation
        : undefined,
    coverage: () =>
      playsTheScheme(play, man, designation.name) ? designation : undefined,
  };
  return holds[designation.kind]();
}

/** Everyone the same designation was put on, the man himself among them. */
function menNamedWith(play: PlayDocument, man: Player): readonly Player[] {
  return play.players.filter(
    ({ group, groupDesignation }) =>
      group === man.group &&
      groupDesignation?.kind === man.groupDesignation?.kind,
  );
}

/** Trips are one side's receivers, so the side is read off where they stand. */
function tripsAsTheyStand(
  play: PlayDocument,
  man: Player,
  designation: GroupDesignation,
): GroupDesignation | undefined {
  const ball = ballPosition(play).lateralYards;
  const across = menNamedWith(play, man).map(
    ({ position }) => position.lateralYards - ball,
  );
  if (across.every((yards) => yards < 0)) {
    return { ...designation, name: "Trips left" };
  }
  return across.every((yards) => yards > 0)
    ? { ...designation, name: "Trips right" }
    : undefined;
}

/** A double team's block is no call off the catalogue; any other block is. */
function sharesTheBlock(play: PlayDocument, playerId: string): boolean {
  return play.paths.some(
    (path) =>
      path.playerId === playerId &&
      path.kind === "block" &&
      path.preset === undefined &&
      path.protection === undefined,
  );
}

/**
 * A man plays the scheme while his own line is a job the scheme hands out.
 * Man coverage also sits a man nobody is left for in the hook.
 */
function playsTheScheme(
  play: PlayDocument,
  man: Player,
  scheme: string,
): boolean {
  const call = coverageCalls.find(({ name }) => name === scheme);
  if (!call) return false;
  const jobs = new Set(coverageJobsOf(play, call.key).values());
  if (jobs.has("man")) jobs.add("hook");
  return play.paths.some(
    (path) =>
      path.playerId === man.id &&
      defensiveLineKinds.has(path.kind) &&
      path.unitCall === undefined &&
      path.preset !== undefined &&
      jobs.has(path.preset),
  );
}
