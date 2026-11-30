/**
 * The Playbooks screens boards 07, 18 and 19 leave out (W-000021): the
 * Concepts and Formations pages, the list, several Plays selected, and the
 * first load before the shelf is read. They share board 07's library list
 * and page head, so the five read as one page.
 */
import { FILTERS, UPDATED, filterChip, playCard, searchBox } from "./artboards";
import { DEV, board, phoneFrame, type ArtboardSpec } from "./board";
import { LIBRARY, fieldSvg, type Man, type Play } from "./field";
import {
  ICONS,
  STYLE,
  button,
  capsule,
  capsuleChip,
  divider,
  esc,
  menuList,
  pageTitle,
  pill,
  rowEdge,
  segmented,
  svgIcon,
  tabBar,
  tile,
  tx,
} from "./primitives";
import { DARK, RADIUS, TEXT, type Dims, type ThemePalette } from "./tokens";

const { ROW, COL, CLIP } = STYLE;
const R = RADIUS;

type Library = "All Plays" | "Concepts" | "Formations";

const BOOKS: readonly (readonly [string, string])[] = [
  ["Varsity Offense", "31"],
  ["4-3 Base Defense", "12"],
  ["Special Teams", "5"],
];

const bookOf = (play: Play) => (play.unit === "defense" ? "4-3 Base Defense" : "Varsity Offense");

/** A bar where a word will be, before the shelf is read. */
function bone(p: ThemePalette, width: number | string, height = 10, radius: number = R.control): string {
  return `<div style="width:${typeof width === "number" ? `${width}px` : width};height:${height}px;border-radius:${radius}px;background:${p.well};flex-shrink:0;"></div>`;
}

/** Board 07's library list, with the row the page is on. */
function librarySidebar(p: ThemePalette, d: Dims, active: Library | "none", loading = false): string {
  const row = (label: string, count: string, on = false) =>
    `<div style="height:${d.ctl}px;padding:0 10px;border-radius:${R.control}px;background:${on ? p.active : "transparent"};${rowEdge(p, on ? "active" : "none")}box-sizing:border-box;${tx(d.body, on ? p.ink : p.inkSoft, on ? 500 : 400)}${ROW}justify-content:space-between;flex-shrink:0;">
      <span>${esc(label)}</span>${loading ? bone(p, 16, 8) : `<span style="${tx(d.small, p.muted)}">${esc(count)}</span>`}
    </div>`;
  const boneRow = (width: number) =>
    `<div style="height:${d.ctl}px;padding:0 10px;${ROW}justify-content:space-between;flex-shrink:0;box-sizing:border-box;">${bone(p, width)}${bone(p, 16, 8)}</div>`;
  return `<div style="width:${d.sidebar}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};padding:12px 10px;${COL}gap:14px;box-sizing:border-box;">
    <div style="${COL}gap:2px;">
      <span style="padding:0 8px 4px;${tx(d.small, p.muted, 500)}">Library</span>
      ${row("All Plays", "48", active === "All Plays")}
      ${row("Concepts", "14", active === "Concepts")}
      ${row("Formations", "19", active === "Formations")}
    </div>
    ${divider(p, "0 4px")}
    <div style="${COL}gap:2px;">
      <span style="padding:0 8px 4px;${tx(d.small, p.muted, 500)}">Playbooks</span>
      ${loading ? [120, 104, 88].map(boneRow).join("") : BOOKS.map(([name, count]) => row(name, count)).join("")}
    </div>
  </div>`;
}

/** The desktop page: tab bar, library list, and the page beside it. */
function desktopPage(p: ThemePalette, active: Library | "none", main: string, loading = false): string {
  const d = DEV.desktop.d;
  return `${tabBar(p, d, { nav: "playbooks" })}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
      ${librarySidebar(p, d, active, loading)}
      <div style="flex:1;background:${p.desk};padding:22px 26px;${COL}gap:16px;min-width:0;overflow:hidden;position:relative;box-sizing:border-box;">${main}</div>
    </div>`;
}

function head(p: ThemePalette, d: Dims, title: string, sub: string): string {
  return `<div style="${ROW}justify-content:space-between;gap:12px;flex-shrink:0;">
    ${pageTitle(p, title, sub)}
    <div style="${ROW}gap:8px;">${button(p, d, "Print playbook")}${button(p, d, "+ New play", "primary")}</div>
  </div>`;
}

/** Width of one card when `cols` share the desktop page. */
const cardWidth = (cols: number, gap = 14) => (DEV.desktop.w - DEV.desktop.d.sidebar - 52 - gap * (cols - 1)) / cols;

/* --------------------------------------------------------------------------
 * Concepts
 * ------------------------------------------------------------------------ */

/** Each Concept drawn with the Play it is named for, then how many Plays it holds and where. */
const CONCEPTS: readonly (readonly [string, number])[] = [
  ["Stick", 5],
  ["Mesh", 4],
  ["Inside Zone", 6],
  ["Cover 3", 4],
  ["Flood", 3],
  ["Fire Zone", 2],
  ["Counter", 2],
  ["Dagger", 3],
  ["Four Verticals", 2],
];

function conceptCard(p: ThemePalette, d: Dims, play: Play, name: string, count: number, cardW: number, thumbH: number): string {
  const defense = play.unit === "defense";
  return `<div style="width:${cardW}px;flex-shrink:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};overflow:hidden;${COL}box-sizing:border-box;">
    <div style="height:${thumbH + 16}px;background:${p.field};border-bottom:1px solid ${p.border};padding:8px;box-sizing:border-box;">
      ${fieldSvg(p, play, { w: cardW - 18, h: thumbH, thumb: true })}
    </div>
    <div style="padding:10px 12px;${COL}gap:4px;">
      <div style="${ROW}justify-content:space-between;gap:6px;">
        <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(name)}</span>
        ${pill(defense ? "Defense" : "Offense", defense ? p.defense : p.offense, defense ? p.defenseTint : p.offenseTint)}
      </div>
      <div style="${ROW}justify-content:space-between;gap:8px;${tx(d.small, p.muted)}">
        <span>${count} plays</span><span style="${CLIP}">${esc(bookOf(play))}</span>
      </div>
    </div>
  </div>`;
}

function concepts(p: ThemePalette): string {
  const d = DEV.desktop.d;
  const cardW = cardWidth(3);
  const rows = [0, 3, 6]
    .map(
      (start) =>
        `<div style="${ROW}align-items:stretch;gap:14px;flex-shrink:0;">${CONCEPTS.slice(start, start + 3)
          .map(([name, count], i) => conceptCard(p, d, LIBRARY[start + i], name, count, cardW, 156))
          .join("")}</div>`,
    )
    .join("");
  return desktopPage(
    p,
    "Concepts",
    `${head(p, d, "Concepts", "14 concepts across 3 Playbooks")}
     <div style="${ROW}gap:8px;flex-shrink:0;">
       ${searchBox(p, d, "width:280px;", "Search concepts…")}
       ${filterChip(p, d, "Unit: All")}
       ${filterChip(p, d, "Sort: Recent")}
     </div>
     ${rows}`,
  );
}

/* --------------------------------------------------------------------------
 * Formations
 * ------------------------------------------------------------------------ */

const mirror = (men: readonly Man[]): readonly Man[] => men.map((man) => ({ ...man, x: 560 - man.x }));

/** A set alone: its men and no lines. */
function setOf(from: Play, flip: boolean): Play {
  return { ...from, men: flip ? mirror(from.men) : from.men, paths: [], zones: [], opp: [], oppZones: [] };
}

const [STICK, MESH, INSIDE_ZONE, , FLOOD, , COUNTER, DAGGER, VERTS] = LIBRARY;

/** Most used first, as the page sorts them. */
const SETS: readonly (readonly [string, string, Play, number])[] = [
  ["Gun Doubles Right", "11", setOf(STICK, false), 9],
  ["Gun Trips Right", "11", setOf(COUNTER, false), 6],
  ["Gun Bunch Right", "11", setOf(MESH, false), 5],
  ["Gun Doubles Left", "11", setOf(STICK, true), 4],
  ["I-Form Right", "21", setOf(FLOOD, false), 4],
  ["Gun Ace Left", "12", setOf(INSIDE_ZONE, false), 3],
  ["Gun Ace Right", "12", setOf(INSIDE_ZONE, true), 3],
  ["Gun Trips Left", "11", setOf(COUNTER, true), 2],
  ["I-Form Left", "21", setOf(FLOOD, true), 2],
  ["Gun Spread Left", "10", setOf(DAGGER, false), 2],
  ["Gun Bunch Left", "11", setOf(MESH, true), 1],
  ["Gun Spread Right", "10", setOf(DAGGER, true), 1],
  ["Empty Right", "11", setOf(VERTS, false), 1],
  ["Empty Left", "11", setOf(VERTS, true), 0],
  ["Pistol Trips Right", "11", setOf(COUNTER, false), 0],
  ["Pistol Trips Left", "11", setOf(COUNTER, true), 0],
];

/**
 * A set as the app's formation thumbnail draws it: the men in a 140 by 48
 * frame cut to the set's shape, on the line of scrimmage.
 */
function setSvg(p: ThemePalette, men: readonly Man[]): string {
  const xs = men.map(({ x }) => x);
  const ys = men.map(({ y }) => y);
  const spanX = Math.max(420, Math.max(...xs) - Math.min(...xs) + 80);
  const scale = 132 / spanX;
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  const top = 24 - ((Math.max(...ys) - Math.min(...ys)) * scale) / 2;
  const at = (x: number, y: number) => [70 + (x - middle) * scale, top + (y - Math.min(...ys)) * scale].map((v) => Math.round(v * 10) / 10);
  const [, los] = at(0, 260);
  const dots = men
    .map((man) => {
      const [cx, cy] = at(man.x, man.y);
      return `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${man.sq ? p.inkSoft : p.field}" stroke="${p.inkSoft}" stroke-width="1"/>`;
    })
    .join("");
  return `<svg width="100%" height="100%" viewBox="0 0 140 48" preserveAspectRatio="xMidYMid meet" style="display:block;">
    <line x1="4" x2="136" y1="${los}" y2="${los}" stroke="${p.accentText}" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="3 2"/>${dots}
  </svg>`;
}

function formationCard(p: ThemePalette, d: Dims, name: string, personnel: string, set: Play, count: number, cardW: number, thumbH: number): string {
  return `<div style="width:${cardW}px;flex-shrink:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};overflow:hidden;${COL}box-sizing:border-box;">
    <div style="height:${thumbH + 16}px;background:${p.field};border-bottom:1px solid ${p.border};padding:8px;box-sizing:border-box;">
      ${setSvg(p, set.men)}
    </div>
    <div style="padding:10px 12px;${COL}gap:4px;">
      <div style="${ROW}justify-content:space-between;gap:6px;">
        <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(name)}</span>
        ${pill(name.split(" ")[0], p.offense, p.offenseTint)}
      </div>
      <div style="${ROW}justify-content:space-between;gap:8px;${tx(d.small, p.muted)}">
        <span>${esc(personnel)} personnel</span><span>${count === 1 ? "1 play" : `${count} plays`}</span>
      </div>
    </div>
  </div>`;
}

function formations(p: ThemePalette): string {
  const d = DEV.desktop.d;
  const cardW = cardWidth(4);
  const rows = [0, 4, 8, 12]
    .map(
      (start) =>
        `<div style="${ROW}align-items:stretch;gap:14px;flex-shrink:0;">${SETS.slice(start, start + 4)
          .map(([name, personnel, set, count]) => formationCard(p, d, name, personnel, set, count, cardW, 96))
          .join("")}</div>`,
    )
    .join("");
  return desktopPage(
    p,
    "Formations",
    `${head(p, d, "Formations", "19 formations, 3 you saved")}
     <div style="${ROW}gap:8px;flex-shrink:0;">
       ${searchBox(p, d, "width:280px;", "Search formations…")}
       ${filterChip(p, d, "Formation: Any")}
       ${filterChip(p, d, "Sort: Most used")}
     </div>
     ${rows}`,
  );
}

/* --------------------------------------------------------------------------
 * The list
 * ------------------------------------------------------------------------ */

function listRow(p: ThemePalette, d: Dims, play: Play, updated: string): string {
  const defense = play.unit === "defense";
  return `<div style="height:72px;flex-shrink:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};overflow:hidden;${ROW}align-items:stretch;box-sizing:border-box;">
    <div style="width:120px;flex-shrink:0;background:${p.field};border-right:1px solid ${p.border};padding:6px;box-sizing:border-box;">
      ${fieldSvg(p, play, { w: 106, h: 58, thumb: true })}
    </div>
    <div style="flex:1;min-width:0;padding:0 12px;${ROW}gap:16px;">
      <div style="flex:1;min-width:0;${COL}gap:4px;">
        <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(play.name)}</span>
        <span style="${tx(d.small, p.muted)}${CLIP}">${esc(play.formation)}</span>
      </div>
      <div style="width:120px;flex-shrink:0;${ROW}">${pill(play.type, defense ? p.defense : p.offense, defense ? p.defenseTint : p.offenseTint)}</div>
      <span style="width:160px;flex-shrink:0;${tx(d.body, p.inkSoft)}${CLIP}">${esc(bookOf(play))}</span>
      <span style="width:96px;flex-shrink:0;text-align:right;${tx(d.small, p.muted)}">${esc(updated)}</span>
      <div style="width:${d.ctl}px;height:${d.ctl}px;flex-shrink:0;border-radius:${R.control}px;border:1px solid ${p.borderStrong};${ROW}justify-content:center;box-sizing:border-box;">${svgIcon(ICONS.more, p.inkSoft, 14)}</div>
    </div>
  </div>`;
}

function playTools(p: ThemePalette, d: Dims, layout: 0 | 1): string {
  return `<div style="${ROW}gap:8px;flex-shrink:0;">
    ${searchBox(p, d, "width:280px;")}
    ${FILTERS.map((f) => filterChip(p, d, f)).join("")}
    <div style="margin-left:auto;width:96px;${COL}">${segmented(p, d, ["Grid", "List"], layout)}</div>
  </div>`;
}

function list(p: ThemePalette): string {
  const d = DEV.desktop.d;
  return desktopPage(
    p,
    "All Plays",
    `${head(p, d, "All Plays", "48 plays across 3 Playbooks")}
     ${playTools(p, d, 1)}
     <div style="${COL}gap:8px;">${LIBRARY.map((play, i) => listRow(p, d, play, UPDATED[i])).join("")}</div>`,
  );
}

/* --------------------------------------------------------------------------
 * Several Plays selected
 * ------------------------------------------------------------------------ */

/** The mark at a card's corner: an empty ring, or the blue check once picked. */
function checkMark(p: ThemePalette, on: boolean, size: number): string {
  return on
    ? `<div style="width:${size}px;height:${size}px;border-radius:${R.pill}px;background:${p.accent};${ROW}justify-content:center;box-sizing:border-box;">${svgIcon(ICONS.check, p.onAccent, size - 8, 2)}</div>`
    : `<div style="width:${size}px;height:${size}px;border-radius:${R.pill}px;background:${p.chrome};border:1.5px solid ${p.edge};box-sizing:border-box;"></div>`;
}

/** A card while the Coach picks Plays: the ring at its corner, and a blue edge once picked. */
function pickCard(p: ThemePalette, d: Dims, play: Play, updated: string, cardW: number, thumbH: number, on: boolean): string {
  const mark = d.touch ? 24 : 20;
  return `<div style="position:relative;flex-shrink:0;${COL}">
    ${playCard(p, d, play, updated, cardW, thumbH)}
    ${on ? `<div style="position:absolute;inset:0;border-radius:${R.panel}px;${rowEdge(p, "selected")}box-sizing:border-box;"></div>` : ""}
    <div style="position:absolute;top:8px;left:8px;">${checkMark(p, on, mark)}</div>
  </div>`;
}

function pickCapsule(p: ThemePalette, d: Dims, count: number): string {
  return capsule(
    p,
    d,
    `${capsuleChip(p, d, `${count} selected`, "accent")}
     ${capsuleChip(p, d, "Move to ▾")}
     ${capsuleChip(p, d, d.touch ? "Cancel" : "Cancel esc")}`,
  );
}

const PICKED = new Set([1, 2, 4]);

function picking(p: ThemePalette): string {
  const d = DEV.desktop.d;
  const cardW = cardWidth(3);
  const rows = [0, 3, 6]
    .map(
      (start) =>
        `<div style="${ROW}align-items:stretch;gap:14px;flex-shrink:0;">${LIBRARY.slice(start, start + 3)
          .map((play, i) => pickCard(p, d, play, UPDATED[start + i], cardW, 156, PICKED.has(start + i)))
          .join("")}</div>`,
    )
    .join("");
  const menu = menuList(
    p,
    d,
    [{ head: "Move to" }, ...BOOKS.map(([label, key]) => ({ label, key }))],
    220,
  );
  return desktopPage(
    p,
    "All Plays",
    `${head(p, d, "All Plays", "48 plays across 3 Playbooks")}
     ${playTools(p, d, 0)}
     ${rows}
     <div style="position:absolute;left:0;right:0;bottom:22px;${COL}align-items:center;gap:6px;">
       <div style="${COL}align-items:center;transform:translateX(-4px);">${menu}</div>
       ${pickCapsule(p, d, 3)}
     </div>`,
  );
}

function phonePicking(p: ThemePalette): string {
  const { w, d } = DEV.phone;
  return `${tabBar(p, d, { layout: "phone", nav: "playbooks", title: "All Plays", titleUnit: "none" })}
    <div style="flex:1;background:${p.desk};padding:12px;${COL}gap:10px;min-height:0;overflow:hidden;position:relative;box-sizing:border-box;">
      <div style="${ROW}gap:8px;flex-shrink:0;">
        ${tile(p, d, ICONS.sidebar)}
        ${searchBox(p, d, "flex:1;")}
        ${button(p, d, "+ New", "primary")}
      </div>
      <div style="${ROW}gap:8px;overflow:hidden;flex-shrink:0;">${FILTERS.map((f) => filterChip(p, d, f)).join("")}</div>
      ${LIBRARY.slice(0, 3)
        .map((play, i) => pickCard(p, d, play, UPDATED[i], w - 24, 150, i < 2))
        .join("")}
      <div style="position:absolute;left:0;right:0;bottom:12px;${ROW}justify-content:center;">${pickCapsule(p, d, 2)}</div>
    </div>`;
}

/* --------------------------------------------------------------------------
 * The first load
 * ------------------------------------------------------------------------ */

function boneCard(p: ThemePalette, cardW: number, thumbH: number): string {
  return `<div style="width:${cardW}px;flex-shrink:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};overflow:hidden;${COL}box-sizing:border-box;">
    <div style="height:${thumbH + 16}px;background:${p.field};border-bottom:1px solid ${p.border};box-sizing:border-box;"></div>
    <div style="height:62px;padding:0 12px;${COL}justify-content:center;gap:10px;box-sizing:border-box;">
      <div style="${ROW}justify-content:space-between;">${bone(p, 140)}${bone(p, 56, 16, R.pill)}</div>
      <div style="${ROW}justify-content:space-between;">${bone(p, 96, 8)}${bone(p, 48, 8)}</div>
    </div>
  </div>`;
}

function loading(p: ThemePalette): string {
  const d = DEV.desktop.d;
  const cardW = cardWidth(3);
  const rows = [0, 1, 2]
    .map(() => `<div style="${ROW}align-items:stretch;gap:14px;flex-shrink:0;">${[0, 1, 2].map(() => boneCard(p, cardW, 156)).join("")}</div>`)
    .join("");
  return desktopPage(
    p,
    "All Plays",
    `<div style="${ROW}justify-content:space-between;gap:12px;flex-shrink:0;">
       <div style="${COL}gap:6px;min-width:0;">
         <span style="${tx(TEXT.lg, p.ink, 600)}">All Plays</span>
         ${bone(p, 180)}
       </div>
       <div style="${ROW}gap:8px;">${button(p, d, "Print playbook")}${button(p, d, "+ New play", "primary")}</div>
     </div>
     ${playTools(p, d, 0)}
     ${rows}`,
    true,
  );
}

/* --------------------------------------------------------------------------
 * The boards, numbered from `first` so a merge renumbers them in one place
 * ------------------------------------------------------------------------ */

export function playbookPageBoards(first: number): readonly ArtboardSpec[] {
  const D = DARK;
  const n = (i: number) => String(first + i).padStart(2, "0");
  const desktop = (i: number, slug: string, title: string, sub: string, inner: string) =>
    board(n(i), slug, title, sub, D, DEV.desktop.w, DEV.desktop.h, inner);
  return [
    desktop(0, "playbooks-concepts-dark", "Playbooks, Concepts (Dark)", "Each Concept drawn with the Play it is named for, how many Plays it holds and in which Playbook", concepts(D)),
    desktop(1, "playbooks-formations-dark", "Playbooks, Formations (Dark)", "Each set as its men stand, its personnel and how many Plays use it, most used first", formations(D)),
    desktop(2, "playbooks-list-dark", "Playbooks, list (Dark)", "One row a Play: its diagram, name and set, Type, Playbook and when it changed", list(D)),
    desktop(3, "playbooks-multiselect-dark", "Playbooks, three Plays selected (Dark)", "A ring on every card, a blue edge on the three picked, and Move to open over the capsule", picking(D)),
    desktop(4, "playbooks-loading-dark", "Playbooks, first load (Dark)", "Before the shelf is read: the page's frame, with bars where the counts, names and cards will be", loading(D)),
    board(n(5), "phone-playbooks-multiselect-dark", "Playbooks on iPhone, two Plays selected (Dark)", "Rings on the cards and the capsule over the home indicator, each target 44 px", D, 390, 844, phoneFrame(D, phonePicking(D))),
  ];
}
