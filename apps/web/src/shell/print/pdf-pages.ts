import { PRODUCT_NAME } from "@chalk/domain";

/** One page of a PDF: a JPEG drawn over the whole page. */
export interface PdfPage {
  readonly jpeg: Uint8Array;
  /** The JPEG's own size, in pixels. */
  readonly pixels: { readonly width: number; readonly height: number };
}

/** A PDF text string in UTF-16, so a Play named "Stick — Thunder" keeps its dash. */
function pdfText(value: string): string {
  let hex = "FEFF";
  for (let i = 0; i < value.length; i += 1) {
    hex += value.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  }
  return `<${hex}>`;
}

/**
 * A PDF of pages that are each one picture (#280, W-000024 and W-000025).
 * Every page is `pagePt` in PDF points and carries its JPEG over all of it.
 * Objects run Catalog, Pages, then a Page, its image and its drawing for
 * each page, then the document's Info.
 */
export function pdfWithImages(
  pages: readonly PdfPage[],
  pagePt: { readonly width: number; readonly height: number },
  title: string,
): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: string | (() => void)) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
    if (typeof body === "string") push(body);
    else body();
    push("\nendobj\n");
  };

  const pageId = (index: number) => 3 + index * 3;
  const infoId = 3 + pages.length * 3;
  const draw = `q ${pagePt.width} 0 0 ${pagePt.height} 0 0 cm /Sheet Do Q`;
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(
    2,
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );
  pages.forEach((page, index) => {
    const id = pageId(index);
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pagePt.width} ${pagePt.height}] /Resources << /XObject << /Sheet ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`,
    );
    object(id + 1, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${page.pixels.width} /Height ${page.pixels.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
      );
      push(page.jpeg);
      push("\nendstream");
    });
    object(id + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  });
  object(infoId, `<< /Title ${pdfText(title)} /Producer (${PRODUCT_NAME}) >>`);

  const xref = length;
  const rows = offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("");
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${rows}`);
  push(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
  );
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

/** A canvas as JPEG bytes. */
export async function canvasJpeg(
  canvas: HTMLCanvasElement,
): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob) throw new Error("Could not encode the page.");
  return new Uint8Array(await blob.arrayBuffer());
}
