/**
 * How a Call moves on a desk (W-000022): dropped by its grip, or moved a
 * row with Alt and an arrow. `plan-editing.tsx` holds the controls.
 */
import {
  placeCallInSection,
  removeCallFromSection,
  type GamePlan,
} from "@chalk/domain";
import type { KeyboardEvent } from "react";

/** A Call on its way to a new place: which Call, and the Section it left. */
export interface CallDrag {
  readonly callId: string;
  readonly fromSectionId?: string;
}

/**
 * Puts a dragged Call where it was dropped: in the target Section at the
 * index of the row it landed on, or at the end. Out of the Section it left.
 */
export function dropCall(
  current: GamePlan,
  drag: CallDrag,
  toSectionId: string,
  index: number | undefined,
  nowMs: number,
): GamePlan {
  const placed = placeCallInSection(
    current,
    drag.callId,
    toSectionId,
    index,
    nowMs,
  );
  return drag.fromSectionId && drag.fromSectionId !== toSectionId
    ? removeCallFromSection(placed, drag.callId, drag.fromSectionId, nowMs)
    : placed;
}

/** Alt with an arrow moves the Call a row up or down in its Section. */
export function moveKeys(
  event: KeyboardEvent<HTMLElement>,
  move: (direction: "up" | "down") => void,
) {
  if (!event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  const focused = event.target as HTMLElement;
  move(event.key === "ArrowUp" ? "up" : "down");
  // The row moves under the focus; keep it on the control the Coach was on.
  requestAnimationFrame(() => {
    if (focused.isConnected && document.activeElement !== focused) {
      focused.focus();
    }
  });
}
