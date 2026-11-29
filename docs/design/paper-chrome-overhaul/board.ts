/**
 * What a board is, the four device sizes, and the helper that wraps a
 * screen in a board. Kept apart so `artboards.ts` and `screens.ts` can both
 * use it.
 */
import { artboardRoot } from "./primitives";
import { POINTER, TOUCH, type Dims, type ThemePalette } from "./tokens";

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
  phone: { w: 390, h: 844, d: TOUCH },
};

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
