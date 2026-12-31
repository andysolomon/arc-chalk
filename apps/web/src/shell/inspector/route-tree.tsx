/**
 * The route tree (ADR 0108): every quick route drawn off one stem, the way a
 * Coach draws it on a board, turned to the side of the ball the man is on.
 * Each route has its name for a button. A press on the line itself gives him
 * the route too, and the stem is a Go.
 */
import { useState } from "react";
import { Button } from "react-aria-components";

import { Picture, Tip, type Spot } from "./picture-parts";

const WIDTH = 252;
const HEIGHT = 236;
const MAN: Spot = [120, 212];

interface Branch {
  /** Where its name stands, by its middle. */
  readonly name: Spot;
  /** The corners it turns on from his stance. Of a curve, its last leg. */
  readonly turns: readonly Spot[];
  readonly curve?: string;
}

/**
 * Each route by its key, drawn for a man on the right of the ball. The depths
 * keep the routes' order downfield and leave room for a name at each tip, so
 * the tree is not to scale. The picture of a route picked out is.
 */
const TREE: Readonly<Record<string, Branch>> = {
  go: { name: [120, 16], turns: [MAN, [120, 35]] },
  post: { name: [47, 21], turns: [MAN, [120, 78], [71, 40]] },
  corner: { name: [187, 20], turns: [MAN, [120, 78], [167, 40]] },
  curl: { name: [78, 98], turns: [MAN, [120, 92], [105, 103]] },
  out: { name: [198, 122], turns: [MAN, [120, 122], [176, 122]] },
  dig: { name: [28, 122], turns: [MAN, [120, 122], [50, 122]] },
  hitch: { name: [79, 154], turns: [MAN, [120, 150], [107, 159]] },
  slant: { name: [28, 168], turns: [MAN, [120, 194], [56, 174]] },
  flat: { name: [196, 172], turns: [MAN, [120, 192], [174, 178]] },
  wheel: {
    name: [223, 64],
    turns: [
      [231, 106],
      [231, 84],
    ],
    curve: "M120 208C160 200 206 202 221 184S231 142 231 88",
  },
  screen: {
    name: [197, 218],
    turns: [
      [156, 225],
      [170, 219],
    ],
    curve: "M120 212C134 230 154 226 168 220",
  },
};

const lineThrough = (spots: readonly Spot[]): string =>
  spots.map(([x, y], index) => `${index > 0 ? "L" : "M"}${x} ${y}`).join("");

/** What only this route runs. The stem is every route's, so it is the Go's. */
const ownPart = ({ curve, turns }: Branch): string =>
  curve ?? lineThrough(turns.length > 2 ? turns.slice(-2) : turns);

/** One route from his stance to its arrowhead. */
function Route({
  of: { curve, turns },
  ...drawn
}: {
  readonly of: Branch;
  readonly "data-lit"?: boolean;
  readonly "data-over"?: boolean;
}) {
  return (
    <g className="next-tree-route" {...drawn}>
      <path className="next-line-drawn" d={curve ?? lineThrough(turns)} />
      <Tip
        from={turns.at(-2)!}
        size={drawn["data-lit"] ? 10 : 8}
        to={turns.at(-1)!}
      />
    </g>
  );
}

interface RouteCall {
  readonly key: string;
  readonly name: string;
}

export function RouteTree({
  calls,
  label = "Quick routes",
  onApply,
  outward,
  running,
}: {
  readonly calls: readonly RouteCall[];
  readonly label?: string;
  readonly onApply: (key: string) => void;
  /** Which way his own sideline is. */
  readonly outward: 1 | -1;
  readonly running: ReadonlySet<string>;
}) {
  // The route under the pointer or the keyboard, lit before it is picked.
  const [over, setOver] = useState<string>();
  const look = (key: string, looking: boolean) =>
    setOver((now) => (looking ? key : now === key ? undefined : now));
  const drawn = calls.filter(({ key }) => key in TREE);
  const undrawn = calls.filter(({ key }) => !(key in TREE));
  // The route he runs is drawn over the ones that share its stem.
  const lit = drawn.filter(({ key }) => running.has(key));
  const unlit = drawn.filter(({ key }) => !running.has(key));
  const place = ([x, y]: Spot) => ({
    left: `${((outward < 0 ? WIDTH - x : x) / WIDTH) * 100}%`,
    top: `${(y / HEIGHT) * 100}%`,
  });
  return (
    <div aria-label={label} className="next-tree" role="group">
      <Picture
        className="next-tree-picture"
        data-lit={lit.length > 0 || undefined}
        height={HEIGHT}
        over={drawn.map((call) => (
          <Button
            aria-pressed={running.has(call.key)}
            className="next-tree-name"
            key={call.key}
            onFocusChange={(focused) => look(call.key, focused)}
            onHoverChange={(hovered) => look(call.key, hovered)}
            onPress={() => onApply(call.key)}
            style={place(TREE[call.key]!.name)}
          >
            <span>{call.name}</span>
          </Button>
        ))}
        width={WIDTH}
      >
        <g
          transform={
            outward < 0 ? `translate(${WIDTH} 0) scale(-1 1)` : undefined
          }
        >
          {unlit.map(({ key }) => (
            <Route key={key} of={TREE[key]!} />
          ))}
          {over !== undefined && over in TREE && !running.has(over) ? (
            <Route data-over of={TREE[over]!} />
          ) : null}
          {lit.map(({ key }) => (
            <Route data-lit key={key} of={TREE[key]!} />
          ))}
          <circle className="next-picture-man" cx={MAN[0]} cy={MAN[1]} r={8} />
          {drawn.map(({ key }) => (
            <path
              className="next-tree-press"
              d={ownPart(TREE[key]!)}
              key={key}
              onClick={() => onApply(key)}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") look(key, true);
              }}
              onPointerLeave={() => look(key, false)}
            />
          ))}
        </g>
      </Picture>
      {undrawn.length > 0 ? (
        <div className="next-calls">
          {undrawn.map((call) => (
            <Button
              aria-pressed={running.has(call.key)}
              className="next-call"
              key={call.key}
              onPress={() => onApply(call.key)}
            >
              {call.name}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
