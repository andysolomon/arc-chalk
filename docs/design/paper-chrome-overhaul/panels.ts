/**
 * Inspector bodies. Each takes a `Dims`, so the docked desktop inspector, the
 * iPad's sliding inspector and the phone's sheet show the same rows in the
 * same order at the right size.
 */
import {
  ICONS,
  STYLE,
  actionRow,
  addableRow,
  esc,
  mono,
  pickerWell,
  pill,
  scrubWell,
  sectionTitle,
  segmented,
  svgIcon,
  tx,
} from "./primitives";
import { RADIUS, TEXT, type Dims, type ThemePalette } from "./tokens";

const { ROW, COL, CLIP } = STYLE;
const R = RADIUS;

function section(p: ThemePalette, d: Dims, inner: string, gap = d.gap): string {
  return `<div style="padding:${d.pad}px;border-bottom:1px solid ${p.border};${COL}gap:${gap}px;flex-shrink:0;">${inner}</div>`;
}

function token(p: ThemePalette, d: Dims, letter: string): string {
  const s = d.touch ? 28 : 22;
  return `<div style="width:${s}px;height:${s}px;border-radius:${R.pill}px;background:${p.accent};${ROW}justify-content:center;${tx(TEXT.xs, p.onAccent, 700)}flex-shrink:0;">${letter}</div>`;
}

function iconStrip(p: ThemePalette, d: Dims, icons: readonly string[]): string {
  return `<div style="${ROW}gap:4px;">${icons
    .map(
      (ic) =>
        `<div style="flex:1;height:${d.ctl}px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:center;">${svgIcon(ic, p.inkSoft, d.icon)}</div>`,
    )
    .join("")}</div>`;
}

function quickGrid(
  p: ThemePalette,
  d: Dims,
  rows: readonly (readonly (readonly [string, boolean])[])[],
): string {
  return rows
    .map(
      (items) =>
        `<div style="${ROW}gap:${d.touch ? 8 : 5}px;">${items
          .map(([label, active]) =>
            /* An empty label holds a column open, so a short last row keeps the grid. */
            label === ""
              ? `<div style="flex:1;"></div>`
              : `<div style="flex:1;height:${d.ctl}px;border-radius:${R.control}px;background:${active ? p.accent : p.well};${tx(d.body, active ? p.onAccent : p.inkSoft, active ? 600 : 400)}${ROW}justify-content:center;">${esc(label)}</div>`,
          )
          .join("")}</div>`,
    )
    .join("");
}

function checkRow(p: ThemePalette, d: Dims, label: string, key: string): string {
  return `<div style="height:${d.touch ? d.ctl : 24}px;padding:0 2px;${ROW}justify-content:space-between;">
    <div style="${ROW}gap:8px;">
      <div style="width:16px;height:16px;border-radius:${R.control}px;background:${p.accent};${ROW}justify-content:center;">${svgIcon(ICONS.check, p.onAccent, 10, 2)}</div>
      <span style="${tx(d.body, p.inkSoft)}">${esc(label)}</span>
    </div>
    ${d.touch ? "" : mono(key, d.small, p.muted)}
  </div>`;
}

function identity(
  p: ThemePalette,
  d: Dims,
  letter: string,
  name: string,
  unit: "offense" | "defense",
): string {
  return `<div style="${ROW}gap:8px;">
    ${svgIcon(ICONS.back, p.muted, d.touch ? 16 : 13)}
    ${token(p, d, letter)}
    <span style="${tx(d.title, p.ink, 600)}${CLIP}">${esc(name)}</span>
    <div style="margin-left:auto;">${unit === "defense" ? pill("Defense", p.defense, p.defenseTint) : pill("Offense", p.offense, p.offenseTint)}</div>
  </div>`;
}

const k = (d: Dims, key: string) => (d.touch ? "" : key);

export function idleBody(p: ThemePalette, d: Dims): string {
  const roster = [
    ["X", "Fade · 14 yd", "WR"],
    ["H", "Flat · 4 yd", "Slot"],
    ["Y", "Stick · 6 yd", "TE"],
    ["Z", "Slant · 5 yd", "WR"],
    ["Q", "Read Stick, then Flat", "QB"],
    ["F", "Check release", "RB"],
  ];
  const rows = roster
    .map(
      ([letter, desc, role]) =>
        `<div style="height:${d.ctl}px;padding:0 6px;border-radius:${R.control}px;${ROW}gap:9px;">
          <div style="width:20px;height:20px;border-radius:${R.pill}px;border:1.4px solid ${p.inkSoft};${ROW}justify-content:center;${tx(TEXT.xs, p.ink, 700)}flex-shrink:0;box-sizing:border-box;">${letter}</div>
          <span style="flex:1;${tx(d.body, p.ink)}${CLIP}">${esc(desc)}</span>
          <span style="${tx(d.small, p.muted)}flex-shrink:0;">${role}</span>
        </div>`,
    )
    .join("");
  return `
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Play call", "This play")}
       ${pickerWell(p, d, "Stick", "Concept")}
       ${pickerWell(p, d, "Slide left", "Line call")}`,
      8,
    )}
    ${section(p, d, `${sectionTitle(p, d, "Assignments", "6 of 11")}<div style="${COL}gap:2px;">${rows}</div>`, 6)}
    ${addableRow(p, d, "Defensive adjustments")}
    ${addableRow(p, d, "Coaching notes")}
  `;
}

export function playerBody(
  p: ThemePalette,
  d: Dims,
  opts: { readonly header?: boolean } = {},
): string {
  const swatches = [p.accent, "#ef4444", "#f59e0b", "#10b981", "#a855f7"]
    .map(
      (c, i) =>
        `<div style="width:${d.touch ? d.ctl : 20}px;height:${d.touch ? d.ctl : 20}px;border-radius:${R.control}px;background:${c};border:${i === 0 ? `2px solid ${p.ink}` : `1px solid ${p.borderStrong}`};box-sizing:border-box;"></div>`,
    )
    .join("");
  return `
    ${section(
      p,
      d,
      `${opts.header === false ? "" : identity(p, d, "Y", "Tight end", "offense")}
       <div style="${ROW}gap:6px;">
         ${scrubWell(p, d, "ID", "Y", "", d.touch ? "0 0 84px" : "0 0 68px")}
         ${scrubWell(p, d, "Tag", "Y-Stick")}
       </div>
       ${iconStrip(p, d, [ICONS.flipH, ICONS.mirror, ICONS.reset, ICONS.trash])}`,
      9,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Draw")}
       ${actionRow(p, d, "Draw route", k(d, "R"), true)}
       ${actionRow(p, d, "Draw motion", k(d, "M"))}
       ${actionRow(p, d, "Draw block", k(d, "B"))}`,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Quick routes", "Base stem")}
       ${quickGrid(p, d, [
         [
           ["Stick", true],
           ["Flat", false],
           ["Fade", false],
         ],
         [
           ["Slant", false],
           ["Out", false],
           ["Post", false],
         ],
       ])}`,
    )}
    ${addableRow(p, d, "Alternate route")}
    ${addableRow(p, d, "Motion at snap")}
    ${addableRow(p, d, "Appearance", `<div style="${ROW}gap:7px;">${swatches}</div>`)}
  `;
}

export function routeBody(p: ThemePalette, d: Dims): string {
  return `
    ${section(
      p,
      d,
      `<div style="${ROW}gap:8px;">
         ${svgIcon(ICONS.back, p.muted, d.touch ? 16 : 13)}
         <span style="${tx(d.title, p.ink, 600)}">Y · Stick</span>
         <div style="margin-left:auto;">${pill("2 breaks", p.accentText, p.accentFill)}</div>
       </div>
       ${segmented(p, d, ["Route", "Motion", "Block"], 0)}`,
      9,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Timing and depth")}
       <div style="${ROW}gap:6px;">
         ${scrubWell(p, d, "D", "6", "yd")}
         ${scrubWell(p, d, "T", "0.0", "s")}
       </div>
       <div style="${ROW}gap:8px;height:24px;">
         <span style="${tx(d.small, p.muted)}width:40px;flex-shrink:0;">Speed</span>
         <div style="flex:1;height:4px;border-radius:${R.pill}px;background:${p.well};${ROW}position:relative;">
           <div style="width:55%;height:4px;border-radius:${R.pill}px;background:${p.accent};"></div>
           <div style="width:12px;height:12px;border-radius:${R.pill}px;background:${p.ink};border:2px solid ${p.chrome};margin-left:-6px;box-sizing:content-box;"></div>
         </div>
         <span style="${tx(d.body, p.ink)}width:30px;text-align:right;">1.0×</span>
       </div>
       ${actionRow(p, d, "Add choice branch", k(d, "C"))}
       <div style="${ROW}gap:5px;">
         ${["Flip", "Straighten"].map((l) => `<div style="flex:1;height:${d.ctl}px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:center;${tx(d.body, p.inkSoft)}">${l}</div>`).join("")}
       </div>`,
      8,
    )}
    ${addableRow(
      p,
      d,
      "Read progression",
      `${segmented(p, d, ["#1", "#2", "#3", "#4"], 0)}
       <div style="${ROW}">${scrubWell(p, d, "Cue", "Sit vs Zone · Out vs Man")}</div>`,
    )}
    ${addableRow(p, d, "Coaching note")}
    ${addableRow(p, d, "Line style and ending")}
    ${addableRow(p, d, "Hold at break")}
  `;
}

export function multiBody(p: ThemePalette, d: Dims): string {
  return `
    ${section(
      p,
      d,
      `${`<div style="${ROW}justify-content:space-between;"><span style="${tx(d.title, p.ink, 600)}">2 players selected</span><span style="${tx(d.small, p.muted)}">Y, Z</span></div>`}
       ${iconStrip(p, d, [ICONS.alignLeft, ICONS.alignCenter, ICONS.distribute, ICONS.group])}
       <div style="${ROW}gap:6px;">
         ${scrubWell(p, d, "Split", "7.5", "yd")}
         ${scrubWell(p, d, "Depth", "1.0", "yd")}
       </div>`,
      9,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Combination actions")}
       ${actionRow(p, d, "Group players", k(d, "⌘G"))}
       ${actionRow(p, d, "Stack receivers", k(d, "⇧K"))}
       ${actionRow(p, d, "Switch release", k(d, "⇧W"))}
       ${actionRow(p, d, "Mirror selection", k(d, "⇧M"))}`,
    )}
    ${addableRow(p, d, "Batch route color")}
    ${addableRow(p, d, "Defensive adjustments")}
  `;
}

export function defenderBody(p: ThemePalette, d: Dims): string {
  return `
    ${section(
      p,
      d,
      `${identity(p, d, "M", "Mike linebacker", "defense")}
       <div style="${ROW}gap:6px;">
         ${scrubWell(p, d, "ID", "M", "", d.touch ? "0 0 84px" : "0 0 68px")}
         ${scrubWell(p, d, "Tag", "Mike")}
       </div>
       ${iconStrip(p, d, [ICONS.flipH, ICONS.mirror, ICONS.reset, ICONS.trash])}`,
      9,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Assign")}
       ${actionRow(p, d, "Zone drop", k(d, "Z"), true)}
       ${actionRow(p, d, "Man coverage", k(d, "M"))}
       ${actionRow(p, d, "Blitz", k(d, "B"))}`,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Quick drops", "Cover 3")}
       ${quickGrid(p, d, [
         [
           ["Hook", true],
           ["Curl-flat", false],
           ["Flat", false],
         ],
         [
           ["Deep third", false],
           ["Deep half", false],
           ["Spy", false],
         ],
       ])}`,
    )}
    ${addableRow(p, d, "Picking his man")}
    ${addableRow(p, d, "Alignment and depth", `<div style="${ROW}gap:6px;">${scrubWell(p, d, "Depth", "4.5", "yd")}${scrubWell(p, d, "Shade", "Head up")}</div>`)}
    ${addableRow(p, d, "Appearance")}
  `;
}

/** The head of a line's panel with one of its three tabs on (board 04, 50, 51). */
function lineHead(p: ThemePalette, d: Dims, tab: number): string {
  return section(
    p,
    d,
    `<div style="${ROW}gap:8px;">
       ${svgIcon(ICONS.back, p.muted, d.touch ? 16 : 13)}
       <span style="${tx(d.title, p.ink, 600)}">Y · Stick</span>
       <div style="margin-left:auto;">${pill("2 breaks", p.accentText, p.accentFill)}</div>
     </div>
     ${segmented(p, d, ["Route", "Motion", "Block"], tab)}`,
    9,
  );
}

function note(p: ThemePalette, d: Dims, text: string): string {
  return `<span style="${tx(d.small, p.muted)}line-height:1.45;">${esc(text)}</span>`;
}

function lineRow(p: ThemePalette, d: Dims, label: string): string {
  return `<div style="height:${d.ctl}px;padding:0 ${d.touch ? 12 : 9}px;border-radius:${R.control}px;background:${p.well};${ROW}box-sizing:border-box;flex-shrink:0;">
    <span style="${tx(d.body, p.ink)}${CLIP}">${esc(label)}</span>
  </div>`;
}

function dangerButton(p: ThemePalette, d: Dims, label: string): string {
  return `<div style="height:${d.ctl}px;border-radius:${R.control}px;background:${p.well};${ROW}justify-content:center;${tx(d.body, p.error)}flex-shrink:0;">${esc(label)}</div>`;
}

/**
 * Board 50: the route's Motion tab. What the same man does before the
 * snap: his motion, whether he is moving or set when the ball is snapped,
 * its type, and the way to take it off him.
 */
export function routeMotionBody(p: ThemePalette, d: Dims): string {
  return `
    ${lineHead(p, d, 1)}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Motion")}
       ${lineRow(p, d, "Jet · moving at the snap")}
       ${segmented(p, d, ["Moving", "Set"], 0)}`,
      8,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Motion type")}
       ${quickGrid(p, d, [
         [
           ["Jet", true],
           ["Orbit", false],
           ["Across", false],
         ],
         [
           ["Return", false],
           ["Shift", false],
           ["", false],
         ],
       ])}
       ${dangerButton(p, d, "Take the motion off him")}`,
    )}
  `;
}

/**
 * Board 51: the route's Block tab. A block sits beside his route, so the
 * tab offers one without taking the route away: draw it, or pick a call.
 */
export function routeBlockBody(p: ThemePalette, d: Dims): string {
  return `
    ${lineHead(p, d, 2)}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Block", "None yet")}
       ${note(p, d, "A block sits beside his route rather than replacing it.")}
       ${actionRow(p, d, "Draw block", k(d, "B"))}`,
      8,
    )}
    ${section(
      p,
      d,
      `${sectionTitle(p, d, "Quick blocks")}
       ${quickGrid(p, d, [
         [
           ["Pull — kick", false],
           ["Pull — wrap", false],
           ["Trap", false],
         ],
         [
           ["Cut", false],
           ["Chip & release", false],
           ["Drive", false],
         ],
       ])}`,
    )}
  `;
}
