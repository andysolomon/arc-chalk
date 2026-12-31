/**
 * The men picked, with the yards between each two of them (ADR 0108). It
 * answers "how wide are my splits" at a look, for the few men a Coach sets
 * together.
 */
import type { Player } from "@chalk/domain";

import { Picture } from "./picture-parts";

const WIDTH = 252;
const HEIGHT = 92;
const EDGE = 28;
/** Two men this close would cover each other's letters. */
const LEAST_APART = 25;
const LINE_Y = 34;
const RULE_Y = 72;
/** A man back off the ball stands lower, but never over the numbers. */
const MOST_BACK = 14;

interface PickedMan {
  readonly player: Player;
  readonly mark: string;
}

/** The men left to right, spread across the picture by how far apart they are. */
function spread(men: readonly PickedMan[]) {
  const row = [...men].sort(
    (one, other) =>
      one.player.position.lateralYards - other.player.position.lateralYards,
  );
  const first = row[0]!.player.position.lateralYards;
  const width = row.at(-1)!.player.position.lateralYards - first;
  const gaps = row
    .slice(1)
    .map(
      ({ player }, index) =>
        player.position.lateralYards - row[index]!.player.position.lateralYards,
    );
  // Each gap keeps its least room, and the rest is shared by the yards in it.
  const spare = WIDTH - EDGE * 2 - LEAST_APART * gaps.length;
  let x: number = EDGE;
  return row.map((man, index) => {
    const gap = gaps[index - 1];
    if (gap !== undefined) x += LEAST_APART + (gap / width) * spare;
    return { ...man, x, gap };
  });
}

export function GroupPicture({ men }: { readonly men: readonly PickedMan[] }) {
  const row = spread(men);
  return (
    <Picture className="next-group-picture" height={HEIGHT} width={WIDTH}>
      <path className="next-group-line" d={`M8 ${LINE_Y - 12}H${WIDTH - 8}`} />
      {row.map(({ gap, mark, player, x }, index) => {
        const y =
          LINE_Y +
          Math.min(MOST_BACK, Math.abs(player.position.depthYards) * 2);
        const from = row[index - 1];
        const wide = from ? x - from.x : 0;
        return (
          <g key={player.id}>
            <circle className="next-group-man" cx={x} cy={y} r={11} />
            <text className="next-group-mark" x={x} y={y + 4}>
              {mark}
            </text>
            <path className="next-group-rule" d={`M${x} ${RULE_Y - 4}v8`} />
            {from && gap !== undefined ? (
              <>
                <path
                  className="next-group-rule"
                  d={`M${from.x} ${RULE_Y}H${x}`}
                />
                <text
                  className="next-group-gap"
                  x={(from.x + x) / 2}
                  y={RULE_Y + 14}
                >
                  {gap.toFixed(1)}
                  {wide >= 48 ? " yd" : ""}
                </text>
              </>
            ) : null}
          </g>
        );
      })}
    </Picture>
  );
}
