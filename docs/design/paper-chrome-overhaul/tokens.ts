/**
 * Paper-inspired Chalk design tokens for the Dark and Light themes.
 * All values are concrete hex / rgba strings so pasted HTML resolves cleanly
 * inside Paper Desktop without unresolved CSS variable lookups.
 *
 * The scales below are the only sizes a board may use. `build-kit.ts` fails
 * the build when a board writes a text size, corner radius or control height
 * that is not listed here.
 */
export interface ThemePalette {
  readonly mode: "dark" | "light";
  /** Ground behind the field and behind page content. */
  readonly desk: string;
  /** Sidebars, inspector, cards. */
  readonly chrome: string;
  /** Tab bar, tool rail, footers. On dark it is also the field. */
  readonly chromeAlt: string;
  /** Recessed inputs and segmented tracks. */
  readonly well: string;
  readonly wellHover: string;
  /** Active tab, tile or row. */
  readonly active: string;
  readonly popover: string;
  /** The field's ground. */
  readonly field: string;
  readonly border: string;
  readonly borderStrong: string;
  /** The edge of the active tab, segment, tile or row. Reaches 3 : 1 on every ground, so a state never rests on fill alone. */
  readonly edge: string;
  readonly ink: string;
  readonly inkSoft: string;
  /** Secondary text. Passes 4.5 : 1 on chrome, well and active. */
  readonly muted: string;
  /** Decoration only: separators, grab handles, off icons. Never text. */
  readonly faint: string;
  readonly onAccent: string;
  /** The one blue. Fills under white labels, in both themes. */
  readonly accent: string;
  /** Blue text and blue lines on this theme's grounds. */
  readonly accentText: string;
  readonly accentFill: string;
  readonly accentRing: string;
  readonly offense: string;
  readonly offenseTint: string;
  readonly defense: string;
  readonly defenseTint: string;
  /** The edge of a zone deep, and of one underneath, close to what the field fills them with. */
  readonly zoneDeep: string;
  readonly zoneUnder: string;
  readonly ready: string;
  readonly readyTint: string;
  readonly warn: string;
  readonly warnTint: string;
  readonly error: string;
  readonly errorTint: string;
  readonly scrim: string;
  readonly cardShadow: string;
  readonly popoverShadow: string;
}

export const DARK: ThemePalette = {
  mode: "dark",
  desk: "#0f0f10",
  chrome: "#181819",
  chromeAlt: "#141415",
  well: "#232326",
  wellHover: "#2b2b2f",
  active: "#303035",
  popover: "#1f1f22",
  field: "#141415",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.14)",
  edge: "#76767e",
  ink: "#ececef",
  inkSoft: "#b8b8bf",
  muted: "#9c9ca4",
  faint: "#56565e",
  onAccent: "#ffffff",
  accent: "#2563eb",
  accentText: "#60a5fa",
  accentFill: "rgba(37, 99, 235, 0.22)",
  accentRing: "rgba(96, 165, 250, 0.55)",
  offense: "#60a5fa",
  offenseTint: "rgba(96, 165, 250, 0.15)",
  defense: "#d982b5",
  defenseTint: "rgba(217, 130, 181, 0.14)",
  zoneDeep: "#7c8cf5",
  zoneUnder: "#b98bec",
  ready: "#4ade80",
  readyTint: "rgba(74, 222, 128, 0.14)",
  warn: "#f59e0b",
  warnTint: "rgba(245, 158, 11, 0.16)",
  error: "#f87171",
  errorTint: "rgba(248, 113, 113, 0.16)",
  scrim: "rgba(0, 0, 0, 0.5)",
  cardShadow: "0 4px 20px rgba(0, 0, 0, 0.28)",
  popoverShadow: "0 14px 36px rgba(0, 0, 0, 0.5)",
};

export const LIGHT: ThemePalette = {
  mode: "light",
  desk: "#e6e7ea",
  chrome: "#f6f6f7",
  chromeAlt: "#efeff1",
  well: "#e9ebef",
  wellHover: "#e0e3e8",
  active: "#ffffff",
  popover: "#ffffff",
  field: "#ffffff",
  border: "rgba(0, 0, 0, 0.08)",
  borderStrong: "rgba(0, 0, 0, 0.13)",
  edge: "#84848c",
  ink: "#171719",
  inkSoft: "#4a4a52",
  muted: "#62626b",
  faint: "#a1a1aa",
  onAccent: "#ffffff",
  accent: "#2563eb",
  accentText: "#1d4ed8",
  accentFill: "rgba(37, 99, 235, 0.1)",
  accentRing: "rgba(37, 99, 235, 0.45)",
  offense: "#255a96",
  offenseTint: "rgba(46, 107, 176, 0.12)",
  defense: "#8a3365",
  defenseTint: "rgba(138, 51, 101, 0.1)",
  zoneDeep: "#2f47c4",
  zoneUnder: "#8a3fcf",
  ready: "#1a6b36",
  readyTint: "rgba(31, 122, 62, 0.12)",
  warn: "#9a4708",
  warnTint: "rgba(180, 83, 9, 0.12)",
  error: "#c81e1e",
  errorTint: "rgba(220, 38, 38, 0.1)",
  scrim: "rgba(0, 0, 0, 0.5)",
  cardShadow: "0 4px 18px rgba(0, 0, 0, 0.08)",
  popoverShadow: "0 12px 28px rgba(0, 0, 0, 0.14)",
};

/* Single quotes: these strings are written inside double-quoted style attributes. */
export const FONT_SANS =
  "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
export const FONT_MONO =
  "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

/** Text sizes in px. Four steps. */
export const TEXT = { xs: 11, sm: 12, md: 13, lg: 15 } as const;

/** Corner radii in px. Controls, panels, pills. */
export const RADIUS = { control: 6, panel: 8, pill: 999 } as const;

/** Heights and widths of the chrome in px. */
export const SIZE = {
  /** A control under a mouse. */
  control: 28,
  /** A control under a finger. */
  touch: 44,
  tabbar: 38,
  tabbarTouch: 52,
  /** Panel header and list row under a mouse. */
  row: 40,
  rowTouch: 52,
  rail: 40,
  railTouch: 52,
  sidebar: 244,
  sidebarTouch: 300,
  inspector: 276,
  inspectorTouch: 320,
  /** The iPhone's status bar and home indicator: what the screen keeps clear. */
  safeTop: 47,
  safeBottom: 34,
} as const;

/** Any CSS height from 25 to 47 px on a board must be one of these. */
export const ALLOWED_MID_HEIGHTS: readonly number[] = [
  SIZE.control,
  SIZE.tabbar,
  SIZE.row,
  SIZE.touch,
  SIZE.safeTop,
  SIZE.safeBottom,
];

/** Widths where the layout changes, in px. */
export const BREAKPOINT = { phone: 668, tablet: 1024 } as const;

export type Density = "pointer" | "touch";

/** The sizes one density uses. Every primitive takes one of these. */
export interface Dims {
  readonly touch: boolean;
  /** Control height. */
  readonly ctl: number;
  /** Body text. */
  readonly body: number;
  /** Secondary text and shortcut hints. */
  readonly small: number;
  /** Names and panel titles. */
  readonly title: number;
  readonly icon: number;
  /** Panel header and "+" row height. */
  readonly row: number;
  /** Tab bar height. */
  readonly bar: number;
  readonly pad: number;
  readonly gap: number;
  readonly rail: number;
  readonly sidebar: number;
  readonly inspector: number;
}

export const POINTER: Dims = {
  touch: false,
  ctl: SIZE.control,
  body: TEXT.sm,
  small: TEXT.xs,
  title: TEXT.md,
  icon: 14,
  row: SIZE.row,
  bar: SIZE.tabbar,
  pad: 12,
  gap: 6,
  rail: SIZE.rail,
  sidebar: SIZE.sidebar,
  inspector: SIZE.inspector,
};

export const TOUCH: Dims = {
  touch: true,
  ctl: SIZE.touch,
  body: TEXT.md,
  small: TEXT.sm,
  title: TEXT.lg,
  icon: 18,
  row: SIZE.rowTouch,
  bar: SIZE.tabbarTouch,
  pad: 14,
  gap: 8,
  rail: SIZE.railTouch,
  sidebar: SIZE.sidebarTouch,
  inspector: SIZE.inspectorTouch,
};

function themeVars(p: ThemePalette): string {
  return `  --color-desk: ${p.desk};
  --color-chrome: ${p.chrome};
  --color-chrome-alt: ${p.chromeAlt};
  --color-well: ${p.well};
  --color-well-hover: ${p.wellHover};
  --color-active: ${p.active};
  --color-popover: ${p.popover};
  --color-field: ${p.field};
  --color-border: ${p.border};
  --color-border-strong: ${p.borderStrong};
  --color-edge: ${p.edge};
  --color-ink: ${p.ink};
  --color-ink-soft: ${p.inkSoft};
  --color-muted: ${p.muted};
  --color-faint: ${p.faint};
  --color-accent: ${p.accent};
  --color-accent-text: ${p.accentText};
  --color-accent-fill: ${p.accentFill};
  --color-accent-ring: ${p.accentRing};
  --color-unit-offense: ${p.offense};
  --color-unit-defense: ${p.defense};
  --color-zone-deep: ${p.zoneDeep};
  --color-zone-under: ${p.zoneUnder};
  --color-status-ready: ${p.ready};
  --color-status-warn: ${p.warn};
  --color-status-error: ${p.error};
  --color-scrim: ${p.scrim};`;
}

export function buildTokensCss(): string {
  return `/* Chalk, Paper chrome overhaul: design tokens (Tailwind v4 / CSS variables) */
@theme {
  /* Dark theme, the default */
${themeVars(DARK)}

  /* Type: four sizes */
  --font-sans: ${FONT_SANS};
  --font-mono: ${FONT_MONO};
  --text-xs: ${TEXT.xs}px;
  --text-sm: ${TEXT.sm}px;
  --text-md: ${TEXT.md}px;
  --text-lg: ${TEXT.lg}px;

  /* Chrome dimensions */
  --spacing-control: ${SIZE.control}px;
  --spacing-touch: ${SIZE.touch}px;
  --spacing-tabbar: ${SIZE.tabbar}px;
  --spacing-tabbar-touch: ${SIZE.tabbarTouch}px;
  --spacing-row: ${SIZE.row}px;
  --spacing-row-touch: ${SIZE.rowTouch}px;
  --spacing-rail: ${SIZE.rail}px;
  --spacing-rail-touch: ${SIZE.railTouch}px;
  --spacing-sidebar: ${SIZE.sidebar}px;
  --spacing-sidebar-touch: ${SIZE.sidebarTouch}px;
  --spacing-inspector: ${SIZE.inspector}px;
  --spacing-inspector-touch: ${SIZE.inspectorTouch}px;
  --spacing-safe-top: ${SIZE.safeTop}px;
  --spacing-safe-bottom: ${SIZE.safeBottom}px;

  /* Radii: controls, panels, pills */
  --radius-control: ${RADIUS.control}px;
  --radius-panel: ${RADIUS.panel}px;
  --radius-pill: ${RADIUS.pill}px;

  /* Where the layout changes. Under phone the tabs fold into the drawer;
     under tablet the right panel slides over the field, and on a page with
     no field it folds into the page. */
  --breakpoint-phone: ${BREAKPOINT.phone}px;
  --breakpoint-tablet: ${BREAKPOINT.tablet}px;
}

/* Light theme: the same names, so a theme switches by swapping this block. */
[data-theme="light"] {
${themeVars(LIGHT)}
}
`;
}
