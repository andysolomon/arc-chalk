/**
 * The field drawing. One renderer and a small set of Plays, so every board
 * that shows a field shows a real, different diagram.
 *
 * Units: 13 per yard. The line of scrimmage is y = 260 and the ball is x = 280.
 * The renderer picks its viewBox from the pixel size of the box it sits in, so
 * the field fills a wide desktop stage and a tall phone stage alike.
 */
import { FONT_MONO, type ThemePalette } from "./tokens";

type Pt = readonly [number, number];

export interface Man {
  readonly l: string;
  readonly x: number;
  readonly y: number;
  readonly sq?: boolean;
}

export interface Path {
  /** Letter of the man who owns the line. */
  readonly who?: string;
  readonly pts: readonly Pt[];
  readonly end?: "arrow" | "bar" | "none";
  readonly dash?: boolean;
  readonly heavy?: boolean;
  /** Three points drawn as one curve. */
  readonly soft?: boolean;
}

export interface Zone {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

export interface Play {
  readonly id: string;
  readonly name: string;
  readonly formation: string;
  readonly type: string;
  readonly unit: "offense" | "defense";
  readonly men: readonly Man[];
  readonly paths: readonly Path[];
  /** Own zones (a defensive Play). */
  readonly zones?: readonly Zone[];
  /** The shadow: the other unit. */
  readonly opp: readonly Man[];
  readonly oppZones?: readonly Zone[];
}

const m = (l: string, x: number, y: number, sq = false): Man => ({ l, x, y, sq });
const z = (x: number, y: number, rx: number, ry: number): Zone => ({ x, y, rx, ry });

const OL: readonly Man[] = [
  m("", 280, 275, true),
  m("", 246, 275),
  m("", 218, 275),
  m("", 314, 275),
  m("", 342, 275),
];

const FRONT: readonly Man[] = [
  m("E", 218, 240),
  m("T", 258, 240),
  m("N", 302, 240),
  m("E", 342, 240),
];
const BACKERS: readonly Man[] = [m("W", 195, 198), m("M", 280, 196), m("S", 360, 205)];

const COVER3: readonly Man[] = [
  m("C", 108, 182),
  m("C", 476, 185),
  m("FS", 280, 114),
  m("SS", 342, 160),
  ...BACKERS,
  ...FRONT,
];
const COVER3_ZONES: readonly Zone[] = [z(110, 106, 68, 30), z(280, 96, 76, 32), z(450, 106, 68, 30)];

const COVER2: readonly Man[] = [
  m("C", 100, 228),
  m("C", 466, 228),
  m("S", 186, 116),
  m("S", 374, 116),
  ...BACKERS,
  ...FRONT,
];
const COVER2_ZONES: readonly Zone[] = [z(164, 106, 104, 32), z(396, 106, 104, 32)];

const COVER1: readonly Man[] = [
  m("C", 90, 236),
  m("C", 472, 236),
  m("FS", 280, 108),
  m("SS", 372, 216),
  m("W", 196, 206),
  m("M", 268, 204),
  ...FRONT,
];

const FRONT7: readonly Man[] = [...BACKERS, ...FRONT];

/** Gun Doubles Rt as dots, for the shadow behind a defensive Play. */
const OFFENSE_SHADOW: readonly Man[] = [
  ...OL,
  m("", 84, 275),
  m("", 168, 290),
  m("", 392, 288),
  m("", 476, 275),
  m("", 280, 324),
  m("", 248, 328),
];

export const STICK: Play = {
  id: "stick",
  name: "Stick — Thunder",
  formation: "Gun Doubles Rt",
  type: "Quick Pass",
  unit: "offense",
  men: [...OL, m("X", 84, 275), m("H", 168, 290), m("Y", 392, 288), m("Z", 476, 275), m("Q", 280, 324), m("F", 248, 328)],
  paths: [
    { who: "X", pts: [[84, 275], [84, 126]] },
    { who: "H", pts: [[168, 290], [168, 238], [120, 212]] },
    { who: "Y", pts: [[392, 288], [392, 178], [368, 190]] },
    { who: "Z", pts: [[476, 275], [476, 218], [434, 188]] },
    { who: "F", pts: [[248, 328], [220, 302], [212, 272]], dash: true, soft: true, end: "none" },
  ],
  opp: COVER3,
  oppZones: COVER3_ZONES,
};

export const MESH: Play = {
  id: "mesh",
  name: "Mesh Rail",
  formation: "Trips Bunch Rt",
  type: "Dropback",
  unit: "offense",
  men: [...OL, m("X", 96, 275), m("Y", 404, 275), m("H", 384, 293), m("Z", 426, 293), m("Q", 280, 324), m("F", 312, 328)],
  paths: [
    { who: "X", pts: [[96, 275], [124, 238], [340, 228]] },
    { who: "Y", pts: [[404, 275], [388, 246], [190, 238]] },
    { who: "Z", pts: [[426, 293], [426, 205], [480, 150]] },
    { who: "H", pts: [[384, 293], [462, 264], [490, 168]], soft: true },
    { who: "F", pts: [[312, 328], [298, 262], [290, 214]], end: "bar" },
  ],
  opp: COVER1,
};

export const INSIDE_ZONE: Play = {
  id: "inside-zone",
  name: "Inside Zone RPO",
  formation: "Gun Wing Lt",
  type: "Run",
  unit: "offense",
  men: [...OL, m("X", 84, 275), m("Y", 190, 290), m("H", 420, 290), m("Z", 476, 275), m("Q", 280, 324), m("F", 314, 326)],
  paths: [
    { pts: [[280, 266], [266, 250]], end: "bar" },
    { pts: [[246, 275], [232, 252]], end: "bar" },
    { pts: [[218, 275], [204, 252]], end: "bar" },
    { pts: [[314, 275], [300, 252]], end: "bar" },
    { pts: [[342, 275], [328, 252]], end: "bar" },
    { who: "Y", pts: [[190, 290], [178, 262]], end: "bar" },
    { who: "F", pts: [[314, 326], [286, 300], [262, 266], [252, 212]], heavy: true },
    { who: "X", pts: [[84, 275], [84, 232], [130, 200]] },
    { who: "H", pts: [[420, 290], [454, 302], [496, 292]], dash: true, soft: true },
    { who: "Z", pts: [[476, 275], [476, 246]], end: "bar" },
  ],
  opp: FRONT7,
};

export const FLOOD: Play = {
  id: "flood",
  name: "Flood Boot",
  formation: "I-Form Pro",
  type: "Play Action",
  unit: "offense",
  men: [...OL, m("X", 90, 275), m("Y", 372, 275), m("Z", 470, 290), m("Q", 280, 300), m("F", 280, 326), m("T", 280, 352)],
  paths: [
    { who: "Q", pts: [[280, 300], [306, 344], [412, 338]], soft: true, dash: true },
    { who: "Z", pts: [[470, 290], [470, 196], [512, 146]] },
    { who: "Y", pts: [[372, 275], [372, 202], [452, 198]] },
    { who: "F", pts: [[280, 326], [356, 304], [472, 270]] },
    { who: "X", pts: [[90, 275], [90, 182], [240, 130]] },
    { who: "T", pts: [[280, 352], [244, 322], [228, 286]], dash: true, end: "bar" },
  ],
  opp: COVER3,
  oppZones: COVER3_ZONES,
};

export const COUNTER: Play = {
  id: "counter",
  name: "Counter GT",
  formation: "Trips Wing Rt",
  type: "Run",
  unit: "offense",
  men: [...OL, m("X", 90, 275), m("Y", 372, 275), m("H", 402, 291), m("Z", 476, 275), m("Q", 280, 324), m("F", 248, 326)],
  paths: [
    { pts: [[246, 275], [252, 294], [336, 294], [364, 262]], end: "bar" },
    { pts: [[218, 275], [226, 304], [326, 304], [350, 270]] },
    { pts: [[280, 266], [262, 252]], end: "bar" },
    { pts: [[314, 275], [298, 254]], end: "bar" },
    { pts: [[342, 275], [326, 254]], end: "bar" },
    { who: "Y", pts: [[372, 275], [354, 256]], end: "bar" },
    { who: "F", pts: [[248, 326], [236, 316], [304, 300], [346, 262], [354, 212]], heavy: true },
    { who: "H", pts: [[402, 291], [420, 262]], end: "bar" },
  ],
  opp: FRONT7,
};

export const DAGGER: Play = {
  id: "dagger",
  name: "Dagger Seam",
  formation: "Gun Doubles Lt",
  type: "Dropback",
  unit: "offense",
  men: [...OL, m("X", 84, 275), m("H", 168, 290), m("Y", 392, 290), m("Z", 476, 275), m("Q", 280, 324), m("F", 312, 328)],
  paths: [
    { who: "H", pts: [[168, 290], [178, 122]] },
    { who: "X", pts: [[84, 275], [84, 162], [232, 162]] },
    { who: "Z", pts: [[476, 275], [476, 178], [452, 196]] },
    { who: "Y", pts: [[392, 290], [392, 238], [326, 232]] },
    { who: "F", pts: [[312, 328], [342, 302], [404, 288]], soft: true },
  ],
  opp: COVER2,
  oppZones: COVER2_ZONES,
};

export const VERTS: Play = {
  id: "verts",
  name: "Four Verts",
  formation: "Gun Doubles Rt",
  type: "Dropback",
  unit: "offense",
  men: [...OL, m("X", 84, 275), m("H", 168, 290), m("Y", 392, 288), m("Z", 476, 275), m("Q", 280, 324), m("F", 248, 328)],
  paths: [
    { who: "X", pts: [[84, 275], [84, 116]] },
    { who: "H", pts: [[168, 290], [198, 116]] },
    { who: "Y", pts: [[392, 288], [362, 116]] },
    { who: "Z", pts: [[476, 275], [476, 116]] },
    { who: "F", pts: [[248, 328], [262, 262], [280, 224]], end: "bar" },
  ],
  opp: COVER2,
  oppZones: COVER2_ZONES,
};

export const COVER3_SKY: Play = {
  id: "cover3-sky",
  name: "4-3 Cover 3 Sky",
  formation: "4-3 Over",
  type: "Zone",
  unit: "defense",
  men: [
    m("E", 218, 244),
    m("T", 258, 244),
    m("N", 302, 244),
    m("E", 342, 244),
    m("W", 196, 204),
    m("M", 280, 202),
    m("S", 352, 206),
    m("C", 100, 192),
    m("C", 470, 192),
    m("SS", 394, 178),
    m("FS", 280, 96),
  ],
  paths: [
    { who: "SS", pts: [[394, 178], [436, 206]] },
    { who: "C", pts: [[100, 192], [106, 128]], dash: true },
    { who: "C", pts: [[470, 192], [462, 128]], dash: true },
    { who: "W", pts: [[196, 204], [216, 176]], dash: true },
    { who: "M", pts: [[280, 202], [300, 174]], dash: true },
  ],
  zones: [z(110, 102, 70, 30), z(280, 90, 76, 28), z(450, 102, 70, 30), z(216, 172, 36, 16), z(300, 170, 36, 16), z(446, 210, 44, 18), z(118, 214, 44, 18)],
  opp: OFFENSE_SHADOW,
};

export const FIRE_ZONE: Play = {
  id: "fire-zone",
  name: "Nickel Fire Zone",
  formation: "Nickel 4-2-5",
  type: "Pressure",
  unit: "defense",
  men: [
    m("E", 222, 244),
    m("T", 262, 244),
    m("T", 298, 244),
    m("E", 338, 244),
    m("M", 250, 208),
    m("W", 318, 208),
    m("N", 398, 226),
    m("C", 96, 198),
    m("C", 470, 198),
    m("FS", 320, 122),
    m("SS", 214, 150),
  ],
  paths: [
    { who: "N", pts: [[398, 226], [356, 264]], heavy: true },
    { who: "W", pts: [[318, 208], [302, 264]], heavy: true },
    { who: "E", pts: [[222, 244], [236, 266]] },
    { who: "T", pts: [[262, 244], [246, 266]] },
    { who: "T", pts: [[298, 244], [282, 266]] },
    { who: "E", pts: [[338, 244], [374, 198]], dash: true },
    { who: "SS", pts: [[214, 150], [178, 196]], dash: true },
  ],
  zones: [z(110, 108, 70, 30), z(290, 96, 76, 28), z(450, 108, 70, 30), z(168, 206, 40, 16), z(262, 180, 36, 16), z(382, 192, 40, 16)],
  opp: OFFENSE_SHADOW,
};

export const LIBRARY: readonly Play[] = [
  STICK,
  MESH,
  INSIDE_ZONE,
  COVER3_SKY,
  FLOOD,
  FIRE_ZONE,
  COUNTER,
  DAGGER,
  VERTS,
];

export interface FieldOpts {
  /** Pixel size of the box the drawing fills. */
  readonly w: number;
  readonly h: number;
  /** Pixels on the right covered by a panel. The Play is centred in the rest. */
  readonly insetRight?: number;
  /** Letters of selected men. Their lines light too. */
  readonly sel?: readonly string[];
  /** Letter of the man whose line is selected, with handles. */
  readonly selRoute?: string;
  readonly marquee?: boolean;
  /** Small card drawing: no labels. */
  readonly thumb?: boolean;
  /** A read number beside a break. */
  readonly read?: { readonly x: number; readonly y: number; readonly n: number };
  /** A line being drawn: placed points, then a dashed reach to the cursor. */
  readonly drawing?: { readonly who: string; readonly pts: readonly Pt[]; readonly cursor: Pt };
  /** Opacity of the whole drawing, for a dimmed backdrop. */
  readonly dim?: number;
}

const n1 = (v: number) => Math.round(v * 10) / 10;

/** Defenders are drawn as letters, so their lines start clear of the letter. */
function clearOfLetter(path: Path): Path {
  const [a, b] = path.pts;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const t = Math.min(0.6, 13 / len);
  const start: Pt = [n1(a[0] + (b[0] - a[0]) * t), n1(a[1] + (b[1] - a[1]) * t)];
  return { ...path, pts: [start, ...path.pts.slice(1)] };
}

function pathD(path: Path): string {
  const p = path.pts;
  if (path.soft && p.length === 3) {
    return `M${p[0][0]} ${p[0][1]} Q${p[1][0]} ${p[1][1]} ${p[2][0]} ${p[2][1]}`;
  }
  return p.map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0]} ${pt[1]}`).join(" ");
}

function endMark(path: Path, color: string, width: number): string {
  const kind = path.end ?? "arrow";
  if (kind === "none") return "";
  const p = path.pts;
  const a = p[p.length - 2];
  const b = p[p.length - 1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  if (kind === "bar") {
    return `<line x1="${n1(b[0] + nx * 6)}" y1="${n1(b[1] + ny * 6)}" x2="${n1(b[0] - nx * 6)}" y2="${n1(b[1] - ny * 6)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  }
  const s = 9;
  const tip = [b[0] + ux * 4, b[1] + uy * 4];
  const l = [b[0] - ux * (s - 4) + nx * s * 0.5, b[1] - uy * (s - 4) + ny * s * 0.5];
  const r = [b[0] - ux * (s - 4) - nx * s * 0.5, b[1] - uy * (s - 4) - ny * s * 0.5];
  return `<polygon points="${n1(tip[0])},${n1(tip[1])} ${n1(l[0])},${n1(l[1])} ${n1(r[0])},${n1(r[1])}" fill="${color}"/>`;
}

export function fieldSvg(p: ThemePalette, play: Play, o: FieldOpts): string {
  const visW = Math.max(40, o.w - (o.insetRight ?? 0));
  const minW = o.thumb ? 500 : 480;
  const minH = o.thumb ? 300 : 330;
  const vbW = Math.max(minW, (minH * visW) / o.h);
  const vbH = (vbW * o.h) / visW;
  const totalW = (vbW * o.w) / visW;
  const x0 = 280 - vbW / 2;
  const y0 = 205 - vbH * (vbH > 420 ? 0.56 : 0.5);
  const xL = Math.max(x0 + 14, -66);
  const xR = Math.min(x0 + totalW - 14, 626);

  const sel = new Set(o.sel ?? []);
  const own = play.unit === "defense" ? p.defense : p.offense;
  const oppColor = play.unit === "defense" ? p.muted : p.defense;

  /* Yard lines every five yards, with hash ticks. */
  let lines = "";
  let ticks = "";
  const kMin = Math.ceil((y0 - 260) / 65);
  const kMax = Math.floor((y0 + vbH - 260) / 65);
  for (let k = kMin; k <= kMax; k++) {
    if (k === 0) continue;
    const y = 260 + 65 * k;
    lines += `<line x1="${n1(xL)}" y1="${y}" x2="${n1(xR)}" y2="${y}"/>`;
    ticks += `M210 ${y - 4}v8M350 ${y - 4}v8`;
  }
  const sides = `${x0 < -66 ? `<line x1="-66" y1="${n1(y0)}" x2="-66" y2="${n1(y0 + vbH)}"/>` : ""}${x0 + totalW > 626 ? `<line x1="626" y1="${n1(y0)}" x2="626" y2="${n1(y0 + vbH)}"/>` : ""}`;

  const zoneEls = (zs: readonly Zone[] | undefined, color: string, fill: string) =>
    (zs ?? [])
      .map(
        (zn) =>
          `<ellipse cx="${zn.x}" cy="${zn.y}" rx="${zn.rx}" ry="${zn.ry}" fill="${fill}" stroke="${color}" stroke-width="1.3" stroke-dasharray="4 3"/>`,
      )
      .join("");

  /* The shadow: the other unit, quiet. */
  const oppEls = play.opp
    .map((d) => {
      if (d.l) {
        return `<text x="${d.x}" y="${d.y + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="${oppColor}">${d.l}</text>`;
      }
      return d.sq
        ? `<rect x="${d.x - 7}" y="${d.y - 7}" width="14" height="14" rx="2" fill="none" stroke="${oppColor}" stroke-width="1.2" stroke-opacity="0.6"/>`
        : `<circle cx="${d.x}" cy="${d.y}" r="7.5" fill="none" stroke="${oppColor}" stroke-width="1.2" stroke-opacity="0.6"/>`;
    })
    .join("");

  const hidden = o.drawing?.who;
  const pathEls = play.paths
    .filter((path) => !(hidden && path.who === hidden))
    .map((path) => (play.unit === "defense" ? clearOfLetter(path) : path))
    .map((path) => {
      const lit = (path.who && sel.has(path.who)) || (path.who !== undefined && path.who === o.selRoute);
      const color = lit ? p.accentText : path.dash && path.end === "none" ? p.muted : p.ink;
      const width = lit ? 2.6 : path.heavy ? 2.8 : 1.9;
      return `<path d="${pathD(path)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${path.dash ? ' stroke-dasharray="5 4"' : ""}/>${endMark(path, color, width)}`;
    })
    .join("");

  const selPath = o.selRoute ? play.paths.find((path) => path.who === o.selRoute) : undefined;
  const handles = selPath
    ? selPath.pts
        .slice(1)
        .map((pt, i, arr) =>
          i === arr.length - 1
            ? `<circle cx="${pt[0]}" cy="${pt[1]}" r="4.5" fill="${p.accentText}"/>`
            : `<circle cx="${pt[0]}" cy="${pt[1]}" r="4.5" fill="${p.field}" stroke="${p.accentText}" stroke-width="2"/>`,
        )
        .join("")
    : "";

  const menEls = play.men
    .map((d) => {
      const on = d.l !== "" && sel.has(d.l);
      const ring = on
        ? `<circle cx="${d.x}" cy="${d.y}" r="16" fill="${p.accentFill}" stroke="${p.accentText}" stroke-width="1.1" stroke-dasharray="3 2"/>`
        : "";
      if (play.unit === "defense") {
        return on
          ? `${ring}<circle cx="${d.x}" cy="${d.y}" r="11" fill="${p.accent}"/><text x="${d.x}" y="${d.y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${p.onAccent}">${d.l}</text>`
          : `<text x="${d.x}" y="${d.y + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="${p.ink}">${d.l}</text>`;
      }
      if (d.sq) {
        return `<rect x="${d.x - 9}" y="${d.y - 9}" width="18" height="18" rx="2" fill="${p.field}" stroke="${p.ink}" stroke-width="1.6"/>`;
      }
      if (d.l === "") {
        return `<circle cx="${d.x}" cy="${d.y}" r="9" fill="${p.field}" stroke="${p.ink}" stroke-width="1.6"/>`;
      }
      return `${ring}<circle cx="${d.x}" cy="${d.y}" r="11" fill="${on ? p.accent : p.field}" stroke="${on ? p.accent : p.ink}" stroke-width="1.7"/><text x="${d.x}" y="${d.y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${on ? p.onAccent : p.ink}">${d.l}</text>`;
    })
    .join("");

  let marquee = "";
  if (o.marquee && sel.size > 0) {
    const picked = play.men.filter((d) => sel.has(d.l));
    const xs = picked.map((d) => d.x);
    const ys = picked.map((d) => d.y);
    const bx = Math.min(...xs) - 26;
    const by = Math.min(...ys) - 24;
    marquee = `<rect x="${bx}" y="${by}" width="${Math.max(...xs) + 26 - bx}" height="${Math.max(...ys) + 24 - by}" rx="6" fill="${p.accentFill}" stroke="${p.accentText}" stroke-width="1.2" stroke-dasharray="4 3"/>`;
  }

  const read = o.read
    ? `<circle cx="${o.read.x}" cy="${o.read.y}" r="8" fill="${p.accent}"/><text x="${o.read.x}" y="${o.read.y + 3.6}" text-anchor="middle" font-size="10" font-weight="700" fill="${p.onAccent}">${o.read.n}</text>`
    : "";

  let drawing = "";
  if (o.drawing) {
    const start = play.men.find((d) => d.l === o.drawing?.who);
    const pts: Pt[] = [[start?.x ?? 280, start?.y ?? 260], ...o.drawing.pts];
    const last = pts[pts.length - 1];
    const c = o.drawing.cursor;
    drawing = `<path d="${pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0]} ${pt[1]}`).join(" ")}" fill="none" stroke="${p.accentText}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="${last[0]}" y1="${last[1]}" x2="${c[0]}" y2="${c[1]}" stroke="${p.accentText}" stroke-width="1.8" stroke-dasharray="4 4"/>
      ${o.drawing.pts.map((pt) => `<circle cx="${pt[0]}" cy="${pt[1]}" r="4.5" fill="${p.field}" stroke="${p.accentText}" stroke-width="2"/>`).join("")}
      <circle cx="${c[0]}" cy="${c[1]}" r="6" fill="none" stroke="${p.ink}" stroke-width="1.4"/><path d="M${c[0] - 10} ${c[1]}h20M${c[0]} ${c[1] - 10}v20" stroke="${p.ink}" stroke-width="1"/>`;
  }

  const label = o.thumb
    ? ""
    : `<text x="${n1(Math.max(xL, x0 + 14) + 8)}" y="254" fill="${p.muted}" font-size="9" font-family="${FONT_MONO}">LOS · MIDDLE</text>`;

  return `<svg width="100%" height="100%" viewBox="${n1(x0)} ${n1(y0)} ${n1(totalW)} ${n1(vbH)}" preserveAspectRatio="xMidYMid meet" style="display:block;${o.dim ? `opacity:${o.dim};` : ""}">
    <g stroke="${p.border}" stroke-width="1">${lines}${sides}<path d="${ticks}"/></g>
    <line x1="${n1(xL)}" y1="260" x2="${n1(xR)}" y2="260" stroke="${own}" stroke-opacity="0.5" stroke-width="1.6" stroke-dasharray="5 4"/>
    ${label}
    ${zoneEls(play.oppZones, p.defense, p.defenseTint)}
    ${zoneEls(play.zones, p.defense, p.defenseTint)}
    ${oppEls}
    ${marquee}
    ${pathEls}
    ${handles}
    ${menEls}
    ${read}
    ${drawing}
  </svg>`;
}
