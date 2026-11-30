/**
 * The boards. Screens are functions of a palette and a device, so the
 * desktop, iPad and iPhone versions of a screen share one definition.
 */
import {
  COVER3_SKY,
  LIBRARY,
  STICK,
  fieldSvg,
  type FieldOpts,
  type Play,
} from "./field";
import { DEV, READ, board, phoneFrame, type ArtboardSpec } from "./board";
import { gamePlanPageBoards, newSectionRow } from "./game-plan-pages";
import { playbookPageBoards } from "./playbook-pages";
import { defenderBody, idleBody, multiBody, playerBody, routeBlockBody, routeBody, routeMotionBody } from "./panels";
import { ACCOUNT_SUB, BINDER_LOOK, CALL_SHEET_LOOK, HANDOUT_LOOK, PHONE_HANDOUT_LOOK, WRISTBAND_LOOK, accountBody, accountStates, conflictInboxDialog, phoneAccount, phoneConflictInbox, present, printExport, sharePanel, shareStates } from "./screens";
import {
  ICONS,
  OPEN_TABS,
  STYLE,
  ZOOM_MENU,
  actionRow,
  addableRow,
  artboardRoot,
  avatar,
  bottomEdge,
  button,
  capsule,
  capsuleChip,
  divider,
  esc,
  fieldStage,
  focusRing,
  inspectorShell,
  lineChip,
  menuList,
  menuRows,
  mono,
  offlineNotice,
  pageTitle,
  pickerWell,
  pill,
  playbackPill,
  rowEdge,
  SAVE_WORDS,
  saveState,
  scrim,
  scrubWell,
  sectionTitle,
  segmented,
  sidebar,
  svgIcon,
  tabBar,
  tile,
  toast,
  toolRail,
  toolRow,
  tx,
  unitDot,
  type MenuItem,
  type SaveStatus,
  type Tool,
} from "./primitives";
import {
  DARK,
  LIGHT,
  POINTER,
  RADIUS,
  SIZE,
  TEXT,
  TOUCH,
  type Dims,
  type ThemePalette,
} from "./tokens";

const { ROW, COL, CLIP } = STYLE;
const R = RADIUS;

export type { ArtboardSpec } from "./board";

/* --------------------------------------------------------------------------
 * Editor: desktop and iPad
 * ------------------------------------------------------------------------ */

interface EditorOpts {
  readonly play?: Play;
  readonly tab?: string;
  readonly sidebar?: "play" | "field" | "none";
  readonly sidebarSel?: string;
  readonly inspector?: "docked" | "overlay" | "none";
  readonly body?: string;
  readonly zoomOpen?: boolean;
  readonly hex?: string;
  readonly tool?: Tool;
  readonly field?: Partial<FieldOpts>;
  readonly bottom?: string;
  readonly chip?: string;
  /** Plays that differ between two devices, shown in the tab bar. */
  readonly conflicts?: number;
}

function editor(p: ThemePalette, dev: "desktop" | "ipadL" | "ipadP", o: EditorOpts = {}): string {
  const { w, h, d } = DEV[dev];
  const play = o.play ?? STICK;
  const side = o.sidebar ?? (dev === "ipadP" ? "none" : "play");
  const insp = o.inspector ?? (dev === "ipadP" ? "overlay" : "docked");
  const leftW = (side === "none" ? 0 : d.sidebar) + d.rail;
  const rightW = insp === "docked" ? d.inspector : 0;
  return `${tabBar(p, d, { layout: dev === "ipadP" ? "compact" : "full", nav: "tab", tab: o.tab ?? "stick", zoomOpen: o.zoomOpen, conflicts: o.conflicts })}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;position:relative;">
      ${side === "none" ? "" : sidebar(p, d, { mode: side, unit: play.unit, selected: o.sidebarSel })}
      ${toolRail(p, d, o.tool, side === "none" && dev === "ipadP")}
      ${fieldStage(p, d, play, {
        w: w - leftW - rightW,
        h: h - d.bar,
        insetRight: insp === "overlay" ? d.inspector : 0,
        field: o.field,
        bottom: o.bottom,
        chip: o.chip,
      })}
      ${
        insp === "none"
          ? ""
          : inspectorShell(p, d, o.body ?? idleBody(p, d), {
              overlay: insp === "overlay",
              selectionHex: o.hex,
            })
      }
    </div>`;
}

function multiCapsule(p: ThemePalette, d: Dims): string {
  return capsule(
    p,
    d,
    `${capsuleChip(p, d, "2 selected", "accent")}
     ${capsuleChip(p, d, "Stack")}
     ${capsuleChip(p, d, "Switch")}
     ${capsuleChip(p, d, d.touch ? "Group" : "Group ⌘G")}
     ${capsuleChip(p, d, "Arrange ▾")}`,
  );
}

function drawCapsule(p: ThemePalette, d: Dims): string {
  return capsule(
    p,
    d,
    `${capsuleChip(p, d, "2 breaks", "accent")}
     ${capsuleChip(p, d, d.touch ? "Free draw" : "Free draw ⌥F", "off")}
     ${capsuleChip(p, d, d.touch ? "Done" : "Done ⏎", "primary")}
     ${capsuleChip(p, d, d.touch ? "Cancel" : "Cancel esc")}`,
  );
}

const DRAWING = {
  who: "Y",
  pts: [
    [392, 192],
    [350, 168],
  ],
  cursor: [322, 128],
} as const;

/* --------------------------------------------------------------------------
 * Editor: iPhone
 * ------------------------------------------------------------------------ */

const SHEET_TOP = `${R.panel}px ${R.panel}px 0 0`;

/**
 * The phone's one sheet. It never leaves the screen; it moves between four
 * detents, and every detent keeps the grabber:
 *   collapsed: while drawing, the grabber and one row
 *   peek:      the chips of the players with a job
 *   half:      "All 11", a row for every man
 *   full:      one man's rows (board 12)
 */
type Detent = "collapsed" | "peek" | "half";

function grabber(p: ThemePalette): string {
  return `<div style="height:14px;${ROW}justify-content:center;flex-shrink:0;"><div style="width:36px;height:5px;border-radius:${R.pill}px;background:${p.edge};"></div></div>`;
}

const ROSTER: readonly (readonly [string, string, string, boolean])[] = [
  ["X", "Fade · 14 yd", "WR", true],
  ["H", "Flat · 4 yd", "Slot", true],
  ["Y", "Stick · 6 yd", "TE", true],
  ["Z", "Slant · 5 yd", "WR", true],
  ["Q", "Read Stick, then Flat", "QB", true],
  ["F", "Check release", "RB", true],
  ["LT", "Slide left", "Line", false],
  ["LG", "Slide left", "Line", false],
  ["C", "Slide left", "Line", false],
  ["RG", "Slide left", "Line", false],
  ["RT", "Slide left", "Line", false],
];

function phoneSheet(p: ThemePalette, d: Dims, detent: Detent): string {
  const head = (title: string, sub: string, icon: string) =>
    `<div style="height:${d.ctl}px;padding:0 4px 0 14px;${ROW}justify-content:space-between;flex-shrink:0;">
      <div style="${ROW}gap:8px;min-width:0;">
        <span style="${tx(d.title, p.ink, 600)}">${esc(title)}</span>
        <span style="${tx(d.small, p.muted)}${CLIP}">${esc(sub)}</span>
      </div>
      ${tile(p, d, icon, false, p.muted)}
    </div>`;
  const wrap = (inner: string, extra = "") =>
    `<div style="background:${p.chrome};border-top:1px solid ${p.borderStrong};border-radius:${SHEET_TOP};${COL}flex-shrink:0;${extra}">${grabber(p)}${inner}</div>`;

  if (detent === "collapsed") {
    return wrap(head("Y · Tight end", "Drawing a route", ICONS.chevronUp));
  }

  if (detent === "half") {
    const rows = ROSTER.map(
      ([ltr, job, role, sel]) =>
        `<div style="height:${d.ctl}px;padding:0 14px;${ROW}gap:12px;border-top:1px solid ${p.border};${ltr === "Y" ? `background:${p.accentFill};` : ""}flex-shrink:0;box-sizing:border-box;">
          <div style="width:28px;height:28px;border-radius:${R.pill}px;${ltr === "Y" ? `background:${p.accent};` : `border:1.4px solid ${sel ? p.inkSoft : p.edge};`}${ROW}justify-content:center;${tx(TEXT.xs, ltr === "Y" ? p.onAccent : p.ink, 700)}flex-shrink:0;box-sizing:border-box;">${ltr}</div>
          <span style="flex:1;${tx(d.body, sel ? p.ink : p.inkSoft)}${CLIP}">${esc(job)}</span>
          <span style="${tx(d.small, p.muted)}">${role}</span>
          ${svgIcon(ICONS.chevronRight, p.muted, 13)}
        </div>`,
    ).join("");
    return wrap(`${head("All 11", "6 with a job · Stick", ICONS.chevronDown)}<div style="${COL}overflow:hidden;min-height:0;flex:1;">${rows}</div>`, `height:${HALF_H}px;`);
  }

  const chips = ROSTER.slice(0, 6);
  return wrap(`${head("Assignments", "6 of 11 · Stick", ICONS.chevronUp)}
    <div style="padding:0 12px 10px;${ROW}gap:7px;overflow:hidden;">
      ${chips
        .map(([ltr, job]) => {
          const on = ltr === "Y";
          return `<div style="width:54px;height:56px;border-radius:${R.panel}px;background:${on ? p.accentFill : p.well};border:1px solid ${on ? p.accentText : p.border};${COL}align-items:center;justify-content:center;gap:2px;flex-shrink:0;box-sizing:border-box;">
              <span style="${tx(TEXT.lg, on ? p.accentText : p.ink, 700)}">${ltr}</span>
              <span style="${tx(TEXT.xs, on ? p.ink : p.muted, 500)}">${esc(job.split(" ")[0])}</span>
            </div>`;
        })
        .join("")}
    </div>`);
}

const SHEET_H: Record<Detent, number> = { collapsed: 14 + SIZE.touch + 1, peek: 14 + SIZE.touch + 66 + 1, half: 0 };
const HALF_H = 400;
SHEET_H.half = HALF_H;

/** What More holds on a phone: the tab bar's right end, and Present. */
const PHONE_MORE: readonly MenuItem[] = [
  { label: "Share…", icon: ICONS.link },
  { label: "Present", icon: ICONS.present },
  { label: "Print & export", icon: ICONS.print },
  { sep: true },
  { label: "Zoom to fit", icon: ICONS.search },
  { label: "Zoom to selection", icon: ICONS.search },
  { sep: true },
  { label: "Account", key: "Synced", icon: ICONS.user },
];

function phoneEditor(p: ThemePalette, mode: "peek" | "drawing" | "drawer" | "half" | "more"): string {
  const { w, h, d } = DEV.phone;
  const drawing = mode === "drawing";
  const detent: Detent = drawing ? "collapsed" : mode === "half" ? "half" : "peek";
  const stageH = h - d.bar - d.bar - SHEET_H[detent];
  const navRow = (icon: string, label: string) =>
    `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;${ROW}gap:10px;${tx(d.body, p.inkSoft)}">${svgIcon(icon, p.muted, d.icon)}<span>${label}</span></div>`;
  const openRow = (title: string, unit: "offense" | "defense", active: boolean) =>
    `<div style="height:${d.ctl}px;padding:0 0 0 8px;border-radius:${R.control}px;background:${active ? p.active : "transparent"};${rowEdge(p, active ? "active" : "none")}${ROW}gap:10px;${tx(d.body, active ? p.ink : p.inkSoft, active ? 500 : 400)}box-sizing:border-box;">
      ${unitDot(unit === "defense" ? p.defense : p.offense, 7)}<span style="flex:1;${CLIP}">${esc(title)}</span>${tile(p, d, ICONS.close, false, p.muted)}
    </div>`;
  const drawerTop = `<div style="padding:0 8px 8px;${COL}gap:2px;flex-shrink:0;">
      ${navRow(ICONS.book, "Playbooks")}
      ${navRow(ICONS.present, "Game Plans")}
      <div style="height:${d.ctl}px;padding:0 0 0 8px;${ROW}justify-content:space-between;margin-top:4px;"><span style="${tx(d.small, p.muted, 500)}">Open Plays</span>${tile(p, d, ICONS.plus, false, p.muted)}</div>
      ${OPEN_TABS.map((t) => openRow(t.title, t.unit, t.id === "stick")).join("")}
    </div>
    ${divider(p, "0 12px 10px")}`;

  return `${tabBar(p, d, { layout: "phone", nav: "tab", title: "Stick — Thunder", moreOpen: mode === "more" })}
    ${fieldStage(p, d, STICK, {
      w,
      h: stageH,
      chip: drawing ? lineChip(p, d, "Drawing a route for Y") : undefined,
      bottom: drawing ? drawCapsule(p, d) : mode === "half" ? "" : playbackPill(p, d),
      field: drawing ? { sel: ["Y"], drawing: DRAWING } : { sel: ["Y"], read: READ },
    })}
    ${phoneSheet(p, d, detent)}
    ${toolRow(p, d, drawing ? "draw" : "select")}
    ${mode === "more" ? menuList(p, d, PHONE_MORE, 240, `position:absolute;top:${d.bar + 4}px;right:8px;z-index:30;`) : ""}
    ${mode === "drawer" ? scrim(p, sidebar(p, d, { mode: "play", selected: "Y", floating: true, top: drawerTop }), "left") : ""}`;
}

/** The full detent: one man's rows, the grabber still on top. */
function phonePlayerSheet(p: ThemePalette): string {
  const d = TOUCH;
  return `<div style="background:${p.chromeAlt};border-bottom:1px solid ${p.border};${COL}flex-shrink:0;">
      ${grabber(p)}
      <div style="height:${d.ctl}px;padding:0 14px 0 4px;${ROW}justify-content:space-between;box-sizing:border-box;">
        <div style="height:${d.ctl}px;padding:0 10px;${ROW}gap:2px;${tx(d.body, p.inkSoft)}">${svgIcon(ICONS.back, p.inkSoft, 14)}<span>All 11</span></div>
        <div style="${ROW}gap:8px;">
          <div style="width:28px;height:28px;border-radius:${R.pill}px;background:${p.accent};${ROW}justify-content:center;${tx(TEXT.xs, p.onAccent, 700)}">Y</div>
          <span style="${tx(d.title, p.ink, 600)}">Tight end</span>
        </div>
        <span style="${tx(d.body, p.accentText, 600)}">Done</span>
      </div>
    </div>
    <div style="flex:1;${COL}overflow:hidden;min-height:0;">${playerBody(p, d, { header: false })}</div>
    <div style="height:${d.bar}px;padding:0 4px;border-top:1px solid ${p.border};background:${p.chromeAlt};${ROW}justify-content:space-between;flex-shrink:0;box-sizing:border-box;">
      <div style="height:${d.ctl}px;padding:0 12px;${ROW}${tx(d.body, p.inkSoft)}">‹ H · Flat</div>
      ${mono("3 of 11", d.small, p.muted)}
      <div style="height:${d.ctl}px;padding:0 12px;${ROW}${tx(d.body, p.inkSoft)}">Z · Slant ›</div>
    </div>`;
}

/**
 * Share from More (W-000018): the Share panel's link and actions as a sheet
 * from the foot of the screen, over the dimmed editor. "Done" or a tap on
 * the field puts it away.
 */
function phoneShareSheet(p: ThemePalette): string {
  const d = DEV.phone.d;
  return `${phoneEditor(p, "peek")}
    <div style="position:absolute;top:0;left:0;right:0;bottom:0;background:${p.scrim};z-index:30;${COL}justify-content:flex-end;">
      <div style="padding:0 16px 8px;background:${p.popover};border-top:1px solid ${p.borderStrong};border-radius:${SHEET_TOP};${COL}box-sizing:border-box;">
        ${grabber(p)}
        <div style="height:${d.ctl}px;${ROW}justify-content:space-between;">
          <span style="${tx(d.title, p.ink, 600)}">Share</span>
          <span style="${tx(d.body, p.accentText, 600)}">Done</span>
        </div>
        ${sharePanel(p, d, 358, "width:100%;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;")}
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
 * Playbooks
 * ------------------------------------------------------------------------ */

export const UPDATED = ["2m ago", "1h ago", "Yesterday", "2d ago", "3d ago", "4d ago", "5d ago", "Last week", "Last week"];

export function playCard(p: ThemePalette, d: Dims, play: Play, updated: string, cardW: number, thumbH: number): string {
  const color = play.unit === "defense" ? p.defense : p.offense;
  const tint = play.unit === "defense" ? p.defenseTint : p.offenseTint;
  return `<div style="width:${cardW}px;flex-shrink:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};overflow:hidden;${COL}box-sizing:border-box;">
    <div style="height:${thumbH + 16}px;background:${p.field};border-bottom:1px solid ${p.border};padding:8px;box-sizing:border-box;">
      ${fieldSvg(p, play, { w: cardW - 18, h: thumbH, thumb: true })}
    </div>
    <div style="padding:10px 12px;${COL}gap:4px;">
      <div style="${ROW}justify-content:space-between;gap:6px;">
        <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(play.name)}</span>
        ${pill(play.type, color, tint)}
      </div>
      <div style="${ROW}justify-content:space-between;${tx(d.small, p.muted)}">
        <span>${esc(play.formation)}</span><span>${esc(updated)}</span>
      </div>
    </div>
  </div>`;
}

export function filterChip(p: ThemePalette, d: Dims, label: string): string {
  return `<div style="height:${d.ctl}px;padding:0 ${d.touch ? 12 : 10}px;border-radius:${R.control}px;background:${p.chrome};border:1px solid ${p.border};${ROW}gap:6px;${tx(d.body, p.inkSoft)}white-space:nowrap;flex-shrink:0;box-sizing:border-box;">${label}${svgIcon(ICONS.chevronDown, p.muted, 11)}</div>`;
}

export function searchBox(p: ThemePalette, d: Dims, style: string, placeholder = "Search plays, concepts, tags…"): string {
  return `<div style="${style}height:${d.ctl}px;padding:0 ${d.touch ? 12 : 10}px;border-radius:${R.control}px;background:${p.chrome};border:1px solid ${p.borderStrong};${ROW}gap:8px;box-sizing:border-box;min-width:0;">
    ${svgIcon(ICONS.search, p.muted, d.touch ? 15 : 13)}
    <span style="${tx(d.body, p.muted)}${CLIP}">${esc(placeholder)}</span>
  </div>`;
}

export const FILTERS = ["Unit: All", "Type: Any", "Formation: Any", "Sort: Recent"];

function cardRows(p: ThemePalette, d: Dims, cols: number, cardW: number, thumbH: number, count: number): string {
  let out = "";
  for (let i = 0; i < count; i += cols) {
    out += `<div style="${ROW}align-items:stretch;gap:14px;flex-shrink:0;">${LIBRARY.slice(i, i + cols)
      .map((play, j) => playCard(p, d, play, UPDATED[i + j], cardW, thumbH))
      .join("")}</div>`;
  }
  return out;
}

function playbooks(p: ThemePalette, dev: "desktop" | "ipadP" | "phone"): string {
  const { w, d } = DEV[dev];
  const sub = "48 plays across 3 private Playbooks";

  if (dev === "phone") {
    return `${tabBar(p, d, { layout: "phone", nav: "playbooks", title: "All Plays", titleUnit: "none" })}
      <div style="flex:1;background:${p.desk};padding:12px;${COL}gap:10px;min-height:0;overflow:hidden;box-sizing:border-box;">
        <div style="${ROW}gap:8px;flex-shrink:0;">
          ${tile(p, d, ICONS.sidebar)}
          ${searchBox(p, d, "flex:1;")}
          ${button(p, d, "+ New", "primary")}
        </div>
        <div style="${ROW}gap:8px;overflow:hidden;flex-shrink:0;">${FILTERS.map((f) => filterChip(p, d, f)).join("")}</div>
        ${cardRows(p, d, 1, w - 24, 150, 3)}
      </div>`;
  }

  if (dev === "ipadP") {
    const cardW = (w - 36 - 14) / 2;
    return `${tabBar(p, d, { layout: "compact", nav: "playbooks" })}
      <div style="flex:1;background:${p.desk};padding:18px;${COL}gap:14px;min-height:0;overflow:hidden;box-sizing:border-box;">
        <div style="${ROW}gap:10px;flex-shrink:0;">
          ${tile(p, d, ICONS.sidebar)}
          <div style="flex:1;min-width:0;">${pageTitle(p, "All Plays", sub)}</div>
          ${button(p, d, "Print playbook")}
          ${button(p, d, "+ New play", "primary")}
        </div>
        <div style="${ROW}gap:8px;flex-shrink:0;">
          ${searchBox(p, d, "flex:1;")}
          <div style="width:150px;${COL}">${segmented(p, d, ["Grid", "List"], 0)}</div>
        </div>
        <div style="${ROW}gap:8px;flex-shrink:0;">${FILTERS.map((f) => filterChip(p, d, f)).join("")}</div>
        ${cardRows(p, d, 2, cardW, 170, 8)}
      </div>`;
  }

  const navRow = (label: string, count: string, active = false) =>
    `<div style="height:${d.ctl}px;padding:0 10px;border-radius:${R.control}px;background:${active ? p.active : "transparent"};${rowEdge(p, active ? "active" : "none")}box-sizing:border-box;${tx(d.body, active ? p.ink : p.inkSoft, active ? 500 : 400)}${ROW}justify-content:space-between;flex-shrink:0;">
      <span>${esc(label)}</span><span style="${tx(d.small, p.muted)}">${esc(count)}</span>
    </div>`;
  const cardW = (w - d.sidebar - 52 - 28) / 3;
  return `${tabBar(p, d, { nav: "playbooks" })}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
      <div style="width:${d.sidebar}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};padding:12px 10px;${COL}gap:14px;box-sizing:border-box;">
        <div style="${COL}gap:2px;">
          <span style="padding:0 8px 4px;${tx(d.small, p.muted, 500)}">Library</span>
          ${navRow("All Plays", "48", true)}
          ${navRow("Concepts", "14")}
          ${navRow("Formations", "19")}
          ${navRow("Game Plans", "4")}
        </div>
        ${divider(p, "0 4px")}
        <div style="${COL}gap:2px;">
          <div style="padding:0 8px 4px;${ROW}justify-content:space-between;">
            <span style="${tx(d.small, p.muted, 500)}">Playbooks</span>${svgIcon(ICONS.plus, p.muted, 13)}
          </div>
          ${navRow("Varsity Offense", "31")}
          ${navRow("4-3 Base Defense", "12")}
          ${navRow("Special Teams", "5")}
        </div>
      </div>
      <div style="flex:1;background:${p.desk};padding:22px 26px;${COL}gap:16px;min-width:0;overflow:hidden;box-sizing:border-box;">
        <div style="${ROW}justify-content:space-between;gap:12px;flex-shrink:0;">
          ${pageTitle(p, "All Plays", sub)}
          <div style="${ROW}gap:8px;">${button(p, d, "Print playbook")}${button(p, d, "+ New play", "primary")}</div>
        </div>
        <div style="${ROW}gap:8px;flex-shrink:0;">
          ${searchBox(p, d, "width:280px;")}
          ${FILTERS.map((f) => filterChip(p, d, f)).join("")}
          <div style="margin-left:auto;width:96px;${COL}">${segmented(p, d, ["Grid", "List"], 0)}</div>
        </div>
        ${cardRows(p, d, 3, cardW, 156, 9)}
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
 * Game plans
 * ------------------------------------------------------------------------ */

export const CALLS: readonly (readonly [string, readonly (readonly [string, string, string, string])[]])[] = [
  [
    "1st & 10 Base",
    [
      ["101", "Inside Zone RPO", "Gun Wing Lt", "Read BSDE, glance behind"],
      ["102", "Stick — Thunder", "Gun Doubles Rt", "Alert X fade vs press"],
      ["103", "Counter GT", "Trips Wing Rt", "Pull BSG and BST"],
    ],
  ],
  [
    "3rd & Medium (4–7)",
    [
      ["301", "Mesh Rail", "Trips Bunch Rt", "Z sits at 6 vs Zone"],
      ["302", "Dagger Seam", "Gun Doubles Lt", "Hold safety with Y"],
      ["303", "Flood Boot", "I-Form Pro", "High-low flat defender"],
    ],
  ],
  [
    "Red zone (inside the 10)",
    [
      ["501", "Four Verts", "Gun Doubles Rt", "Back shoulder to Z"],
      ["502", "Counter GT", "Trips Wing Rt", "Follow the tackle"],
      ["503", "Dagger Seam", "Gun Doubles Lt", "Seam first, then the dig"],
    ],
  ],
];

export function codeBox(p: ThemePalette, d: Dims, code: string): string {
  return `<div style="width:${d.touch ? 52 : 42}px;height:${d.touch ? 28 : 24}px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:center;flex-shrink:0;">${mono(code, d.body, p.ink)}</div>`;
}

function callSections(p: ThemePalette, d: Dims): string {
  return CALLS.map(
    ([name, calls]) => `<div style="${COL}gap:8px;flex-shrink:0;">
      <div style="${ROW}justify-content:space-between;">
        <span style="${tx(d.title, p.ink, 600)}">${esc(name)}</span>
        ${d.touch ? `<span style="${tx(d.small, p.muted)}">${calls.length} calls</span>` : `<div style="${ROW}gap:6px;"><span style="${tx(d.small, p.muted)}">${calls.length} calls</span>${tile(p, d, ICONS.more)}</div>`}
      </div>
      ${calls
        .map(([code, play, form, note]) =>
          d.touch
            ? `<div style="height:64px;padding:0 12px;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};${ROW}gap:12px;box-sizing:border-box;">
                ${codeBox(p, d, code)}
                <div style="${COL}flex:1;min-width:0;gap:2px;">
                  <span style="${tx(d.body, p.ink, 500)}${CLIP}">${esc(play)}</span>
                  <span style="${tx(d.small, p.muted)}${CLIP}">${esc(form)} · ${esc(note)}</span>
                </div>
                ${svgIcon(ICONS.chevronRight, p.muted, 14)}
              </div>`
            : `<div style="height:${SIZE.touch}px;padding:0 12px;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};${ROW}gap:12px;box-sizing:border-box;">
                ${codeBox(p, d, code)}
                <div style="${COL}flex:1;min-width:0;">
                  <span style="${tx(d.title, p.ink, 500)}">${esc(play)}</span>
                  <span style="${tx(d.small, p.muted)}">${esc(form)}</span>
                </div>
                <span style="${tx(d.body, p.inkSoft)}flex:1;">${esc(note)}</span>
                <span style="${tx(d.small, p.muted)}">Edit ›</span>
                ${tile(p, d, ICONS.more)}
              </div>`,
        )
        .join("")}
    </div>`,
  ).join("");
}

function packetPanel(p: ThemePalette, d: Dims): string {
  return `<div style="width:${d.inspector}px;flex-shrink:0;background:${p.chrome};border-left:1px solid ${p.border};${COL}box-sizing:border-box;">
    <div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:8px;">
      <div style="${ROW}justify-content:space-between;">
        <span style="${tx(d.body, p.ink, 600)}">Prepared packet</span>
        ${pill("Prepared", p.ready, p.readyTint)}
      </div>
      <span style="${tx(d.small, p.muted)}">Revision 3 is frozen for print and the Game Day reader.</span>
    </div>
    <div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:${d.gap}px;">
      ${sectionTitle(p, d, "Print outputs")}
      ${actionRow(p, d, "Call sheet (2-col)", "PDF")}
      ${actionRow(p, d, "QB wristband", "3×5")}
      ${actionRow(p, d, "Install handout", "Letter")}
      ${actionRow(p, d, "Open Game Day reader", d.touch ? "" : "G", true)}
    </div>
    ${addableRow(p, d, "Opponent scouting note")}
    ${addableRow(p, d, "Revision history")}
  </div>`;
}

/** Under 1024 px a page with no field folds its right panel into the page. */
function packetCard(p: ThemePalette, d: Dims): string {
  return `<div style="padding:${d.pad}px;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};${COL}gap:10px;flex-shrink:0;box-sizing:border-box;">
    <div style="${ROW}justify-content:space-between;gap:10px;">
      <div style="${COL}gap:2px;min-width:0;">
        <span style="${tx(d.body, p.ink, 600)}">Prepared packet</span>
        <span style="${tx(d.small, p.muted)}">Revision 3 is frozen for print and the Game Day reader.</span>
      </div>
      ${pill("Prepared", p.ready, p.readyTint)}
    </div>
    <div style="${ROW}gap:8px;">
      <div style="flex:1;${COL}gap:${d.gap}px;min-width:0;">${actionRow(p, d, "Call sheet (2-col)", "PDF")}${actionRow(p, d, "QB wristband", "3×5")}</div>
      <div style="flex:1;${COL}gap:${d.gap}px;min-width:0;">${actionRow(p, d, "Install handout", "Letter")}${actionRow(p, d, "Open Game Day reader", "", true)}</div>
    </div>
  </div>`;
}

const PLAN_SUB = "Offense · 9 calls · Revision 3 prepared 2h ago";

function gamePlans(p: ThemePalette, dev: "desktop" | "ipadP"): string {
  const { d } = DEV[dev];
  if (dev === "ipadP") {
    return `${tabBar(p, d, { layout: "compact", nav: "gameplans" })}
      <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
        <div style="flex:1;background:${p.desk};padding:18px;${COL}gap:18px;min-width:0;box-sizing:border-box;">
          <div style="${ROW}gap:10px;flex-shrink:0;">
            ${tile(p, d, ICONS.sidebar)}
            ${pageTitle(p, "Week 4 vs Central", PLAN_SUB)}
          </div>
          <div style="${ROW}gap:8px;flex-shrink:0;">${button(p, d, "+ Add calls", "secondary", true)}${button(p, d, "Prepare for game", "primary", true)}</div>
          ${packetCard(p, d)}
          ${callSections(p, d)}
        </div>
      </div>`;
  }
  const plans: readonly (readonly [string, string, boolean])[] = [
    ["Week 4 vs Central", "9 calls · Prepared", true],
    ["Week 3 vs Oakridge", "22 calls · Prepared", false],
    ["Week 2 vs Lincoln", "16 calls · Prepared", false],
    ["Two-Minute Package", "7 calls · Not prepared yet", false],
  ];
  return `${tabBar(p, d, { nav: "gameplans" })}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
      <div style="width:${d.sidebar}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};padding:12px 10px;${COL}gap:8px;box-sizing:border-box;">
        <div style="padding:0 8px 4px;${ROW}justify-content:space-between;">
          <span style="${tx(d.body, p.ink, 600)}">Game Plans</span>${svgIcon(ICONS.plus, p.muted, 14)}
        </div>
        ${plans
          .map(
            ([t, s, active]) =>
              `<div style="padding:8px 10px;border-radius:${R.control}px;background:${active ? p.active : "transparent"};${rowEdge(p, active ? "active" : "none")}${COL}gap:2px;">
                <span style="${tx(d.body, active ? p.ink : p.inkSoft, active ? 600 : 400)}">${t}</span>
                <span style="${tx(d.small, p.muted)}">${s}</span>
              </div>`,
          )
          .join("")}
      </div>
      <div style="flex:1;background:${p.desk};padding:22px 26px;${COL}gap:18px;min-width:0;box-sizing:border-box;">
        <div style="${ROW}justify-content:space-between;flex-shrink:0;">
          ${pageTitle(p, "Week 4 vs Central", PLAN_SUB)}
          <div style="${ROW}gap:8px;">${button(p, d, "+ Add calls")}${button(p, d, "Prepare for game", "primary")}</div>
        </div>
        ${callSections(p, d)}
        ${newSectionRow(p, d)}
      </div>
      ${packetPanel(p, d)}
    </div>`;
}

/* --------------------------------------------------------------------------
 * Game Day reader
 * ------------------------------------------------------------------------ */

export function readerBar(p: ThemePalette, d: Dims): string {
  return `<div style="height:${d.bar}px;padding:0 4px;background:${p.chromeAlt};border-bottom:1px solid ${p.border};${ROW}gap:4px;flex-shrink:0;box-sizing:border-box;">
    ${tile(p, d, ICONS.back)}
    <div style="flex:1;min-width:0;${COL}padding:0 4px;">
      <span style="${tx(d.title, p.ink, 600)}${CLIP}">Week 4 vs Central</span>
      <span style="${tx(d.small, p.muted)}">Call 2 of 9 · Revision 3</span>
    </div>
    ${tile(p, d, ICONS.more)}
  </div>`;
}

export function callHead(p: ThemePalette, d: Dims): string {
  return `<div style="${ROW}gap:12px;min-width:0;flex:1;">
    <div style="width:64px;height:${d.ctl}px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:center;flex-shrink:0;">${mono("102", TEXT.lg, p.ink)}</div>
    <div style="${COL}min-width:0;flex:1;">
      <span style="${tx(TEXT.lg, p.ink, 600)}${CLIP}">Stick — Thunder</span>
      <span style="${tx(d.small, p.muted)}">Gun Doubles Rt</span>
    </div>
    ${pill("Quick Pass", p.offense, p.offenseTint)}
  </div>`;
}

export function readerNote(p: ThemePalette, d: Dims): string {
  return `<div style="padding:10px 12px;border-radius:${R.panel}px;background:${p.well};${ROW}gap:10px;flex-shrink:0;">
    <span style="${tx(d.small, p.muted, 500)}">Note</span>
    <span style="${tx(d.body, p.ink)}">Alert X fade vs press</span>
  </div>`;
}

function reader(p: ThemePalette, dev: "phone" | "ipadL"): string {
  const { w, h, d } = DEV[dev];
  if (dev === "phone") {
    const stageH = h - d.bar - 64 - 68 - 60 - 64;
    return `${readerBar(p, d)}
      <div style="height:64px;padding:10px 12px;box-sizing:border-box;flex-shrink:0;${COL}">${segmented(p, d, ["1st & 10", "3rd & Med", "Red zone"], 0)}</div>
      <div style="height:68px;padding:0 12px;${ROW}box-sizing:border-box;flex-shrink:0;">${callHead(p, d)}</div>
      ${fieldStage(p, d, STICK, { w, h: stageH, bottom: "", field: { read: READ } })}
      <div style="height:60px;padding:8px 12px;box-sizing:border-box;flex-shrink:0;${COL}justify-content:center;">${readerNote(p, d)}</div>
      <div style="height:64px;padding:8px 12px 12px;${ROW}gap:8px;box-sizing:border-box;flex-shrink:0;">
        ${button(p, d, "‹ 101", "secondary", true)}
        ${button(p, d, "103 Counter GT ›", "primary", true)}
      </div>`;
  }
  const listW = d.sidebar;
  const callRow = (code: string, name: string, active: boolean) =>
    `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;background:${active ? p.active : "transparent"};${rowEdge(p, active ? "active" : "none")}${ROW}gap:10px;box-sizing:border-box;flex-shrink:0;">
      ${mono(code, d.small, active ? p.accentText : p.muted)}
      <span style="${tx(d.body, active ? p.ink : p.inkSoft, active ? 600 : 400)}${CLIP}">${esc(name)}</span>
    </div>`;
  const stageH = h - d.bar - 76 - 72;
  return `${readerBar(p, d)}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
      <div style="width:${listW}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};padding:12px 8px;${COL}gap:2px;box-sizing:border-box;">
        ${CALLS.map(
          ([name, calls]) =>
            `<div style="height:28px;padding:0 8px;${ROW}justify-content:space-between;flex-shrink:0;"><span style="${tx(d.small, p.muted, 500)}">${esc(name)}</span><span style="${tx(d.small, p.muted)}">${calls.length}</span></div>
             ${calls.map(([code, play]) => callRow(code, play, code === "102")).join("")}
             <div style="height:8px;flex-shrink:0;"></div>`,
        ).join("")}
      </div>
      <div style="flex:1;min-width:0;${COL}background:${p.desk};">
        <div style="height:76px;padding:0 18px;${ROW}gap:12px;box-sizing:border-box;flex-shrink:0;">
          ${callHead(p, d)}
          ${button(p, d, "‹ 101")}
          ${button(p, d, "103 Counter GT ›", "primary")}
        </div>
        ${fieldStage(p, d, STICK, { w: w - listW, h: stageH, bottom: "", field: { read: READ } })}
        <div style="height:72px;padding:0 18px 18px;box-sizing:border-box;flex-shrink:0;${COL}justify-content:flex-end;">${readerNote(p, d)}</div>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
 * Settings
 * ------------------------------------------------------------------------ */

const SETTINGS_TABS: readonly (readonly [string, string, string, boolean])[] = [
  ["Field", "College", ICONS.sliders, false],
  ["Playbook", "4 types", ICONS.book, false],
  ["History", "14 saves", ICONS.clock, false],
  ["Print & export", "Letter", ICONS.print, false],
  ["Appearance", "Dark", ICONS.sun, true],
  ["Account", "Synced", ICONS.user, false],
  ["About", "v1.0", ICONS.info, false],
];

function groundCards(p: ThemePalette, d: Dims, stacked: boolean): string {
  const card = (name: string, text: string, bg: string, border: string, on: boolean) =>
    `<div style="flex:1;padding:12px;border-radius:${R.panel}px;background:${p.well};border:${on ? 2 : 1}px solid ${on ? p.accentText : p.border};${stacked ? ROW : COL}gap:${stacked ? 12 : 8}px;box-sizing:border-box;position:relative;">
      ${on ? `<div style="position:absolute;top:10px;right:10px;width:18px;height:18px;border-radius:${R.pill}px;background:${p.accent};${ROW}justify-content:center;">${svgIcon(ICONS.check, p.onAccent, 11, 2)}</div>` : ""}
      <div style="${stacked ? "width:96px;" : ""}height:64px;border-radius:${R.control}px;background:${bg};border:1px solid ${border};flex-shrink:0;box-sizing:border-box;"></div>
      <div style="${COL}gap:4px;min-width:0;">
        <span style="${tx(d.body, p.ink, 500)}">${name}</span>
        <span style="${tx(d.small, p.muted)}">${text}</span>
      </div>
    </div>`;
  return `<div style="${stacked ? COL : ROW}${stacked ? "" : "align-items:stretch;"}gap:${stacked ? 8 : 12}px;">
    ${card("Match theme", "A dark field on screen. Prints stay on paper.", DARK.field, DARK.borderStrong, true)}
    ${card("Paper", "A white field inside the dark chrome.", "#ffffff", "rgba(0, 0, 0, 0.13)", false)}
  </div>`;
}

interface SettingsPage {
  readonly active: string;
  readonly title: string;
  readonly sub: string;
  readonly body: string;
  /** What the Account row shows at its right. */
  readonly account?: string;
}

function settingsModal(p: ThemePalette, page?: SettingsPage): string {
  const d = POINTER;
  const active = page?.active ?? "Appearance";
  return `<div style="width:760px;height:490px;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${ROW}align-items:stretch;overflow:hidden;box-sizing:border-box;">
    <div style="width:210px;background:${p.chromeAlt};border-right:1px solid ${p.border};padding:14px 10px;${COL}gap:4px;box-sizing:border-box;flex-shrink:0;">
      <span style="${tx(TEXT.lg, p.ink, 600)}padding:2px 8px 10px;">Settings</span>
      ${SETTINGS_TABS.map(([name, val, ic]) => {
        const on = name === active;
        return `<div style="height:${d.ctl}px;padding:0 9px;border-radius:${R.control}px;background:${on ? p.active : "transparent"};${rowEdge(p, on ? "active" : "none")}${ROW}gap:8px;flex-shrink:0;box-sizing:border-box;">
            ${svgIcon(ic, on ? p.ink : p.muted, 14)}
            <span style="flex:1;${tx(d.body, on ? p.ink : p.inkSoft, on ? 500 : 400)}">${name}</span>
            <span style="${tx(d.small, p.muted)}">${name === "Account" && page?.account ? page.account : val}</span>
          </div>`;
      }).join("")}
    </div>
    <div style="flex:1;${COL}min-width:0;">
      <div style="height:56px;padding:0 22px;border-bottom:1px solid ${p.border};${ROW}justify-content:space-between;flex-shrink:0;box-sizing:border-box;">
        ${pageTitle(p, page?.title ?? "Appearance", page?.sub ?? "Saved to this device")}
        ${tile(p, d, ICONS.close)}
      </div>
      <div style="padding:20px 22px;${COL}gap:${page ? 14 : 18}px;">
        ${
          page?.body ??
          `<div style="${COL}gap:8px;">${sectionTitle(p, d, "Chrome theme")}<div style="border-radius:${R.panel}px;${focusRing(p)}">${segmented(p, d, ["System", "Light", "Dark"], 2)}</div></div>
           <div style="${COL}gap:8px;">${sectionTitle(p, d, "Field ground in Dark mode")}${groundCards(p, d, false)}</div>`
        }
      </div>
    </div>
  </div>`;
}

function settingsPhone(p: ThemePalette): string {
  const d = TOUCH;
  const rest = SETTINGS_TABS.filter(([name]) => name !== "Appearance");
  return `<div style="height:${d.bar}px;padding:0 14px 0 4px;background:${p.chromeAlt};border-bottom:1px solid ${p.border};${ROW}gap:4px;flex-shrink:0;box-sizing:border-box;">
      ${tile(p, d, ICONS.back)}
      <div style="flex:1;min-width:0;">${pageTitle(p, "Appearance", "Saved to this device")}</div>
      <span style="${tx(d.body, p.accentText, 600)}">Done</span>
    </div>
    <div style="flex:1;padding:16px;${COL}gap:18px;min-height:0;overflow:hidden;box-sizing:border-box;">
      <div style="${COL}gap:8px;flex-shrink:0;">${sectionTitle(p, d, "Chrome theme")}${segmented(p, d, ["System", "Light", "Dark"], 2)}</div>
      <div style="${COL}gap:8px;flex-shrink:0;">${sectionTitle(p, d, "Field ground in Dark mode")}${groundCards(p, d, true)}</div>
      <div style="${COL}flex-shrink:0;">
        <span style="${tx(d.small, p.muted, 500)}padding:0 0 6px;">More settings</span>
        ${rest
          .map(
            ([name, val, ic]) =>
              `<div style="height:${d.row}px;border-top:1px solid ${p.border};${ROW}gap:12px;flex-shrink:0;">
                ${svgIcon(ic, p.muted, d.icon)}
                <span style="flex:1;${tx(d.body, p.ink)}">${name}</span>
                <span style="${tx(d.small, p.muted)}">${val}</span>
                ${svgIcon(ICONS.chevronRight, p.muted, 13)}
              </div>`,
          )
          .join("")}
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
 * Sheets: tokens, header widths, menus, warnings
 * ------------------------------------------------------------------------ */

function sheetCard(p: ThemePalette, title: string, inner: string, extra = ""): string {
  return `<div style="flex:1;min-width:0;padding:16px;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};${COL}gap:10px;box-sizing:border-box;${extra}">
    <span style="${tx(TEXT.sm, p.muted, 500)}">${esc(title)}</span>
    ${inner}
  </div>`;
}

function tokensColumn(p: ThemePalette, label: string): string {
  const swatches = [
    ["Desk", p.desk],
    ["Chrome", p.chrome],
    ["Well", p.well],
    ["Active", p.active],
    ["Accent", p.accent],
    ["Offense", p.offense],
    ["Defense", p.defense],
    ["Ready", p.ready],
  ]
    .map(
      ([name, hex]) =>
        `<div style="flex:1;${COL}gap:5px;min-width:0;">
          <div style="height:${SIZE.touch}px;border-radius:${R.panel}px;background:${hex};border:1px solid ${p.borderStrong};box-sizing:border-box;"></div>
          <span style="${tx(TEXT.xs, p.ink, 500)}">${name}</span>
          ${mono(hex, TEXT.xs, p.muted)}
        </div>`,
    )
    .join("");
  const typeLine = (size: number, weight: number, sample: string, name: string, monoFont = false) =>
    `<div style="${ROW}justify-content:space-between;align-items:baseline;">
      ${monoFont ? mono(sample, size, p.inkSoft) : `<span style="${tx(size, p.ink, weight)}">${sample}</span>`}
      ${mono(name, TEXT.xs, p.muted)}
    </div>`;
  const radius = (r: number, name: string) =>
    `<div style="${ROW}gap:8px;"><div style="width:${SIZE.control}px;height:${SIZE.control}px;border-radius:${r}px;background:${p.well};border:1px solid ${p.borderStrong};box-sizing:border-box;"></div>${mono(name, TEXT.xs, p.muted)}</div>`;

  return `<div style="flex:1;padding:28px;background:${p.desk};color:${p.ink};${COL}gap:16px;box-sizing:border-box;min-width:0;">
    <div style="${ROW}justify-content:space-between;">
      ${pageTitle(p, `Chalk · Paper chrome (${label})`, "Four text sizes, three radii, two control heights")}
      ${pill(label, p.inkSoft, p.well)}
    </div>
    ${sheetCard(p, "Grounds and accents", `<div style="${ROW}align-items:flex-start;gap:10px;">${swatches}</div>`, "flex:0 0 auto;")}
    <div style="${ROW}align-items:stretch;gap:14px;">
      ${sheetCard(
        p,
        "Under a mouse: 28 px",
        `${segmented(p, POINTER, ["Play", "Field"], 0)}
         <div style="${ROW}gap:6px;">${scrubWell(p, POINTER, "D", "6", "yd")}${scrubWell(p, POINTER, "T", "0.0", "s")}</div>
         ${pickerWell(p, POINTER, "Stick", "Concept")}
         ${actionRow(p, POINTER, "Draw route", "R", true)}
         <div style="border-radius:${R.control}px;${focusRing(p)}">${actionRow(p, POINTER, "Minimize UI to rail", "⇧.")}</div>
         <span style="${tx(TEXT.xs, p.muted)}">Active items carry an edge that reaches 3 : 1. Keyboard focus is a 2 px blue ring outside a 2 px gap.</span>`,
      )}
      ${sheetCard(
        p,
        "Under a finger: 44 px",
        `${segmented(p, TOUCH, ["Play", "Field"], 0)}
         <div style="${ROW}gap:6px;">${scrubWell(p, TOUCH, "D", "6", "yd")}${scrubWell(p, TOUCH, "T", "0.0", "s")}</div>
         ${actionRow(p, TOUCH, "Draw route", "", true)}`,
      )}
    </div>
    <div style="${ROW}align-items:stretch;gap:14px;">
      <div style="flex:1;min-width:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};overflow:hidden;${COL}box-sizing:border-box;">
        <div style="height:${SIZE.tabbar}px;padding:0 12px;border-bottom:1px solid ${p.border};${ROW}${tx(TEXT.sm, p.muted, 500)}box-sizing:border-box;">Rows that open with +</div>
        ${addableRow(p, POINTER, "Alternate route")}
        ${addableRow(p, POINTER, "Read progression", segmented(p, POINTER, ["#1", "#2", "#3", "#4"], 0))}
      </div>
      ${sheetCard(
        p,
        "Scale",
        `${typeLine(TEXT.lg, 600, "Varsity Offense", "15 lg · titles")}
         ${typeLine(TEXT.md, 500, "Stick — Thunder", "13 md · names")}
         ${typeLine(TEXT.sm, 400, "Y · Stick · 6 yd", "12 sm · body")}
         ${typeLine(TEXT.xs, 400, "⇧⌘F · 100% · 0.0s", "11 xs · hints", true)}
         ${divider(p, "2px 0")}
         <div style="${ROW}justify-content:space-between;">${radius(R.control, "6 control")}${radius(R.panel, "8 panel")}${radius(R.pill, "pill")}</div>`,
      )}
    </div>
  </div>`;
}

function headerWidths(p: ThemePalette): string {
  const strip = (width: number, name: string, text: string, bar: string) =>
    `<div style="${COL}gap:8px;">
      <div style="${ROW}gap:10px;">${mono(name, TEXT.xs, p.accentText)}<span style="${tx(TEXT.sm, p.inkSoft)}">${esc(text)}</span></div>
      <div style="width:${width}px;border-radius:${R.panel}px;border:1px solid ${p.borderStrong};overflow:hidden;${COL}box-sizing:content-box;">${bar}</div>
    </div>`;
  return `<div style="flex:1;background:${p.desk};padding:28px;${COL}gap:18px;box-sizing:border-box;">
    ${pageTitle(p, "One tab bar at four widths", "The parts stay in the same order. Nothing is added as the bar narrows; parts fold away.")}
    ${strip(1440, "1440 · desktop", "Menu, Playbooks, Game Plans, a tab for each open Play, new Play, then save state, Zoom, Share and the avatar. 38 px tall, 28 px controls.", tabBar(p, POINTER, { nav: "tab", tab: "stick" }))}
    ${strip(1194, "1194 · iPad sideways", "The same bar at 52 px, with 44 px targets. Only the active tab shows its close mark.", tabBar(p, TOUCH, { nav: "tab", tab: "stick" }))}
    ${strip(834, "834 · iPad upright", "Tabs shrink and clip their names when they run out of room. The save state folds to a check.", tabBar(p, TOUCH, { layout: "compact", nav: "tab", tab: "stick" }))}
    ${strip(390, "390 · iPhone", "Under 668 px the tabs and both destinations fold into the drawer. The bar keeps the menu, the Play's name, Undo, Redo and More, which holds Share, Present, Zoom and Account.", tabBar(p, TOUCH, { layout: "phone", nav: "tab", title: "Stick — Thunder" }))}
  </div>`;
}

function menusSheet(p: ThemePalette): string {
  const d = POINTER;
  const col = (title: string, where: string, trigger: string, items: readonly MenuItem[], head = "") =>
    `<div style="flex:1;min-width:0;${COL}gap:10px;">
      <div style="${COL}gap:2px;">
        <span style="${tx(TEXT.md, p.ink, 600)}">${esc(title)}</span>
        <span style="${tx(TEXT.xs, p.muted)}">${esc(where)}</span>
      </div>
      <div style="height:${SIZE.row}px;padding:0 8px;border-radius:${R.panel}px;background:${p.chromeAlt};border:1px solid ${p.border};${ROW}gap:6px;box-sizing:border-box;">${trigger}</div>
      ${head}
      ${menuList(p, d, items, 240)}
    </div>`;
  const app: readonly MenuItem[] = [
    { label: "Undo", key: "⌘Z", icon: ICONS.undo },
    { label: "Redo", key: "⇧⌘Z", icon: ICONS.redo },
    { sep: true },
    { label: "Reset positions", icon: ICONS.reset },
    { label: "Versions…", icon: ICONS.clock },
    { sep: true },
    { label: "Command palette", key: "⌘K", icon: ICONS.search },
    { label: "Focus mode", key: "⌘.", icon: ICONS.eye },
    { label: "Minimize UI to rail", key: "⇧.", icon: ICONS.sidebar },
    { sep: true },
    { label: "Settings", key: "⌘,", icon: ICONS.gear },
    { label: "Shortcuts", key: "?", icon: ICONS.keyboard },
    { label: "Demo", icon: ICONS.play },
  ];
  const newPlay: readonly MenuItem[] = [
    { head: "New" },
    { label: "Offensive Play", key: "⌘N", on: true },
    { label: "Defensive Play", key: "⇧⌘N" },
    { sep: true },
    { label: "From a formation…" },
    { label: "Duplicate this Play", key: "⌘D" },
  ];
  const account: readonly MenuItem[] = [
    { head: "Synced just now" },
    { label: "Account", icon: ICONS.user },
    { label: "2 changes to review", icon: ICONS.cloud, key: "Open", tone: "accent" },
    { label: "Back up Playbooks…", icon: ICONS.download },
    { sep: true },
    { label: "Sign out", tone: "danger" },
  ];
  const zoomTrigger = `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;background:${p.well};${ROW}gap:4px;${tx(d.body, p.inkSoft)}box-sizing:border-box;"><span>100%</span>${svgIcon(ICONS.chevronDown, p.muted, 11)}</div>`;
  const shareCol = `<div style="width:340px;flex-shrink:0;${COL}gap:10px;">
      <div style="${COL}gap:2px;">
        <span style="${tx(TEXT.md, p.ink, 600)}">Share</span>
        <span style="${tx(TEXT.xs, p.muted)}">Share, in the tab bar. One panel: the link, then Present, Print and the exports.</span>
      </div>
      <div style="height:${SIZE.row}px;padding:0 8px;border-radius:${R.panel}px;background:${p.chromeAlt};border:1px solid ${p.border};${ROW}justify-content:flex-end;gap:6px;box-sizing:border-box;">${button(p, d, "Share")}${avatar(p, d)}</div>
      ${sharePanel(p, d, 340)}
    </div>`;
  return `<div style="flex:1;background:${p.desk};padding:28px;${COL}gap:22px;box-sizing:border-box;">
    ${pageTitle(p, "Menus", "Four menus and the Share panel hold what the old top bar and status bar showed all the time. Every row is 28 px; a menu is 240 px wide.")}
    <div style="${ROW}align-items:flex-start;gap:18px;">
      ${col("App menu", "The menu button, at the left of the tab bar", `${tile(p, d, ICONS.menu, true)}<span style="${tx(d.body, p.inkSoft)}">Playbooks</span>`, app)}
      ${col("New Play", "The + after the last tab", `<span style="${tx(d.body, p.muted)}">4-3 Cover 3 Sky</span>${tile(p, d, ICONS.plus, true)}`, newPlay)}
      ${col("Zoom", "The percentage, at the right of the tab bar", zoomTrigger, ZOOM_MENU)}
      ${col("Account", "The avatar, at the right end of the tab bar", `<span style="${tx(d.body, p.inkSoft)}">Synced</span><div style="margin-left:auto;">${avatar(p, d)}</div>`, account)}
      ${shareCol}
    </div>
  </div>`;
}

const GOAL_LINE_TOAST = "Goal Line Right — 11 added";

function warningsSheet(p: ThemePalette): string {
  const d = POINTER;
  const tileCard = (title: string, text: string, inner: string) =>
    `<div style="flex:1;min-width:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};${COL}overflow:hidden;box-sizing:border-box;">
      <div style="padding:14px 16px;border-bottom:1px solid ${p.border};${COL}gap:2px;">
        <span style="${tx(TEXT.md, p.ink, 600)}">${esc(title)}</span>
        <span style="${tx(TEXT.sm, p.muted)}">${esc(text)}</span>
      </div>
      <div style="flex:1;background:${p.field};${COL}align-items:center;justify-content:center;gap:14px;padding:20px;">${inner}</div>
    </div>`;
  const conflict = `<div style="width:380px;padding:14px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${COL}gap:10px;box-sizing:border-box;">
    <div style="${ROW}gap:10px;align-items:flex-start;">
      ${svgIcon(ICONS.cloud, p.warn, 16)}
      <div style="${COL}gap:3px;">
        <span style="${tx(TEXT.md, p.ink, 600)}">This Play changed on another device</span>
        <span style="${tx(d.body, p.muted)}">Stick — Thunder was saved on an iPad 2 minutes ago. Your copy here has 3 changes of its own.</span>
      </div>
    </div>
    <div style="${ROW}gap:8px;justify-content:flex-end;">${button(p, d, "Keep mine")}${button(p, d, "Review changes", "primary")}</div>
  </div>`;
  const empty = `<div style="${COL}align-items:center;gap:10px;">
    <div style="width:${SIZE.touch}px;height:${SIZE.touch}px;border-radius:${R.panel}px;background:${p.well};border:1px solid ${p.border};${ROW}justify-content:center;box-sizing:border-box;">${svgIcon(ICONS.formation, p.muted, 20)}</div>
    <span style="${tx(TEXT.lg, p.ink, 600)}">No Plays yet</span>
    <span style="${tx(d.body, p.muted)}">Start from a formation, or draw on a blank field.</span>
    <div style="${ROW}gap:8px;margin-top:4px;">${button(p, d, "Browse formations")}${button(p, d, "+ New play", "primary")}</div>
  </div>`;
  return `<div style="flex:1;background:${p.desk};padding:28px;${COL}gap:18px;box-sizing:border-box;min-height:0;">
    ${pageTitle(p, "Warnings and empty states", "Chrome that appears only when something needs the Coach.")}
    <div style="flex:1;${ROW}align-items:stretch;gap:18px;min-height:0;">
      ${tileCard("The line chip", "Sits in the field's corner. It turns red when the line is not legal.", `${lineChip(p, d, "Gun Doubles Rt · 7 on line")}${lineChip(p, d, "Gun Doubles Rt · 6 on line · Not legal", "offense", true)}${button(p, d, "Fix formation")}`)}
      ${tileCard("Toast", "Bottom centre of the field, for five seconds.", toast(p, d, GOAL_LINE_TOAST))}
    </div>
    <div style="flex:1;${ROW}align-items:stretch;gap:18px;min-height:0;">
      ${tileCard("A change from another device", "Opens from the avatar, in the tab bar, when two copies differ.", conflict)}
      ${tileCard("A Playbook with no Plays", "The Playbooks page before the first Play.", empty)}
    </div>
  </div>`;
}

function paletteFocus(p: ThemePalette): string {
  const d = POINTER;
  const items: readonly MenuItem[] = [
    { head: "Formations" },
    { label: "Trips Bunch Rt", key: "⏎", on: true, icon: ICONS.formation },
    { label: "Trips Wing Rt", icon: ICONS.formation },
    { head: "Plays" },
    { label: "Mesh Rail · Trips Bunch Rt", icon: ICONS.book },
    { label: "Counter GT · Trips Wing Rt", icon: ICONS.book },
    { head: "Actions" },
    { label: "Stack receivers", key: "⇧K", icon: ICONS.group },
    { label: "Present", key: "P", icon: ICONS.present },
    { label: "Show both panels", key: "⌘.", icon: ICONS.eye },
    { label: "Minimize UI to rail", key: "⇧.", icon: ICONS.sidebar },
  ];
  const palette = `<div style="position:absolute;top:120px;left:420px;width:600px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${COL}overflow:hidden;box-sizing:border-box;z-index:20;">
    <div style="height:${SIZE.touch}px;padding:0 14px;border-bottom:1px solid ${p.border};${ROW}gap:10px;box-sizing:border-box;">
      ${svgIcon(ICONS.search, p.muted, 15)}
      <span style="${tx(TEXT.md, p.ink)}">tri</span>
      <div style="width:1px;height:16px;background:${p.accentText};margin-left:-8px;"></div>
      <span style="flex:1;"></span>
      ${mono("esc", TEXT.xs, p.muted)}
    </div>
    <div style="padding:4px;${COL}gap:2px;">${menuRows(p, d, items)}</div>
  </div>`;
  const hint = `<div style="position:absolute;top:14px;right:14px;">${capsule(p, d, `<span>Focus mode</span><span style="color:${p.faint};">|</span>${mono("⌘.", TEXT.xs, p.muted)}<span>shows both panels</span>`)}</div>`;
  return `${fieldStage(p, d, STICK, { w: 1440, h: 960, field: { read: READ } })}${hint}${palette}`;
}

/* --------------------------------------------------------------------------
 * Save and sync in the tab bar
 * ------------------------------------------------------------------------ */

const SAVE_NOTES: readonly (readonly [SaveStatus, string])[] = [
  ["saving", "An edit is on its way to this device."],
  ["saved", "Stored on this device."],
  ["save-failed", "Not stored on this device. Retry from the status bar."],
  ["synced", "Stored on this device and in the cloud."],
  ["sync-failed", "Stored on this device. The cloud refused the edits."],
  ["offline", "No network. Edits are stored here and sync when it returns."],
];

type SaveWidth = 1440 | 834 | 390;

/**
 * The tab bar in each save and sync state at one width, then the field's
 * bottom edge while offline: the notice, a toast, and the playback pill or
 * the drawing capsule, stacked so none covers another.
 */
function saveStates(p: ThemePalette, width: SaveWidth): string {
  const d = width === 1440 ? POINTER : TOUCH;
  const pad = width === 1440 ? 28 : width === 834 ? 20 : 12;
  const folded = width < 1024;
  const bar = (status: SaveStatus) =>
    width === 390
      ? tabBar(p, d, { layout: "phone", nav: "tab", title: "Stick — Thunder", save: status })
      : tabBar(p, d, { layout: width === 834 ? "compact" : "full", nav: "tab", tab: "stick", save: status });
  const framed = (inner: string) =>
    width === 1440
      ? `<div style="width:${width}px;border-radius:${R.panel}px;border:1px solid ${p.borderStrong};overflow:hidden;${COL}box-sizing:content-box;">${inner}</div>`
      : `<div style="${COL}border-top:1px solid ${p.borderStrong};border-bottom:1px solid ${p.borderStrong};">${inner}</div>`;
  const label = (status: SaveStatus, note: string) => {
    const shown = folded && status === "saved" ? `${note} Drawn as a check, named "Saved".` : note;
    return `<div style="${ROW}gap:10px;padding:0 ${width === 1440 ? 0 : pad}px;min-width:0;">${mono(SAVE_WORDS[status], TEXT.xs, p.accentText)}<span style="${tx(TEXT.sm, p.inkSoft)}${width === 390 ? "" : CLIP}min-width:0;">${esc(shown)}</span></div>`;
  };
  const strips = SAVE_NOTES.map(
    ([status, note]) => `<div style="${COL}gap:${width === 1440 ? 8 : 6}px;">${label(status, note)}${framed(bar(status))}</div>`,
  ).join("");

  const noticeW = width === 390 ? width - 24 : 380;
  const toastText = width === 390 ? "4-3 Cover 3 added" : "4-3 Cover 3 — alignment and assignments";
  const sampleW = width === 1440 ? 706 : width;
  const sampleH = width === 1440 ? 250 : 270;
  const sample = (title: string, nearest: string) =>
    `<div style="${COL}gap:6px;${width === 1440 ? "flex:1;min-width:0;" : ""}">
      <div style="padding:0 ${width === 1440 ? 0 : pad}px;">${mono(title, TEXT.xs, p.muted)}</div>
      <div style="height:${sampleH}px;${ROW}align-items:stretch;">${fieldStage(p, d, STICK, {
        w: sampleW,
        h: sampleH,
        bottom: bottomEdge(d, [offlineNotice(p, d, noticeW), toast(p, d, toastText), nearest]),
      })}</div>
    </div>`;
  const samples = [sample("Offline, with playback", playbackPill(p, d)), sample("Offline, drawing a route", drawCapsule(p, d))].join("");

  const intro =
    width === 1440
      ? "Saved means stored on this device; Synced means it reached the cloud. A failure is in red with a warning mark."
      : width === 834
        ? "Under 1024 px Saved folds to a check. Every other state keeps its words."
        : "Saved is a check. The other states keep their words.";
  return `<div style="flex:1;background:${p.desk};padding:${pad}px 0;${COL}gap:${width === 1440 ? 14 : 12}px;box-sizing:border-box;min-height:0;">
    <div style="padding:0 ${pad}px;">${pageTitle(p, `Save and sync at ${width} px`, intro)}</div>
    <div style="${COL}gap:${width === 1440 ? 12 : 10}px;padding:0 ${width === 1440 ? pad : 0}px;">${strips}</div>
    <div style="padding:0 ${width === 1440 ? pad : 0}px;${width === 1440 ? ROW : COL}align-items:stretch;gap:${width === 1440 ? 28 : 12}px;">${samples}</div>
  </div>`;
}

/* --------------------------------------------------------------------------
 * The Conflict Inbox
 * ------------------------------------------------------------------------ */

/**
 * The Conflict Inbox on a desktop, as a dialog over the dimmed editor, and
 * on an iPhone, as a full sheet, with the iPhone's tab bar while two copies
 * differ under it.
 */
function conflictInbox(p: ThemePalette): string {
  const phoneW = DEV.phone.w;
  const desktop = `<div style="width:1440px;height:960px;${COL}position:relative;overflow:hidden;flex-shrink:0;box-shadow:0 0 0 1px ${p.borderStrong};">${editor(p, "desktop", { conflicts: 2, field: { read: READ } })}${scrim(p, conflictInboxDialog(p))}</div>`;
  const phoneScreen = `<div style="width:${phoneW}px;height:844px;${COL}position:relative;overflow:hidden;flex-shrink:0;background:${p.chrome};box-shadow:0 0 0 1px ${p.borderStrong};">${phoneFrame(p, phoneConflictInbox(p))}</div>`;
  const phoneBar = `<div style="${COL}gap:6px;">
      ${mono("The iPhone tab bar while two copies differ", TEXT.xs, p.muted)}
      <div style="width:${phoneW}px;${COL}box-shadow:0 0 0 1px ${p.borderStrong};">${tabBar(p, TOUCH, { layout: "phone", nav: "tab", title: "Stick — Thunder", save: "saved", conflicts: 2 })}</div>
    </div>`;
  return `<div style="flex:1;background:${p.desk};padding:28px;${COL}gap:16px;box-sizing:border-box;min-height:0;">
    ${pageTitle(p, "Conflict Inbox", "A Play changed on two devices. The tab bar shows the way in. The inbox shows both copies and keeps the one the Coach picks.")}
    <div style="${ROW}align-items:flex-start;gap:28px;">
      ${desktop}
      <div style="${COL}gap:14px;">${phoneScreen}${phoneBar}</div>
    </div>
  </div>`;
}

/* --------------------------------------------------------------------------
 * The boards
 * ------------------------------------------------------------------------ */

/** The first of the Playbooks pages boards (W-000021). A merge that adds boards before them changes only this. */
const PLAYBOOK_PAGES_FROM = 57;

/** The first of the Game Plans pages boards (W-000022). */
const GAME_PLAN_PAGES_FROM = 63;

/** The first light version of boards 32 to 45 (W-000027). Board 70 is board 32 in light, and so on to 83. */
const LIGHT_SCREENS_FROM = 70;

type Make = (n: string, slug: string, title: string, sub: string, p: ThemePalette, inner: string) => ArtboardSpec;

/**
 * Boards 32 to 45 on the light palette, in the same order: Present, Print &
 * export, the Share Link page and its states, sign-in and Account, and the
 * iPhone sheet at half height and More.
 */
function lightScreenBoards(L: ThemePalette, desktop: Make, ipadL: Make, phone: Make): ArtboardSpec[] {
  const n = (offset: number) => String(LIGHT_SCREENS_FROM + offset).padStart(2, "0");
  const P = POINTER;
  const T = TOUCH;
  const ipadP: Make = (num, slug, title, sub, p, inner) => board(num, slug, title, sub, p, 834, 1194, inner);
  return [
    desktop(n(0), "present-light", "Present (Light)", "Board 32 on the light palette: the field and one bar", L, present(L, "desktop")),
    ipadL(n(1), "ipad-present-light", "Present on iPad (Light)", "Board 33 on the light palette: the bar at 52 px", L, present(L, "ipadL")),
    phone(n(2), "phone-present-light", "Present on iPhone (Light)", "Board 34 on the light palette: the timeline over the variations and Back", L, present(L, "phone")),
    desktop(n(3), "print-export-light", "Print & export (Light)", "Board 35 on the light palette: Source and Format, the paper, Options", L, printExport(L, "desktop")),
    ipadP(n(4), "ipad-print-export-light", "Print & export on iPad (Light)", "Board 36 on the light palette: the panel over the paper", L, printExport(L, "ipadP")),
    phone(n(5), "phone-print-export-light", "Print & export on iPhone (Light)", "Board 37 on the light palette: the paper, then the three steps", L, printExport(L, "phone")),
    desktop(n(6), "shared-link-light", "The page a Share Link opens (Light)", "Board 38 on the light palette: the Play, its timeline and the attachments", L, present(L, "desktop", "share")),
    phone(n(7), "phone-shared-link-light", "A Share Link on iPhone (Light)", "Board 39 on the light palette", L, present(L, "phone", "share")),
    board(n(8), "shared-link-states-light", "Share Link states (Light)", "Board 40 on the light palette: opening, revoked, expired, not valid, a cut address, the Share panel", L, 1440, 960, shareStates(L, P)),
    desktop(n(9), "settings-account-light", "Sign-in: Settings, Account (Light)", "Board 41 on the light palette: an emailed code or a passkey", L, `${editor(L, "desktop", { field: { read: READ } })}${scrim(L, settingsModal(L, { active: "Account", title: "Account", sub: ACCOUNT_SUB, body: accountBody(L, P, "email"), account: "Local" }))}`),
    phone(n(10), "phone-sign-in-light", "Sign-in on iPhone (Light)", "Board 42 on the light palette: entering the six-digit code", L, phoneAccount(L, T)),
    board(n(11), "account-states-light", "Account states (Light)", "Board 43 on the light palette: signed out, code sent, signed in, signing out, not configured, offline", L, 1440, 820, accountStates(L, P)),
    phone(n(12), "phone-all-eleven-light", "iPhone, sheet at half height (Light)", "Board 44 on the light palette: All 11 and a row for every man", L, phoneEditor(L, "half")),
    phone(n(13), "phone-more-menu-light", "iPhone, More open (Light)", "Board 45 on the light palette: Share, Present, Print, Zoom, Account", L, phoneEditor(L, "more")),
  ];
}

export function buildAllArtboards(): readonly ArtboardSpec[] {
  const D = DARK;
  const L = LIGHT;
  const P = POINTER;
  const T = TOUCH;
  const desktop = (n: string, slug: string, title: string, sub: string, p: ThemePalette, inner: string) =>
    board(n, slug, title, sub, p, 1440, 960, inner);
  const ipadP = (n: string, slug: string, title: string, sub: string, p: ThemePalette, inner: string) =>
    board(n, slug, title, sub, p, 834, 1194, inner);
  const ipadL = (n: string, slug: string, title: string, sub: string, p: ThemePalette, inner: string) =>
    board(n, slug, title, sub, p, 1194, 834, inner);
  /* Every phone board keeps the status bar and the home indicator clear. */
  const phone = (n: string, slug: string, title: string, sub: string, p: ThemePalette, inner: string) =>
    board(n, slug, title, sub, p, 390, 844, phoneFrame(p, inner));

  return [
    board(
      "01",
      "tokens-and-controls",
      "Tokens and controls",
      "Both palettes, the four text sizes, three radii, and controls at 28 and 44 px",
      D,
      1440,
      820,
      `<div style="flex:1;${ROW}align-items:stretch;min-height:0;">${tokensColumn(D, "Dark")}<div style="width:1px;background:${D.borderStrong};"></div>${tokensColumn(L, "Light")}</div>`,
      "both",
    ),
    desktop("02", "editor-idle-dark", "Editor, nothing selected (Dark)", "Tab bar with Zoom, Share and the avatar; Play sidebar, tool rail, field, Assignments inspector", D, editor(D, "desktop", { hex: D.offense, field: { read: READ } })),
    desktop("03", "editor-player-selected-dark", "Editor, player Y selected (Dark)", "ID and Tag wells, icon strip, Draw rows with keys, quick routes, + rows", D, editor(D, "desktop", { sidebarSel: "Y", field: { sel: ["Y"], read: READ }, body: playerBody(D, P) })),
    desktop("04", "editor-route-selected-dark", "Editor, route selected (Dark)", "Break handles on the field, Depth and Delay wells, Speed, Read progression", D, editor(D, "desktop", { sidebarSel: "Y", field: { selRoute: "Y", read: READ }, body: routeBody(D, P) })),
    desktop("05", "editor-field-mode-light", "Editor, Field tab (Light)", "Light palette with the sidebar on Field: hashes, layers, density, and a way to Settings", L, editor(L, "desktop", { sidebar: "field", field: { sel: ["Y"], read: READ }, body: playerBody(L, P) })),
    desktop("06", "editor-rail-multiselect-dark", "Editor, rail only, two selected (Dark)", "Sidebar folded to the rail (⇧.), selection capsule, Arrange strip, combination actions", D, editor(D, "desktop", { sidebar: "none", field: { sel: ["Y", "Z"], marquee: true }, bottom: multiCapsule(D, P), body: multiBody(D, P) })),
    desktop("07", "playbooks-dark", "Playbooks (Dark)", "Library list, filter chips, nine Play cards, each with its own diagram", D, playbooks(D, "desktop")),
    desktop("08", "game-plans-dark", "Game plans (Dark)", "Plan list, call sections, prepared packet and print outputs", D, gamePlans(D, "desktop")),
    desktop("09", "settings-modal-dark", "Settings dialog (Dark)", "760 × 490 dialog over the dimmed editor, Appearance open, keyboard focus on the theme", D, `${editor(D, "desktop", { field: { read: READ } })}${scrim(D, settingsModal(D))}`),
    ipadP("10", "ipad-editor-dark", "iPad upright, player selected (Dark)", "The desktop tab bar at 52 px, 44 px rail, inspector slid over the field; Zoom and Share stay in the bar", D, editor(D, "ipadP", { field: { sel: ["Y"], read: READ }, body: playerBody(D, T) })),
    phone("11", "phone-editor-dark", "iPhone editor, sheet peeking (Dark)", "Menu, name, Undo, Redo and More; playback on the field; the sheet at its peek detent", D, phoneEditor(D, "peek")),
    phone("12", "phone-player-sheet-dark", "iPhone, player Y sheet (Dark)", "The sheet at its full detent: grabber, All 11 and Done, the inspector's rows at 44 px, a pager", D, phonePlayerSheet(D)),
    board("13", "header-four-widths", "Tab bar at four widths", "1440, 1194, 834 and 390 px: what the bar keeps and what folds", D, 1496, 480, headerWidths(D)),
    ipadL("14", "ipad-landscape-player-dark", "iPad sideways, player selected (Dark)", "Sidebar, rail and docked inspector together with 44 px rows", D, editor(D, "ipadL", { sidebarSel: "Y", field: { sel: ["Y"], read: READ }, body: playerBody(D, T) })),
    ipadP("15", "ipad-editor-idle-dark", "iPad upright, nothing selected (Dark)", "Inspector closed, so the field has the full width", D, editor(D, "ipadP", { inspector: "none", field: { read: READ } })),
    phone("16", "phone-drawer-dark", "iPhone, drawer open (Dark)", "Playbooks, Game Plans and the open Plays, then the Play sidebar", D, phoneEditor(D, "drawer")),
    phone("17", "phone-drawing-route-dark", "iPhone, drawing a route (Dark)", "Two breaks placed, the capsule with Free draw, Done and Cancel; the sheet collapsed to one row", D, phoneEditor(D, "drawing")),
    phone("18", "phone-playbooks-dark", "Playbooks on iPhone (Dark)", "The library button, search, filters in a row that scrolls, cards in one column", D, playbooks(D, "phone")),
    ipadP("19", "ipad-playbooks-dark", "Playbooks on iPad (Dark)", "Two columns of cards; the library list is a drawer", D, playbooks(D, "ipadP")),
    phone("20", "phone-game-day-reader-dark", "Game Day reader on iPhone (Dark)", "One call, large, with its note and next and previous", D, reader(D, "phone")),
    ipadL("21", "ipad-game-day-reader-dark", "Game Day reader on iPad (Dark)", "The call list beside the field", D, reader(D, "ipadL")),
    ipadP("22", "ipad-game-plans-dark", "Game plans on iPad (Dark)", "The plan list becomes a drawer; under 1024 px the packet folds into the page", D, gamePlans(D, "ipadP")),
    phone("23", "phone-settings-dark", "Settings on iPhone (Dark)", "The dialog as a full sheet: Appearance open, the other pages listed", D, settingsPhone(D)),
    desktop("24", "editor-drawing-route-dark", "Editor, drawing a route (Dark)", "Breaks placed on the field and the floating bar: Free draw, Done, Cancel", D, editor(D, "desktop", { sidebarSel: "Y", tool: "draw", chip: lineChip(D, P, "Drawing a route for Y"), field: { sel: ["Y"], drawing: DRAWING }, bottom: drawCapsule(D, P), body: playerBody(D, P) })),
    board("25", "menus-dark", "Menus (Dark)", "App menu, new Play, Zoom, account and the Share panel, each open", D, 1440, 820, menusSheet(D)),
    desktop("26", "command-palette-focus-dark", "Command palette over focus mode (Dark)", "⌘. turns on Focus mode; ⌘K searches Plays, formations and actions", D, paletteFocus(D)),
    desktop("27", "editor-defender-selected-dark", "Editor, defender selected (Dark)", "A defensive Play: zone drop, man coverage and blitz rows, quick drops", D, editor(D, "desktop", { play: COVER3_SKY, tab: "cover3", sidebarSel: "M", field: { sel: ["M"] }, chip: lineChip(D, P, "4-3 Over · Cover 3 Sky", "defense"), body: defenderBody(D, P), hex: D.defense })),
    board("28", "warnings-empty-states-dark", "Warnings and empty states (Dark)", "The line chip in red, a toast, a change from another device, an empty Playbook", D, 1440, 820, warningsSheet(D)),
    desktop("29", "playbooks-light", "Playbooks (Light)", "Cards, chips and the library list on the light palette", L, playbooks(L, "desktop")),
    phone("30", "phone-editor-light", "iPhone editor (Light)", "The phone editor on the light palette", L, phoneEditor(L, "peek")),
    ipadP("31", "ipad-editor-light", "iPad upright, player selected (Light)", "The iPad editor on the light palette", L, editor(L, "ipadP", { field: { sel: ["Y"], read: READ }, body: playerBody(L, T) })),
    desktop("32", "present-dark", "Present (Dark)", "The field alone, with one bar: variations, the timeline, speed and the way back", D, present(D, "desktop")),
    ipadL("33", "ipad-present-dark", "Present on iPad (Dark)", "The same bar at 52 px with 44 px targets", D, present(D, "ipadL")),
    phone("34", "phone-present-dark", "Present on iPhone (Dark)", "The bar splits in two: the timeline over the variations and Back", D, present(D, "phone")),
    desktop("35", "print-export-dark", "Print & export (Dark)", "Source and Format at the left, the paper where the field sits, Options and Print at the right", D, printExport(D, "desktop")),
    ipadP("36", "ipad-print-export-dark", "Print & export on iPad (Dark)", "Source and Format become pickers in the panel that slides over the paper", D, printExport(D, "ipadP")),
    phone("37", "phone-print-export-dark", "Print & export on iPhone (Dark)", "The paper, then the three steps as rows, with Print pinned to the bottom", D, printExport(D, "phone")),
    desktop("38", "shared-link-dark", "The page a Share Link opens (Dark)", "Present without the way back: the Play, its timeline and what the Coach attached", D, present(D, "desktop", "share")),
    phone("39", "phone-shared-link-dark", "A Share Link on iPhone (Dark)", "Where most links open: name, field, timeline, attachments", D, present(D, "phone", "share")),
    board("40", "shared-link-states-dark", "Share Link states (Dark)", "Opening, revoked, expired, not valid, a cut address, and the Share panel that makes the link", D, 1440, 960, shareStates(D, P)),
    desktop("41", "settings-account-dark", "Sign-in: Settings, Account (Dark)", "Signed out: an emailed code or a passkey, in the Settings dialog", D, `${editor(D, "desktop", { field: { read: READ } })}${scrim(D, settingsModal(D, { active: "Account", title: "Account", sub: ACCOUNT_SUB, body: accountBody(D, P, "email"), account: "Local" }))}`),
    phone("42", "phone-sign-in-dark", "Sign-in on iPhone (Dark)", "The Account page as a full sheet, entering the six-digit code", D, phoneAccount(D, T)),
    board("43", "account-states-dark", "Account states (Dark)", "Signed out, code sent, signed in, signing out, not configured, offline", D, 1440, 820, accountStates(D, P)),
    phone("44", "phone-all-eleven-dark", "iPhone, sheet at half height (Dark)", "The half detent: All 11, a row for every man, the field above it", D, phoneEditor(D, "half")),
    phone("45", "phone-more-menu-dark", "iPhone, More open (Dark)", "What the tab bar's right end holds on a phone: Share, Present, Print, Zoom, Account", D, phoneEditor(D, "more")),
    board("46", "save-sync-1440-dark", "Save and sync at 1440 (Dark)", "Saving, Saved, save failed, Synced, Sync failed and Offline in the tab bar, and the field's bottom edge while offline", D, 1496, 840, saveStates(D, 1440)),
    board("47", "save-sync-834-dark", "Save and sync at 834 (Dark)", "The iPad upright bar in each state: Saved is a check, the rest keep their words", D, 834, 1194, saveStates(D, 834)),
    board("48", "save-sync-390-dark", "Save and sync at 390 (Dark)", "The iPhone bar in each state, after the Play's name, and the bottom edge while offline", D, 390, 1220, saveStates(D, 390)),
    board("49", "conflict-inbox-dark", "Conflict Inbox (Dark)", "Both copies of a Play side by side in a dialog on a desktop and in a full sheet on an iPhone, each with the button that keeps it", D, 1914, 1070, conflictInbox(D)),
    desktop("50", "editor-route-motion-tab-dark", "Editor, route selected, Motion tab (Dark)", "The same man's motion beside his route: moving or set at the snap, its type, and the way to take it off", D, editor(D, "desktop", { sidebarSel: "Y", field: { selRoute: "Y", read: READ }, body: routeMotionBody(D, P) })),
    desktop("51", "editor-route-block-tab-dark", "Editor, route selected, Block tab (Dark)", "A block beside his route: draw one or pick a call, and the route stays", D, editor(D, "desktop", { sidebarSel: "Y", field: { selRoute: "Y", read: READ }, body: routeBlockBody(D, P) })),
    ...printFormatBoards(D),
    ...playbookPageBoards(PLAYBOOK_PAGES_FROM),
    ...gamePlanPageBoards(GAME_PLAN_PAGES_FROM),
    phone("69", "phone-share-sheet-dark", "iPhone, Share from More (Dark)", "Share in More opens the Share panel as a sheet: the Share Link, then Present, Print and the exports", D, phoneShareSheet(D)),
    ipadP("68", "ipad-sidebar-drawer-dark", "iPad upright, sidebar drawer open (Dark)", "The rail's first tile opens the sidebar as a drawer over the tab bar and the field; its close mark or the scrim puts it away", D, `${editor(D, "ipadP", { inspector: "none", field: { read: READ } })}${scrim(D, sidebar(D, T, { mode: "play", floating: true }), "left")}`),
    ...lightScreenBoards(L, desktop, ipadL, phone),
  ];
}

/**
 * The four print formats W-000025 adds to Print & export, numbered from one
 * constant so another story's boards can land before them by changing it.
 */
const PRINT_FORMATS_FROM = 52;

function printFormatBoards(D: ThemePalette): ArtboardSpec[] {
  const n = (offset: number) => String(PRINT_FORMATS_FROM + offset).padStart(2, "0");
  return [
    board(n(0), "print-call-sheet-dark", "Print & export, Coordinator call sheet (Dark)", "A Game plan's call sheet from its prepared copy: template, sections in print order, columns, density and sides", D, 1440, 960, printExport(D, "desktop", CALL_SHEET_LOOK)),
    board(n(1), "print-wristband-dark", "Print & export, Wristband (Dark)", "The insert's size and cell layout, and the calls on the band in order, each with a short name", D, 1440, 960, printExport(D, "desktop", WRISTBAND_LOOK)),
    board(n(2), "print-binder-dark", "Print & export, Binder playbook (Dark)", "The full playbook in install order: paper, the punch-side gutter, dividers, contents and page numbers", D, 1440, 960, printExport(D, "desktop", BINDER_LOOK)),
    board(n(3), "print-handout-dark", "Print & export, Handout (Dark)", "Plays to a sheet, paper and orientation, assignments and notes on each card", D, 1440, 960, printExport(D, "desktop", HANDOUT_LOOK)),
    board(n(4), "phone-print-handout-dark", "Print & export on iPhone, Handout (Dark)", "The same Options under the paper as rows of 44 px controls, with Print pinned to the bottom", D, 390, 844, phoneFrame(D, printExport(D, "phone", PHONE_HANDOUT_LOOK))),
  ];
}
