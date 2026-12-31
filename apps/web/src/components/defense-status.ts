import {
  coverageCallOf,
  coverageNamed,
  currentDefensiveCall,
  defensiveCallName,
  defensiveCallOf,
  defensivePositions,
  PLAYERS_PER_SIDE,
  type DefensiveCall,
  type PlayDocument,
} from "@chalk/domain";

/**
 * What the defense is called. The call's own name while its coverage is the
 * one on the field. Once the Coach has called another, the catalogue name
 * would say the wrong coverage, so the front and the coverage are named
 * apart. A front he saved himself names no coverage, so his is added to it.
 */
function defenseName(
  play: PlayDocument,
  calls: readonly DefensiveCall[],
): string {
  const name = defensiveCallName(play, calls);
  const coverage = coverageCallOf(play);
  if (!coverage) return name;
  const call = defensiveCallOf(play, calls);
  if (call && coverageNamed(call.coverage) === coverage.key) return name;
  if (call?.coverage === "") return `${name} · ${coverage.name}`;
  const front = currentDefensiveCall(play, calls)?.front ?? "Custom front";
  return `${front} · ${coverage.name}`;
}

/**
 * The defense's half of the field's corner: its call, then its men by level
 * as the roster groups them, front then linebackers then secondary (4-2-5).
 * Any number but eleven says how many there are instead.
 */
export function defenseStatusWords(
  play: PlayDocument,
  calls: readonly DefensiveCall[],
): string | undefined {
  const positions = defensivePositions(play);
  if (positions.length === 0) return undefined;
  const men = (["front", "linebackers", "secondary"] as const).map(
    (group) => positions.filter((position) => position.group === group).length,
  );
  const count =
    positions.length === PLAYERS_PER_SIDE
      ? men.join("-")
      : `${positions.length} ${positions.length === 1 ? "man" : "men"}`;
  return `${defenseName(play, calls)} · ${count}`.toUpperCase();
}
