/**
 * What the panels' pictures share (ADR 0108): the frame a picture stands in,
 * and what a line in one ends in.
 */
import type { MovementPath } from "@chalk/domain";
import type { ReactNode } from "react";

/** A place in a picture, across and down, in the picture's own pixels. */
export type Spot = readonly [x: number, y: number];

/**
 * The frame, drawn to `width` by `height` and scaled to the panel. The
 * buttons and wells laid over it are its `over`.
 */
export function Picture({
  children,
  className,
  height,
  over,
  width,
  ...data
}: {
  readonly children: ReactNode;
  readonly className: string;
  readonly height: number;
  readonly over?: ReactNode;
  readonly width: number;
  /** Something in it is lit, so the rest stands back. */
  readonly "data-lit"?: boolean | undefined;
}) {
  return (
    <div className={`next-picture ${className}`} {...data}>
      <div className="next-picture-stage">
        <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`}>
          {children}
        </svg>
        {over}
      </div>
    </div>
  );
}

/** The solid arrowhead a line ends in, turned the way its last leg runs. */
export function Tip({
  from,
  to,
  size,
}: {
  readonly from: Spot;
  readonly to: Spot;
  readonly size: number;
}) {
  const [x, y] = to;
  const turn = (Math.atan2(y - from[1], x - from[0]) * 180) / Math.PI;
  return (
    <path
      className="next-tip"
      d={`M${size * 0.25} 0L${size * -0.75} ${size * 0.42}V${size * -0.42}Z`}
      transform={`translate(${x} ${y}) rotate(${turn.toFixed(1)})`}
    />
  );
}

/** A short bar across a line, `reach` either side of it. */
export function Bar({
  from,
  to,
  reach,
}: {
  readonly from: Spot;
  readonly to: Spot;
  readonly reach: number;
}) {
  const [x, y] = to;
  const length = Math.hypot(x - from[0], y - from[1]) || 1;
  const across = ((y - from[1]) / length) * reach;
  const down = ((from[0] - x) / length) * reach;
  return (
    <path
      className="next-bar"
      d={`M${(x + across).toFixed(1)} ${(y + down).toFixed(1)}L${(x - across).toFixed(1)} ${(y - down).toFixed(1)}`}
    />
  );
}

type Ending = MovementPath["style"]["ending"];

/** The field's own line ends, drawn in the color of the picture's lines. */
const ENDS: Readonly<
  Record<
    Exclude<Ending, "none">,
    {
      readonly size: number;
      /** Where on the mark the line stops. */
      readonly at: Spot;
      readonly box: number;
      readonly orient?: "auto-start-reverse";
      readonly mark: ReactNode;
    }
  >
> = {
  arrow: {
    size: 13,
    at: [8.5, 5],
    box: 10,
    orient: "auto-start-reverse",
    mark: <path className="next-end-solid" d="M0 0 10 5 0 10z" />,
  },
  dot: {
    size: 10,
    at: [5, 5],
    box: 10,
    mark: <circle className="next-end-solid" cx="5" cy="5" r="3.6" />,
  },
  bar: {
    size: 14,
    at: [5, 5],
    box: 10,
    mark: <path className="next-end-open" d="M5 0v10" />,
  },
  bubble: {
    size: 20,
    at: [10, 10],
    box: 20,
    mark: <circle className="next-end-ring" cx="10" cy="10" r="7.5" />,
  },
  hook: {
    size: 15,
    at: [2, 6],
    box: 12,
    mark: (
      <path
        className="next-end-open"
        d="M2 6a3.4 3.4 0 1 1 6.8 0 3.4 3.4 0 0 1-6.8 0"
      />
    ),
  },
  chevron: {
    size: 15,
    at: [10, 6],
    box: 12,
    mark: <path className="next-end-open" d="m2 2 4 4-4 4m4-8 4 4-4 4" />,
  },
  diamond: {
    size: 14,
    at: [6, 6],
    box: 12,
    mark: <path className="next-end-ring" d="m6 1.5 4.5 4.5L6 10.5 1.5 6z" />,
  },
  square: {
    size: 12,
    at: [6, 6],
    box: 12,
    mark: (
      <rect className="next-end-solid" height="7" width="7" x="2.5" y="2.5" />
    ),
  },
};

/** The marks a picture's lines end in. `id` keeps two pictures' marks apart. */
export function LineEnds({ id }: { readonly id: string }) {
  return (
    <defs>
      {Object.entries(ENDS).map(([ending, { at, box, mark, orient, size }]) => (
        <marker
          id={`${id}-${ending}`}
          key={ending}
          markerHeight={size}
          markerUnits="userSpaceOnUse"
          markerWidth={size}
          orient={orient ?? "auto"}
          refX={at[0]}
          refY={at[1]}
          viewBox={`0 0 ${box} ${box}`}
        >
          {mark}
        </marker>
      ))}
    </defs>
  );
}
