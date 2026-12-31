import { always, eventually } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";

export * from "@antithesishq/bombadil/browser/defaults";

const title = extract((state) => state.document.title.trim());

const rootHasContent = extract((state) => {
  const root = state.document.getElementById("root");
  return root !== null && root.childElementCount > 0;
});

const fieldMetrics = extract((state) => {
  const svg = state.document.querySelector("svg.field-diagram");
  if (!svg) return { present: false, validBox: true, badGeometry: 0 };
  const rect = svg.getBoundingClientRect();
  const viewBox = svg.getAttribute("viewBox") ?? "";
  const validBox =
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0 &&
    !/(NaN|Infinity)/.test(viewBox);

  let badGeometry = 0;
  for (const node of svg.querySelectorAll("path, circle, line, rect, g")) {
    for (const attr of [
      "d",
      "cx",
      "cy",
      "r",
      "x1",
      "y1",
      "x2",
      "y2",
      "transform",
    ]) {
      const value = node.getAttribute(attr);
      if (value && /(NaN|Infinity)/.test(value)) {
        badGeometry++;
      }
    }
  }
  return { present: true, validBox, badGeometry };
});

/** The shell always carries a non-empty document title. */
export const documentTitleSet = always(() => title.current.length > 0);

/** After any boot, navigation, or reload, the React root mounts content within 5 seconds. */
export const editorRootMounts = always(
  eventually(() => rootHasContent.current).within(5, "seconds"),
);

/** Whenever the play canvas is rendered, its SVG bounds stay positive and finite. */
export const fieldCanvasHasPositiveBounds = always(
  () => !fieldMetrics.current.present || fieldMetrics.current.validBox,
);

/** Random interactions never produce NaN or Infinity coordinates in the field SVG. */
export const noNaNFieldGeometry = always(
  () => fieldMetrics.current.badGeometry === 0,
);
