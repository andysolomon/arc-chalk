/**
 * The Game Plans screens boards 08, 21 and 22 leave out (W-000022): the
 * "+ Add calls" picker, a Call's menu for moving it, a Section's menu, a
 * plan with no Calls, and the Game Day reader on a desktop. The four page
 * boards share board 08's plan list, head and packet panel, so they read as
 * one page.
 */
import { CALLS, callHead, codeBox, readerBar, readerNote } from "./artboards";
import { DEV, READ, board, type ArtboardSpec } from "./board";
import { COUNTER, STICK, fieldSvg } from "./field";
import {
  ICONS,
  STYLE,
  addableRow,
  actionRow,
  button,
  esc,
  fieldStage,
  menuList,
  mono,
  pageTitle,
  pill,
  rowEdge,
  scrim,
  sectionTitle,
  segmented,
  svgIcon,
  tabBar,
  tile,
  tx,
  type MenuItem,
} from "./primitives";
import { DARK, RADIUS, SIZE, TEXT, type Dims, type ThemePalette } from "./tokens";

const { ROW, COL, CLIP } = STYLE;
const R = RADIUS;

/** Six dots: the grip a Call drags by. */
const GRIP = [4.5, 8, 11.5]
  .flatMap((y) => [6, 10].map((x) => `<circle cx="${x}" cy="${y}" r="1.1" fill="currentColor" stroke="none"/>`))
  .join("");

type Call = readonly [code: string, play: string, formation: string, note: string];

/** The row "+ New Section" adds a Section from, at the end of the plan on a desktop. */
export function newSectionRow(p: ThemePalette, d: Dims): string {
  return `<div style="height:${SIZE.row}px;padding:0 12px;border-radius:${R.panel}px;border:1px dashed ${p.borderStrong};${ROW}box-sizing:border-box;flex-shrink:0;${tx(d.body, p.inkSoft, 500)}">+ New Section</div>`;
}

/* --------------------------------------------------------------------------
 * The page: plan list, head, Sections and the packet panel
 * ------------------------------------------------------------------------ */

type PlanRow = readonly [name: string, sub: string, active: boolean];

const PLANS: readonly PlanRow[] = [
  ["Week 4 vs Central", "9 calls · Prepared", true],
  ["Week 3 vs Oakridge", "22 calls · Prepared", false],
  ["Week 2 vs Lincoln", "16 calls · Prepared", false],
  ["Two-Minute Package", "7 calls · Not prepared yet", false],
];

const PLAN_SUB = "Offense · 9 calls · Revision 3 prepared 2h ago";

function planList(p: ThemePalette, d: Dims, plans: readonly PlanRow[]): string {
  return `<div style="width:${d.sidebar}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};padding:12px 10px;${COL}gap:8px;box-sizing:border-box;">
    <div style="padding:0 8px 4px;${ROW}justify-content:space-between;">
      <span style="${tx(d.body, p.ink, 600)}">Game Plans</span>${svgIcon(ICONS.plus, p.muted, 14)}
    </div>
    ${plans
      .map(
        ([name, sub, active]) =>
          `<div style="padding:8px 10px;border-radius:${R.control}px;background:${active ? p.active : "transparent"};${rowEdge(p, active ? "active" : "none")}${COL}gap:2px;">
            <span style="${tx(d.body, active ? p.ink : p.inkSoft, active ? 600 : 400)}">${esc(name)}</span>
            <span style="${tx(d.small, p.muted)}">${esc(sub)}</span>
          </div>`,
      )
      .join("")}
  </div>`;
}

/** A print row the packet cannot offer yet: the plan is not prepared. */
function offRow(p: ThemePalette, d: Dims, label: string, hint: string): string {
  return `<div style="height:${d.ctl}px;padding:0 9px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:space-between;box-sizing:border-box;flex-shrink:0;">
    <span style="${tx(d.body, p.muted)}">${esc(label)}</span>${mono(hint, d.small, p.muted)}
  </div>`;
}

/** Board 08's packet panel, prepared or not, with the folds the app shows. */
function packetPanel(p: ThemePalette, d: Dims, prepared: boolean): string {
  const rows = prepared
    ? `${actionRow(p, d, "Call sheet (2-col)", "PDF")}${actionRow(p, d, "QB wristband", "3×5")}${actionRow(p, d, "Install handout", "Letter")}`
    : `${offRow(p, d, "Call sheet (2-col)", "PDF")}${offRow(p, d, "QB wristband", "3×5")}${offRow(p, d, "Install handout", "Letter")}`;
  return `<div style="width:${d.inspector}px;flex-shrink:0;background:${p.chrome};border-left:1px solid ${p.border};${COL}box-sizing:border-box;">
    <div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:8px;">
      <div style="${ROW}justify-content:space-between;">
        <span style="${tx(d.body, p.ink, 600)}">Prepared packet</span>
        ${prepared ? pill("Prepared", p.ready, p.readyTint) : pill("Not prepared", p.muted, p.well)}
      </div>
      <span style="${tx(d.small, p.muted)}">${
        prepared
          ? "Revision 3 is frozen for print and the Game Day reader."
          : "Not prepared yet. Prepare for game to freeze this plan for print and the Game Day reader."
      }</span>
    </div>
    <div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:${d.gap}px;">
      ${sectionTitle(p, d, "Print outputs")}
      ${rows}
      ${actionRow(p, d, "Open Game Day reader", "G", true)}
    </div>
    ${addableRow(p, d, "Opponent and game")}
    ${addableRow(p, d, "Revision history")}
  </div>`;
}

/** "Prepare for game" with no Calls to freeze. */
function prepareOff(p: ThemePalette, d: Dims): string {
  return `<div style="height:${d.ctl}px;padding:0 12px;border-radius:${R.control}px;background:${p.well};border:1px solid ${p.border};${ROW}justify-content:center;${tx(d.body, p.muted, 500)}white-space:nowrap;box-sizing:border-box;flex-shrink:0;">Prepare for game</div>`;
}

interface PageOpts {
  readonly plans?: readonly PlanRow[];
  readonly title?: string;
  readonly sub?: string;
  readonly prepared?: boolean;
  /** The Sections, or whatever fills the page under its head. */
  readonly body: string;
  /** Drawn over the whole board: a dialog in its scrim. */
  readonly over?: string;
}

function deskPage(p: ThemePalette, o: PageOpts): string {
  const d = DEV.desktop.d;
  const prepared = o.prepared ?? true;
  return `${tabBar(p, d, { nav: "gameplans" })}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
      ${planList(p, d, o.plans ?? PLANS)}
      <div style="flex:1;background:${p.desk};padding:22px 26px;${COL}gap:18px;min-width:0;position:relative;box-sizing:border-box;">
        <div style="${ROW}justify-content:space-between;flex-shrink:0;">
          ${pageTitle(p, o.title ?? "Week 4 vs Central", o.sub ?? PLAN_SUB)}
          <div style="${ROW}gap:8px;">${button(p, d, "+ Add calls")}${prepared ? button(p, d, "Prepare for game", "primary") : prepareOff(p, d)}</div>
        </div>
        ${o.body}
      </div>
      ${packetPanel(p, d, prepared)}
    </div>
    ${o.over ?? ""}`;
}

/** What hangs under a Call or a Section head: a menu, right-aligned to its "More" tile. */
function under(menu: string, top: number): string {
  return `<div style="position:absolute;top:${top}px;right:6px;z-index:10;">${menu}</div>`;
}

/** A Call on a desktop. Under the pointer it shows its grip in the gutter and its "More" tile pressed. */
function deskCall(p: ThemePalette, d: Dims, [code, play, form, note]: Call, menu = ""): string {
  const open = menu !== "";
  return `<div style="position:relative;height:${SIZE.touch}px;padding:0 12px;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${open ? p.borderStrong : p.border};${ROW}gap:12px;box-sizing:border-box;flex-shrink:0;">
    ${open ? `<div style="position:absolute;left:-22px;top:0;bottom:0;width:16px;${ROW}justify-content:center;">${svgIcon(GRIP, p.muted, 14)}</div>` : ""}
    ${codeBox(p, d, code)}
    <div style="${COL}flex:1;min-width:0;">
      <span style="${tx(d.title, p.ink, 500)}">${esc(play)}</span>
      <span style="${tx(d.small, p.muted)}">${esc(form)}</span>
    </div>
    <span style="${tx(d.body, p.inkSoft)}flex:1;">${esc(note)}</span>
    <span style="${tx(d.small, p.muted)}">Edit ›</span>
    ${tile(p, d, ICONS.more, open)}
    ${open ? under(menu, 40) : ""}
  </div>`;
}

function sectionHead(p: ThemePalette, d: Dims, name: string, count: number, menu = ""): string {
  const open = menu !== "";
  return `<div style="position:relative;${ROW}justify-content:space-between;flex-shrink:0;">
    <span style="${tx(d.title, p.ink, 600)}">${esc(name)}</span>
    <div style="${ROW}gap:6px;">
      <span style="${tx(d.small, p.muted)}">${count === 1 ? "1 call" : `${count} calls`}</span>
      ${tile(p, d, ICONS.more, open)}
    </div>
    ${open ? under(menu, 32) : ""}
  </div>`;
}

/** Board 08's Sections on a desktop, with a menu open where one is named. */
function deskSections(
  p: ThemePalette,
  d: Dims,
  menus: { readonly section?: readonly [number, string]; readonly call?: readonly [number, number, string] } = {},
): string {
  return CALLS.map(
    ([name, calls], s) => `<div style="${COL}gap:8px;flex-shrink:0;">
      ${sectionHead(p, d, name, calls.length, menus.section?.[0] === s ? menus.section[1] : "")}
      ${calls.map((call, c) => deskCall(p, d, call, menus.call?.[0] === s && menus.call[1] === c ? menus.call[2] : "")).join("")}
    </div>`,
  ).join("");
}

/* --------------------------------------------------------------------------
 * "+ Add calls"
 * ------------------------------------------------------------------------ */

/** Plays in the book, the plan's side first: name, what is said under it, picked. */
const PICKS: readonly (readonly [string, string, boolean])[] = [
  ["Counter GT", "Offense · In the plan as 103", false],
  ["Dagger Seam", "Offense · In the plan as 302", false],
  ["Flood Boot", "Offense · In the plan as 303", false],
  ["Mesh Rail", "Offense · In the plan as 301", true],
  ["Smash Seam", "Offense", true],
  ["Snag Spot", "Offense", false],
  ["Y Cross", "Offense", true],
  ["4-3 Cover 3 Sky", "Defense", false],
];

function pickBox(p: ThemePalette, on: boolean): string {
  return on
    ? `<div style="width:16px;height:16px;border-radius:${R.control}px;background:${p.accent};${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.check, p.onAccent, 10, 2)}</div>`
    : `<div style="width:16px;height:16px;border-radius:${R.control}px;border:1px solid ${p.edge};box-sizing:border-box;flex-shrink:0;"></div>`;
}

function picker(p: ThemePalette): string {
  const d = DEV.desktop.d;
  const rows = PICKS.map(
    ([name, sub, on], i) =>
      `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;background:${i === 4 ? p.well : "transparent"};${ROW}gap:8px;box-sizing:border-box;flex-shrink:0;">
        ${pickBox(p, on)}
        <span style="flex:1;min-width:0;${tx(d.body, on || i === 4 ? p.ink : p.inkSoft)}${CLIP}">${esc(name)}</span>
        <span style="${tx(d.small, p.muted)}white-space:nowrap;">${esc(sub)}</span>
      </div>`,
  ).join("");
  const dialog = `<div style="width:440px;padding:16px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${COL}gap:12px;box-sizing:border-box;">
    <span style="${tx(TEXT.lg, p.ink, 600)}">Add calls to Week 4 vs Central</span>
    ${segmented(p, d, ["This Playbook", "All Playbooks"], 0)}
    <div style="height:${d.ctl}px;padding:0 9px;border-radius:${R.control}px;background:${p.well};border:1px solid ${p.borderStrong};${ROW}gap:8px;box-sizing:border-box;">
      ${svgIcon(ICONS.search, p.muted, 13)}<span style="${tx(d.body, p.muted)}">Search plays and tags</span>
    </div>
    <div style="${COL}gap:2px;">${rows}</div>
    <div style="${ROW}">
      <div style="height:${d.ctl}px;padding:0 10px;border-radius:${R.control}px;background:${p.chrome};border:1px solid ${p.border};${ROW}gap:4px;box-sizing:border-box;${tx(d.body, p.inkSoft)}white-space:nowrap;">Section: 3rd &amp; Medium (4–7)${svgIcon(ICONS.chevronDown, p.muted, 11)}</div>
    </div>
    <div style="${ROW}gap:8px;">
      <span style="flex:1;${tx(d.small, p.muted)}">2 new calls · 1 already in the plan, placed in 3rd &amp; Medium (4–7)</span>
      ${button(p, d, "Cancel")}
      ${button(p, d, "Add 3 to plan", "primary")}
    </div>
  </div>`;
  return deskPage(p, {
    body: deskSections(p, d),
    over: scrim(p, `<div style="margin-top:115px;">${dialog}</div>`, "top"),
  });
}

/* --------------------------------------------------------------------------
 * Moving a Call, and editing a Section
 * ------------------------------------------------------------------------ */

const CALL_MENU: readonly MenuItem[] = [
  { label: "Move up", key: "⌥↑" },
  { label: "Move down", key: "⌥↓" },
  { sep: true },
  { head: "Move to" },
  { label: "3rd & Medium (4–7)" },
  { label: "Red zone (inside the 10)" },
  { sep: true },
  { label: "Take out of this Section" },
  { label: "Remove from plan", tone: "danger" },
];

function reorder(p: ThemePalette): string {
  const d = DEV.desktop.d;
  return deskPage(p, { body: `${deskSections(p, d, { call: [0, 2, menuList(p, d, CALL_MENU, 220)] })}${newSectionRow(p, d)}` });
}

const SECTION_MENU: readonly MenuItem[] = [
  { label: "Rename" },
  { label: "Move up" },
  { label: "Move down" },
  { label: "Sort by call number" },
  { sep: true },
  { label: "Remove Section", tone: "danger" },
];

function sections(p: ThemePalette): string {
  const d = DEV.desktop.d;
  return deskPage(p, { body: `${deskSections(p, d, { section: [1, menuList(p, d, SECTION_MENU, 200)] })}${newSectionRow(p, d)}` });
}

/* --------------------------------------------------------------------------
 * A plan with no Calls
 * ------------------------------------------------------------------------ */

const EMPTY_SECTIONS = ["Openers", "1st & 10", "3rd down", "Red zone", "Two minute"];

function emptyPlan(p: ThemePalette): string {
  const d = DEV.desktop.d;
  const plans: readonly PlanRow[] = [["Week 5 vs Lincoln", "0 calls · Not prepared yet", true], ...PLANS.map(([name, sub]) => [name, sub, false] as const)];
  const empty = `<div style="padding:18px 0;${COL}gap:8px;flex-shrink:0;">
    <span style="${tx(TEXT.lg, p.ink, 600)}">No calls yet</span>
    <span style="${tx(TEXT.sm, p.muted)}">Add calls from your Playbooks, then give each one its number.</span>
  </div>`;
  const body = EMPTY_SECTIONS.map(
    (name) => `<div style="${COL}gap:8px;flex-shrink:0;">
      ${sectionHead(p, d, name, 0)}
      <div style="height:${SIZE.row}px;padding:0 12px;border-radius:${R.panel}px;border:1px dashed ${p.border};${ROW}box-sizing:border-box;${tx(d.small, p.muted)}">No calls in this Section yet.</div>
    </div>`,
  ).join("");
  return deskPage(p, {
    plans,
    title: "Week 5 vs Lincoln",
    sub: "Offense · vs Lincoln · 0 calls · Not prepared yet",
    prepared: false,
    body: `${empty}${body}${newSectionRow(p, d)}`,
  });
}

/* --------------------------------------------------------------------------
 * The Game Day reader on a desktop
 * ------------------------------------------------------------------------ */

/** The panel beside the field on a desktop: the next Call, drawn, and the two after it. */
function upNext(p: ThemePalette, d: Dims): string {
  const after = (code: string, name: string) =>
    `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;${ROW}gap:10px;box-sizing:border-box;flex-shrink:0;">
      ${mono(code, d.small, p.muted)}<span style="${tx(d.body, p.inkSoft)}${CLIP}">${esc(name)}</span>
    </div>`;
  return `<div style="width:${d.inspector}px;flex-shrink:0;background:${p.chrome};border-left:1px solid ${p.border};${COL}box-sizing:border-box;">
    <div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:10px;">
      ${sectionTitle(p, d, "Up next", "Call 3 of 9")}
      <div style="${ROW}gap:10px;">
        ${codeBox(p, d, "103")}
        <div style="${COL}min-width:0;">
          <span style="${tx(d.title, p.ink, 600)}${CLIP}">Counter GT</span>
          <span style="${tx(d.small, p.muted)}">Trips Wing Rt</span>
        </div>
      </div>
      <div style="height:148px;border-radius:${R.panel}px;background:${p.field};border:1px solid ${p.border};padding:6px;box-sizing:border-box;">
        ${fieldSvg(p, COUNTER, { w: d.inspector - 2 * d.pad - 14, h: 134, thumb: true })}
      </div>
      <div style="padding:8px 10px;border-radius:${R.panel}px;background:${p.well};${ROW}gap:10px;">
        <span style="${tx(d.small, p.muted, 500)}">Note</span>
        <span style="${tx(d.body, p.ink)}">Pull BSG and BST</span>
      </div>
    </div>
    <div style="padding:${d.pad}px;${COL}gap:2px;">
      <span style="padding:0 8px 4px;${tx(d.small, p.muted, 500)}">After that</span>
      ${after("301", "Mesh Rail")}
      ${after("302", "Dagger Seam")}
    </div>
  </div>`;
}

function deskReader(p: ThemePalette): string {
  const { w, h, d } = DEV.desktop;
  const listW = d.sidebar;
  const callRow = (code: string, name: string, active: boolean) =>
    `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;background:${active ? p.active : "transparent"};${rowEdge(p, active ? "active" : "none")}${ROW}gap:10px;box-sizing:border-box;flex-shrink:0;">
      ${mono(code, d.small, active ? p.accentText : p.muted)}
      <span style="${tx(d.body, active ? p.ink : p.inkSoft, active ? 600 : 400)}${CLIP}">${esc(name)}</span>
    </div>`;
  const stageH = h - d.bar - 64 - 64;
  return `${readerBar(p, d)}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
      <div style="width:${listW}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};padding:12px 8px;${COL}gap:2px;box-sizing:border-box;">
        ${CALLS.map(
          ([name, calls]) =>
            `<div style="height:24px;padding:0 8px;${ROW}justify-content:space-between;flex-shrink:0;"><span style="${tx(d.small, p.muted, 500)}">${esc(name)}</span><span style="${tx(d.small, p.muted)}">${calls.length}</span></div>
             ${calls.map(([code, play]) => callRow(code, play, code === "102")).join("")}
             <div style="height:8px;flex-shrink:0;"></div>`,
        ).join("")}
      </div>
      <div style="flex:1;min-width:0;${COL}background:${p.desk};">
        <div style="height:64px;padding:0 18px;${ROW}gap:12px;box-sizing:border-box;flex-shrink:0;">
          ${callHead(p, d)}
          ${button(p, d, "‹ 101")}
          ${button(p, d, "103 Counter GT ›", "primary")}
        </div>
        ${fieldStage(p, d, STICK, { w: w - listW - d.inspector, h: stageH, bottom: "", field: { read: READ } })}
        <div style="height:64px;padding:0 18px;box-sizing:border-box;flex-shrink:0;${COL}justify-content:center;">${readerNote(p, d)}</div>
      </div>
      ${upNext(p, d)}
    </div>`;
}

/* --------------------------------------------------------------------------
 * The boards, numbered from `first` so a merge renumbers them in one place
 * ------------------------------------------------------------------------ */

export function gamePlanPageBoards(first: number): readonly ArtboardSpec[] {
  const D = DARK;
  const n = (i: number) => String(first + i).padStart(2, "0");
  const desktop = (i: number, slug: string, title: string, sub: string, inner: string) =>
    board(n(i), slug, title, sub, D, DEV.desktop.w, DEV.desktop.h, inner);
  return [
    desktop(0, "game-plans-add-calls-dark", "Game plans, Add calls (Dark)", "The picker over the plan: this book or all of them, search, the Plays already called, the Section they go to and what Add will do", picker(D)),
    desktop(1, "game-plans-move-call-dark", "Game plans, moving a Call (Dark)", "A Call's grip in the gutter and its menu: up, down, to another Section, out of this Section or out of the plan", reorder(D)),
    desktop(2, "game-plans-sections-dark", "Game plans, editing a Section (Dark)", "A Section's menu: rename, move, sort by call number or remove it, and + New Section at the end", sections(D)),
    desktop(3, "game-plans-empty-dark", "Game plans, a plan with no Calls (Dark)", "A new plan: its five Sections waiting, Prepare for game off, and the packet not prepared", emptyPlan(D)),
    desktop(4, "game-day-reader-desktop-dark", "Game Day reader on a desktop (Dark)", "The Calls, the field, and what comes next with its diagram and note", deskReader(D)),
  ];
}
