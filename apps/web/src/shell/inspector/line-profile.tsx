/**
 * One line drawn to scale, with its numbers on it (ADR 0108): how deep it
 * goes and how far across it ends, each in a well a Coach types in or drags.
 * The line in hand is drawn the same way while the pointer moves it, so the
 * depth of a break is there to read before it is placed.
 */
import {
  isLineman,
  isManLine,
  type Coordinate,
  type MovementPath,
  type PlayDocument,
  type Player,
} from "@chalk/domain";
import type { FieldDrawingKind } from "@chalk/editor";
import {
  buildPathStrokes,
  createSvgProjection,
  HEZZY_BARS_PX,
  isHezzyAt,
  projectCoordinate,
  type SvgPoint,
  type SvgProjection,
} from "@chalk/render";
import {
  useId,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { LiveField, PanelEdits } from "../chrome";
import {
  acrossFrom,
  leastDepth,
  lineDepth,
  setLineAcrossCommand,
  setLineDepthCommand,
  toHalfYard,
} from "./panel-edits";
import { FollowedScrub } from "./panel-parts";
import { Bar, LineEnds, Picture, type Spot } from "./picture-parts";

const WIDTH = 252;
const HEIGHT = 206;
/** The yard numbers stand here, clear of the line. */
const GUTTER = 26;
/** What the line itself may fill. */
const ROOM = { across: WIDTH - GUTTER - 40, down: HEIGHT - 32 } as const;
/**
 * The most a yard downfield is drawn, in pixels. Routes share it, so a Hitch
 * looks shorter than a Go. A block is over in three yards and is drawn larger.
 */
const YARD = { route: 13, other: 24 } as const;

/** The furthest a well takes a line, down the field or across it, in yards. */
const FURTHEST = 40;
/** A line that ends nearer than this to straight ahead has no width to set. */
const LEAST_ACROSS = 1;
/** The line in hand is one plain stroke, whatever it will be once it is placed. */
const HAND_STYLE = { line: "solid", ending: "none", color: "ink" } as const;

type Point = MovementPath["points"][number];

const DASHES: Readonly<
  Record<MovementPath["style"]["line"], string | undefined>
> = { solid: undefined, dashed: "8 6", dotted: "2 6", zigzag: undefined };

/** The yards a picture shows, across the field and down it. */
interface Extent {
  readonly left: number;
  readonly right: number;
  readonly near: number;
  readonly far: number;
}

/** Room for all of these, and for the line of scrimmage. */
function extentOf(spots: readonly Coordinate[]): Extent {
  const across = spots.map(({ lateralYards }) => lateralYards);
  const down = spots.map(({ depthYards }) => depthYards);
  return {
    left: Math.min(...across),
    right: Math.max(...across),
    near: Math.min(0, ...down),
    far: Math.max(0, ...down),
  };
}

/** How much wider the field draws a yard across than a yard downfield. */
function widerAcross({ fieldProfile }: PlayDocument): number {
  const field = createSvgProjection(fieldProfile);
  return field.lateralPixelsPerYard / field.depthPixelsPerYard;
}

/**
 * A picture of these yards, in the field's own proportions, so a route has
 * the angles the Coach drew.
 */
function fitTo(
  document: PlayDocument,
  { left, right, near, far }: Extent,
  largestYard: number,
): SvgProjection {
  const wider = widerAcross(document);
  const yard = Math.min(
    largestYard,
    ROOM.down / Math.max(far - near, 0.1),
    ROOM.across / Math.max((right - left) * wider, 0.1),
  );
  return {
    width: WIDTH,
    height: HEIGHT,
    fieldInsetX: 0,
    midfieldX: (WIDTH + GUTTER) / 2 - ((left + right) / 2) * yard * wider,
    lineOfScrimmageY: HEIGHT / 2 + ((near + far) / 2) * yard,
    depthPixelsPerYard: yard,
    lateralPixelsPerYard: yard * wider,
  };
}

/** The yard lines behind it, every five yards, numbered from the ball. */
function YardLines({ projection }: { readonly projection: SvgProjection }) {
  const { depthPixelsPerYard: yard, lineOfScrimmageY: ball } = projection;
  const every = yard * 5 < 22 ? 10 : 5;
  const first = Math.ceil((ball - HEIGHT + 8) / yard / every);
  const last = Math.floor((ball - 10) / yard / every);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => {
    const depth = (first + index) * every;
    const y = Number((ball - depth * yard).toFixed(1));
    return (
      <g
        className="next-yard-line"
        data-scrimmage={depth === 0 || undefined}
        key={depth}
      >
        <path d={`M${GUTTER} ${y}H${WIDTH}`} />
        <text x="4" y={y + 3.5}>
          {depth}
        </text>
      </g>
    );
  });
}

/** The man at the start of it: a lineman is a square, as on the field. */
function Man({
  at: { x, y },
  player,
}: {
  readonly at: SvgPoint;
  readonly player: Player | undefined;
}) {
  return player && isLineman(player) ? (
    <rect
      className="next-picture-man"
      height={15}
      width={15}
      x={x - 7.5}
      y={y - 7.5}
    />
  ) : (
    <circle className="next-picture-man" cx={x} cy={y} r={8} />
  );
}

/** How much of the picture one number covers. */
const NUMBER = { width: 94, height: 26 } as const;
/** A number stands on a leg this long, and beside a shorter one. */
const LONG_LEG = 74;
/** How far a number keeps from a break, an end or the line. */
const CLEAR = 10;

/** A number's middle, moved to where all of the number is in the picture. */
function inPicture({ x, y }: SvgPoint): SvgPoint {
  const keep = (value: number, most: number, half: number) =>
    Math.min(Math.max(value, half + 3), most - half - 3);
  return {
    x: keep(x, WIDTH, NUMBER.width / 2),
    y: keep(y, HEIGHT, NUMBER.height / 2),
  };
}

/** How far these breaks and ends stand inside a number, all told. */
const covered = (number: SvgPoint, marks: readonly SvgPoint[]) =>
  marks.reduce((sum, { x, y }) => {
    const across = NUMBER.width / 2 + CLEAR - Math.abs(number.x - x);
    const down = NUMBER.height / 2 + CLEAR - Math.abs(number.y - y);
    return sum + Math.max(0, Math.min(across, down));
  }, 0);

/** Of these spots, the first that covers the least. There has to be one. */
const leastCovered = (
  spots: readonly SvgPoint[],
  marks: readonly SvgPoint[],
): SvgPoint =>
  spots.reduce((best, spot) =>
    covered(spot, marks) < covered(best, marks) ? spot : best,
  );

/**
 * Where the two numbers stand: the depth on the leg that runs downfield, and
 * the width by the last leg that runs across. Each keeps off the breaks, the
 * ends and the other number.
 */
function placeNumbers(
  line: readonly SvgPoint[],
  /** What else to keep off, such as where its choices end. */
  others: readonly SvgPoint[] = [],
): {
  readonly deep: SvgPoint;
  readonly across: SvgPoint;
} {
  const legs = line.slice(1).map((to, index) => {
    const from = line[index]!;
    return {
      down: Math.abs(to.y - from.y),
      across: Math.abs(to.x - from.x),
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
    };
  });
  const none = { down: 0, across: 0, ...line[0]! };
  const stem = legs.reduce(
    (best, leg) => (leg.down > best.down ? leg : best),
    none,
  );
  const widest = Math.max(0, ...legs.map(({ across }) => across));
  const turn = legs.filter(({ across }) => across * 2 >= widest).at(-1) ?? none;
  const marks = [...line, ...others];
  const down = line.map(({ y }) => y);
  const away = NUMBER.height / 2 + CLEAR + 1;
  /** Over it, under it, on either side of it, and past the whole line. */
  const around = ({ x, y }: SvgPoint) => {
    const beside = NUMBER.width / 2 + CLEAR + 4;
    const sides = [x + beside, x - beside].map((to) => ({ x: to, y }));
    return {
      over: { x, y: y - away },
      under: { x, y: y + away },
      // The side with more room is first.
      sides: x > (WIDTH + GUTTER) / 2 ? sides.reverse() : sides,
      past: [
        { x, y: Math.min(...down) - away },
        { x, y: Math.max(...down) + away },
      ],
    };
  };
  const byStem = around(stem);
  const isUpright = stem.down >= LONG_LEG && stem.across * 2 < stem.down;
  const deep = leastCovered(
    [...(isUpright ? [stem] : []), ...byStem.sides, ...byStem.past].map(
      inPicture,
    ),
    marks,
  );
  const byTurn = around(turn);
  // Over the depth or under it there is always room, when it is nowhere else.
  const stacked = NUMBER.height + 4;
  const byDeep = {
    x: deep.x,
    y: deep.y > HEIGHT / 2 ? deep.y - stacked : deep.y + stacked,
  };
  const free = [byTurn.over, byTurn.under, ...byTurn.sides, ...byTurn.past]
    .map(inPicture)
    .filter(
      ({ x, y }) =>
        Math.abs(x - deep.x) >= NUMBER.width ||
        Math.abs(y - deep.y) >= NUMBER.height + 2,
    );
  return { deep, across: leastCovered([...free, byDeep], marks) };
}

const at = ({ x, y }: SvgPoint): CSSProperties => ({
  left: `${(x / WIDTH) * 100}%`,
  top: `${(y / HEIGHT) * 100}%`,
});

/**
 * The picture and its numbers. They stand on a route's own line under a mouse,
 * and under the picture for a finger or a line too short to stand on.
 */
function Profile({
  children,
  isRoute,
  numbers,
}: {
  readonly children: ReactNode;
  readonly isRoute: boolean;
  readonly numbers: ReactNode;
}) {
  return (
    <div className="next-profile" data-on-line={isRoute || undefined}>
      <Picture className="next-profile-picture" height={HEIGHT} width={WIDTH}>
        {children}
      </Picture>
      {numbers ? <div className="next-profile-numbers">{numbers}</div> : null}
    </div>
  );
}

/** A line as the field draws it, in one color. */
function Line({
  ends,
  isDim,
  points,
  projection,
  style,
}: {
  readonly ends: string;
  /** Another piece of the line is the one picked. */
  readonly isDim: boolean;
  readonly points: readonly Point[];
  readonly projection: SvgProjection;
  readonly style: MovementPath["style"];
}) {
  const spots = points.map((point): Spot => {
    const { x, y } = projectCoordinate(point, projection);
    return [x, y];
  });
  return (
    <g className="next-profile-line" data-dim={isDim || undefined}>
      {buildPathStrokes("line", points, style, projection).map((stroke) => (
        <path
          className="next-line-drawn"
          d={stroke.d}
          key={stroke.id}
          markerEnd={
            stroke.style.ending === "none"
              ? undefined
              : `url(#${ends}-${stroke.style.ending})`
          }
          strokeDasharray={DASHES[stroke.style.line]}
        />
      ))}
      {points.map(({ tick }, index) =>
        tick && index > 0 ? (
          <Bar
            from={spots[index - 1]!}
            key={index}
            reach={6}
            to={spots[index]!}
          />
        ) : null,
      )}
      {points.flatMap((point, index) =>
        isHezzyAt(points, index)
          ? HEZZY_BARS_PX.map((back) => {
              const [x, y] = spots[index]!;
              const from = projectCoordinate(
                point.control ?? points[index - 1]!,
                projection,
              );
              const length = Math.hypot(x - from.x, y - from.y) || 1;
              return (
                <Bar
                  from={[from.x, from.y]}
                  key={`${index}-${back}`}
                  reach={6}
                  to={[
                    x - ((x - from.x) / length) * back,
                    y - ((y - from.y) / length) * back,
                  ]}
                />
              );
            })
          : [],
      )}
    </g>
  );
}

/** An id that can stand inside `url(#…)`. */
const useMarkId = () => `ends-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

export function LineProfile({
  branchIndex,
  document,
  edit,
  endGesture,
  nodeIndex,
  owner,
  path,
  segmentIndex,
}: Pick<PanelEdits, "edit" | "endGesture"> & {
  /** The choice, the leg or the break picked on the field, which is lit. */
  readonly branchIndex?: number | undefined;
  readonly segmentIndex?: number | undefined;
  readonly nodeIndex?: number | undefined;
  readonly document: PlayDocument;
  readonly owner: Player | undefined;
  readonly path: MovementPath;
}) {
  const ends = useMarkId();
  const start = path.points[0]!;
  const end = path.points.at(-1)!;
  const forks = path.branches.flatMap(({ fromIndex, points, style }) => {
    const from = path.points[fromIndex];
    return from ? [{ points: [from, ...points], style }] : [];
  });
  const area = path.coverageArea;
  const drawn = [path.points, ...forks.map(({ points }) => points)].flat();
  const projection = fitTo(
    document,
    extentOf([
      ...drawn,
      ...drawn.flatMap(({ control }) => control ?? []),
      ...(area
        ? [-1, 1].map((side) => ({
            lateralYards: end.lateralYards + side * area.radiusLateralYards,
            depthYards: end.depthYards + side * area.radiusDepthYards,
          }))
        : []),
    ]),
    path.kind === "route" ? YARD.route : YARD.other,
  );
  const onPicture = (spot: Coordinate) => projectCoordinate(spot, projection);
  const depth = lineDepth(path);
  const { yards: across, way } = acrossFrom(document, start, end);
  const place = placeNumbers(
    path.points.map(onPicture),
    forks.map(({ points }) => onPicture(points.at(-1)!)),
  );
  const leg =
    segmentIndex === undefined
      ? []
      : path.points.slice(Math.max(0, segmentIndex - 1), segmentIndex + 1);
  const hasLeg = leg.length === 2;
  const center = onPicture(end);
  // A man line goes where his man lines up, so it has no numbers to set.
  const hasNumbers = !isManLine(path);
  const numbers = [
    hasNumbers && depth - start.depthYards > 0.01 ? (
      <div className="next-profile-number" key="deep" style={at(place.deep)}>
        <FollowedScrub
          fractionDigits={1}
          label="Depth"
          maxValue={FURTHEST}
          minValue={leastDepth(path)}
          onChange={(yards) =>
            edit((play) => setLineDepthCommand(play, path.id, yards), {
              coalesce: true,
            })
          }
          onEnd={endGesture}
          step={0.5}
          unit="yd deep"
          value={toHalfYard(depth)}
        />
      </div>
    ) : null,
    hasNumbers && across >= LEAST_ACROSS ? (
      <div
        className="next-profile-number"
        key="across"
        style={at(place.across)}
      >
        <FollowedScrub
          fractionDigits={1}
          label="Across"
          maxValue={FURTHEST}
          minValue={0.5}
          onChange={(yards) =>
            edit((play) => setLineAcrossCommand(play, path.id, yards), {
              coalesce: true,
            })
          }
          onEnd={endGesture}
          step={0.5}
          unit={`yd ${way}`}
          value={toHalfYard(across)}
        />
      </div>
    ) : null,
  ].filter(Boolean);
  return (
    <Profile
      isRoute={path.kind === "route"}
      numbers={numbers.length > 0 ? numbers : null}
    >
      <LineEnds id={ends} />
      <YardLines projection={projection} />
      {area ? (
        <ellipse
          className="next-profile-area"
          cx={center.x}
          cy={center.y}
          rx={area.radiusLateralYards * projection.lateralPixelsPerYard}
          ry={area.radiusDepthYards * projection.depthPixelsPerYard}
        />
      ) : null}
      {forks.map(({ points, style }, index) => (
        <Line
          ends={ends}
          isDim={hasLeg || branchIndex !== index}
          key={index}
          points={points}
          projection={projection}
          style={style}
        />
      ))}
      <Line
        ends={ends}
        isDim={hasLeg || branchIndex !== undefined}
        points={path.points}
        projection={projection}
        style={path.style}
      />
      {hasLeg ? (
        <Line
          ends={ends}
          isDim={false}
          points={leg}
          projection={projection}
          style={{ ...path.style, ending: "none" }}
        />
      ) : null}
      {path.points.slice(1, -1).map((point, index) => {
        const { x, y } = onPicture(point);
        return (
          <circle
            className="next-profile-break"
            cx={x}
            cy={y}
            data-lit={
              (branchIndex === undefined && nodeIndex === index + 1) ||
              undefined
            }
            key={index}
            r={5}
          />
        );
      })}
      <Man at={onPicture(start)} player={owner} />
    </Profile>
  );
}

/**
 * The yards around him the picture shows while his line is in hand, by what
 * it is. A route's room ends between two depths a Coach stops at, so the
 * picture does not change size as he settles on one.
 */
function roomFor(
  document: PlayDocument,
  kind: FieldDrawingKind,
  stance: Coordinate,
): Extent {
  const [behind, ahead] = kind === "block" ? [4, 8] : [6, 17];
  const near = Math.min(-behind, stance.depthYards - 2);
  const far = Math.max(ahead, stance.depthYards + 4);
  // As wide as that depth leaves room for, so the first move across fits.
  const wide =
    ((far - near) * ROOM.across) / ROOM.down / widerAcross(document) / 2;
  return {
    left: stance.lateralYards - wide,
    right: stance.lateralYards + wide,
    near,
    far,
  };
}

/** Room for a spot past the edge, five yards at a time. */
function grownTo(
  extent: Extent,
  { lateralYards, depthYards }: Coordinate,
): Extent {
  if (
    lateralYards >= extent.left &&
    lateralYards <= extent.right &&
    depthYards >= extent.near &&
    depthYards <= extent.far
  ) {
    return extent;
  }
  const less = (edge: number, value: number) =>
    value < edge ? edge - Math.ceil((edge - value) / 5) * 5 : edge;
  const more = (edge: number, value: number) =>
    value > edge ? edge + Math.ceil((value - edge) / 5) * 5 : edge;
  return {
    left: less(extent.left, lateralYards),
    right: more(extent.right, lateralYards),
    near: less(extent.near, depthYards),
    far: more(extent.far, depthYards),
  };
}

/** The line in hand, as far as the pointer has taken it. */
export function LiveProfile({
  document,
  live,
  owner,
}: {
  readonly document: PlayDocument;
  readonly live: LiveField;
  readonly owner: Player;
}) {
  const { drawing } = useSyncExternalStore(
    live.subscribe,
    live.getSnapshot,
    live.getSnapshot,
  );
  if (!drawing) return null;
  const { cursor, depthBuffer: typed, kind, mode, points } = drawing;
  // The pointer comes from the button in this panel, past the far sideline
  // from here, so the room is for where it is and not for where it has been.
  const extent = [...points, cursor].reduce(
    grownTo,
    roomFor(document, kind, owner.position),
  );
  const projection = fitTo(document, extent, YARD.other);
  const onPicture = (spot: Coordinate) => projectCoordinate(spot, projection);
  const line = points.map(onPicture);
  const hand = onPicture(cursor);
  const last = line.at(-1)!;
  // A stroke being traced has the ink under the pointer and no leg ahead of it.
  const isTracing = drawing.strokeFrom !== undefined;
  const { yards: across, way } = acrossFrom(document, points[0]!, cursor);
  // They say where the next break is, so they stand by the leg in hand.
  const place = isTracing
    ? placeNumbers(line)
    : placeNumbers([last, hand], line);
  return (
    <>
      <Profile
        isRoute={kind === "route"}
        numbers={
          <>
            <p className="next-profile-number" style={at(place.deep)}>
              <b>{typed || Math.abs(cursor.depthYards).toFixed(1)}</b>{" "}
              {cursor.depthYards < 0 && !typed ? "yd back" : "yd deep"}
            </p>
            {across >= LEAST_ACROSS ? (
              <p className="next-profile-number" style={at(place.across)}>
                <b>{across.toFixed(1)}</b> {`yd ${way}`}
              </p>
            ) : null}
          </>
        }
      >
        <YardLines projection={projection} />
        <g className="next-profile-line">
          {points.length > 1 ? (
            <path
              className="next-line-drawn"
              d={buildPathStrokes("hand", points, HAND_STYLE, projection)[0]!.d}
            />
          ) : null}
          {isTracing ? null : (
            <path
              className="next-profile-reach"
              d={`M${last.x} ${last.y}L${hand.x} ${hand.y}`}
            />
          )}
        </g>
        {points.map((point, index) =>
          index === 0 || point.traced ? null : (
            <circle
              className="next-profile-break"
              cx={line[index]!.x}
              cy={line[index]!.y}
              key={index}
              r={5}
            />
          ),
        )}
        {isTracing ? null : (
          <path
            className="next-profile-hand"
            d={`M${hand.x - 8} ${hand.y}h16M${hand.x} ${hand.y - 8}v16`}
          />
        )}
        <Man at={line[0]!} player={owner} />
      </Profile>
      {mode === "breaks" ? (
        <p className="next-note next-profile-hint">
          Type a number to set how deep this break is.
        </p>
      ) : null}
    </>
  );
}
