/**
 * What a board is, the four device sizes, and the helper that wraps a
 * screen in a board. Kept apart so `artboards.ts` and `screens.ts` can both
 * use it.
 */
import { STYLE, artboardRoot, tx } from "./primitives";
import { POINTER, RADIUS, SIZE, TEXT, TOUCH, type Dims, type ThemePalette } from "./tokens";

export interface ArtboardSpec {
  readonly id: string;
  readonly number: string;
  readonly title: string;
  readonly subtitle: string;
  readonly width: number;
  readonly height: number;
  readonly theme: "dark" | "light" | "both";
  readonly html: string;
}

export type Device = "desktop" | "ipadL" | "ipadP" | "phone";

export const DEV: Record<Device, { w: number; h: number; d: Dims }> = {
  desktop: { w: 1440, h: 960, d: POINTER },
  ipadL: { w: 1194, h: 834, d: TOUCH },
  ipadP: { w: 834, h: 1194, d: TOUCH },
  /** h is the screen less the status bar and the home indicator: the room a phone screen lays out in. */
  phone: { w: 390, h: 844 - SIZE.safeTop - SIZE.safeBottom, d: TOUCH },
};

/**
 * An iPhone screen inside its safe areas: the status bar above, the home
 * indicator below, and the screen between them. `top` and `bottom` are the
 * grounds the two strips take, so they continue the bars they touch.
 */
export function phoneFrame(
  p: ThemePalette,
  inner: string,
  top: string = p.chromeAlt,
  bottom: string = p.chromeAlt,
): string {
  const { ROW, COL } = STYLE;
  const glyphs = `<svg width="68" height="12" viewBox="0 0 68 12" fill="${p.ink}" style="display:block;flex-shrink:0;">
      <rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/>
      <path d="M31 11.5l-2.2-2.2a3.1 3.1 0 0 1 4.4 0zM26.6 7.1a6.2 6.2 0 0 1 8.8 0l-1.3 1.3a4.4 4.4 0 0 0-6.2 0zM24.4 4.9a9.3 9.3 0 0 1 13.2 0l-1.3 1.3a7.5 7.5 0 0 0-10.6 0z"/>
      <rect x="42.5" y="0.5" width="22" height="11" rx="3" fill="none" stroke="${p.ink}" stroke-opacity="0.45"/><rect x="44.5" y="2.5" width="16" height="7" rx="1.5"/><rect x="65.5" y="4" width="1.5" height="4" rx="0.75" fill-opacity="0.45"/>
    </svg>`;
  return `<div style="height:${SIZE.safeTop}px;padding:0 26px 0 34px;background:${top};${ROW}justify-content:space-between;flex-shrink:0;box-sizing:border-box;">
      <span style="${tx(TEXT.lg, p.ink, 600)}">9:41</span>${glyphs}
    </div>
    <div style="flex:1;min-height:0;${COL}position:relative;">${inner}</div>
    <div style="height:${SIZE.safeBottom}px;background:${bottom};${ROW}justify-content:center;flex-shrink:0;">
      <div style="width:134px;height:5px;border-radius:${RADIUS.pill}px;background:${p.ink};"></div>
    </div>`;
}

export function board(
  number: string,
  slug: string,
  title: string,
  subtitle: string,
  p: ThemePalette,
  width: number,
  height: number,
  inner: string,
  theme: "dark" | "light" | "both" = p.mode,
): ArtboardSpec {
  return {
    id: `${number}-${slug}`,
    number,
    title,
    subtitle,
    width,
    height,
    theme,
    html: artboardRoot(p, `${number} · ${title}`, width, height, inner),
  };
}

/** Where the first read sits on the Stick diagram. */
export const READ = { x: 406, y: 173, n: 1 } as const;
