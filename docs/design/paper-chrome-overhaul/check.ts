/**
 * Checks the build runs before it writes anything.
 *
 * checkBoards: every text size, corner radius and control height a board
 * writes must be on the scale in tokens.ts, and no style attribute may hold a
 * double quote (which would end it early).
 *
 * checkContrast: text colours must reach 4.5 : 1 on the grounds they sit on,
 * in both themes.
 */
import type { ArtboardSpec } from "./artboards";
import { ALLOWED_MID_HEIGHTS, DARK, LIGHT, RADIUS, TEXT, type ThemePalette } from "./tokens";

const TEXT_SIZES = new Set<number>(Object.values(TEXT));
const RADII = new Set<string>(["0", ...Object.values(RADIUS).map((r) => `${r}px`)]);
const MID = new Set<number>(ALLOWED_MID_HEIGHTS);

export function checkBoards(boards: readonly ArtboardSpec[]): string[] {
  const out: string[] = [];
  for (const b of boards) {
    const bad = new Map<string, number>();
    const note = (what: string) => bad.set(what, (bad.get(what) ?? 0) + 1);

    for (const m of b.html.matchAll(/(?<![a-z-])font-size:([^;"]+)/g)) {
      const v = m[1].trim();
      if (!v.endsWith("px") || !TEXT_SIZES.has(Number(v.slice(0, -2)))) note(`font-size ${v}`);
    }
    for (const m of b.html.matchAll(/(?<![a-z-])border-radius:([^;"]+)/g)) {
      for (const part of m[1].trim().split(/\s+/)) {
        if (!RADII.has(part)) note(`border-radius ${part}`);
      }
    }
    for (const m of b.html.matchAll(/(?<![a-z-])height:(\d+(?:\.\d+)?)px/g)) {
      const v = Number(m[1]);
      if (v >= 25 && v <= 47 && !MID.has(v)) note(`height ${v}px`);
    }
    /* A style attribute cut short leaves its tail behind as stray attributes. */
    const cut = b.html.match(/style="[^"]*"[^\s>/][^>]*>/);
    if (cut) note(`a style attribute that ends early near: ${cut[0].slice(0, 60)}`);

    for (const [what, n] of bad) out.push(`board ${b.number}: ${what} (${n}×) is off the scale`);
  }
  return out;
}

type Rgb = readonly [number, number, number];

function parse(color: string): { rgb: Rgb; a: number } {
  if (color.startsWith("#")) {
    const h = color.slice(1);
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb, a: 1 };
  }
  const n = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1];
  return { rgb: [n[0], n[1], n[2]], a: n[3] ?? 1 };
}

function over(top: string, ground: string): string {
  const t = parse(top);
  const g = parse(ground).rgb;
  const mix = t.rgb.map((c, i) => Math.round(c * t.a + g[i] * (1 - t.a)));
  return `#${mix.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).rgb.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function pairs(p: ThemePalette): readonly (readonly [string, string, string])[] {
  const onChrome = (tint: string) => over(tint, p.chrome);
  return [
    ["muted on chrome", p.muted, p.chrome],
    ["muted on chromeAlt", p.muted, p.chromeAlt],
    ["muted on desk", p.muted, p.desk],
    ["muted on well", p.muted, p.well],
    ["muted on active", p.muted, p.active],
    ["muted on popover", p.muted, p.popover],
    ["inkSoft on active", p.inkSoft, p.active],
    ["ink on well", p.ink, p.well],
    ["white on accent", p.onAccent, p.accent],
    ["accentText on chrome", p.accentText, p.chrome],
    ["accentText on well", p.accentText, p.well],
    ["accentText on accentFill", p.accentText, onChrome(p.accentFill)],
    ["ink on accentFill", p.ink, onChrome(p.accentFill)],
    ["offense on its tint", p.offense, onChrome(p.offenseTint)],
    ["defense on its tint", p.defense, onChrome(p.defenseTint)],
    ["ready on its tint", p.ready, onChrome(p.readyTint)],
    ["error on its tint", p.error, over(p.errorTint, p.field)],
    ["warn on popover", p.warn, p.popover],
  ];
}

export function checkContrast(): string[] {
  const out: string[] = [];
  for (const p of [DARK, LIGHT]) {
    for (const [name, fg, bg] of pairs(p)) {
      const c = contrast(fg, bg);
      if (c < 4.5) out.push(`${p.mode}: ${name} is ${c.toFixed(2)} : 1 (${fg} on ${bg}), under 4.5`);
    }
  }
  return out;
}
