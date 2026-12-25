/**
 * The blocks as pictures (ADR 0108): each tile draws the block the field
 * would draw for this man, from where he stands, so a pull goes the way he
 * would pull. The run game comes first, then the sets, then the two that
 * release.
 */
import {
  blockPresets,
  isLineman,
  LEGACY_FIELD_GEOMETRY,
  playSideOf,
  type LinePreset,
  type PlayDocument,
  type Player,
} from "@chalk/domain";
import { SCREEN_LINE_CALL } from "@chalk/editor";
import { Button } from "react-aria-components";

import type { LineCall } from "../chrome";
import { Bar, Tip, type Spot } from "./picture-parts";

const WIDTH = 76;
const HEIGHT = 36;
/** What a block may fill of its tile, and how large a short one is drawn. */
const ROOM = { across: 52, down: 24, most: 0.62 } as const;

interface TileGroup {
  readonly name?: string;
  /** Three to a row, unless the group has its own count. */
  readonly columns?: 2 | 4;
  readonly keys: readonly string[];
}

const RUN = [
  "drive",
  "down",
  "reach",
  "doubl",
  "climb",
  "cut",
  "kick",
  "wrap",
  "trap",
];
const PASS = ["passset", "setleft", "setright"];
const RELEASE = ["chip", "screenrelease"];

/** One man's blocks, in the order every panel lists them. */
const GROUPS: readonly TileGroup[] = [
  { name: "Run", keys: RUN },
  { name: "Pass", keys: PASS },
  { columns: 2, keys: RELEASE },
];

/** A block as its tile draws it, for a man who stands at `stance`. */
function BlockPicture({
  preset,
  stance,
  toward,
  square,
}: {
  readonly preset: LinePreset;
  readonly stance: Player["position"];
  readonly toward?: 1 | -1 | undefined;
  /** A lineman is a square on the field, and anyone else a circle. */
  readonly square: boolean;
}) {
  const points = preset.pointsFrom(stance, undefined, toward);
  const onField = ({ lateralYards, depthYards }: Player["position"]): Spot => [
    lateralYards * LEGACY_FIELD_GEOMETRY.lateralPixelsPerYard,
    -depthYards * LEGACY_FIELD_GEOMETRY.depthPixelsPerYard,
  ];
  const drawn = points.map(onField);
  const across = drawn.map(([x]) => x);
  const down = drawn.map(([, y]) => y);
  const [left, right] = [Math.min(...across), Math.max(...across)];
  const [top, bottom] = [Math.min(...down), Math.max(...down)];
  const scale = Math.min(
    ROOM.most,
    ROOM.across / Math.max(right - left, 1),
    ROOM.down / Math.max(bottom - top, 1),
  );
  const inTile = ([x, y]: Spot): Spot => [
    WIDTH / 2 + (x - (left + right) / 2) * scale,
    HEIGHT / 2 + (y - (top + bottom) / 2) * scale,
  ];
  const spots = drawn.map(inTile);
  const at = ([x, y]: Spot) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const line = spots
    .map((spot, index) => {
      if (index === 0) return `M${at(spot)}`;
      const control = points[index]?.control;
      return control
        ? `Q${at(inTile(onField(control)))} ${at(spot)}`
        : `L${at(spot)}`;
    })
    .join("");
  const man = spots[0]!;
  const end = spots.at(-1)!;
  // The last leg starts at the bend in it, when it has one.
  const last = points.at(-1)?.control;
  const from = last ? inTile(onField(last)) : spots.at(-2)!;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      <path
        className="next-line-drawn"
        d={line}
        data-dashed={preset.style.line === "dashed" || undefined}
      />
      {points.map(({ tick }, index) =>
        tick ? (
          <Bar
            from={spots[index - 1]!}
            key={index}
            reach={3.5}
            to={spots[index]!}
          />
        ) : null,
      )}
      {preset.style.ending === "arrow" ? (
        <Tip from={from} size={8} to={end} />
      ) : preset.style.ending === "dot" ? (
        <circle className="next-tip" cx={end[0]} cy={end[1]} r={2.6} />
      ) : (
        <Bar from={from} reach={5} to={end} />
      )}
      {square ? (
        <rect
          className="next-tile-man"
          height={8}
          width={8}
          x={man[0] - 4}
          y={man[1] - 4}
        />
      ) : (
        <circle className="next-tile-man" cx={man[0]} cy={man[1]} r={4} />
      )}
    </svg>
  );
}

function Tiles({
  columns,
  tiles,
}: {
  readonly columns?: TileGroup["columns"] | undefined;
  readonly tiles: readonly {
    readonly key: string;
    readonly name: string;
    readonly isRunning: boolean;
    readonly onPress: () => void;
    readonly picture: Parameters<typeof BlockPicture>[0];
  }[];
}) {
  return (
    <div className="next-tiles" data-columns={columns}>
      {tiles.map(({ isRunning, key, name, onPress, picture }) => (
        <Button
          aria-pressed={isRunning}
          className="next-block-tile"
          key={key}
          onPress={onPress}
        >
          <BlockPicture {...picture} />
          <span>{name}</span>
        </Button>
      ))}
    </div>
  );
}

const presetFor = (key: string) =>
  blockPresets.find((preset) => preset.key === key);

/** The blocks one man can be given. The one he has is lit. */
export function BlockTiles({
  document,
  onApply,
  player,
  running,
}: {
  readonly document: PlayDocument;
  readonly onApply: (key: string) => void;
  readonly player: Player;
  readonly running: ReadonlySet<string>;
}) {
  const toward = playSideOf(document, player.id);
  const square = isLineman(player);
  return (
    <div aria-label="Quick blocks" className="next-blocks" role="group">
      {GROUPS.map(({ columns, keys, name }) => (
        <div className="next-block-group" key={keys[0]}>
          {name ? (
            <span aria-hidden="true" className="next-field-label">
              {name}
            </span>
          ) : null}
          <Tiles
            columns={columns}
            tiles={keys.flatMap((key) => {
              const preset = presetFor(key);
              return preset
                ? [
                    {
                      key,
                      name: preset.name,
                      isRunning: running.has(key),
                      onPress: () => onApply(key),
                      picture: {
                        preset,
                        stance: player.position,
                        toward,
                        square,
                      },
                    },
                  ]
                : [];
            })}
          />
        </div>
      ))}
    </div>
  );
}

const LINE_GROUPS: readonly TileGroup[] = [
  { name: "Run", keys: RUN },
  { name: "Pass", columns: 4, keys: [...PASS, SCREEN_LINE_CALL] },
];
/** A lineman right of the ball, whose block stands for the whole line's. */
const RIGHT_OF_BALL = { lateralYards: 1, depthYards: 0 } as const;

/** The calls that give every lineman his block, each drawn for one of them. */
export function LineCallTiles({
  calls,
  onCall,
}: {
  readonly calls: readonly LineCall[];
  readonly onCall: (key: string) => void;
}) {
  return (
    <div aria-label="Line calls" className="next-blocks" role="group">
      {LINE_GROUPS.map(({ columns, keys, name }) => (
        <div className="next-block-group" key={name}>
          <span aria-hidden="true" className="next-field-label">
            {name}
          </span>
          <Tiles
            columns={columns}
            tiles={calls
              .filter(({ key }) => keys.includes(key))
              .flatMap((call) => {
                // The screen gives the play side a release and the rest a
                // set. The release is what tells it from a pass set.
                const preset =
                  presetFor(call.key) ?? presetFor("screenrelease");
                return preset
                  ? [
                      {
                        key: call.key,
                        name: call.name,
                        isRunning: call.on,
                        onPress: () => onCall(call.key),
                        picture: {
                          preset,
                          stance: RIGHT_OF_BALL,
                          square: true,
                        },
                      },
                    ]
                  : [];
              })}
          />
        </div>
      ))}
    </div>
  );
}
