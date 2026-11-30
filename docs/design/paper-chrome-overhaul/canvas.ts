/**
 * Lays boards out in rows for one paste into Paper.
 *
 * Paper drops everything pasted together onto the same spot, so the boards
 * go in one wrapper, each at its own left and top. Ungrouping the wrapper in
 * Paper (Ctrl+Shift+G) leaves every board as its own named frame.
 */
import type { ArtboardSpec } from "./board";
import { esc } from "./primitives";
import { DARK, FONT_SANS } from "./tokens";

const GAP_X = 120;
const GAP_Y = 180;
const MAX_ROW = 12400;

/** Sheets first, then desktop, iPad sideways, iPad upright, iPhone. */
function rank(b: ArtboardSpec): number {
  if (b.height < 900 && b.width >= 1440) return 0;
  if (b.width === 1440) return 1;
  if (b.width === 1194) return 2;
  if (b.width === 834) return 3;
  return 4;
}

export interface Placed {
  readonly board: ArtboardSpec;
  readonly x: number;
  readonly y: number;
}

export function placeBoards(boards: readonly ArtboardSpec[]): { placed: Placed[]; width: number; height: number } {
  const placed: Placed[] = [];
  let y = 0;
  let width = 0;
  for (let r = 0; r <= 4; r++) {
    const group = boards.filter((b) => rank(b) === r);
    let x = 0;
    let rowH = 0;
    for (const b of group) {
      if (x > 0 && x + b.width > MAX_ROW) {
        y += rowH + GAP_Y;
        x = 0;
        rowH = 0;
      }
      placed.push({ board: b, x, y });
      x += b.width + GAP_X;
      rowH = Math.max(rowH, b.height);
      width = Math.max(width, x - GAP_X);
    }
    if (group.length) y += rowH + GAP_Y;
  }
  return { placed, width, height: y - GAP_Y };
}

const ROOT_TAIL = `position:relative;box-sizing:border-box;">`;

export function canvasHtml(boards: readonly ArtboardSpec[]): string {
  const { placed, width, height } = placeBoards(boards);
  const inner = placed
    .map(({ board, x, y }) => {
      if (!board.html.includes(ROOT_TAIL)) throw new Error(`board ${board.number}: root style changed, cannot place it`);
      return board.html.replace(ROOT_TAIL, `position:absolute;left:${x}px;top:${y}px;box-sizing:border-box;">`);
    })
    .join("");
  return `<div layer-name="Chalk · Paper chrome kit" style="position:relative;width:${width}px;height:${height}px;">${inner}</div>`;
}

/**
 * Every board on one page, in the same rows, each under its name. This is
 * `artboards/all.html`: the overview a canvas-mcp agent renders or previews.
 * The rules in its style block are the ones `update_style` can reach;
 * `.canvas` holds the zoom.
 */
export function overviewPage(boards: readonly ArtboardSpec[]): string {
  const { placed, width, height } = placeBoards(boards);
  const frames = placed
    .map(
      ({ board: b, x, y }) =>
        `<section class="frame" data-frame="${esc(b.id)}" style="left:${x}px;top:${y}px;width:${b.width}px;">
<a class="frame-label" href="${esc(b.id)}.html">${esc(`${b.number} · ${b.title}`)}</a>
${b.html}
</section>`,
    )
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Chalk · Paper chrome kit: ${boards.length} boards</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; background: ${DARK.desk}; font-family: ${FONT_SANS}; -webkit-font-smoothing: antialiased; }
  body { padding: 48px; }
  .canvas { position: relative; width: ${width}px; height: ${height + 120}px; zoom: 0.25; }
  .frame { position: absolute; }
  .frame-label { display: block; height: 72px; font-size: 44px; line-height: 56px; color: ${DARK.muted}; text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .frame-label:hover { color: ${DARK.ink}; }
</style>
</head>
<body>
<main class="canvas">
${frames}
</main>
</body>
</html>
`;
}
