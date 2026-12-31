import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { format, resolveConfig } from "prettier";

import {
  BREAKPOINT,
  DARK,
  FONT_MONO,
  FONT_SANS,
  LIGHT,
  POINTER,
  RADIUS,
  SIZE,
  TEXT,
  TOUCH,
  type Dims,
  type ThemePalette,
} from "../docs/design/paper-chrome-overhaul/tokens";

/**
 * Writes the new shell's tokens from the Paper kit's `tokens.ts` (#280,
 * W-000010). `bun run build` runs it first, so the file in the repo always
 * matches the kit. Edit `tokens.ts`, then build.
 *
 *   bun scripts/build-kit-tokens.ts
 *
 * The names follow the kit's own `tokens.css`. The file is plain CSS, not a
 * Tailwind `@theme`, so today's shell, which never loads it, keeps its look.
 */
const target = fileURLToPath(
  new URL("../apps/web/src/shell/kit/tokens.css", import.meta.url),
);

type PaletteColor = Exclude<
  keyof ThemePalette,
  "mode" | "cardShadow" | "popoverShadow"
>;

/** Every colour in a palette and its CSS name. A new palette key fails the typecheck until it has a name here. */
const COLOR_NAMES = {
  desk: "desk",
  chrome: "chrome",
  chromeAlt: "chrome-alt",
  well: "well",
  wellHover: "well-hover",
  active: "active",
  popover: "popover",
  field: "field",
  border: "border",
  borderStrong: "border-strong",
  edge: "edge",
  ink: "ink",
  inkSoft: "ink-soft",
  muted: "muted",
  faint: "faint",
  onAccent: "on-accent",
  accent: "accent",
  accentText: "accent-text",
  accentFill: "accent-fill",
  accentRing: "accent-ring",
  offense: "unit-offense",
  offenseTint: "unit-offense-tint",
  defense: "unit-defense",
  defenseTint: "unit-defense-tint",
  zoneDeep: "zone-deep",
  zoneUnder: "zone-under",
  ready: "status-ready",
  readyTint: "status-ready-tint",
  warn: "status-warn",
  warnTint: "status-warn-tint",
  error: "status-error",
  errorTint: "status-error-tint",
  scrim: "scrim",
} satisfies Record<PaletteColor, string>;

type DimSize = Exclude<keyof Dims, "touch">;

/** The sizes one density uses, as `--dim-<name>`. */
const DIM_NAMES = [
  "ctl",
  "body",
  "small",
  "title",
  "icon",
  "row",
  "bar",
  "pad",
  "gap",
  "rail",
  "sidebar",
  "inspector",
] as const satisfies readonly DimSize[];

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function block(selector: string, lines: readonly string[]): string {
  return `${selector} {\n${lines.map((line) => `  ${line}`).join("\n")}\n}`;
}

function themeLines(p: ThemePalette): string[] {
  return [
    `color-scheme: ${p.mode};`,
    ...Object.entries(COLOR_NAMES).map(
      ([key, name]) => `--color-${name}: ${p[key as PaletteColor]};`,
    ),
    `--shadow-card: ${p.cardShadow};`,
    `--shadow-popover: ${p.popoverShadow};`,
  ];
}

function dimLines(d: Dims): string[] {
  return DIM_NAMES.map((name) => `--dim-${name}: ${d[name]}px;`);
}

function scale(prefix: string, values: Record<string, number>): string[] {
  return Object.entries(values).map(
    ([name, px]) => `--${prefix}-${kebab(name)}: ${px}px;`,
  );
}

function kitTokensCss(): string {
  return [
    `/*
 * The new shell's tokens (#280, W-000010), written by
 * scripts/build-kit-tokens.ts from the Paper kit's
 * docs/design/paper-chrome-overhaul/tokens.ts. \`bun run build\` rewrites
 * this file. Edit tokens.ts, not this file.
 */`,
    "/* The dark theme is the default. */",
    block(':root,\n[data-theme="dark"]', themeLines(DARK)),
    "/* The light theme: the same names, so a theme switches by swapping this block. */",
    block('[data-theme="light"]', themeLines(LIGHT)),
    "/* Type, radii and the chrome's sizes. */",
    block(":root", [
      `--font-sans: ${FONT_SANS};`,
      `--font-mono: ${FONT_MONO};`,
      ...scale("text", TEXT),
      ...scale("radius", RADIUS),
      ...scale("spacing", SIZE),
      ...scale("breakpoint", BREAKPOINT),
    ]),
    "/* POINTER under a mouse, TOUCH under a finger. A `data-density` attribute picks one for everything inside it. */",
    block(":root", dimLines(POINTER)),
    `@media (pointer: coarse) {\n${block(":root", dimLines(TOUCH))}\n}`,
    block('[data-density="pointer"]', dimLines(POINTER)),
    block('[data-density="touch"]', dimLines(TOUCH)),
  ].join("\n\n");
}

const css = await format(kitTokensCss(), {
  ...(await resolveConfig(target)),
  filepath: target,
});
const before = await readFile(target, "utf8").catch(() => "");
if (css !== before) {
  await writeFile(target, css);
  console.log(`Wrote ${target}.`);
}
