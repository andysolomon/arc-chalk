/**
 * A defender's calls where they are on the field (ADR 0108): the deep zones
 * over the underneath ones, then the gaps along the line, then a man of his
 * own. A man on the front has the front's calls and the gaps first, since he
 * seldom drops.
 */
import type { ReactNode } from "react";
import { Button } from "react-aria-components";

interface DefenderCall {
  readonly key: string;
  readonly name: string;
}

interface Band {
  readonly id: "front" | "gaps" | "deep" | "underneath" | "other";
  readonly name: string;
  readonly keys: readonly string[];
}

const FRONT: Band = {
  id: "front",
  name: "Front",
  keys: [
    "rush",
    "contain",
    "slantin",
    "slantout",
    "tetwist",
    "ettwist",
    "spill",
    "squeeze",
  ],
};
const GAPS: Band = {
  id: "gaps",
  name: "Blitz",
  keys: ["agap", "bgap", "cgap", "dgap"],
};
const DEEP: Band = {
  id: "deep",
  name: "Deep",
  keys: ["quarter", "deep3", "deep2", "mid3"],
};
const UNDER: Band = {
  id: "underneath",
  name: "Under",
  keys: ["curlflat", "hook", "robber"],
};
const OTHER: Band = { id: "other", name: "Other", keys: ["man", "spy"] };

/** The band says the rest: "Deep 1/3" is "1/3" in it, and "A gap" is "A". */
const inBand = (name: string): string =>
  name.replace(/^Deep /, "").replace(/ gap$/, "");

export function DefenderMap({
  calls,
  onApply,
  running,
  side,
}: {
  /** Every call he can be given, his own position's first. */
  readonly calls: readonly DefenderCall[];
  readonly onApply: (key: string) => void;
  readonly running: ReadonlySet<string>;
  /** The side of the ball he is on: his gaps run out from it. */
  readonly side: "left" | "right";
}) {
  const isOnFront = FRONT.keys.includes(calls[0]?.key ?? "");
  const bands = isOnFront
    ? [FRONT, { ...GAPS, name: "Gap" }, DEEP, UNDER, OTHER]
    : [DEEP, UNDER, GAPS, FRONT, OTHER];
  const placed = new Set(bands.flatMap(({ keys }) => keys));
  const button = ({ key, name }: DefenderCall, className: string) => (
    <Button
      aria-label={name}
      aria-pressed={running.has(key)}
      className={className}
      key={key}
      onPress={() => onApply(key)}
    >
      {inBand(name)}
    </Button>
  );
  return (
    <div aria-label="Quick assignments" className="next-map" role="group">
      {bands.map(({ id, keys, name }) => {
        const mine = [
          ...keys.flatMap(
            (key) => calls.find((call) => call.key === key) ?? [],
          ),
          // A call this map has no place for still has a button.
          ...(id === "other"
            ? calls.filter(({ key }) => !placed.has(key))
            : []),
        ];
        if (mine.length === 0) return null;
        return (
          <div className="next-band" data-band={id} key={id}>
            <span aria-hidden="true" className="next-field-label">
              {name}
            </span>
            {id === "gaps" ? (
              <GapLine side={side}>
                {mine.map((call) => button(call, "next-gap"))}
              </GapLine>
            ) : (
              <div className="next-band-calls" data-count={mine.length}>
                {mine.map((call) =>
                  button(
                    call,
                    id === "deep" || id === "underneath"
                      ? "next-zone"
                      : "next-call",
                  ),
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** The line from the center out, with a gap to press between each two men. */
function GapLine({
  children,
  side,
}: {
  readonly children: readonly ReactNode[];
  readonly side: "left" | "right";
}) {
  const outward = children.flatMap((gap, index) => [
    <span
      aria-hidden="true"
      className="next-gap-man"
      data-center={index === 0 || undefined}
      key={`man-${index}`}
    />,
    gap,
  ]);
  return (
    <div className="next-gaps">
      {side === "left" ? [...outward].reverse() : outward}
    </div>
  );
}
