/**
 * The controls and shells every board is built from.
 *
 * Each one takes a palette and a `Dims` (POINTER or TOUCH), so a desktop, an
 * iPad and an iPhone draw the same control at the right size. No function
 * here writes a text size, radius or control height of its own: they come
 * from `tokens.ts`.
 */
import { fieldSvg, type FieldOpts, type Play } from "./field";
import { FONT_MONO, FONT_SANS, RADIUS, SIZE, TEXT, type Dims, type ThemePalette } from "./tokens";

const R = RADIUS;

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Text style: size, colour, weight. */
export function tx(size: number, color: string, weight = 400): string {
  return `font-size:${size}px;color:${color};font-weight:${weight};`;
}

const ROW = "display:flex;flex-direction:row;align-items:center;";
const COL = "display:flex;flex-direction:column;";
const CLIP = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";

export function svgIcon(paths: string, color: string, size = 15, strokeWidth = 1.45): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0;color:${color};">${paths}</svg>`;
}

export const ICONS = {
  menu: `<path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/>`,
  sidebar: `<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6 2.5v11"/>`,
  pointer: `<path d="M3.5 2.5l9 5.2-4.2 1.1-1.9 4.2-2.9-10.5z"/>`,
  hand: `<path d="M5.5 8.5V4.2a.9.9 0 0 1 1.8 0V7m0-3.5a.9.9 0 0 1 1.8 0V7m0-2.6a.9.9 0 0 1 1.8 0V7.5m0-1.6a.9.9 0 0 1 1.8 0v3.3c0 2.5-1.7 4.3-4.2 4.3h-.7c-1.8 0-3.1-1-3.8-2.6l-1.3-2.6a.9.9 0 0 1 1.6-.8l1.2 1.5"/>`,
  formation: `<circle cx="4" cy="6.8" r="1.6"/><circle cx="8" cy="6.8" r="1.6"/><circle cx="12" cy="6.8" r="1.6"/><circle cx="8" cy="11.4" r="1.6"/>`,
  concept: `<path d="M4 13V5l3-2.5M12 13V8L9 6"/><path d="M5.2 2.5H7v1.8"/>`,
  text: `<path d="M3.5 4h9M8 4v9"/>`,
  clearLines: `<path d="M3 12.5c2-4 5-6 9.5-7M10 10l3.5 3.5M13.5 10L10 13.5"/>`,
  trash: `<path d="M3.5 4.5h9M6 4.5V3h4v1.5M4.8 4.5l.6 8.5h5.2l.6-8.5"/>`,
  eye: `<path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4z"/><circle cx="8" cy="8" r="1.8"/>`,
  search: `<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L13.8 13.8"/>`,
  plus: `<path d="M8 3.2v9.6M3.2 8h9.6"/>`,
  minus: `<path d="M3.5 8h9"/>`,
  close: `<path d="M4 4l8 8M12 4l-8 8"/>`,
  chevronDown: `<path d="M4.5 6.5L8 10l3.5-3.5"/>`,
  chevronUp: `<path d="M4.5 9.5L8 6l3.5 3.5"/>`,
  chevronRight: `<path d="M6.5 4.5L10 8l-3.5 3.5"/>`,
  back: `<path d="M9.5 4L5.5 8l4 4"/>`,
  check: `<path d="M3.5 8.5l3 3 6-6.5"/>`,
  book: `<path d="M3 3.2h4.2c1 0 1.8.8 1.8 1.8v8.2c0-.8-.7-1.4-1.6-1.4H3V3.2zM13 3.2H8.8c-1 0-1.8.8-1.8 1.8v8.2c0-.8.7-1.4 1.6-1.4H13V3.2z"/>`,
  flipH: `<path d="M8 2.5v11M3 11l3-6v6H3zM13 11l-3-6v6h3z"/>`,
  mirror: `<path d="M2.5 8h11M5 3l3 3 3-3M5 13l3-3 3 3"/>`,
  reset: `<path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2L3.5 6"/><path d="M3.5 3v3h3"/>`,
  alignLeft: `<path d="M3 2.5v11M5.5 4.5h7v2.5h-7zM5.5 9h4.5v2.5H5.5z"/>`,
  alignCenter: `<path d="M8 2.5v11M4 4.5h8v2.5H4zM5.5 9h5v2.5h-5z"/>`,
  distribute: `<path d="M3 3v10M13 3v10M6.5 5h3v6h-3z"/>`,
  group: `<rect x="2.5" y="2.5" width="4" height="4" rx="1"/><rect x="9.5" y="9.5" width="4" height="4" rx="1"/><path d="M6.5 4.5h3a2 2 0 0 1 2 2v3"/>`,
  print: `<path d="M4.5 5.5V2.5h7v3M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5M4.5 9h7v4.5h-7V9z"/>`,
  sliders: `<path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/><circle cx="5.5" cy="4.5" r="1.4" fill="currentColor"/><circle cx="10.5" cy="8" r="1.4" fill="currentColor"/><circle cx="7" cy="11.5" r="1.4" fill="currentColor"/>`,
  sun: `<circle cx="8" cy="8" r="2.8"/><path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1"/>`,
  user: `<circle cx="8" cy="5.5" r="2.6"/><path d="M3 13.5c.8-2.6 2.8-3.8 5-3.8s4.2 1.2 5 3.8"/>`,
  clock: `<circle cx="8" cy="8" r="5.5"/><path d="M8 4.8v3.4l2.4 1.5"/>`,
  info: `<circle cx="8" cy="8" r="5.5"/><path d="M8 7.2v3.8M8 5h.01"/>`,
  more: `<circle cx="3.5" cy="8" r="1.1" fill="currentColor"/><circle cx="8" cy="8" r="1.1" fill="currentColor"/><circle cx="12.5" cy="8" r="1.1" fill="currentColor"/>`,
  undo: `<path d="M4 6.5h5.5a3 3 0 0 1 0 6H6"/><path d="M6.5 4L4 6.5 6.5 9"/>`,
  redo: `<path d="M12 6.5H6.5a3 3 0 0 0 0 6H10"/><path d="M9.5 4L12 6.5 9.5 9"/>`,
  link: `<path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.8.8"/><path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.8-.8"/>`,
  download: `<path d="M8 2.5v8M4.8 7.5L8 10.7l3.2-3.2M3 13.5h10"/>`,
  present: `<rect x="2" y="3" width="12" height="8" rx="1.5"/><path d="M6 13.5h4M8 11v2.5"/>`,
  warning: `<path d="M8 2.5l6 10.5H2L8 2.5z"/><path d="M8 6.5v3M8 11.3h.01"/>`,
  cloud: `<path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z"/>`,
  cloudCheck: `<path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z"/><path d="M6.2 9.1l1.4 1.4 2.4-2.6"/>`,
  cloudOff: `<path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z"/><path d="M2.5 2.5l11 11"/>`,
  play: `<path d="M5 3.5l7 4.5-7 4.5v-9z"/>`,
  keyboard: `<rect x="1.5" y="4" width="13" height="8" rx="1.5"/><path d="M4 6.5h.01M6.5 6.5h.01M9 6.5h.01M11.5 6.5h.01M5 9.5h6"/>`,
  pause: `<path d="M5.5 3.5v9M10.5 3.5v9"/>`,
  image: `<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2.5 11.5l3.5-3.5 2.5 2.5 2-2 3 3"/><circle cx="5.6" cy="6.2" r="1"/>`,
  film: `<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M5 3v10M11 3v10M2 6.5h3M2 9.5h3M11 6.5h3M11 9.5h3"/>`,
  passkey: `<circle cx="5.3" cy="8" r="2.6"/><path d="M7.9 8h6M11.6 8v2.2M13.9 8v1.6"/>`,
  mail: `<rect x="2" y="3.5" width="12" height="9" rx="1.5"/><path d="M2.5 4.5L8 9l5.5-4.5"/>`,
  gear: `<circle cx="8" cy="8" r="2.2"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1"/>`,
};

export function artboardRoot(
  p: ThemePalette,
  name: string,
  width: number,
  height: number,
  inner: string,
): string {
  return `<div layer-name="${esc(name)}" data-artboard="${esc(name)}" style="width:${width}px;height:${height}px;${COL}background:${p.chrome};color:${p.ink};font-family:${FONT_SANS};font-size:${TEXT.sm}px;line-height:1.4;font-variant-numeric:tabular-nums;overflow:hidden;position:relative;box-sizing:border-box;">${inner}</div>`;
}

export function unitDot(color: string, size = 7): string {
  return `<div style="width:${size}px;height:${size}px;border-radius:${R.pill}px;background:${color};flex-shrink:0;"></div>`;
}

export function mono(text: string, size: number, color: string): string {
  return `<span style="${tx(size, color)}font-family:${FONT_MONO};flex-shrink:0;">${esc(text)}</span>`;
}

/** A small status pill: "Offense", "Prepared", "2 breaks". */
export function pill(text: string, color: string, tint: string): string {
  return `<div style="padding:2px 8px;border-radius:${R.pill}px;background:${tint};${tx(TEXT.xs, color, 600)}flex-shrink:0;white-space:nowrap;">${esc(text)}</div>`;
}

export function segmented(
  p: ThemePalette,
  d: Dims,
  items: readonly string[],
  activeIndex: number,
): string {
  const btns = items
    .map((label, idx) => {
      const active = idx === activeIndex;
      return `<div style="flex:1;height:${d.ctl - 4}px;${ROW}justify-content:center;border-radius:${R.control}px;${tx(d.body, active ? p.ink : p.muted, active ? 500 : 400)}background:${active ? p.active : "transparent"};${active ? `border:1px solid ${p.edge};` : ""}white-space:nowrap;box-sizing:border-box;">${esc(label)}</div>`;
    })
    .join("");
  return `<div style="${ROW}gap:2px;padding:2px;height:${d.ctl}px;border-radius:${R.panel}px;background:${p.well};box-sizing:border-box;flex-shrink:0;">${btns}</div>`;
}

export function pickerWell(p: ThemePalette, d: Dims, left: string, right: string): string {
  return `<div style="height:${d.ctl}px;padding:0 ${d.touch ? 12 : 9}px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:space-between;gap:8px;box-sizing:border-box;flex-shrink:0;">
    <span style="${tx(d.body, p.ink)}${CLIP}">${esc(left)}</span>
    <span style="${tx(d.small, p.muted)}${ROW}gap:4px;flex-shrink:0;">${esc(right)}${svgIcon(ICONS.chevronDown, p.muted, 11)}</span>
  </div>`;
}

export function scrubWell(
  p: ThemePalette,
  d: Dims,
  prefix: string,
  value: string,
  unit = "",
  flex = "1",
): string {
  return `<div style="flex:${flex};height:${d.ctl}px;min-height:${d.ctl}px;padding:0 ${d.touch ? 12 : 8}px;border-radius:${R.control}px;background:${p.well};${ROW}gap:6px;min-width:0;box-sizing:border-box;">
    <span style="${tx(d.small, p.muted)}flex-shrink:0;">${esc(prefix)}</span>
    <span style="${tx(d.body, p.ink)}flex:1;min-width:0;${CLIP}">${esc(value)}</span>
    ${unit ? `<span style="${tx(d.small, p.muted)}flex-shrink:0;">${esc(unit)}</span>` : ""}
  </div>`;
}

export function actionRow(
  p: ThemePalette,
  d: Dims,
  label: string,
  shortcut: string,
  highlighted = false,
): string {
  return `<div style="height:${d.ctl}px;padding:0 ${d.touch ? 12 : 9}px;border-radius:${R.control}px;background:${highlighted ? p.accentFill : p.well};${highlighted ? `border:1px solid ${p.accentText};` : ""}${ROW}justify-content:space-between;box-sizing:border-box;flex-shrink:0;">
    <span style="${tx(d.body, p.ink, highlighted ? 500 : 400)}">${esc(label)}</span>
    ${shortcut ? mono(shortcut, d.small, p.muted) : ""}
  </div>`;
}

export function addableRow(
  p: ThemePalette,
  d: Dims,
  title: string,
  expandedBody?: string,
): string {
  const isOpen = Boolean(expandedBody);
  return `<div style="${COL}border-bottom:1px solid ${p.border};flex-shrink:0;">
    <div style="height:${d.row}px;padding:0 ${d.pad}px;${ROW}justify-content:space-between;">
      <span style="${tx(d.body, isOpen ? p.ink : p.inkSoft, 500)}">${esc(title)}</span>
      ${svgIcon(isOpen ? ICONS.minus : ICONS.plus, p.muted, d.touch ? 16 : 13)}
    </div>
    ${isOpen ? `<div style="padding:0 ${d.pad}px ${d.pad}px;${COL}gap:8px;">${expandedBody}</div>` : ""}
  </div>`;
}

export function button(
  p: ThemePalette,
  d: Dims,
  label: string,
  kind: "primary" | "secondary" | "quiet" = "secondary",
  grow = false,
): string {
  const bg = kind === "primary" ? p.accent : kind === "secondary" ? p.well : "transparent";
  const color = kind === "primary" ? p.onAccent : p.ink;
  return `<div style="${grow ? "flex:1;" : ""}height:${d.ctl}px;padding:0 ${d.touch ? 16 : 12}px;border-radius:${R.control}px;background:${bg};${kind === "secondary" ? `border:1px solid ${p.borderStrong};` : ""}${ROW}justify-content:center;gap:6px;${tx(d.body, color, 500)}white-space:nowrap;box-sizing:border-box;flex-shrink:0;">${label}</div>`;
}

/** A square icon button the size of a control. */
export function tile(p: ThemePalette, d: Dims, icon: string, active = false, color?: string): string {
  return `<div style="width:${d.ctl}px;height:${d.ctl}px;border-radius:${R.control}px;${ROW}justify-content:center;background:${active ? p.active : "transparent"};${active ? `border:1px solid ${p.edge};` : ""}box-sizing:border-box;flex-shrink:0;">${svgIcon(icon, color ?? (active ? p.ink : p.inkSoft), d.icon + 1)}</div>`;
}

export function sectionTitle(p: ThemePalette, d: Dims, label: string, right = ""): string {
  return `<div style="${ROW}justify-content:space-between;gap:8px;">
    <span style="${tx(d.body, p.ink, 500)}">${esc(label)}</span>
    ${right ? `<span style="${tx(d.small, p.muted)}">${esc(right)}</span>` : ""}
  </div>`;
}

/** A title with a line under it: page heads, dialog heads. */
export function pageTitle(p: ThemePalette, title: string, sub: string): string {
  return `<div style="${COL}gap:2px;min-width:0;">
    <span style="${tx(TEXT.lg, p.ink, 600)}${CLIP}">${esc(title)}</span>
    <span style="${tx(TEXT.sm, p.muted)}${CLIP}">${esc(sub)}</span>
  </div>`;
}

export function divider(p: ThemePalette, margin = "0"): string {
  return `<div style="height:1px;background:${p.border};margin:${margin};flex-shrink:0;"></div>`;
}

/**
 * Keyboard focus: a 2 px blue ring outside a 2 px gap in the ground's colour.
 * Drawn with box-shadow so it survives the paste into Paper.
 */
export function focusRing(p: ThemePalette, ground = p.chrome): string {
  return `box-shadow:0 0 0 2px ${ground},0 0 0 4px ${p.accentText};`;
}

/** The edge an active or selected row carries, so it never rests on fill alone. */
export function rowEdge(p: ThemePalette, state: "active" | "selected" | "none"): string {
  return state === "selected" ? `border:1px solid ${p.accentText};` : state === "active" ? `border:1px solid ${p.edge};` : "border:1px solid transparent;";
}

export interface MenuItem {
  readonly label?: string;
  readonly key?: string;
  readonly sep?: boolean;
  readonly head?: string;
  readonly on?: boolean;
  readonly icon?: string;
  readonly tone?: "accent" | "danger";
}

export function menuRows(p: ThemePalette, d: Dims, items: readonly MenuItem[]): string {
  return items
    .map((it) => {
      if (it.sep) return divider(p, "3px 4px");
      if (it.head) {
        return `<div style="padding:6px 8px 2px;${tx(d.small, p.muted, 500)}">${esc(it.head)}</div>`;
      }
      const color = it.tone === "danger" ? p.error : it.on ? p.ink : p.inkSoft;
      return `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;background:${it.on ? p.well : "transparent"};${ROW}gap:8px;box-sizing:border-box;">
        ${it.icon ? svgIcon(it.icon, it.tone === "danger" ? p.error : p.muted, d.icon) : ""}
        <span style="flex:1;${tx(d.body, color)}${CLIP}">${esc(it.label ?? "")}</span>
        ${it.key ? mono(it.key, d.small, it.tone === "accent" ? p.accentText : p.muted) : ""}
      </div>`;
    })
    .join("");
}

export function menuList(
  p: ThemePalette,
  d: Dims,
  items: readonly MenuItem[],
  width: number,
  extraStyle = "",
): string {
  return `<div style="width:${width}px;padding:4px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${COL}gap:2px;box-sizing:border-box;${extraStyle}">${menuRows(p, d, items)}</div>`;
}

/* --------------------------------------------------------------------------
 * Save state: the tab bar's right end
 * ------------------------------------------------------------------------ */

/** Where the open Play stands: on this device first, then in the cloud. */
export type SaveStatus = "saving" | "saved" | "save-failed" | "synced" | "sync-failed" | "offline";

/** The words the app shows for each state. "save failed" and "Sync failed" are today's. */
export const SAVE_WORDS: Record<SaveStatus, string> = {
  saving: "Saving…",
  saved: "Saved",
  "save-failed": "save failed",
  synced: "Synced",
  "sync-failed": "Sync failed",
  offline: "Offline",
};

/**
 * The save state as the bar draws it. A failure is in the error colour,
 * with a warning mark, so it never rests on colour alone. `folded`, under
 * 1024 px, draws "Saved" as its check; every other state keeps its words.
 */
export function saveState(p: ThemePalette, d: Dims, status: SaveStatus = "saved", folded = false): string {
  const failed = status === "save-failed" || status === "sync-failed";
  const color = failed ? p.error : p.muted;
  const mark =
    status === "saved"
      ? svgIcon(ICONS.check, p.ready, folded ? d.icon : 12, 2)
      : status === "synced"
        ? svgIcon(ICONS.cloudCheck, p.ready, 14)
        : status === "offline"
          ? svgIcon(ICONS.cloudOff, p.muted, 14)
          : failed
            ? svgIcon(ICONS.warning, p.error, 14)
            : "";
  if (folded && status === "saved") {
    return `<div layer-name="Saved" style="width:${d.touch ? 28 : 20}px;${ROW}justify-content:center;flex-shrink:0;">${mark}</div>`;
  }
  return `<div style="${ROW}gap:6px;padding:0 6px;${tx(d.small, color, failed ? 500 : 400)}flex-shrink:0;">${mark}<span>${esc(SAVE_WORDS[status])}</span></div>`;
}

/**
 * The way into the Conflict Inbox while Plays differ between two devices:
 * the warning cloud and the words the Account page uses. `folded` keeps
 * the cloud alone, in a full-size target, and the words go to its name.
 */
export function conflictEntry(p: ThemePalette, d: Dims, count: number, folded = false): string {
  const mark = svgIcon(ICONS.cloud, p.warn, 14);
  if (folded) {
    return `<div layer-name="Conflict Inbox (${count})" style="width:${d.ctl}px;height:${d.ctl}px;${ROW}justify-content:center;flex-shrink:0;">${mark}</div>`;
  }
  return `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;${ROW}gap:6px;${tx(d.small, p.warn, 500)}white-space:nowrap;box-sizing:border-box;flex-shrink:0;">${mark}<span>Conflict Inbox (${count})</span></div>`;
}

/* --------------------------------------------------------------------------
 * Tab bar: one bar at every width
 * ------------------------------------------------------------------------ */

export interface OpenTab {
  readonly id: string;
  readonly title: string;
  readonly unit: "offense" | "defense";
}

export const OPEN_TABS: readonly OpenTab[] = [
  { id: "mesh", title: "Mesh Rail", unit: "offense" },
  { id: "stick", title: "Stick — Thunder", unit: "offense" },
  { id: "cover3", title: "4-3 Cover 3 Sky", unit: "defense" },
];

export function tabBar(
  p: ThemePalette,
  d: Dims,
  opts: {
    /** full: everything. compact: tabs clip, save state is a check. phone: menu, one name, Undo, Redo, More. */
    readonly layout?: "full" | "compact" | "phone";
    readonly nav: "playbooks" | "gameplans" | "tab";
    readonly tab?: string;
    /** Phone only: the name in the bar. */
    readonly title?: string;
    readonly titleUnit?: "offense" | "defense" | "none";
    readonly status?: string;
    /** The save state to draw. A phone bar shows it after the Play's name only when this is set. */
    readonly save?: SaveStatus;
    readonly zoomLabel?: string;
    /** Draws the Zoom menu open under its percentage. */
    readonly zoomOpen?: boolean;
    /** Phone only: draws More pressed. */
    readonly moreOpen?: boolean;
    /** Plays changed on two devices: the way into the Conflict Inbox, before the save state. */
    readonly conflicts?: number;
  },
): string {
  const layout = opts.layout ?? "full";
  const base = `height:${d.bar}px;background:${p.chromeAlt};border-bottom:1px solid ${p.border};${ROW}flex-shrink:0;box-sizing:border-box;position:relative;z-index:20;`;

  if (layout === "phone") {
    const dot =
      opts.titleUnit === "none"
        ? ""
        : unitDot(opts.titleUnit === "defense" ? p.defense : p.offense, 7);
    const editing = opts.nav === "tab";
    return `<div style="${base}padding:0 4px;gap:0;">
      ${tile(p, d, ICONS.menu)}
      <div style="flex:1;min-width:0;${ROW}gap:8px;padding:0 4px;">
        ${dot}
        <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(opts.title ?? "Stick — Thunder")}</span>
      </div>${opts.conflicts ? conflictEntry(p, d, opts.conflicts, true) : ""}${opts.save ? saveState(p, d, opts.save, true) : ""}
      ${editing ? `${tile(p, d, ICONS.undo)}${tile(p, d, ICONS.redo, false, p.muted)}` : ""}
      ${tile(p, d, ICONS.more, opts.moreOpen)}
    </div>`;
  }

  const navPill = (label: string, active: boolean) =>
    `<div style="height:${d.ctl}px;padding:0 ${d.touch ? 12 : 10}px;border-radius:${R.control}px;${ROW}${tx(d.body, active ? p.ink : p.inkSoft, active ? 500 : 400)}background:${active ? p.active : "transparent"};${active ? `border:1px solid ${p.edge};` : ""}white-space:nowrap;box-sizing:border-box;flex-shrink:0;">${esc(label)}</div>`;

  /* Under a finger only the active tab shows its close mark, in a full-size target. */
  const tabHtml = OPEN_TABS.map((t) => {
    const active = opts.nav === "tab" && opts.tab === t.id;
    const close = d.touch
      ? active
        ? `<div style="width:${d.ctl - 8}px;align-self:stretch;${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.close, p.muted, 12)}</div>`
        : ""
      : svgIcon(ICONS.close, p.muted, 10);
    return `<div style="height:${d.ctl}px;padding:0 ${d.touch ? (active ? 0 : 12) : 8}px 0 ${d.touch ? 12 : 10}px;border-radius:${R.control}px;${ROW}gap:7px;background:${active ? p.active : "transparent"};${active ? `border:1px solid ${p.edge};` : ""}${tx(d.body, active ? p.ink : p.muted, active ? 500 : 400)}min-width:0;flex:0 1 auto;box-sizing:border-box;">
        ${unitDot(t.unit === "defense" ? p.defense : p.offense, 6)}
        <span style="${CLIP}min-width:0;">${esc(t.title)}</span>
        ${close}
      </div>`;
  }).join("");

  /* Compact keeps the save state as a shape, not a coloured dot alone. */
  const status = opts.save
    ? saveState(p, d, opts.save, layout === "compact")
    : layout === "compact"
      ? `<div style="width:${d.touch ? 28 : 20}px;${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.check, p.ready, d.icon, 2)}</div>`
      : `<div style="${ROW}gap:6px;padding:0 6px;${tx(d.small, p.muted)}flex-shrink:0;">${svgIcon(ICONS.check, p.ready, 12, 2)}<span>${esc(opts.status ?? "Saved")}</span></div>`;

  const editing = opts.nav === "tab";
  const zoom = editing
    ? `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;background:${opts.zoomOpen ? p.well : "transparent"};${opts.zoomOpen ? `border:1px solid ${p.edge};` : ""}${ROW}gap:4px;${tx(d.body, p.inkSoft)}box-sizing:border-box;flex-shrink:0;">
        <span>${esc(opts.zoomLabel ?? "100%")}</span>
        ${svgIcon(ICONS.chevronDown, p.muted, 11)}
      </div>`
    : "";
  const zoomPop = opts.zoomOpen
    ? menuList(p, d, ZOOM_MENU, 216, `position:absolute;top:${d.bar + 2}px;right:${d.touch ? 120 : 100}px;z-index:30;`)
    : "";

  return `<div style="${base}padding:0 ${d.touch ? 4 : 10}px;gap:${d.touch ? 4 : 6}px;">
    ${tile(p, d, ICONS.menu)}
    ${navPill("Playbooks", opts.nav === "playbooks")}
    ${navPill("Game Plans", opts.nav === "gameplans")}
    <div style="width:1px;height:16px;background:${p.borderStrong};margin:0 2px;flex-shrink:0;"></div>
    <div style="${ROW}gap:4px;flex:1;min-width:0;">
      ${tabHtml}
      ${tile(p, d, ICONS.plus, false, p.muted)}
    </div>${opts.conflicts ? conflictEntry(p, d, opts.conflicts, layout === "compact") : ""}
    ${status}
    ${zoom}
    ${editing ? button(p, d, "Share") : ""}
    ${avatarButton(p, d)}
    ${zoomPop}
  </div>`;
}

/* --------------------------------------------------------------------------
 * Tools
 * ------------------------------------------------------------------------ */

export type Tool = "select" | "hand" | "text" | "draw";

const TOOL_ICONS: readonly (readonly [string, Tool | ""])[] = [
  [ICONS.pointer, "select"],
  [ICONS.hand, "hand"],
  ["|", ""],
  [ICONS.formation, ""],
  [ICONS.concept, "draw"],
  [ICONS.text, "text"],
  ["|", ""],
  [ICONS.clearLines, ""],
  [ICONS.trash, ""],
];

/** The vertical rail beside the field. Upright on an iPad its first tile opens the sidebar's drawer. */
export function toolRail(p: ThemePalette, d: Dims, active: Tool = "select", sidebarTile = false): string {
  const sep = `<div style="width:18px;height:1px;background:${p.borderStrong};margin:4px 0;"></div>`;
  const lead = sidebarTile ? `${tile(p, d, ICONS.sidebar)}${sep}` : "";
  const items = lead + TOOL_ICONS.map(([icon, id]) => (icon === "|" ? sep : tile(p, d, icon, id === active))).join("");
  return `<div style="width:${d.rail}px;flex-shrink:0;background:${p.chromeAlt};border-right:1px solid ${p.border};${COL}align-items:center;padding:${d.touch ? 4 : 6}px 0;gap:4px;box-sizing:border-box;">${items}</div>`;
}

/** The same tools in a row, for a phone. */
export function toolRow(p: ThemePalette, d: Dims, active: Tool = "select"): string {
  const items = TOOL_ICONS.filter(([icon]) => icon !== "|")
    .map(([icon, id]) => tile(p, d, icon, id === active))
    .join("");
  return `<div style="height:${d.bar}px;padding:0 6px;border-top:1px solid ${p.border};background:${p.chromeAlt};${ROW}justify-content:space-around;flex-shrink:0;box-sizing:border-box;">${items}</div>`;
}

/* --------------------------------------------------------------------------
 * Left sidebar
 * ------------------------------------------------------------------------ */

export function sidebar(
  p: ThemePalette,
  d: Dims,
  opts: {
    readonly mode: "play" | "field";
    readonly unit?: "offense" | "defense";
    readonly selected?: string;
    /** Rows above the Play / Field switch: the phone drawer's destinations. */
    readonly top?: string;
    /** Drawn over the page, with a shadow. */
    readonly floating?: boolean;
    readonly title?: string;
  },
): string {
  const row = (label: string, right = "", active = false, selected = false, indent = 0) =>
    `<div style="height:${d.ctl}px;padding:0 8px 0 ${8 + indent}px;border-radius:${R.control}px;${ROW}justify-content:space-between;gap:6px;background:${selected ? p.accentFill : active ? p.active : "transparent"};${rowEdge(p, selected ? "selected" : active ? "active" : "none")}${tx(d.body, active || selected ? p.ink : p.inkSoft, active ? 500 : 400)}flex-shrink:0;box-sizing:border-box;">
      <span style="${CLIP}">${esc(label)}</span>
      ${right ? `<span style="${tx(d.small, p.muted)}flex-shrink:0;">${esc(right)}</span>` : ""}
    </div>`;
  const head = (label: string, icon = "") =>
    `<div style="height:${TEXT.sm + 12}px;padding:0 6px;${ROW}justify-content:space-between;flex-shrink:0;">
      <span style="${tx(d.small, p.muted, 500)}">${esc(label)}</span>
      ${icon ? svgIcon(icon, p.muted, d.touch ? 15 : 13) : ""}
    </div>`;
  const group = (inner: string) => `<div style="${COL}gap:2px;flex-shrink:0;">${inner}</div>`;
  const line = divider(p, "4px");
  /* The eye is its own target: a control-sized square, so 44 px under a finger. */
  const eye = (on: boolean) =>
    `<div style="width:${d.touch ? d.ctl : 20}px;height:${d.touch ? d.ctl : 20}px;margin-right:${d.touch ? -8 : 0}px;${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.eye, on ? p.inkSoft : p.faint, d.touch ? 16 : 13)}</div>`;
  const is = (l: string) => opts.selected === l;

  const offenseBody = `
    ${group(`${head("Variations", ICONS.plus)}
      ${row("Doubles Rt (Base)", "✓", true)}
      ${row("Trips Bunch")}
      ${row("Motion Z")}
      ${row("Red Zone")}`)}
    ${line}
    ${group(`${head("On the field")}
      ${row("Formation", "Doubles Rt")}
      <div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;${ROW}justify-content:space-between;gap:6px;${tx(d.body, p.inkSoft)}flex-shrink:0;box-sizing:border-box;">
        <span>Shadow defense</span>
        <div style="${ROW}gap:6px;"><span style="${tx(d.small, p.muted)}">Cover 3</span>${eye(true)}</div>
      </div>
      ${row("Ball on", "Middle")}`)}
    ${line}
    ${group(`${head("Offense · 11", ICONS.chevronDown)}
      ${row("X · Fade", "14 yd", false, is("X"), 12)}
      ${row("H · Flat", "4 yd", false, is("H"), 12)}
      ${row("Y · Stick", "6 yd", false, is("Y"), 12)}
      ${row("Z · Slant", "5 yd", false, is("Z"), 12)}
      ${row("Q · Read", "Base", false, is("Q"), 12)}
      ${row("F · Check", "Flat", false, is("F"), 12)}
      ${row("Line (5)", "Slide L", false, false, 12)}`)}`;

  const defenseBody = `
    ${group(`${head("Variations", ICONS.plus)}
      ${row("Cover 3 Sky (Base)", "✓", true)}
      ${row("Cover 3 Buzz")}
      ${row("Cover 1 Robber")}
      ${row("Fire Zone")}`)}
    ${line}
    ${group(`${head("On the field")}
      ${row("Formation", "4-3 Over")}
      <div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;${ROW}justify-content:space-between;gap:6px;${tx(d.body, p.inkSoft)}flex-shrink:0;box-sizing:border-box;">
        <span>Shadow offense</span>
        <div style="${ROW}gap:6px;"><span style="${tx(d.small, p.muted)}">Doubles Rt</span>${eye(true)}</div>
      </div>
      ${row("Ball on", "Middle")}`)}
    ${line}
    ${group(`${head("Defense · 11", ICONS.chevronDown)}
      ${row("FS · Deep middle", "Third", false, is("FS"), 12)}
      ${row("SS · Flat", "Sky", false, is("SS"), 12)}
      ${row("C · Deep third", "Bail", false, false, 12)}
      ${row("W · Hook", "Curl", false, is("W"), 12)}
      ${row("M · Hook", "Middle", false, is("M"), 12)}
      ${row("S · Curl-flat", "Strong", false, is("S"), 12)}
      ${row("Front (4)", "Over", false, false, 12)}`)}`;

  const layerRow = (label: string, on: boolean) =>
    `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;${ROW}justify-content:space-between;${tx(d.body, on ? p.ink : p.muted)}flex-shrink:0;box-sizing:border-box;">
      <span>${esc(label)}</span>
      ${eye(on)}
    </div>`;
  const labelled = (label: string, control: string) =>
    `<div style="${COL}gap:6px;padding:0 4px;flex-shrink:0;"><span style="${tx(d.small, p.muted, 500)}">${esc(label)}</span>${control}</div>`;

  const fieldBody = `
    ${labelled("Field profile", pickerWell(p, d, "College hashes", "53.3 yd"))}
    ${line}
    ${group(`${head("Show on field")}
      ${layerRow("Read numbers", true)}
      ${layerRow("Assignments", true)}
      ${layerRow("Coaching notes", true)}
      ${layerRow("Text labels", false)}`)}
    ${line}
    ${labelled("Type density", segmented(p, d, ["Coach", "Player", "Print"], 0))}
    ${row("Theme and field ground", "Settings ›")}`;

  const body = opts.mode === "field" ? fieldBody : opts.unit === "defense" ? defenseBody : offenseBody;

  return `<div style="width:${d.sidebar}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};${COL}box-sizing:border-box;${opts.floating ? `box-shadow:${p.popoverShadow};` : ""}">
    <div style="height:${d.row}px;padding:0 ${d.touch ? 4 : 10}px 0 12px;${ROW}justify-content:space-between;flex-shrink:0;">
      <div style="${ROW}gap:8px;min-width:0;">
        <div style="width:18px;height:18px;border-radius:${R.control}px;background:${p.ink};${ROW}justify-content:center;flex-shrink:0;">
          <svg width="8" height="8" viewBox="0 0 10 10" fill="${p.chrome}"><polygon points="2,1 9,5 2,9"/></svg>
        </div>
        <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(opts.title ?? (opts.unit === "defense" ? "4-3 Base Defense" : "Varsity Offense"))}</span>
      </div>
      ${tile(p, d, opts.floating ? ICONS.close : ICONS.sidebar, false, p.muted)}
    </div>
    ${opts.top ?? ""}
    <div style="padding:0 10px 10px;flex-shrink:0;${COL}">
      ${segmented(p, d, ["Play", "Field"], opts.mode === "field" ? 1 : 0)}
    </div>
    <div style="flex:1;padding:0 8px 10px;${COL}gap:8px;overflow:hidden;min-height:0;">
      ${body}
    </div>
    <div style="height:${d.touch ? d.ctl : 38}px;padding:0 12px;border-top:1px solid ${p.border};${ROW}gap:8px;${tx(d.small, p.muted)}flex-shrink:0;box-sizing:border-box;">
      <span>Settings</span><span>·</span><span>Shortcuts</span><span>·</span><span>Demo</span>
    </div>
  </div>`;
}

/* --------------------------------------------------------------------------
 * Field stage
 * ------------------------------------------------------------------------ */

/** A floating pill over the field: playback, drawing, a selection. */
export function capsule(p: ThemePalette, d: Dims, inner: string): string {
  return `<div style="height:${d.touch ? d.bar : d.ctl}px;padding:0 ${d.touch ? 4 : 10}px;border-radius:${R.pill}px;background:${p.popover};border:1px solid ${p.borderStrong};${ROW}gap:${d.touch ? 6 : 8}px;box-shadow:${p.popoverShadow};${tx(d.small, p.inkSoft)}box-sizing:border-box;white-space:nowrap;">${inner}</div>`;
}

export function capsuleChip(
  p: ThemePalette,
  d: Dims,
  label: string,
  tone: "plain" | "accent" | "primary" | "on" | "off" = "plain",
): string {
  /* A count reads as a status, not a button. */
  if (tone === "accent") {
    return `<span style="padding:2px 8px;margin:0 ${d.touch ? 4 : 0}px;border-radius:${R.pill}px;background:${p.accentFill};${tx(d.small, p.accentText, 600)}white-space:nowrap;">${esc(label)}</span>`;
  }
  const bg = tone === "primary" ? p.accent : p.well;
  const color = tone === "primary" ? p.onAccent : p.inkSoft;
  /* on / off: a toggle, with a box that is checked or empty, the same control as a check row. */
  const box =
    tone === "on"
      ? `<span style="width:14px;height:14px;border-radius:${R.control}px;background:${p.accent};${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.check, p.onAccent, 10, 2)}</span>`
      : tone === "off"
        ? `<span style="width:14px;height:14px;border-radius:${R.control}px;border:1px solid ${p.edge};flex-shrink:0;box-sizing:border-box;"></span>`
        : "";
  return `<span style="${d.touch ? `height:${d.ctl}px;padding:0 12px;` : "padding:2px 8px;"}border-radius:${R.control}px;background:${bg};${ROW}gap:6px;${tx(d.small, color, tone === "primary" ? 600 : 400)}white-space:nowrap;box-sizing:border-box;">${box}${esc(label)}</span>`;
}

export function playbackPill(p: ThemePalette, d: Dims): string {
  const sep = `<span style="color:${p.faint};">|</span>`;
  return capsule(
    p,
    d,
    `<div style="width:${d.touch ? d.ctl : 18}px;height:${d.touch ? d.ctl : 18}px;border-radius:${R.pill}px;background:${p.well};${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.play, p.ink, d.touch ? 14 : 9, 1.8)}</div>
     <span style="color:${p.ink};">0.0s</span>${sep}<span>1.0×</span>${sep}<span>Pre-snap</span>`,
  );
}

/** What just happened, at the bottom of the field, with Undo. */
export function toast(p: ThemePalette, d: Dims, text: string): string {
  return `<div style="height:${d.touch ? SIZE.rowTouch : SIZE.row}px;padding:0 ${d.touch ? 4 : 6}px 0 12px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${ROW}gap:10px;box-sizing:border-box;">
    ${svgIcon(ICONS.check, p.ready, 14, 2)}
    <span style="${tx(d.body, p.ink)}">${esc(text)}</span>
    ${button(p, d, "Undo", "quiet")}
  </div>`;
}

/** The offline notice: words the app shows today, at the bottom of the field. */
export function offlineNotice(p: ThemePalette, d: Dims, width: number): string {
  return `<div style="width:${width}px;padding:10px 12px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${ROW}gap:10px;align-items:flex-start;box-sizing:border-box;">
    ${svgIcon(ICONS.cloudOff, p.muted, 16)}
    <span style="${tx(d.body, p.ink)}">Offline. Everything you draw saves on this device and syncs when the connection returns.</span>
  </div>`;
}

/**
 * What floats on the field's bottom edge, stacked so nothing covers
 * anything: the offline notice on top, then a toast, then the playback pill
 * or the drawing capsule nearest the edge.
 */
export function bottomEdge(d: Dims, parts: readonly string[]): string {
  return `<div style="${COL}align-items:center;gap:${d.touch ? 10 : 8}px;">${parts.join("")}</div>`;
}

/** The chip in the field's corner: formation and the count on the line. */
export function lineChip(p: ThemePalette, d: Dims, text: string, unit: "offense" | "defense" = "offense", illegal = false): string {
  return `<div style="height:${d.touch ? 28 : 24}px;padding:0 10px;border-radius:${R.control}px;background:${illegal ? p.errorTint : p.popover};border:1px solid ${illegal ? p.error : p.border};${ROW}gap:7px;${tx(d.small, illegal ? p.error : p.inkSoft, illegal ? 600 : 400)}box-sizing:border-box;white-space:nowrap;">
    ${illegal ? svgIcon(ICONS.warning, p.error, 12) : unitDot(unit === "defense" ? p.defense : p.offense, 6)}
    <span>${esc(text)}</span>
  </div>`;
}

export interface StageOpts {
  /** Pixel size of the whole stage, padding included. */
  readonly w: number;
  readonly h: number;
  readonly pad?: number;
  readonly chip?: string;
  /** What floats at the bottom centre. Defaults to the playback pill. */
  readonly bottom?: string;
  /** Pixels of the stage a panel covers on the right. */
  readonly insetRight?: number;
  readonly field?: Partial<FieldOpts>;
  /** Anything else placed over the card. */
  readonly over?: string;
}

export function fieldStage(p: ThemePalette, d: Dims, play: Play, o: StageOpts): string {
  const pad = o.pad ?? (o.w < 500 ? 8 : 18);
  const cw = o.w - pad * 2;
  const ch = o.h - pad * 2;
  const inset = Math.max(0, (o.insetRight ?? 0) - pad);
  const chip = o.chip ?? lineChip(p, d, `${play.formation} · ${play.unit === "defense" ? play.name.replace(/^[\d-]+ /, "") : "7 on line"}`, play.unit);
  const bottom = o.bottom ?? playbackPill(p, d);
  return `<div style="flex:1;min-width:0;min-height:0;background:${p.desk};padding:${pad}px;${COL}position:relative;box-sizing:border-box;">
    <div style="flex:1;min-height:0;border-radius:${R.panel}px;background:${p.field};border:1px solid ${p.border};box-shadow:${p.cardShadow};${COL}position:relative;overflow:hidden;">
      ${fieldSvg(p, play, { w: cw, h: ch, insetRight: inset, ...o.field })}
      <div style="position:absolute;top:${d.touch ? 12 : 14}px;left:${d.touch ? 12 : 14}px;">${chip}</div>
      ${bottom ? `<div style="position:absolute;bottom:${d.touch ? 12 : 14}px;left:0;right:${inset}px;${ROW}justify-content:center;">${bottom}</div>` : ""}
      ${o.over ?? ""}
    </div>
  </div>`;
}

/* --------------------------------------------------------------------------
 * Inspector shell
 * ------------------------------------------------------------------------ */

export const ZOOM_MENU: readonly MenuItem[] = [
  { label: "Zoom in", key: "⌘+" },
  { label: "Zoom out", key: "⌘-" },
  { label: "Zoom to fit", key: "⇧1" },
  { label: "Zoom to selection", key: "⇧2" },
  { label: "Zoom to 100%", key: "⌘0" },
  { sep: true },
  { label: "Snap to grid", key: "On · S", on: true, tone: "accent" },
  { label: "Minimap", key: "Off" },
  { label: "Center on the ball", key: "B" },
];

export function avatar(p: ThemePalette, d: Dims): string {
  const s = d.touch ? 28 : 22;
  return `<div style="width:${s}px;height:${s}px;border-radius:${R.pill}px;background:${p.accent};${ROW}justify-content:center;${tx(TEXT.xs, p.onAccent, 700)}flex-shrink:0;">AS</div>`;
}

/** The avatar in a full-size target: it opens the Account menu. */
export function avatarButton(p: ThemePalette, d: Dims): string {
  return `<div style="width:${d.ctl}px;height:${d.ctl}px;${ROW}justify-content:center;flex-shrink:0;">${avatar(p, d)}</div>`;
}

/**
 * The right panel. It holds only what belongs to the selection: Zoom, Share
 * and the avatar live in the tab bar, so they stay put when the panel closes.
 */
export function inspectorShell(
  p: ThemePalette,
  d: Dims,
  body: string,
  opts: {
    readonly selectionHex?: string;
    /** Slides over the field instead of sitting beside it. */
    readonly overlay?: boolean;
    readonly footer?: boolean;
  } = {},
): string {
  const hex = opts.selectionHex ?? p.accent;
  const footer =
    opts.footer === false
      ? ""
      : `<div style="padding:10px ${d.pad}px;border-top:1px solid ${p.border};background:${p.chromeAlt};${COL}gap:6px;flex-shrink:0;">
      <span style="${tx(d.small, p.muted, 500)}">Selection colors</span>
      <div style="${ROW}gap:8px;">
        <div style="width:14px;height:14px;border-radius:${R.pill}px;background:${hex};border:1px solid ${p.borderStrong};flex-shrink:0;box-sizing:border-box;"></div>
        ${mono(hex.toUpperCase(), d.small, p.inkSoft)}
        <span style="margin-left:auto;${tx(d.small, p.muted)}">100%</span>
      </div>
    </div>`;

  return `<div style="width:${d.inspector}px;flex-shrink:0;background:${p.chrome};border-left:1px solid ${p.border};${COL}box-sizing:border-box;${opts.overlay ? `position:absolute;top:0;right:0;bottom:0;z-index:10;box-shadow:${p.popoverShadow};` : "position:relative;"}">
    <div style="flex:1;${COL}overflow:hidden;min-height:0;">
      ${body}
    </div>
    ${footer}
  </div>`;
}

/** A dim layer over the whole board, with something centred or docked in it. */
export function scrim(p: ThemePalette, inner: string, place: "center" | "left" | "top" = "center"): string {
  const align =
    place === "left"
      ? "align-items:stretch;justify-content:flex-start;"
      : place === "top"
        ? "align-items:flex-start;justify-content:center;"
        : "align-items:center;justify-content:center;";
  return `<div style="position:absolute;top:0;left:0;right:0;bottom:0;background:${p.scrim};display:flex;flex-direction:row;${align}z-index:30;">${inner}</div>`;
}

export const STYLE = { ROW, COL, CLIP };
