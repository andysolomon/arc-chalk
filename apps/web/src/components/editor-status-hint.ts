import { DEMO_STATUS_HINT } from "@chalk/domain";

/** Select, Hand and Text are the field's modes (ADR 0052, ADR 0079). */
export type StatusHintTool = "select" | "pan" | "text";

export interface EditorStatusHintInput {
  readonly view: "editor" | "demo" | "print";
  readonly tool: StatusHintTool;
  readonly atFit: boolean;
  readonly selectionCount: number;
  /** The one thing picked is a man, who snaps where he is dragged. */
  readonly playerSelected?: boolean;
  readonly drawing?: {
    readonly depthBuffer: string;
    /** Traced under the held pointer, or clicked break by break. */
    readonly mode?: "breaks" | "free";
  };
  readonly labelsTooSmall?: boolean;
  readonly animating?: boolean;
  /**
   * Nothing saved and nothing drawn: the Coach's first minute. The bar
   * points him at Help → Demo before the tool hints (issue #65).
   */
  readonly firstUse?: boolean;
}

/**
 * Labels are always drawn; below this many screen pixels they are too small
 * to read and the bar says so. The original's 11 px fired at 100 % once the
 * play sidebar narrowed the field, over labels a Coach could plainly read,
 * and claimed they were hidden when none ever is (issue #167).
 */
export const SMALL_LABEL_PX = 9;

const FIRST_USE_HINT =
  "new here? Help → Demo walks the drawing tools on a real play";

/**
 * A man picked out is a man about to be dragged: the bar says what he snaps
 * to and how to put him somewhere nothing lines up (ADR 0073).
 */
const PLAYER_HINT =
  "drag him: he snaps level with the line, in line with a teammate, or to an even split · hold ⌘/ctrl to place him freely · s: snapping on/off · drag the blue dot to draw his route";

const toolHint: Record<StatusHintTool, (atFit: boolean) => string> = {
  select: (atFit) =>
    atFit
      ? "select a player to give him his assignment on the right, or drag the blue dot above a player in any direction to draw his route — double-click a line to add a node · ⌫ delete"
      : "drag the grass to move the view · shift-drag: marquee select · double-click a line to add a node · ⌫ delete",
  pan: () =>
    "drag anywhere to move the view — nothing on the field moves · ⌘+ / ⌘−: zoom · v: back to select",
  text: () => "click the field to drop a text label",
};

/**
 * The line the original puts on the left of the status bar. Print and Demo
 * are fixed copy; the editor speaks for the tool, the drawing, and whether
 * the Coach is looking at the whole field.
 */
export function editorStatusHint(input: EditorStatusHintInput): string {
  if (input.view === "print") {
    return "letter landscape, half-inch margins — this is what export → print produces · esc returns to the editor";
  }
  if (input.view === "demo") return DEMO_STATUS_HINT;
  if (input.animating) {
    return "space: play / pause · drag the scrubber to any frame — the play stays selectable and editable · step back: start of the play";
  }
  if (input.drawing) {
    if (input.drawing.mode === "free") {
      return "free draw: press on the field and draw the line with the pointer held down — lifting finishes it · ⌫: take the stroke back · esc cancels";
    }
    const depth = input.drawing.depthBuffer;
    return depth !== ""
      ? `depth ${depth} yds — click to place the point at that depth · ⌫ edits the number · esc cancels`
      : "click: add break · drag from the end: draw it by hand · type a number: exact depth · Done, enter or double-click: finish · ⌫: remove last point · shift: toggle snap";
  }
  if (input.selectionCount > 1 && input.tool !== "pan") {
    return "drag any selected item to move the group · shift-click: add/remove · ⌫ delete · ⌘D duplicate";
  }
  if (input.firstUse && input.tool === "select") return FIRST_USE_HINT;
  const hint =
    input.playerSelected && input.tool === "select"
      ? PLAYER_HINT
      : toolHint[input.tool](input.atFit);
  return input.labelsTooSmall
    ? `labels are small — zoom in to read them   ·   ${hint}`
    : hint;
}

/**
 * What the new shell says about the camera, in the field's top corner: it
 * has no status bar, so it keeps only the notes a Coach needs to read the
 * field once the camera has moved off fit, said when the status bar says
 * them. Zoomed out, labels too small to read; zoomed in, that and that a
 * drag across the grass moves the field. Nothing at fit, as the boards draw
 * the field, even where a narrow screen leaves the labels small.
 */
export function fieldCameraNote(input: {
  readonly tool: StatusHintTool;
  /** Whether the camera shows less than the whole field, all of it, or more. */
  readonly zoom: "in" | "fit" | "out";
  readonly labelsTooSmall: boolean;
  readonly selectionCount: number;
  readonly playerSelected: boolean;
  /** A line in hand, where a press on the grass adds a break. */
  readonly drawing: boolean;
  readonly animating: boolean;
}): string | undefined {
  if (input.zoom === "fit") return undefined;
  // The status bar's own hint takes over while a line is drawn, the Play
  // plays or a group is picked, and says nothing about the camera.
  if (input.drawing || input.animating) return undefined;
  if (input.selectionCount > 1 && input.tool !== "pan") return undefined;
  const notes = [
    ...(input.labelsTooSmall
      ? ["labels are small — zoom in to read them"]
      : []),
    ...(input.zoom === "in" && input.tool === "select" && !input.playerSelected
      ? ["drag the grass to move the view"]
      : []),
  ];
  // Both can be true at once, as the status bar's two parts were.
  return notes.length > 0 ? notes.join("   ·   ") : undefined;
}
