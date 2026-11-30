/**
 * Present, Print & export, the page a Share Link opens, and sign-in.
 *
 * Each screen keeps the editor's shape: a bar, the field (or the paper)
 * where the field sits, and a panel of controls where the inspector sits.
 * Text the shipped app already shows is written here as the app writes it.
 */
import { DEV, READ } from "./board";
import { LIBRARY, STICK, fieldSvg, type Play } from "./field";
import {
  ICONS,
  STYLE,
  button,
  divider,
  esc,
  fieldStage,
  menuRows,
  mono,
  pageTitle,
  pickerWell,
  pill,
  rowEdge,
  scrubWell,
  sectionTitle,
  segmented,
  svgIcon,
  tabBar,
  tile,
  tx,
} from "./primitives";
import { LIGHT, RADIUS, SIZE, TEXT, type Dims, type ThemePalette } from "./tokens";

const { ROW, COL, CLIP } = STYLE;
const R = RADIUS;

const PLAY_NAME = "Stick — Thunder";
const EMAIL = "coach@example.com";

/* --------------------------------------------------------------------------
 * Small parts
 * ------------------------------------------------------------------------ */

function logo(p: ThemePalette, size = 18): string {
  return `<div style="width:${size}px;height:${size}px;border-radius:${R.control}px;background:${p.ink};${ROW}justify-content:center;flex-shrink:0;">
    <svg width="${Math.round(size * 0.45)}" height="${Math.round(size * 0.45)}" viewBox="0 0 10 10" fill="${p.chrome}"><polygon points="2,1 9,5 2,9"/></svg>
  </div>`;
}

/** A small chip over the field's corner, with an icon. */
function noteChip(p: ThemePalette, d: Dims, icon: string, text: string): string {
  return `<div style="height:${d.touch ? 28 : 24}px;padding:0 10px;border-radius:${R.control}px;background:${p.popover};border:1px solid ${p.border};${ROW}gap:7px;${tx(d.small, p.inkSoft)}box-sizing:border-box;white-space:nowrap;">
    ${svgIcon(icon, p.muted, 12)}<span>${esc(text)}</span>
  </div>`;
}

/** The timeline: what has played, the snap tick, the handle. */
function scrubber(p: ThemePalette, d: Dims, at = 34): string {
  return `<div style="flex:1;min-width:0;height:${d.ctl}px;${ROW}">
    <div style="flex:1;height:4px;border-radius:${R.pill}px;background:${p.active};position:relative;">
      <div style="position:absolute;left:0;top:0;width:${at}%;height:4px;border-radius:${R.pill}px;background:${p.accentText};"></div>
      <div style="position:absolute;left:22%;top:-4px;width:2px;height:12px;background:${p.muted};"></div>
      <div style="position:absolute;left:calc(${at}% - ${d.touch ? 11 : 7}px);top:${d.touch ? -9 : -5}px;width:${d.touch ? 22 : 14}px;height:${d.touch ? 22 : 14}px;border-radius:${R.pill}px;background:${p.ink};border:2px solid ${p.accent};box-sizing:border-box;"></div>
    </div>
  </div>`;
}

function barDivider(p: ThemePalette): string {
  return `<div style="width:1px;height:16px;background:${p.borderStrong};flex-shrink:0;"></div>`;
}

function keyButton(p: ThemePalette, d: Dims, label: string, key: string): string {
  return button(p, d, d.touch ? esc(label) : `${esc(label)}${mono(key, d.small, p.muted)}`);
}

function iconButton(p: ThemePalette, d: Dims, icon: string, label: string, grow = false): string {
  return button(p, d, `${svgIcon(icon, p.muted, d.icon)}<span>${esc(label)}</span>`, "secondary", grow);
}

/** A text input: a label over a well. */
function input(p: ThemePalette, d: Dims, label: string, value: string, opts: { placeholder?: boolean; readOnly?: boolean } = {}): string {
  return `<div style="${COL}gap:4px;flex:1;min-width:0;">
    <span style="${tx(d.small, p.muted, 500)}">${esc(label)}</span>
    <div style="height:${d.ctl}px;padding:0 ${d.touch ? 12 : 9}px;border-radius:${R.control}px;background:${opts.readOnly ? p.active : p.well};border:1px solid ${p.borderStrong};${ROW}box-sizing:border-box;min-width:0;">
      <span style="${tx(d.body, opts.placeholder ? p.muted : p.ink)}${CLIP}">${esc(value)}</span>
    </div>
  </div>`;
}

function checkRow(p: ThemePalette, d: Dims, label: string, on: boolean): string {
  const box = on
    ? `<div style="width:16px;height:16px;border-radius:${R.control}px;background:${p.accent};${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.check, p.onAccent, 11, 2)}</div>`
    : `<div style="width:16px;height:16px;border-radius:${R.control}px;border:1px solid ${p.borderStrong};background:${p.well};flex-shrink:0;box-sizing:border-box;"></div>`;
  return `<div style="height:${d.ctl}px;${ROW}gap:9px;flex-shrink:0;">${box}<span style="${tx(d.body, p.inkSoft)}">${esc(label)}</span></div>`;
}

function radioRow(p: ThemePalette, d: Dims, label: string, right: string, on: boolean): string {
  const dot = `<div style="width:14px;height:14px;border-radius:${R.pill}px;border:1px solid ${on ? p.accentText : p.borderStrong};${ROW}justify-content:center;flex-shrink:0;box-sizing:border-box;">${on ? `<div style="width:6px;height:6px;border-radius:${R.pill}px;background:${p.accentText};"></div>` : ""}</div>`;
  return `<div style="height:${d.ctl}px;padding:0 8px;border-radius:${R.control}px;background:${on ? p.active : "transparent"};${rowEdge(p, on ? "active" : "none")}${ROW}gap:9px;flex-shrink:0;box-sizing:border-box;">
    ${dot}
    <span style="flex:1;${tx(d.body, on ? p.ink : p.inkSoft, on ? 500 : 400)}${CLIP}">${esc(label)}</span>
    ${right ? `<span style="${tx(d.small, p.muted)}flex-shrink:0;">${esc(right)}</span>` : ""}
  </div>`;
}

function stepHead(p: ThemePalette, d: Dims, label: string, right = ""): string {
  return `<div style="height:${TEXT.sm + 12}px;padding:0 6px;${ROW}justify-content:space-between;flex-shrink:0;">
    <span style="${tx(d.body, p.ink, 600)}">${esc(label)}</span>
    ${right ? `<span style="${tx(d.small, p.muted)}">${esc(right)}</span>` : ""}
  </div>`;
}

function labelled(p: ThemePalette, d: Dims, label: string, control: string): string {
  return `<div style="${COL}gap:6px;flex-shrink:0;"><span style="${tx(d.small, p.muted, 500)}">${esc(label)}</span>${control}</div>`;
}

/* --------------------------------------------------------------------------
 * Present, and the page a Share Link opens
 *
 * The shared page is Present without the way back: the same field, the same
 * timeline, and the attachments where the variation arrows were.
 * ------------------------------------------------------------------------ */

const LINK_NOTE = "Anyone with this link can view the publication.";

function clock(p: ThemePalette, d: Dims): string {
  return mono("0:02 / 0:06", d.small, p.inkSoft);
}

export function present(
  p: ThemePalette,
  dev: "desktop" | "ipadL" | "phone",
  mode: "present" | "share" = "present",
): string {
  const { w, h, d } = DEV[dev];
  const share = mode === "share";
  const position = share ? "1 / 1 · Week 4 install" : "1 / 4 · Doubles Rt (Base)";
  const name = `<div style="${COL}min-width:0;">
      <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(PLAY_NAME)}</span>
      <span style="${tx(d.small, p.muted)}${CLIP}">${esc(position)}</span>
    </div>`;
  const playTile = tile(p, d, ICONS.pause, true);
  const bar = `height:${d.bar}px;background:${p.chromeAlt};border-top:1px solid ${p.border};${ROW}flex-shrink:0;box-sizing:border-box;`;

  if (dev === "phone") {
    const rows = share ? 3 : 2;
    const top = share
      ? `<div style="height:${d.bar}px;padding:0 14px;background:${p.chromeAlt};border-bottom:1px solid ${p.border};${ROW}gap:10px;flex-shrink:0;box-sizing:border-box;">
          ${logo(p, 22)}${name}
        </div>`
      : "";
    const stageH = h - d.bar * rows - (share ? d.bar + SIZE.row : 0);
    return `${top}
      ${fieldStage(p, d, STICK, { w, h: stageH, bottom: "", chip: "", field: { read: READ } })}
      <div style="${bar}padding:0 12px 0 4px;gap:8px;">
        ${playTile}${scrubber(p, d)}${clock(p, d)}${button(p, d, "1×")}
      </div>
      ${
        share
          ? `<div style="${bar}padding:0 12px;gap:8px;">
               ${iconButton(p, d, ICONS.image, "Attached image", true)}${iconButton(p, d, ICONS.film, "Film Reference", true)}
             </div>
             <div style="height:${SIZE.row}px;padding:0 14px;background:${p.chromeAlt};${ROW}justify-content:center;flex-shrink:0;box-sizing:border-box;${tx(d.small, p.muted)}">${esc(LINK_NOTE)}</div>`
          : `<div style="${bar}padding:0 12px 0 4px;gap:4px;">
               ${tile(p, d, ICONS.back)}${tile(p, d, ICONS.chevronRight)}
               <div style="flex:1;min-width:0;padding:0 4px;">${name}</div>
               ${button(p, d, "Back")}
             </div>`
      }`;
  }

  const lead = share
    ? `${logo(p, d.touch ? 22 : 18)}${name}`
    : `${tile(p, d, ICONS.back)}${tile(p, d, ICONS.chevronRight)}${name}`;
  const tail = share
    ? `${iconButton(p, d, ICONS.image, "Attached image")}${iconButton(p, d, ICONS.film, "Film Reference")}`
    : `${d.touch ? "" : `<span style="${tx(d.small, p.muted)}white-space:nowrap;">← → variations</span>`}${keyButton(p, d, "Back", "esc")}`;
  return `${fieldStage(p, d, STICK, {
      w,
      h: h - d.bar,
      bottom: "",
      chip: share ? noteChip(p, d, ICONS.link, LINK_NOTE) : "",
      field: { read: READ },
    })}
    <div style="${bar}padding:0 ${d.touch ? 12 : 10}px 0 ${d.touch ? 4 : 10}px;gap:${d.touch ? 8 : 10}px;">
      <div style="width:${d.touch ? 300 : 320}px;${ROW}gap:${d.touch ? 4 : 8}px;flex-shrink:0;min-width:0;">${lead}</div>
      ${barDivider(p)}
      ${playTile}
      ${scrubber(p, d)}
      ${clock(p, d)}
      <div style="width:${d.touch ? 168 : 132}px;${COL}flex-shrink:0;">${segmented(p, d, ["0.5×", "1×", "2×"], 1)}</div>
      ${tile(p, d, ICONS.reset)}
      ${barDivider(p)}
      ${tail}
    </div>`;
}

/* --------------------------------------------------------------------------
 * Print & export
 *
 * Source and Format sit where the Play sidebar sits. The paper sits where
 * the field sits. Options and the print buttons sit where the inspector sits.
 * ------------------------------------------------------------------------ */

const SOURCES: readonly (readonly [string, string])[] = [
  ["Current play", PLAY_NAME],
  ["Selected plays", ""],
  ["Game plan", ""],
  ["Full playbook", "48"],
];

/** Name, the note at the right, and whether one Play can fill it. */
const FORMATS: readonly (readonly [string, readonly (readonly [string, string, boolean])[]])[] = [
  ["Diagram", [["Field sheet", "Letter", true], ["PNG image", "File", true], ["SVG image", "File", true]]],
  ["Game day", [["Coordinator call sheet", "", false], ["Wristband", "8 cells", true], ["Practice cards", "2-up", true], ["Scout cards", "4-up", true]]],
  ["Book", [["Binder playbook", "", false], ["Handout", "", true]]],
  ["Teaching", [["Install page", "", true], ["Position view", "", true], ["Quiz + answer key", "", true], ["Slide — 1920×1080", "", true], ["Progression strip — 4 frames", "", true], ["Frame sequence — PNGs", "", true]]],
];

/**
 * What one format draws on the Print & export screen: which source and
 * format are chosen, the sheet on the desk, its Options, and what prints.
 * The Field sheet's look is board 35's; the other four formats (W-000025)
 * each bring their own.
 */
export interface PrintLook {
  /** Index into SOURCES. */
  readonly source: number;
  readonly format: string;
  readonly pages: string;
  readonly caption: string;
  readonly summary: readonly (readonly [string, string])[];
  readonly footNote: string;
  readonly portrait?: boolean;
  /** The note at the right of the chosen source, on the iPad's picker. */
  readonly sourceNote?: string;
  readonly formatNote?: string;
  /** The Full playbook's count, when it differs from board 35's. */
  readonly bookCount?: string;
  /** Drawn under the chosen source: the plan, or the playbook's order. */
  readonly sourceBlock?: (p: ThemePalette, d: Dims) => string;
  /** Whether a format takes the chosen source, and what an unfit one says. */
  readonly fits?: (name: string, fitsOnePlay: boolean) => boolean;
  readonly oneNote?: string;
  readonly sheet?: (sw: number) => string;
  readonly options?: (p: ThemePalette, d: Dims) => string;
}

const FIELD_LOOK: PrintLook = {
  source: 0,
  format: "Field sheet",
  pages: "1 page",
  caption: "letter landscape · half-inch margins · Coach type",
  summary: [
    ["Format", "Field sheet"],
    ["Source", `${PLAY_NAME} · Offense`],
    ["Paper", "Letter landscape · half-inch margins"],
  ],
  footNote: "Print and Save as PDF both use the browser's print dialog; PDF is its Save as PDF choice.",
};

function formatRow(p: ThemePalette, d: Dims, name: string, right: string, fits: boolean, on: boolean, unfit = "Needs a plan"): string {
  return `<div style="height:${d.ctl}px;padding:0 8px 0 20px;border-radius:${R.control}px;background:${on ? p.accentFill : "transparent"};${rowEdge(p, on ? "selected" : "none")}${ROW}justify-content:space-between;gap:6px;flex-shrink:0;box-sizing:border-box;">
    <span style="${tx(d.body, on ? p.ink : fits ? p.inkSoft : p.muted, on ? 500 : 400)}${CLIP}">${esc(name)}</span>
    <span style="${tx(d.small, p.muted)}flex-shrink:0;">${esc(fits ? right : unfit)}</span>
  </div>`;
}

function sourcePanel(p: ThemePalette, d: Dims, look: PrintLook = FIELD_LOOK): string {
  const groupHead = (label: string) =>
    `<div style="height:${TEXT.sm + 10}px;padding:0 8px;${ROW}flex-shrink:0;"><span style="${tx(d.small, p.muted, 500)}">${esc(label)}</span></div>`;
  return `<div style="width:${d.sidebar}px;flex-shrink:0;background:${p.chrome};border-right:1px solid ${p.border};${COL}box-sizing:border-box;">
    <div style="height:${d.row}px;padding:0 10px 0 12px;${ROW}justify-content:space-between;gap:8px;flex-shrink:0;box-sizing:border-box;">
      <div style="${ROW}gap:8px;min-width:0;">${svgIcon(ICONS.print, p.inkSoft, d.icon + 1)}<span style="${tx(d.title, p.ink, 600)}${CLIP}">Print &amp; export</span></div>
      ${keyButton(p, d, "Back", "esc")}
    </div>
    <div style="flex:1;padding:4px 8px 10px;${COL}gap:8px;overflow:hidden;min-height:0;">
      <div style="${COL}gap:2px;flex-shrink:0;">
        ${stepHead(p, d, "1 · Source")}
        ${SOURCES.map(([label, right], i) => `${radioRow(p, d, label, i === 3 && look.bookCount ? look.bookCount : right, i === look.source)}${i === look.source ? (look.sourceBlock?.(p, d) ?? "") : ""}`).join("")}
      </div>
      ${divider(p, "4px")}
      <div style="${COL}gap:2px;flex-shrink:0;">
        ${stepHead(p, d, "2 · Format")}
        ${FORMATS.map(
          ([group, rows]) =>
            `${groupHead(group)}${rows.map(([name, right, fits]) => formatRow(p, d, name, right, look.fits ? look.fits(name, fits) : fits, name === look.format, look.oneNote)).join("")}`,
        ).join("")}
      </div>
    </div>
  </div>`;
}

function optionsPanel(p: ThemePalette, d: Dims, opts: { pickers?: boolean; overlay?: boolean } = {}, look: PrintLook = FIELD_LOOK): string {
  const summary = (label: string, value: string) =>
    `<div style="${ROW}justify-content:space-between;gap:10px;"><span style="${tx(d.small, p.muted)}flex-shrink:0;">${esc(label)}</span><span style="${tx(d.small, p.inkSoft)}${CLIP}">${esc(value)}</span></div>`;
  const head = opts.pickers
    ? `<div style="height:${d.row}px;padding:0 ${d.pad}px;border-bottom:1px solid ${p.border};${ROW}justify-content:space-between;gap:8px;flex-shrink:0;box-sizing:border-box;">
        <div style="${ROW}gap:8px;min-width:0;">${svgIcon(ICONS.print, p.inkSoft, d.icon)}<span style="${tx(d.title, p.ink, 600)}${CLIP}">Print &amp; export</span></div>
        ${button(p, d, "Back")}
      </div>
      <div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:10px;flex-shrink:0;">
        ${labelled(p, d, "1 · Source", pickerWell(p, d, SOURCES[look.source]![0], look.sourceNote ?? PLAY_NAME))}
        ${labelled(p, d, "2 · Format", pickerWell(p, d, look.format, look.formatNote ?? "Letter"))}
      </div>`
    : `<div style="height:${d.row}px;padding:0 ${d.pad}px;border-bottom:1px solid ${p.border};${ROW}justify-content:space-between;gap:8px;flex-shrink:0;box-sizing:border-box;">
        <span style="${tx(d.body, p.ink, 600)}">3 · Options</span>
        ${pill(look.format, p.accentText, p.accentFill)}
      </div>`;
  return `<div style="width:${d.inspector}px;flex-shrink:0;background:${p.chrome};border-left:1px solid ${p.border};${COL}box-sizing:border-box;${opts.overlay ? `position:absolute;top:0;right:0;bottom:0;z-index:10;box-shadow:${p.popoverShadow};` : ""}">
    ${head}
    <div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:10px;flex-shrink:0;">
      ${opts.pickers ? sectionTitle(p, d, "3 · Options") : ""}
      ${look.options ? look.options(p, d) : `${labelled(p, d, "Detail", segmented(p, d, ["Full detail", "Coaching", "Diagram only"], 0))}
      ${labelled(p, d, "Page", pickerWell(p, d, "Full field", "Half field, Scout card…"))}
      ${labelled(p, d, "Type", segmented(p, d, ["Coach", "Player", "Print"], 0))}
      ${checkRow(p, d, "Monochrome — for a copier", false)}`}
    </div>
    <div style="padding:${d.pad}px;${COL}gap:6px;flex-shrink:0;">
      ${sectionTitle(p, d, "What prints", look.pages)}
      ${look.summary.map(([label, value]) => summary(label, value)).join("\n      ")}
    </div>
    <div style="flex:1;min-height:0;"></div>
    <div style="padding:${d.pad}px;border-top:1px solid ${p.border};background:${p.chromeAlt};${COL}gap:8px;flex-shrink:0;">
      <div style="${ROW}gap:8px;">
        ${button(p, d, "Save as PDF…", "secondary", true)}
        ${button(p, d, d.touch ? "Print…" : `Print…${mono("⌘P", d.small, p.onAccent)}`, "primary", true)}
      </div>
      ${button(p, d, "Open in a new tab", "quiet")}
      <span style="${tx(d.small, p.muted)}">${esc(look.footNote)}</span>
    </div>
  </div>`;
}

/** The sheet of paper: a Letter page on its side, drawn with the light palette. */
function paperSheet(sw: number): string {
  const sh = Math.round((sw * 8.5) / 11);
  const m = Math.round(sw / 22);
  const headH = sw < 420 ? SIZE.control : SIZE.touch;
  const L = LIGHT;
  return `<div style="width:${sw}px;height:${sh}px;background:#ffffff;padding:${m}px;${COL}gap:${Math.round(m / 3)}px;box-shadow:0 8px 28px rgba(0, 0, 0, 0.35);box-sizing:border-box;flex-shrink:0;">
    <div style="height:${headH}px;${ROW}justify-content:space-between;align-items:flex-end;border-bottom:1px solid ${L.borderStrong};padding:0 0 6px;flex-shrink:0;box-sizing:border-box;">
      <span style="${tx(sw < 420 ? TEXT.md : TEXT.lg, L.ink, 700)}${CLIP}">${esc(PLAY_NAME)}</span>
      <span style="${tx(sw < 420 ? TEXT.xs : TEXT.sm, L.muted)}flex-shrink:0;">Gun Doubles Rt · Offense · Quick Pass</span>
    </div>
    ${fieldSvg(L, STICK, { w: sw - m * 2, h: sh - m * 2 - headH - Math.round(m / 3), read: READ })}
  </div>`;
}

function paperStage(p: ThemePalette, d: Dims, w: number, h: number, insetRight = 0, look: PrintLook = FIELD_LOOK): string {
  const room = w - insetRight;
  const portrait = look.portrait === true;
  const sw = portrait
    ? Math.round(Math.min(room - (room < 500 ? 32 : 96), ((h - 140) * 8.5) / 11))
    : Math.round(Math.min(room - (room < 500 ? 32 : 96), ((h - 96) * 11) / 8.5));
  return `<div style="flex:1;min-width:0;min-height:0;height:${h}px;background:${p.desk};${COL}align-items:center;justify-content:center;gap:12px;padding:0 ${insetRight}px 0 0;position:relative;box-sizing:border-box;">
    <div style="position:absolute;top:${d.touch ? 12 : 14}px;left:${d.touch ? 12 : 14}px;">${noteChip(p, d, ICONS.print, `${look.format} · ${look.pages}`)}</div>
    ${look.sheet ? look.sheet(sw) : paperSheet(sw)}
    <span style="${tx(d.small, p.muted)}">${esc(look.caption)}</span>
  </div>`;
}

export function printExport(p: ThemePalette, dev: "desktop" | "ipadP" | "phone", look: PrintLook = FIELD_LOOK): string {
  const { w, h, d } = DEV[dev];

  if (dev === "phone") {
    const valueRow = (label: string, value: string) =>
      `<div style="height:${d.row}px;padding:0 14px;border-bottom:1px solid ${p.border};${ROW}gap:10px;flex-shrink:0;box-sizing:border-box;">
        <span style="flex:1;${tx(d.body, p.ink, 500)}">${esc(label)}</span>
        <span style="${tx(d.body, p.muted)}">${esc(value)}</span>
        ${svgIcon(ICONS.chevronRight, p.muted, 13)}
      </div>`;
    return `<div style="height:${d.bar}px;padding:0 14px 0 4px;background:${p.chromeAlt};border-bottom:1px solid ${p.border};${ROW}gap:4px;flex-shrink:0;box-sizing:border-box;">
        ${tile(p, d, ICONS.back)}
        <div style="flex:1;min-width:0;">${pageTitle(p, "Print & export", `${look.format} · ${look.pages}`)}</div>
      </div>
      <div style="height:336px;background:${p.desk};${COL}align-items:center;justify-content:center;gap:10px;flex-shrink:0;border-bottom:1px solid ${p.border};box-sizing:border-box;">
        ${look.sheet ? look.sheet(look.portrait ? Math.round(((336 - 56) * 8.5) / 11) : w - 32) : paperSheet(w - 32)}
        <span style="${tx(d.small, p.muted)}">${esc(look.caption)}</span>
      </div>
      ${valueRow("1 · Source", SOURCES[look.source]![0])}
      ${valueRow("2 · Format", look.format)}
      <div style="flex:1;padding:14px;${COL}gap:10px;min-height:0;overflow:hidden;box-sizing:border-box;">
        <span style="${tx(d.body, p.ink, 500)}">3 · Options</span>
        ${look.options ? look.options(p, d) : `${segmented(p, d, ["Full detail", "Coaching", "Diagram only"], 0)}
        ${checkRow(p, d, "Monochrome — for a copier", false)}`}
      </div>
      <div style="padding:8px 12px 12px;border-top:1px solid ${p.border};background:${p.chromeAlt};${ROW}gap:8px;flex-shrink:0;">
        ${button(p, d, "Save as PDF…", "secondary", true)}${button(p, d, "Print…", "primary", true)}
      </div>`;
  }

  if (dev === "ipadP") {
    return `${tabBar(p, d, { layout: "compact", nav: "tab", tab: "stick" })}
      <div style="flex:1;${ROW}align-items:stretch;min-height:0;position:relative;">
        ${paperStage(p, d, w, h - d.bar, d.inspector, look)}
        ${optionsPanel(p, d, { pickers: true, overlay: true }, look)}
      </div>`;
  }

  return `${tabBar(p, d, { nav: "tab", tab: "stick" })}
    <div style="flex:1;${ROW}align-items:stretch;min-height:0;">
      ${sourcePanel(p, d, look)}
      ${paperStage(p, d, w - d.sidebar - d.inspector, h - d.bar, 0, look)}
      ${optionsPanel(p, d, {}, look)}
    </div>`;
}

/* --------------------------------------------------------------------------
 * Print & export: the other four formats (W-000025)
 *
 * "Coordinator call sheet", "Wristband", "Binder playbook" and "Handout"
 * open on the same screen as the Field sheet. Each keeps the paper on the
 * desk and puts its own Options where the Field sheet's are. A Game Plan
 * prints from its Prepared Revision unless the Coach picks its current
 * plays.
 * ------------------------------------------------------------------------ */

const PLAN_NAME = "Week 5";
const PREPARED = "prepared 13 Sep 2026";
/** Formats that print several Plays: these take a plan or the playbook. */
const TAKES_MANY = new Set(["Coordinator call sheet", "Wristband", "Practice cards", "Scout cards", "Binder playbook", "Handout"]);
const takesMany = (name: string) => TAKES_MANY.has(name);
const SAVE_NOTE = "Save as PDF saves every page to your downloads. Print opens the browser's print dialog.";

/** The plan a Game plan source prints: which plan, which section, which copy. */
function planBlock(p: ThemePalette, d: Dims): string {
  return `<div style="padding:4px 8px 8px 30px;${COL}gap:6px;flex-shrink:0;">
    ${pickerWell(p, d, PLAN_NAME, "Offense")}
    ${pickerWell(p, d, "Whole plan", "Section")}
    ${segmented(p, d, ["Prepared", "Current plays"], 0)}
    <span style="${tx(d.small, p.muted)}">Prepared 13 Sep 2026. A Play edited since then prints as it was prepared.</span>
  </div>`;
}

/** The order a whole playbook prints in. */
function orderBlock(p: ThemePalette, d: Dims): string {
  return `<div style="padding:4px 8px 8px 30px;${COL}gap:6px;flex-shrink:0;">
    ${pickerWell(p, d, "Install order", "Order")}
  </div>`;
}

/** A square button with a small mark, for moving and removing rows. */
function rowTile(p: ThemePalette, d: Dims, icon: string): string {
  return `<div style="width:${d.ctl}px;height:${d.ctl}px;border-radius:${R.control}px;${ROW}justify-content:center;flex-shrink:0;">${svgIcon(icon, p.muted, d.touch ? 16 : 12)}</div>`;
}

/** A text well with a value, as a name field draws it. */
function textWell(p: ThemePalette, d: Dims, value: string, placeholder = false): string {
  return `<div style="flex:1;min-width:0;height:${d.ctl}px;padding:0 ${d.touch ? 12 : 8}px;border-radius:${R.control}px;background:${p.well};border:1px solid ${p.borderStrong};${ROW}box-sizing:border-box;">
    <span style="${tx(d.body, placeholder ? p.muted : p.ink)}${CLIP}">${esc(value)}</span>
  </div>`;
}

function swatch(p: ThemePalette, d: Dims, color: string | null): string {
  const dot = color
    ? `<div style="width:12px;height:12px;border-radius:${R.pill}px;background:${color};"></div>`
    : `<div style="width:12px;height:12px;border-radius:${R.pill}px;border:1px solid ${p.borderStrong};box-sizing:border-box;"></div>`;
  return `<div style="width:${d.ctl}px;height:${d.ctl}px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:center;flex-shrink:0;">${dot}</div>`;
}

/** A row of "+ name" chips: what the Coach left off and can put back. */
function addChips(p: ThemePalette, d: Dims, names: readonly string[]): string {
  return `<div style="${ROW}gap:6px;flex-wrap:wrap;">${names
    .map(
      (name) =>
        `<div style="height:${d.ctl}px;padding:0 10px;border-radius:${R.control}px;border:1px dashed ${p.borderStrong};${ROW}gap:5px;${tx(d.small, p.inkSoft)}white-space:nowrap;box-sizing:border-box;">${svgIcon(ICONS.plus, p.muted, 11)}${esc(name)}</div>`,
    )
    .join("")}</div>`;
}

/** A check box whose label may run to a second line. */
function checkRowWrap(p: ThemePalette, d: Dims, label: string, on: boolean): string {
  const box = on
    ? `<div style="width:16px;height:16px;border-radius:${R.control}px;background:${p.accent};${ROW}justify-content:center;flex-shrink:0;">${svgIcon(ICONS.check, p.onAccent, 11, 2)}</div>`
    : `<div style="width:16px;height:16px;border-radius:${R.control}px;border:1px solid ${p.borderStrong};background:${p.well};flex-shrink:0;box-sizing:border-box;"></div>`;
  return `<div style="min-height:${d.ctl}px;padding:${Math.round((d.ctl - 16) / 2)}px 0;${ROW}align-items:flex-start;gap:9px;flex-shrink:0;box-sizing:border-box;">${box}<span style="${tx(d.body, p.inkSoft)}line-height:16px;">${esc(label)}</span></div>`;
}

function note(p: ThemePalette, d: Dims, text: string): string {
  return `<span style="${tx(d.small, p.muted)}">${esc(text)}</span>`;
}

const ACCENTS = { blue: "#2563eb", green: "#16a34a", orange: "#ea580c" } as const;

const SHEET_SECTIONS: readonly (readonly [string, string | null])[] = [
  ["Openers", ACCENTS.blue],
  ["3rd down", ACCENTS.green],
  ["Red zone", ACCENTS.orange],
  ["Two-minute", null],
];

function callSheetOptions(p: ThemePalette, d: Dims): string {
  const sectionRow = ([name, color]: readonly [string, string | null]) =>
    `<div style="${ROW}gap:4px;">${textWell(p, d, name, true)}${swatch(p, d, color)}${rowTile(p, d, ICONS.chevronUp)}${rowTile(p, d, ICONS.chevronDown)}${rowTile(p, d, ICONS.close)}</div>`;
  const columns: readonly (readonly [string, boolean])[] = [
    ["Personnel", true],
    ["Formation", true],
    ["Type", false],
    ["Tags", false],
    ["Call note", false],
    ["Protection", false],
    ["Motion", false],
    ["Alert", true],
    ["Front", false],
    ["Coverage", false],
    ["Pressure", false],
    ["Check", false],
    ["Tendency", false],
    ["Adjustment", false],
  ];
  return `${labelled(p, d, "Template", segmented(p, d, ["OC", "DC"], 0))}
    ${labelled(p, d, "Sections, in print order", `<div style="${COL}gap:4px;">${SHEET_SECTIONS.map(sectionRow).join("")}</div>${addChips(p, d, ["Short yardage"])}`)}
    ${labelled(p, d, "Columns beside code and call", `<div style="display:grid;grid-template-columns:1fr 1fr;column-gap:8px;">${columns.map(([name, on]) => checkRow(p, d, name, on)).join("")}</div>`)}
    <div style="${ROW}gap:8px;">
      <div style="flex:1;min-width:0;">${labelled(p, d, "Density", segmented(p, d, ["Normal", "Compact"], 0))}</div>
      <div style="flex:1;min-width:0;">${labelled(p, d, "Sides", segmented(p, d, ["One", "Two"], 0))}</div>
    </div>
    ${checkRow(p, d, "Small diagrams beside each call", false)}
    ${checkRow(p, d, "Ruled notes column", true)}
    ${note(p, d, "A column holds 14 calls at this density, so every section fits.")}`;
}

const BAND_CALLS: readonly (readonly [string, string])[] = [
  ["12", "Stick — Thunder"],
  ["7", "Four Verts"],
  ["15", "Mesh Rail"],
  ["22", "Inside Zone RPO"],
  ["31", "Flood Boot"],
  ["9", "Dagger Seam"],
];

function wristbandOptions(p: ThemePalette, d: Dims): string {
  const callRow = ([code, name]: readonly [string, string]) =>
    `<div style="${ROW}gap:4px;">
      ${svgIcon(ICONS.more, p.muted, 12)}
      <span style="width:22px;flex-shrink:0;text-align:right;">${mono(code, d.small, p.ink)}</span>
      ${textWell(p, d, name, true)}${rowTile(p, d, ICONS.chevronUp)}${rowTile(p, d, ICONS.chevronDown)}${rowTile(p, d, ICONS.close)}
    </div>`;
  return `${labelled(p, d, "Detail", segmented(p, d, ["Full detail", "Coaching", "Diagram only"], 0))}
    ${checkRow(p, d, "Monochrome — for a copier", false)}
    ${labelled(p, d, "Insert size", pickerWell(p, d, "2.1 × 1.4 in cells, 2 across × 4 down", ""))}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
      ${scrubWell(p, d, "Width", "2.1", "in")}${scrubWell(p, d, "Height", "1.4", "in")}
      ${scrubWell(p, d, "Across", "2")}${scrubWell(p, d, "Down", "4")}
    </div>
    ${note(p, d, "8 cells an insert · 6 calls on 1 insert, one a sheet. Print at 100 % and check the one-inch bar with a ruler.")}
    ${labelled(p, d, "Cell layout", pickerWell(p, d, "Code + diagram", ""))}
    ${labelled(p, d, "Calls on the band, in order", `<div style="${COL}gap:4px;">${BAND_CALLS.map(callRow).join("")}</div>${addChips(p, d, ["31 Counter GT"])}`)}
    ${note(p, d, "Every code is unique, every play is in the packet, and every name fits its cell.")}`;
}

function binderOptions(p: ThemePalette, d: Dims): string {
  return `${labelled(p, d, "Detail", segmented(p, d, ["Full detail", "Coaching", "Diagram only"], 0))}
    <div style="${ROW}gap:8px;">
      <div style="flex:1;min-width:0;">${labelled(p, d, "Paper", segmented(p, d, ["Letter", "A4"], 0))}</div>
      <div style="flex:1;min-width:0;">${labelled(p, d, "Punch-side gutter", scrubWell(p, d, "", "0.5", "in"))}</div>
    </div>
    <div style="${COL}">
      ${checkRowWrap(p, d, "Two-sided — mirror the gutter on facing pages", true)}
      ${checkRow(p, d, "Section divider pages", true)}
      ${checkRow(p, d, "Contents with page numbers", true)}
      ${checkRow(p, d, "Page numbers on every play", true)}
      ${checkRow(p, d, "Ruled notes area under each play", false)}
      ${checkRow(p, d, "Monochrome — for a copier", false)}
    </div>
    ${note(p, d, "Chalk reads the page numbers off the preview, so the contents match the pages that print.")}`;
}

function handoutOptions(p: ThemePalette, d: Dims, compact = false): string {
  const head = `${labelled(p, d, "Detail", segmented(p, d, ["Full detail", "Coaching", "Diagram only"], 0))}
    <div style="${ROW}gap:8px;">
      <div style="flex:1;min-width:0;">${labelled(p, d, "Paper", segmented(p, d, ["Letter", "A4"], 0))}</div>
      <div style="flex:1.4;min-width:0;">${labelled(p, d, "Orientation", segmented(p, d, ["Portrait", "Landscape"], 0))}</div>
    </div>`;
  if (compact) return head;
  return `${head}
    ${labelled(p, d, "Plays to a sheet", segmented(p, d, ["1-up", "2-up", "4-up"], 1))}
    ${labelled(p, d, "Assignments", segmented(p, d, ["None", "Compact", "Full"], 1))}
    <div style="${COL}">
      ${checkRow(p, d, "Coaching notes on the card", true)}
      ${checkRow(p, d, "Monochrome — for a copier", false)}
    </div>
    ${note(p, d, "3 sheets for 6 plays. Cards keep their size; what does not fit is counted on the card, never shrunk away.")}`;
}

/* The sheets, drawn with the light palette as they print. */

const INK = LIGHT.ink;
const GREY = LIGHT.muted;
const RULE = LIGHT.borderStrong;

function page(sw: number, sh: number, inner: string, pad = Math.round(sw / 22)): string {
  return `<div style="width:${sw}px;height:${sh}px;background:#ffffff;padding:${pad}px;${COL}gap:8px;box-shadow:0 8px 28px rgba(0, 0, 0, 0.35);box-sizing:border-box;flex-shrink:0;overflow:hidden;position:relative;">${inner}</div>`;
}

function sheetHead(title: string, meta: string, small = false): string {
  return `<div style="${ROW}justify-content:space-between;align-items:flex-end;gap:10px;padding:0 0 6px;border-bottom:1px solid ${RULE};flex-shrink:0;">
    <span style="${tx(small ? TEXT.xs : TEXT.md, INK, 700)}${CLIP}">${esc(title)}</span>
    ${small ? "" : `<span style="${tx(TEXT.xs, GREY)}flex-shrink:0;">${esc(meta)}</span>`}
  </div>`;
}

const SHEET_CALLS: Record<string, readonly (readonly [string, string, string])[]> = {
  Openers: [["12", "Stick — Thunder", "Gun Dbl"], ["7", "Four Verts", "Gun Dbl"], ["15", "Mesh Rail", "Trips"], ["22", "Inside Zone RPO", "Gun Dbl"], ["31", "Flood Boot", "I Rt"]],
  "3rd down": [["9", "Dagger Seam", "Trips"], ["15", "Mesh Rail", "Trips"], ["12", "Stick — Thunder", "Gun Dbl"], ["40", "Counter GT", "I Rt"]],
  "Red zone": [["7", "Four Verts", "Gun Dbl"], ["31", "Flood Boot", "I Rt"], ["22", "Inside Zone RPO", "Gun Dbl"]],
  "Two-minute": [["12", "Stick — Thunder", "Gun Dbl"], ["9", "Dagger Seam", "Trips"], ["7", "Four Verts", "Gun Dbl"]],
};

const BAND_TINT: Record<string, readonly [string, string]> = {
  Openers: ["#dbeafe", "#1e3a8a"],
  "3rd down": ["#dcfce7", "#14532d"],
  "Red zone": ["#ffedd5", "#7c2d12"],
  "Two-minute": ["#f1f1f3", INK],
};

function callSheetSheet(sw: number): string {
  const sh = Math.round((sw * 8.5) / 11);
  const small = sw < 420;
  const section = (name: string) => {
    const [tint, ink] = BAND_TINT[name]!;
    return `<div style="${COL}flex-shrink:0;">
      <div style="height:20px;padding:0 6px;background:${tint};${ROW}"><span style="${tx(TEXT.xs, ink, 700)}">${esc(name.toUpperCase())}</span></div>
      ${(SHEET_CALLS[name] ?? [])
        .map(
          ([code, play, formation]) =>
            `<div style="height:18px;padding:0 6px;border-bottom:1px solid ${RULE};${ROW}gap:6px;">
              <span style="width:18px;flex-shrink:0;text-align:right;">${mono(code, TEXT.xs, INK)}</span>
              <span style="flex:1;min-width:0;${tx(TEXT.xs, INK)}${CLIP}">${esc(play)}</span>
              ${small ? "" : `<span style="${tx(TEXT.xs, GREY)}flex-shrink:0;">${esc(formation)}</span>`}
            </div>`,
        )
        .join("")}
    </div>`;
  };
  const column = (names: readonly string[]) =>
    `<div style="flex:1;min-width:0;${COL}gap:10px;">${names.map(section).join("")}</div>`;
  const notes = `<div style="width:22%;flex-shrink:0;${COL}border-left:1px solid ${RULE};padding:0 0 0 8px;box-sizing:border-box;">
      <span style="${tx(TEXT.xs, GREY, 600)}">NOTES</span>
      ${Array.from({ length: 14 }, () => `<div style="height:18px;border-bottom:1px solid ${RULE};flex-shrink:0;"></div>`).join("")}
    </div>`;
  return page(
    sw,
    sh,
    `${sheetHead(`${PLAN_NAME} — Offensive coordinator`, `Prepared 13 Sep 2026 · Offense`, small)}
    <div style="flex:1;min-height:0;${ROW}align-items:stretch;gap:12px;overflow:hidden;">
      ${column(["Openers", "Two-minute"])}${column(["3rd down", "Red zone"])}${small ? "" : notes}
    </div>`,
  );
}

function wristbandSheet(sw: number): string {
  const sh = Math.round((sw * 11) / 8.5);
  const inch = sw / 8.5;
  const cw = Math.round(2.1 * inch);
  const ch = Math.round(1.4 * inch);
  const cell = ([code]: readonly [string, string], i: number) =>
    `<div style="width:${cw}px;height:${ch}px;border:1px dashed ${GREY};padding:4px;${COL}gap:2px;box-sizing:border-box;overflow:hidden;">
      ${code ? `<span style="${tx(TEXT.lg, INK, 700)}">${esc(code)}</span>${fieldSvg(LIGHT, LIBRARY[i % LIBRARY.length]!, { w: cw - 10, h: ch - 30, thumb: true })}` : ""}
    </div>`;
  const cells = [...BAND_CALLS, ["", ""] as const, ["", ""] as const];
  return page(
    sw,
    sh,
    `${sheetHead(`${PLAN_NAME} — Wristband`, "Insert 1 of 1 · 6 calls")}
    <div style="display:grid;grid-template-columns:${cw}px ${cw}px;grid-auto-rows:${ch}px;flex-shrink:0;">${cells.map(cell).join("")}</div>
    <div style="${ROW}gap:8px;flex-shrink:0;margin-top:6px;">
      <div style="width:${Math.round(inch)}px;height:6px;background:${INK};flex-shrink:0;"></div>
      <span style="${tx(TEXT.xs, GREY)}">1 in · print at 100 % (Actual size)</span>
    </div>`,
  );
}

function binderSheet(sw: number): string {
  const sh = Math.round((sw * 11) / 8.5);
  const inch = sw / 8.5;
  const gutter = Math.round(inch * 0.5);
  const holes = [0.18, 0.5, 0.82]
    .map((at) => `<div style="position:absolute;left:${Math.round(gutter / 2 - 6)}px;top:${Math.round(sh * at - 6)}px;width:12px;height:12px;border-radius:${R.pill}px;background:${LIGHT.desk};"></div>`)
    .join("");
  // The cover, the binder's first page: the product, the playbook, its season.
  return `<div style="width:${sw}px;height:${sh}px;background:#ffffff;padding:0 0 0 ${gutter}px;${COL}align-items:center;justify-content:center;gap:10px;box-shadow:0 8px 28px rgba(0, 0, 0, 0.35);box-sizing:border-box;flex-shrink:0;overflow:hidden;position:relative;">
    ${holes}
    <span style="${tx(TEXT.xs, GREY)}letter-spacing:2px;">CHALK</span>
    <span style="${tx(TEXT.lg, INK, 700)}">Stick Family Playbook</span>
    ${mono("2026 season · 9 plays", TEXT.xs, INK)}
  </div>`;
}

function handoutSheet(sw: number, cards = 2): string {
  const sh = Math.round((sw * 11) / 8.5);
  const small = sw < 300;
  const pad = Math.round(sw / 17);
  const cardH = Math.floor((sh - pad * 2 - 10) / 2);
  const card = (play: Play, cls: string, lines: readonly string[]) => {
    const fieldH = small ? cardH - 24 : Math.round(cardH * 0.56);
    return `<div style="height:${cardH}px;border:1px solid ${RULE};padding:${small ? 4 : 8}px;${COL}gap:${small ? 2 : 6}px;box-sizing:border-box;overflow:hidden;">
      <div style="${ROW}justify-content:space-between;gap:6px;flex-shrink:0;">
        <span style="${tx(TEXT.xs, INK, 700)}${CLIP}">${esc(play.name)}</span>
        ${small ? "" : `<span style="${tx(TEXT.xs, GREY)}flex-shrink:0;">${esc(cls)}</span>`}
      </div>
      ${fieldSvg(LIGHT, play, { w: sw - pad * 2 - (small ? 10 : 18), h: fieldH, thumb: small })}
      ${small ? "" : lines.map((line) => `<span style="${tx(TEXT.xs, INK)}${CLIP}">${esc(line)}</span>`).join("")}
    </div>`;
  };
  return page(
    sw,
    sh,
    `${card(STICK, "Offense · Quick Pass", ["Y  Stick at 6, sit against zone", "Z  Speed out at 5", "H  Flat, get width"])}
    ${cards > 1 ? card(LIBRARY[1]!, "Offense · Quick Pass", ["X  Shallow under at 2", "Y  Shallow over at 4", "H  Rail up the sideline"]) : ""}`,
    pad,
  );
}

/** The Game plan source, chosen, with its plan, section and copy. */
const planLook = {
  source: 2,
  sourceNote: PLAN_NAME,
  sourceBlock: planBlock,
  fits: (name: string) => takesMany(name),
  oneNote: "One play",
  footNote: SAVE_NOTE,
} as const;

export const CALL_SHEET_LOOK: PrintLook = {
  ...planLook,
  format: "Coordinator call sheet",
  formatNote: "Letter",
  pages: "1 page",
  caption: "letter landscape · 0.4 in margins · 15 calls",
  summary: [
    ["Format", "Coordinator call sheet"],
    ["Source", `${PLAN_NAME} · Offense · 6 plays`],
    ["Copy", PREPARED],
    ["Paper", "Letter landscape · 0.4 in margins"],
  ],
  sheet: callSheetSheet,
  options: callSheetOptions,
};

export const WRISTBAND_LOOK: PrintLook = {
  ...planLook,
  format: "Wristband",
  formatNote: "Letter",
  pages: "1 page",
  portrait: true,
  caption: "letter portrait · half-inch margins · 1 insert",
  summary: [
    ["Format", "Wristband"],
    ["Source", `${PLAN_NAME} · Offense · 6 plays`],
    ["Copy", PREPARED],
    ["Paper", "Letter portrait · half-inch margins"],
  ],
  sheet: wristbandSheet,
  options: wristbandOptions,
};

export const BINDER_LOOK: PrintLook = {
  source: 3,
  sourceNote: "9",
  bookCount: "9",
  sourceBlock: orderBlock,
  fits: (name: string) => takesMany(name),
  oneNote: "One play",
  format: "Binder playbook",
  formatNote: "Letter",
  pages: "14 pages",
  portrait: true,
  caption: "letter portrait · half-inch margins · half-inch gutter",
  summary: [
    ["Format", "Binder playbook"],
    ["Source", "Stick Family · 9 plays · in install order"],
    ["Paper", "Letter portrait · half-inch margins"],
  ],
  footNote: SAVE_NOTE,
  sheet: binderSheet,
  options: binderOptions,
};

export const HANDOUT_LOOK: PrintLook = {
  ...planLook,
  format: "Handout",
  formatNote: "Letter",
  pages: "3 pages",
  portrait: true,
  caption: "letter portrait · half-inch margins · 2-up",
  summary: [
    ["Format", "Handout"],
    ["Source", `${PLAN_NAME} · Offense · 6 plays`],
    ["Copy", PREPARED],
    ["Paper", "Letter portrait · half-inch margins"],
  ],
  sheet: handoutSheet,
  options: (p, d) => handoutOptions(p, d),
};

/** The Handout of the open Play on an iPhone: its first Options show above Print, the rest scroll. */
export const PHONE_HANDOUT_LOOK: PrintLook = {
  source: 0,
  format: "Handout",
  pages: "1 page",
  portrait: true,
  caption: "letter portrait · half-inch margins · 2-up",
  summary: [],
  footNote: SAVE_NOTE,
  sheet: (sw) => handoutSheet(sw, 1),
  options: (p, d) => handoutOptions(p, d, true),
};

/* --------------------------------------------------------------------------
 * Sheets of states
 * ------------------------------------------------------------------------ */

type StateTile = readonly [title: string, text: string, inner: string];

function stateSheet(p: ThemePalette, title: string, sub: string, tiles: readonly StateTile[]): string {
  const card = ([name, text, inner]: StateTile) =>
    `<div style="flex:1;min-width:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.border};${COL}overflow:hidden;box-sizing:border-box;">
      <div style="padding:12px 16px;border-bottom:1px solid ${p.border};${COL}gap:2px;">
        <span style="${tx(TEXT.md, p.ink, 600)}">${esc(name)}</span>
        <span style="${tx(TEXT.sm, p.muted)}">${esc(text)}</span>
      </div>
      <div style="flex:1;background:${p.field};${COL}align-items:center;justify-content:center;padding:18px;">${inner}</div>
    </div>`;
  const row = (items: readonly StateTile[]) =>
    `<div style="flex:1;${ROW}align-items:stretch;gap:18px;min-height:0;">${items.map(card).join("")}</div>`;
  return `<div style="flex:1;background:${p.desk};padding:28px;${COL}gap:18px;box-sizing:border-box;min-height:0;">
    ${pageTitle(p, title, sub)}
    ${row(tiles.slice(0, 3))}
    ${row(tiles.slice(3, 6))}
  </div>`;
}

/** An icon in a tile over one sentence: a page with nothing else to show. */
function message(p: ThemePalette, icon: string, text: string, tone: "plain" | "error" = "plain"): string {
  return `<div style="width:320px;${COL}align-items:center;gap:12px;">
    <div style="width:${SIZE.touch}px;height:${SIZE.touch}px;border-radius:${R.panel}px;background:${tone === "error" ? p.errorTint : p.well};border:1px solid ${tone === "error" ? p.error : p.border};${ROW}justify-content:center;box-sizing:border-box;">${svgIcon(icon, tone === "error" ? p.error : p.muted, 20)}</div>
    <span style="${tx(TEXT.md, p.ink, 500)}text-align:center;">${esc(text)}</span>
  </div>`;
}

function panel(p: ThemePalette, width: number, inner: string, extra = ""): string {
  return `<div style="width:${width}px;padding:14px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${COL}gap:10px;box-sizing:border-box;${extra}">${inner}</div>`;
}

/**
 * What Share opens: one panel. The link comes first, because making it is
 * what Share is for; Present, Print and the exports sit under it. Versions
 * live in the app menu.
 */
export function sharePanel(p: ThemePalette, d: Dims, width = 360, extra = ""): string {
  return panel(
    p,
    width,
    `<div style="${COL}gap:3px;">
       <span style="${tx(TEXT.md, p.ink, 600)}">Share Link</span>
       <span style="${tx(d.small, p.muted)}">Publishes a sanitized snapshot: notes, assignments, and Playbook ownership stay private.</span>
     </div>
     ${input(p, d, "Address", "https://chalk.example/s/8fK2mT#Qx7vB…", { readOnly: true })}
     <div style="${ROW}gap:8px;justify-content:space-between;">
       <span style="${tx(d.body, p.error, 500)}">Revoke</span>
       <div style="${ROW}gap:8px;">${button(p, d, "Update shared version")}${button(p, d, "Copy link", "primary")}</div>
     </div>
     ${divider(p, "0 -14px")}
     <div style="${COL}gap:2px;margin:-4px -10px -10px;">${menuRows(p, d, [
       { label: "Present", key: "P", icon: ICONS.present },
       { label: "Print…", key: "⌘P", icon: ICONS.print },
       { label: "Export PNG", icon: ICONS.download },
       { label: "Export SVG", icon: ICONS.download },
     ])}</div>`,
    extra,
  );
}

export function shareStates(p: ThemePalette, d: Dims): string {
  const sender = sharePanel(p, d);
  const loading = `<div style="${COL}align-items:center;gap:12px;">
    <div style="width:22px;height:22px;border-radius:${R.pill}px;border:2px solid ${p.active};border-top:2px solid ${p.accentText};box-sizing:border-box;"></div>
    <span style="${tx(TEXT.md, p.inkSoft)}">Opening the publication…</span>
  </div>`;
  return stateSheet(p, "The page a Share Link opens: its states", "One sentence each, centred where the field would be. The last tile is the Share panel, where the link is made.", [
    ["Opening", "While the publication loads.", loading],
    ["Revoked", "The Coach took the link back.", message(p, ICONS.link, "This Share Link has been revoked.", "error")],
    ["Expired", "The link ran out.", message(p, ICONS.clock, "This Share Link has expired.")],
    ["Not valid", "No publication, or the wrong secret.", message(p, ICONS.warning, "This Share Link is not valid.", "error")],
    ["Address cut short", "The part after # is missing.", message(p, ICONS.link, "This Share Link needs its full address, including the part after #. Anyone with the complete link can view the publication.")],
    ["Where the link comes from", "Share, in the tab bar, opens this panel on the sender's side.", sender],
  ]);
}

/* --------------------------------------------------------------------------
 * Sign-in: Settings, Account
 * ------------------------------------------------------------------------ */

const INVITE = "Invitation-only. Chalk emails a six-digit code to this device — it does not use a password or a magic link.";

function codeBoxes(p: ThemePalette, d: Dims, digits: string, error = false): string {
  const cells = Array.from({ length: 6 }, (_, i) => {
    const ch = digits[i] ?? "";
    const here = i === digits.length;
    return `<div style="flex:1;height:${SIZE.touch}px;border-radius:${R.control}px;background:${p.well};border:1px solid ${error ? p.error : here ? p.accentText : p.borderStrong};${ROW}justify-content:center;box-sizing:border-box;">${ch ? mono(ch, TEXT.lg, p.ink) : here ? `<div style="width:1px;height:18px;background:${p.accentText};"></div>` : ""}</div>`;
  }).join("");
  return `<div style="${ROW}gap:8px;">${cells}</div>`;
}

type AccountStep = "email" | "code" | "codeError" | "in";

/** What the "Cloud sync" card holds at each step. */
function accountForm(p: ThemePalette, d: Dims, step: AccountStep): string {
  const passkey = iconButton(p, d, ICONS.passkey, "Sign in with a passkey", d.touch);
  if (step === "email") {
    return `<span style="${tx(d.small, p.muted)}">${esc(INVITE)}</span>
      <div style="${ROW}gap:8px;align-items:flex-end;">${input(p, d, "Email", EMAIL)}${button(p, d, "Email me a code", "primary")}</div>
      ${divider(p)}
      <div style="${ROW}">${passkey}</div>`;
  }
  if (step === "code" || step === "codeError") {
    const bad = step === "codeError";
    return `<span style="${tx(d.body, p.ink)}">Enter the six-digit code from your email.</span>
      ${codeBoxes(p, d, bad ? "419027" : "4190", bad)}
      ${bad ? `<div style="${ROW}gap:6px;">${svgIcon(ICONS.warning, p.error, 13)}<span style="${tx(d.small, p.error, 500)}">That code did not match.</span></div>` : ""}
      <div style="${ROW}gap:8px;">${button(p, d, "Verify code", "primary", true)}</div>
      ${divider(p)}
      <div style="${ROW}">${passkey}</div>`;
  }
  return `<span style="${tx(d.body, p.ink)}">Signed in as ${esc(EMAIL)}. Cloud sync is synced.</span>
    <div style="${ROW}gap:8px;">${button(p, d, "Sync now")}${button(p, d, "Conflict Inbox (2)")}</div>
    <div style="${ROW}gap:7px;">${svgIcon(ICONS.passkey, p.ready, 14)}<span style="${tx(d.small, p.muted)}">A passkey is enrolled on this device.</span></div>
    ${divider(p)}
    <div style="${ROW}"><span style="${tx(d.body, p.error, 500)}">Sign out</span></div>`;
}

function settingsCard(p: ThemePalette, d: Dims, title: string, hint: string, inner: string): string {
  return `<div style="padding:14px;border-radius:${R.panel}px;border:1px solid ${p.border};${COL}gap:10px;flex-shrink:0;">
    <div style="${COL}gap:2px;">
      <span style="${tx(d.body, p.ink, 600)}">${esc(title)}</span>
      <span style="${tx(d.small, p.muted)}">${esc(hint)}</span>
    </div>
    ${inner}
  </div>`;
}

export const ACCOUNT_SUB = "Sign-in, sync and backups for your playbooks.";

/** The Account page of Settings: "Cloud sync" over "Backup". */
export function accountBody(p: ThemePalette, d: Dims, step: AccountStep): string {
  return `${settingsCard(p, d, "Cloud sync", "Sign in to keep your playbooks in sync across devices.", accountForm(p, d, step))}
    ${settingsCard(p, d, "Backup", "A file of every Playbook on this device.", `<div style="${ROW}">${iconButton(p, d, ICONS.download, "Back up Playbooks…", d.touch)}</div>`)}`;
}

export function accountStates(p: ThemePalette, d: Dims): string {
  const formPanel = (step: AccountStep) => panel(p, 380, accountForm(p, d, step));
  const signOut = panel(
    p,
    360,
    `<span style="${tx(TEXT.md, p.ink, 600)}">Keep this device's Playbooks, or remove local data?</span>
     <div style="${ROW}gap:8px;justify-content:flex-end;">${button(p, d, "Remove local data")}${button(p, d, "Keep local data", "primary")}</div>`,
  );
  const offline = `<div style="width:380px;padding:10px 12px;border-radius:${R.panel}px;background:${p.popover};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${ROW}gap:10px;align-items:flex-start;box-sizing:border-box;">
    ${svgIcon(ICONS.cloud, p.warn, 16)}
    <span style="${tx(d.body, p.ink)}">Offline. Everything you draw saves on this device and syncs when the connection returns.</span>
  </div>`;
  return stateSheet(p, "Account: every state", "Chalk opens straight into the editor and works without an account. Sign-in lives in Settings, under Account.", [
    ["Signed out", "Nothing syncs. The sync state reads \"local\".", formPanel("email")],
    ["Code sent", "A wrong code turns the boxes red and keeps what was typed.", formPanel("codeError")],
    ["Signed in", "Sync, the Conflict Inbox, the passkey and the way out.", formPanel("in")],
    ["Signing out", "Asked once, before anything is removed.", signOut],
    ["Not configured", "A build with no cloud.", message(p, ICONS.cloud, "Cloud sign-in is not configured. Editing on this device still works.")],
    ["Offline", "A notice at the bottom of the field. It leaves when the connection returns.", offline],
  ]);
}

/** Settings, Account as a full sheet on a phone, at the code step. */
export function phoneAccount(p: ThemePalette, d: Dims): string {
  return `<div style="height:${d.bar}px;padding:0 14px 0 4px;background:${p.chromeAlt};border-bottom:1px solid ${p.border};${ROW}gap:4px;flex-shrink:0;box-sizing:border-box;">
      ${tile(p, d, ICONS.back)}
      <div style="flex:1;min-width:0;">${pageTitle(p, "Account", ACCOUNT_SUB)}</div>
      <span style="${tx(d.body, p.accentText, 600)}">Done</span>
    </div>
    <div style="flex:1;padding:16px;${COL}gap:14px;min-height:0;overflow:hidden;box-sizing:border-box;">
      ${accountBody(p, d, "code")}
      <div style="${ROW}gap:8px;padding:0 2px;">${svgIcon(ICONS.info, p.muted, 14)}<span style="${tx(d.small, p.muted)}">Your Playbooks stay on this iPhone until you sign in.</span></div>
    </div>`;
}


/* --------------------------------------------------------------------------
 * The Conflict Inbox
 * ------------------------------------------------------------------------ */

/** The note under the inbox's title: words the app shows today. */
const INBOX_NOTE = "Both branches are kept. Unrelated Plays keep syncing.";

/** This device dropped Z's route; the other device added a defense. */
const THIS_COPY: Play = { ...STICK, paths: STICK.paths.filter((path) => path.who !== "Z"), opp: [], oppZones: [] };
const OTHER_COPY: Play = STICK;

interface InboxCopy {
  readonly label: string;
  readonly device: string;
  readonly counts: string;
  readonly play: Play;
  readonly keep: string;
  readonly selected: boolean;
}

const COPIES: readonly InboxCopy[] = [
  { label: "This device", device: "MacBook Air · 9:41 AM", counts: "11P · 4R", play: THIS_COPY, keep: "Use this device's version", selected: true },
  { label: "Other device", device: "iPad · 9:38 AM", counts: "22P · 5R", play: OTHER_COPY, keep: "Use the other version", selected: false },
];

const INBOX_PLAYS: readonly (readonly [name: string, note: string])[] = [
  [PLAY_NAME, "Changed on iPad"],
  ["Mesh Rail", "Changed on iPad"],
];

/**
 * One copy of the Play: whose it is, when it was saved, its diagram, and
 * the button that keeps it. The copy picked as the base for Combine
 * manually carries a blue edge.
 */
function inboxCopy(p: ThemePalette, d: Dims, copy: InboxCopy, diagramW: number, diagramH: number): string {
  return `<div style="flex:1;min-width:0;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${copy.selected ? p.accentText : p.border};${COL}overflow:hidden;box-sizing:border-box;">
    <div style="padding:10px 12px;${COL}gap:2px;">
      <div style="${ROW}justify-content:space-between;gap:8px;">
        <span style="${tx(d.body, p.ink, 600)}">${esc(copy.label)}</span>
        ${mono(copy.counts, d.small, p.muted)}
      </div>
      <span style="${tx(d.small, p.muted)}${CLIP}">${esc(copy.device)}</span>
    </div>
    <div style="height:${diagramH}px;background:${p.field};border-top:1px solid ${p.border};border-bottom:1px solid ${p.border};overflow:hidden;">${fieldSvg(p, copy.play, { w: diagramW, h: diagramH, thumb: true })}</div>
    <div style="padding:10px 12px;${ROW}">${button(p, d, esc(copy.keep), "secondary", true)}</div>
  </div>`;
}

function inboxPlayRow(p: ThemePalette, d: Dims, name: string, note: string, on: boolean): string {
  return `<div style="padding:7px 9px;border-radius:${R.control}px;background:${on ? p.active : "transparent"};${rowEdge(p, on ? "active" : "none")}${COL}gap:1px;flex-shrink:0;box-sizing:border-box;">
    <span style="${tx(d.body, on ? p.ink : p.inkSoft, on ? 500 : 400)}${CLIP}">${esc(name)}</span>
    <span style="${tx(d.small, p.muted)}${CLIP}">${esc(note)}</span>
  </div>`;
}

/**
 * The Conflict Inbox as a dialog over the dimmed editor: the Plays that
 * differ on the left, the two copies of the chosen one side by side, and
 * the ways to settle it under them.
 */
export function conflictInboxDialog(p: ThemePalette): string {
  const d = DEV.desktop.d;
  return `<div style="width:760px;border-radius:${R.panel}px;background:${p.chrome};border:1px solid ${p.borderStrong};box-shadow:${p.popoverShadow};${COL}overflow:hidden;box-sizing:border-box;">
    <div style="height:56px;padding:0 14px 0 22px;border-bottom:1px solid ${p.border};${ROW}justify-content:space-between;flex-shrink:0;box-sizing:border-box;">
      ${pageTitle(p, "Conflict Inbox", INBOX_NOTE)}
      ${tile(p, d, ICONS.close)}
    </div>
    <div style="${ROW}align-items:stretch;">
      <div style="width:200px;background:${p.chromeAlt};border-right:1px solid ${p.border};padding:12px 10px;${COL}gap:4px;box-sizing:border-box;flex-shrink:0;">
        <span style="${tx(d.small, p.muted, 500)}padding:0 9px 6px;">2 Plays</span>
        ${INBOX_PLAYS.map(([name, note], i) => inboxPlayRow(p, d, name, note, i === 0)).join("")}
      </div>
      <div style="flex:1;min-width:0;padding:18px;${COL}gap:14px;">
        <div style="${ROW}align-items:stretch;gap:12px;">${COPIES.map((copy) => inboxCopy(p, d, copy, 254, 168)).join("")}</div>
        <div style="${ROW}gap:8px;">${button(p, d, "Keep both as separate Plays")}${button(p, d, "Combine manually", "quiet")}</div>
      </div>
    </div>
  </div>`;
}

/**
 * The Conflict Inbox on an iPhone: a full sheet. The Plays that differ sit
 * in a row of chips, and the two copies stack, each with its own button.
 */
export function phoneConflictInbox(p: ThemePalette): string {
  const d = DEV.phone.d;
  const chip = (name: string, on: boolean) =>
    `<div style="height:${d.ctl}px;padding:0 14px;border-radius:${R.control}px;background:${on ? p.active : p.well};${rowEdge(p, on ? "active" : "none")}${ROW}${tx(d.body, on ? p.ink : p.inkSoft, on ? 500 : 400)}white-space:nowrap;box-sizing:border-box;flex-shrink:0;">${esc(name)}</div>`;
  return `<div style="height:${d.bar}px;padding:0 16px;background:${p.chromeAlt};border-bottom:1px solid ${p.border};${ROW}gap:4px;flex-shrink:0;box-sizing:border-box;">
      <span style="flex:1;${tx(TEXT.lg, p.ink, 600)}">Conflict Inbox</span>
      <span style="${tx(d.body, p.accentText, 600)}">Close</span>
    </div>
    <div style="flex:1;padding:12px 16px;background:${p.chrome};${COL}gap:12px;min-height:0;overflow:hidden;box-sizing:border-box;">
      <span style="${tx(d.small, p.muted)}">${esc(INBOX_NOTE)}</span>
      <div style="${ROW}gap:8px;flex-shrink:0;">${INBOX_PLAYS.map(([name], i) => chip(name, i === 0)).join("")}</div>
      ${COPIES.map((copy) => `<div style="${COL}flex-shrink:0;">${inboxCopy(p, d, copy, 356, 112)}</div>`).join("")}
      <div style="${ROW}gap:8px;flex-shrink:0;">${button(p, d, "Keep both as separate Plays", "secondary", true)}${button(p, d, "Combine manually", "quiet")}</div>
    </div>`;
}
