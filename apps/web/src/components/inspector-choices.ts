import {
  blockPresets,
  quarterbackCalls,
  type MovementPath,
  type Player,
  type TextLabel,
} from "@chalk/domain";

/**
 * The choices a man's or a line's panel offers, shared by today's inspector
 * and the new shell's (W-000015).
 */
export const lineStyleChoices: ReadonlyArray<{
  line: MovementPath["style"]["line"];
  glyph: string;
  name: string;
}> = [
  { line: "solid", glyph: "—", name: "Solid" },
  { line: "dashed", glyph: "– –", name: "Dashed" },
  { line: "dotted", glyph: "· · ·", name: "Dotted" },
  { line: "zigzag", glyph: "∿", name: "Zigzag — motion" },
];

/** The original's words for what a line ends in, not the shape's own name. */
export const endingChoices: ReadonlyArray<{
  ending: MovementPath["style"]["ending"];
  name: string;
}> = [
  { ending: "arrow", name: "Arrow" },
  { ending: "bar", name: "Stop" },
  { ending: "dot", name: "Dot" },
  { ending: "bubble", name: "Zone" },
  { ending: "hook", name: "Curl" },
  { ending: "diamond", name: "Read" },
  { ending: "square", name: "Land" },
  { ending: "chevron", name: "Cont" },
  { ending: "none", name: "None" },
];

export const routeColorChoices: ReadonlyArray<MovementPath["style"]["color"]> =
  ["ink", "blue", "red", "green", "orange", "gray"];

/** The six shapes the original draws a man with, and its own glyphs for them. */
export const playerSymbolChoices: ReadonlyArray<{
  symbol: Player["symbol"];
  glyph: string;
  name: string;
}> = [
  { symbol: "circle", glyph: "○", name: "Circle — receiver" },
  { symbol: "square", glyph: "□", name: "Square — center" },
  { symbol: "triangle", glyph: "△", name: "Triangle — defender" },
  { symbol: "oval", glyph: "⬭", name: "Oval — back" },
  { symbol: "x", glyph: "✕", name: "X" },
  { symbol: "none", glyph: "A", name: "Letter only" },
];

export const playerFillChoices: ReadonlyArray<{
  fill: Player["fill"];
  name: string;
}> = [
  { fill: "none", name: "None" },
  { fill: "half", name: "Half" },
  { fill: "solid", name: "Solid" },
];

export const labelBoxChoices: ReadonlyArray<{
  box: TextLabel["box"];
  name: string;
}> = [
  { box: "none", name: "None" },
  { box: "fill", name: "Fill" },
  { box: "outline", name: "Outline" },
];

export const labelColorChoices: ReadonlyArray<TextLabel["color"]> = [
  "ink",
  "blue",
  "red",
  "yellow",
  "green",
  "orange",
  "gray",
];

/**
 * The catalogues the Player panel offers a man, reduced to what a button needs
 * to say and named once at the module rather than rebuilt each render. The
 * route tree already arrives in that shape, so it is used as it comes.
 */
export const quickBlockCalls: readonly {
  readonly key: string;
  readonly name: string;
}[] = blockPresets.map(({ key, name }) => ({ key, name }));
/**
 * What a back or a tight end blocks, the run game first: the pulls, the trap
 * and the cut lead his folded Quick blocks and its summary, so a Coach sees
 * they are there before he goes drawing them by hand (issue #164).
 */
const runGameFirst = new Set(["kick", "wrap", "trap", "cut", "chip"]);
export const quickBackBlockCalls: readonly {
  readonly key: string;
  readonly name: string;
}[] = [
  ...quickBlockCalls.filter(({ key }) => runGameFirst.has(key)),
  ...quickBlockCalls.filter(({ key }) => !runGameFirst.has(key)),
];
/**
 * A quarterback's calls, offered in place of the route tree: the throws he
 * sets up for, then the runs he hands off or keeps.
 */
export const quarterbackPassCalls = quarterbackCalls.filter(
  ({ game }) => game === "pass",
);
export const quarterbackRunCalls = quarterbackCalls.filter(
  ({ game }) => game === "run",
);
