import { paperInches, type OutputPaper } from "@chalk/exports";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** The preview's own margin round each sheet (`previewCss`), in CSS pixels. */
const SHEET_MARGIN = 16;

/**
 * A print document on the desk (#280, W-000025): the pages as they print,
 * one under another, scaled down to the room the paper has. The frame lays
 * the document out at its printed width, so what the Coach reads, the page
 * count and the binder's page numbers all come from the layout that prints.
 */
export function PreviewFrame({
  html,
  paper,
  onLoad,
  frameRef,
}: {
  readonly html: string;
  readonly paper: OutputPaper;
  readonly onLoad: () => void;
  readonly frameRef: RefObject<HTMLIFrameElement | null>;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ width: number; height: number }>();
  const [desk, setDesk] = useState<string>();

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const read = () =>
      setRoom({ width: box.clientWidth, height: box.clientHeight });
    read();
    setDesk(getComputedStyle(box).backgroundColor);
    const observer = new ResizeObserver(read);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const sheetWidth = paperInches(paper).width * 96 + SHEET_MARGIN * 2;
  const scale = room ? Math.min(1, room.width / sheetWidth) : 1;
  // The page's grey round each sheet becomes the desk the screen draws.
  const srcDoc = desk
    ? html.replace(
        "</head>",
        `<style>@media screen{html{background:${desk}}body{box-shadow:0 8px 28px rgba(0,0,0,.35)}}</style></head>`,
      )
    : undefined;

  return (
    <div className="pe-preview" ref={boxRef}>
      {room && srcDoc ? (
        <div
          className="pe-preview-scaled"
          style={{ width: sheetWidth * scale, height: room.height }}
        >
          <iframe
            className="pe-preview-frame"
            onLoad={onLoad}
            ref={frameRef}
            srcDoc={srcDoc}
            style={{
              width: sheetWidth,
              height: room.height / scale,
              transform: `scale(${scale})`,
            }}
            title="Preview"
          />
        </div>
      ) : null}
    </div>
  );
}
