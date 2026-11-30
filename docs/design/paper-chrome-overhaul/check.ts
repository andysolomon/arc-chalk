/**
 * Checks the build runs before it writes anything.
 *
 * checkBoards: every text size, corner radius and control height a board
 * writes must be on the scale in tokens.ts, and no style attribute may hold a
 * double quote (which would end it early).
 *
 * checkPlacements: every run of text on every board must reach 4.5 : 1
 * against the ground it actually sits on. The check walks each board's
 * markup, keeps the nearest background, blends see-through fills and text
 * over what is under them, and measures what a Coach would see.
 *
 * checkContrast: the token pairs that no single placement proves. State
 * edges must reach 3 : 1 on every ground an active item sits on.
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

/** Token pairs a placement cannot prove: the edge an active item carries. */
function pairs(p: ThemePalette): readonly (readonly [string, string, string, number])[] {
  return [
    ["edge on well", p.edge, p.well, 3],
    ["edge on chrome", p.edge, p.chrome, 3],
    ["edge on chromeAlt", p.edge, p.chromeAlt, 3],
    ["edge on desk", p.edge, p.desk, 3],
    ["edge on popover", p.edge, p.popover, 3],
    ["focus ring on chrome", p.accentText, p.chrome, 3],
    ["selected edge on chrome", p.accentText, p.chrome, 3],
  ];
}

export function checkContrast(): string[] {
  const out: string[] = [];
  for (const p of [DARK, LIGHT]) {
    for (const [name, fg, bg, min] of pairs(p)) {
      const c = contrast(fg, bg);
      if (c < min) out.push(`${p.mode}: ${name} is ${c.toFixed(2)} : 1 (${fg} on ${bg}), under ${min}`);
    }
  }
  return out;
}

/* --------------------------------------------------------------------------
 * Placements
 * ------------------------------------------------------------------------ */

interface Frame {
  readonly tag: string;
  /** The ground under this element, as an opaque hex. */
  readonly bg: string;
  /** Stops of a gradient ground; text over one must pass on every stop. */
  readonly stops: readonly string[];
  readonly color: string;
  readonly fill: string;
  readonly opacity: number;
  readonly svg: boolean;
  /** In SVG: the filled shapes drawn so far in this element, for the letters drawn over them. */
  readonly shapes: Shape[];
}

interface Shape {
  readonly fill: string;
  readonly has: (x: number, y: number) => boolean;
}

/** Where a filled circle, ellipse or rectangle lies, so a letter can find the shape it sits on. */
function shapeOf(tag: string, attrs: string, fill: string): Shape | undefined {
  const n = (name: string) => Number(attr(attrs, name) ?? "0");
  if (tag === "circle") {
    const [cx, cy, r] = [n("cx"), n("cy"), n("r")];
    return { fill, has: (x, y) => Math.hypot(x - cx, y - cy) <= r };
  }
  if (tag === "ellipse") {
    const [cx, cy, rx, ry] = [n("cx"), n("cy"), n("rx"), n("ry")];
    return { fill, has: (x, y) => rx > 0 && ry > 0 && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 };
  }
  if (tag === "rect") {
    const [x0, y0, w, h] = [n("x"), n("y"), n("width"), n("height")];
    return { fill, has: (x, y) => x >= x0 && x <= x0 + w && y >= y0 && y <= y0 + h };
  }
  return undefined;
}

const VOID = new Set(["br", "img", "input", "hr", "meta", "link"]);
const COLOR = /#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/g;
/* Separators drawn as text, in a colour meant for decoration only. */
const DECORATION = /^[\s|·•]+$/;

function prop(style: string, name: string): string | undefined {
  const m = style.match(new RegExp(`(?:^|;)\\s*${name}:([^;]+)`));
  return m?.[1].trim();
}

function attr(attrs: string, name: string): string | undefined {
  return attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
}

function solid(value: string, under: string): string | undefined {
  if (value === "transparent" || value === "none") return undefined;
  const m = value.match(COLOR);
  if (!m || value.includes("gradient")) return undefined;
  return over(m[0], under);
}

function decode(text: string): string {
  return text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#?\w+;/g, "x");
}

export function checkPlacements(boards: readonly ArtboardSpec[]): string[] {
  const out: string[] = [];
  for (const b of boards) {
    const seen = new Map<string, number>();
    const stack: Frame[] = [];
    for (const m of b.html.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:[^>"]|"[^"]*")*?)(\/?)>|([^<]+)/g)) {
      const [, close, rawTag, attrs = "", selfClose, text] = m;
      if (text !== undefined) {
        const t = decode(text).trim();
        const top = stack.at(-1);
        if (!t || !top || DECORATION.test(t)) continue;
        const fgRaw = top.svg && top.fill && top.fill !== "currentColor" ? top.fill : top.color;
        const grounds = top.stops.length ? top.stops : [top.bg];
        for (const ground of grounds) {
          const p = parse(fgRaw);
          const fg = over(`rgba(${p.rgb.join(", ")}, ${p.a * top.opacity})`, ground);
          const c = contrast(fg, ground);
          if (c < 4.5) {
            const key = `${fg} on ${ground} (${c.toFixed(2)} : 1), "${t.slice(0, 28)}"`;
            seen.set(key, (seen.get(key) ?? 0) + 1);
          }
        }
        continue;
      }
      const tag = rawTag.toLowerCase();
      if (close) {
        const i = stack.map((f) => f.tag).lastIndexOf(tag);
        if (i >= 0) stack.length = i;
        continue;
      }
      const parent = stack.at(-1);
      const style = attr(attrs, "style") ?? "";
      /* A letter in an SVG: its ground is the last filled shape under its middle. */
      let under = parent?.bg ?? "#000000";
      if (tag === "text" && parent) {
        const size = Number(attr(attrs, "font-size") ?? "11");
        const x = Number(attr(attrs, "x") ?? "0");
        const y = Number(attr(attrs, "y") ?? "0") - size * 0.35;
        const hit = parent.shapes.findLast((sh) => sh.has(x, y));
        if (hit) under = hit.fill;
      }
      if (parent?.svg && /^(circle|rect|ellipse)$/.test(tag)) {
        const fill = attr(attrs, "fill");
        const alpha = Number(attr(attrs, "fill-opacity") ?? "1");
        const filled = fill && fill !== "none" && fill !== "currentColor" ? solid(fill, parent.bg) : undefined;
        const shape = filled && shapeOf(tag, attrs, alpha < 1 ? over(`rgba(${parse(filled).rgb.join(", ")}, ${alpha})`, parent.bg) : filled);
        if (shape) parent.shapes.push(shape);
      }
      const bgValue = prop(style, "background") ?? prop(style, "background-color");
      const own = bgValue ? solid(bgValue, under) : undefined;
      const stops = bgValue?.includes("gradient") ? (bgValue.match(COLOR) ?? []).map((c) => over(c, under)) : undefined;
      const opacity = Number(prop(style, "opacity") ?? attr(attrs, "opacity") ?? "1");
      const frame: Frame = {
        tag,
        bg: own ?? stops?.[0] ?? under,
        stops: own ? [] : stops ?? parent?.stops ?? [],
        color: prop(style, "color") ?? parent?.color ?? "#000000",
        fill: attr(attrs, "fill") ?? parent?.fill ?? "",
        opacity: (parent?.opacity ?? 1) * (Number.isFinite(opacity) ? opacity : 1),
        svg: tag === "svg" || Boolean(parent?.svg),
        shapes: tag === "g" && parent ? [...parent.shapes] : [],
      };
      if (!selfClose && !VOID.has(tag)) stack.push(frame);
    }
    for (const [what, n] of seen) out.push(`board ${b.number}: text ${what}${n > 1 ? ` ${n}×` : ""} is under 4.5 : 1`);
  }
  return out;
}
