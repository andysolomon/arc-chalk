import { PRODUCT_NAME } from "@chalk/domain";
import { paperInches, withPreviewCss, type OutputPaper } from "@chalk/exports";

import { canvasJpeg, pdfWithImages, type PdfPage } from "./pdf-pages";

/**
 * A print document as a PDF file, built in the browser (#280, W-000025).
 * The call sheet, the wristband, the binder and the handout are HTML pages
 * that today only the print dialog turns into a PDF. Here the document is
 * laid out at the width it prints, cut into pages where it breaks, and each
 * page is drawn at 150 dpi inside its margins, the product name at its foot
 * as the printed page has it.
 */
export interface DocumentPdfInput {
  readonly html: string;
  readonly paper: OutputPaper;
  readonly mono: boolean;
  readonly title: string;
}

const DPI = 150;
const CSS_DPI = 96;
const SCALE = DPI / CSS_DPI;
/** How tall a run of pages may be drawn in one go, in CSS pixels. */
const RUN_PX = 6000;
const GREY = "#8F8F8F";
const XHTML = "http://www.w3.org/1999/xhtml";

interface Slice {
  readonly top: number;
  readonly bottom: number;
}

export async function documentPdf(input: DocumentPdfInput): Promise<Blob> {
  const { paper } = input;
  const inches = paperInches(paper);
  const gutter = paper.gutterIn ?? 0;
  const content = {
    width: Math.round((inches.width - paper.marginIn * 2 - gutter) * CSS_DPI),
    height: Math.round((inches.height - paper.marginIn * 2) * CSS_DPI),
  };
  const frame = await layOut(input.html, content.width, content.height);
  try {
    const doc = frame.contentDocument;
    if (!doc?.body) throw new Error("Could not lay out the document.");
    await doc.fonts?.ready;
    const total = Math.ceil(
      Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight),
    );
    const slices = pageSlices(doc, content.height);
    const xhtml = new XMLSerializer().serializeToString(doc.documentElement);
    const pagePx = {
      width: Math.round(inches.width * DPI),
      height: Math.round(inches.height * DPI),
    };
    const pages: PdfPage[] = [];
    for (const run of runsOf(slices)) {
      const image = await drawRun(xhtml, content.width, total, run);
      const runTop = run[0]!.top;
      for (const slice of run) {
        const canvas = document.createElement("canvas");
        canvas.width = pagePx.width;
        canvas.height = pagePx.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not draw the page.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        if (input.mono) context.filter = "grayscale(1)";
        const height = slice.bottom - slice.top;
        context.drawImage(
          image,
          0,
          (slice.top - runTop) * SCALE,
          content.width * SCALE,
          height * SCALE,
          (paper.marginIn + gutter) * DPI,
          paper.marginIn * DPI,
          content.width * SCALE,
          height * SCALE,
        );
        context.filter = "none";
        context.fillStyle = GREY;
        context.font = `${8 * SCALE}px Helvetica, Arial, sans-serif`;
        context.textAlign = "right";
        context.textBaseline = "alphabetic";
        context.fillText(
          PRODUCT_NAME.toUpperCase(),
          pagePx.width - paper.marginIn * DPI,
          pagePx.height - (paper.marginIn / 2) * DPI,
        );
        pages.push({ jpeg: await canvasJpeg(canvas), pixels: pagePx });
      }
    }
    return pdfWithImages(
      pages,
      { width: inches.width * 72, height: inches.height * 72 },
      input.title,
    );
  } finally {
    frame.remove();
  }
}

/** The document in a hidden frame, at the width its pages print. */
function layOut(
  html: string,
  width: number,
  height: number,
): Promise<HTMLIFrameElement> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("title", "Laying out the PDF");
    frame.tabIndex = -1;
    Object.assign(frame.style, {
      position: "fixed",
      left: "-20000px",
      top: "0",
      width: `${width}px`,
      height: `${height}px`,
      border: "0",
      pointerEvents: "none",
    });
    const timer = globalThis.setTimeout(() => {
      frame.remove();
      reject(new Error("The document did not load."));
    }, 15_000);
    frame.addEventListener("load", () => {
      globalThis.clearTimeout(timer);
      resolve(frame);
    });
    // The page's margins are the PDF's; the product name is drawn at each
    // page's foot instead of the footer the printer repeats. The document
    // is set before the frame joins the page, so the load that resolves
    // is the document's, not an empty page's.
    frame.srcdoc = withPreviewCss(
      html,
      `html,body{margin:0!important;padding:0!important;background:#fff!important;box-shadow:none!important}` +
        `body{width:${width}px!important;min-height:0!important}.__pf{display:none!important}`,
    );
    document.body.append(frame);
  });
}

/**
 * Where each page starts and ends, in CSS pixels down the document. Each
 * forced page break starts a page, as it does on paper; a run taller than a
 * page is cut at the last place that splits no row, card or diagram the
 * printer keeps whole.
 */
function pageSlices(doc: Document, pageHeight: number): readonly Slice[] {
  const view = doc.defaultView ?? window;
  const body = doc.body;
  const scrollTop = view.scrollY;
  const total = Math.max(doc.documentElement.scrollHeight, body.scrollHeight);
  const edges: number[] = [];
  const atoms: Slice[] = [];
  for (const node of body.querySelectorAll<Element>("*")) {
    // A diagram's own shapes are drawn with it.
    if ((node as SVGElement).ownerSVGElement) continue;
    const style = view.getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const top = rect.top + scrollTop;
    const bottom = rect.bottom + scrollTop;
    if (style.breakBefore === "page" || style.pageBreakBefore === "always") {
      edges.push(top);
    }
    if (style.breakAfter === "page" || style.pageBreakAfter === "always") {
      edges.push(bottom);
    }
    const whole =
      style.breakInside === "avoid" ||
      style.pageBreakInside === "avoid" ||
      /^(TR|IMG|P|LI|H[1-6]|svg)$/.test(node.tagName);
    if (whole && bottom - top > 0 && bottom - top < pageHeight) {
      atoms.push({ top, bottom });
    }
  }
  const stops = [...new Set([0, ...edges, total])]
    .filter((at) => at >= 0 && at <= total)
    .sort((a, b) => a - b);
  const slices: Slice[] = [];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const end = stops[i + 1]!;
    let top = stops[i]!;
    if (end - top < 4 && slices.length > 0) continue;
    while (end - top > pageHeight + 1) {
      const cut = cutBetween(atoms, top, top + pageHeight, pageHeight);
      slices.push({ top, bottom: cut });
      top = cut;
    }
    if (end - top >= 4 || slices.length === 0)
      slices.push({ top, bottom: end });
  }
  return slices;
}

/** The lowest place in a page's reach that splits nothing kept whole. */
function cutBetween(
  atoms: readonly Slice[],
  top: number,
  limit: number,
  pageHeight: number,
): number {
  const near = atoms.filter((atom) => atom.bottom > top && atom.top < limit);
  const floor = top + pageHeight * 0.3;
  const candidates = near
    .flatMap((atom) => [atom.top, atom.bottom])
    .filter((at) => at > floor && at <= limit)
    .sort((a, b) => b - a);
  for (const at of [limit, ...candidates]) {
    if (!near.some((atom) => atom.top < at - 0.5 && atom.bottom > at + 0.5)) {
      return at;
    }
  }
  return limit;
}

/** Pages grouped so each group is drawn as one picture of a safe size. */
function runsOf(slices: readonly Slice[]): readonly (readonly Slice[])[] {
  const runs: Slice[][] = [];
  for (const slice of slices) {
    const run = runs.at(-1);
    if (run && slice.bottom - run[0]!.top <= RUN_PX) run.push(slice);
    else runs.push([slice]);
  }
  return runs;
}

/**
 * A run of pages drawn as one picture: the whole document in an SVG's
 * foreignObject, cropped to the run. A `data:` address keeps the canvas
 * readable; a `blob:` one would taint it.
 */
async function drawRun(
  xhtml: string,
  width: number,
  total: number,
  run: readonly Slice[],
): Promise<HTMLImageElement> {
  const top = run[0]!.top;
  const height = Math.max(1, run.at(-1)!.bottom - top);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * SCALE}" height="${height * SCALE}" viewBox="0 ${top} ${width} ${height}">` +
    `<foreignObject x="0" y="0" width="${width}" height="${total}">${xhtml.includes(XHTML) ? xhtml : xhtml.replace("<html", `<html xmlns="${XHTML}"`)}</foreignObject></svg>`;
  const image = new Image();
  image.decoding = "sync";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Could not draw the document."));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  return image;
}
