import { PRODUCT_NAME } from "@chalk/domain";

import { canvasJpeg, pdfWithImages } from "./pdf-pages";

/**
 * The Field sheet as a PDF file (#280, W-000024). Today's Save as PDF hands
 * the sheet to the browser's print dialog; the new shell saves the file
 * itself. The page is the sheet `printFieldHtml` prints, drawn at 200 dpi:
 * Letter on its side, half-inch margins, the Play's name and classification
 * over the field, and the product name at the foot. The field is the
 * standalone SVG the preview shows and the PNG export rasterizes.
 */
export interface FieldSheetPdfInput {
  readonly playName: string;
  readonly category: string;
  /** The field as a standalone SVG (`standaloneSvg`), as the preview shows it. */
  readonly fieldSvg: string;
}

/** Letter on its side, in PDF points. */
const PAGE_PT = { width: 792, height: 612 } as const;
const DPI = 200;
/** CSS pixels, as `printFieldHtml` sizes its text, to this page's pixels. */
const CSS_PX = DPI / 96;
const PAGE_PX = { width: 11 * DPI, height: 8.5 * DPI } as const;
const MARGIN_PX = 0.5 * DPI;
const GREY = "#8F8F8F";

export async function fieldSheetPdf(input: FieldSheetPdfInput): Promise<Blob> {
  const jpeg = await drawSheet(input);
  return pdfWithImages(
    [{ jpeg, pixels: PAGE_PX }],
    PAGE_PT,
    input.playName || "Play",
  );
}

async function drawSheet(input: FieldSheetPdfInput): Promise<Uint8Array> {
  const field = await loadImage(input.fieldSvg);
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_PX.width;
  canvas.height = PAGE_PX.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not draw the sheet.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const inner = PAGE_PX.width - MARGIN_PX * 2;
  const titleSize = 20 * CSS_PX;
  const baseline = MARGIN_PX + titleSize;
  context.textBaseline = "alphabetic";
  context.fillStyle = "#171717";
  context.font = `600 ${titleSize}px Helvetica, Arial, sans-serif`;
  context.fillText(input.playName, MARGIN_PX, baseline, inner * 0.6);
  context.fillStyle = GREY;
  context.font = `${12 * CSS_PX}px ui-monospace, Menlo, monospace`;
  context.textAlign = "right";
  context.fillText(input.category, MARGIN_PX + inner, baseline, inner * 0.38);

  // The field fills the column's width, as `svg{width:100%}` does on paper,
  // and shrinks to fit when a tall page kind would run past the margin.
  const top = baseline + 10 * CSS_PX;
  const room = PAGE_PX.height - MARGIN_PX - top - 12 * CSS_PX;
  const scale = Math.min(inner / field.width, room / field.height);
  const width = field.width * scale;
  const height = field.height * scale;
  context.drawImage(field, MARGIN_PX + (inner - width) / 2, top, width, height);

  context.fillStyle = GREY;
  context.font = `${8 * CSS_PX}px Helvetica, Arial, sans-serif`;
  context.fillText(
    PRODUCT_NAME.toUpperCase(),
    MARGIN_PX + inner,
    PAGE_PX.height - MARGIN_PX,
  );

  return canvasJpeg(canvas);
}

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
    );
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the field."));
    };
    image.src = url;
  });
}
