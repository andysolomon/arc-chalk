/**
 * How a Call moves on a desk (W-000022): dragged by its grip, or moved a
 * row with Alt and an arrow. `plan-editing.tsx` holds the controls.
 */
import {
  placeCallInSection,
  removeCallFromSection,
  type GamePlan,
} from "@chalk/domain";
import { useRef, type KeyboardEvent, type MouseEvent } from "react";

/** A Call on its way to a new place: which Call, and the Section it left. */
export interface CallDrag {
  readonly callId: string;
  readonly fromSectionId?: string;
}

/**
 * Puts a dragged Call where it was dragged: in the target Section at the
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

/**
 * After a Call is dragged by its grip, WebKit still counts the mouse button
 * as down: the next press reaches the page as a pointermove and a click,
 * with no pointerdown. A react-aria Button starts its press on pointerdown,
 * so it drops that click, and the Coach's first press after a drag, such as
 * "Prepare for game", does nothing. Until a pointerdown is seen again, a
 * click on one of the page's buttons is handed to it as a click of its own,
 * which react-aria presses as a keyboard or screen reader click. The page
 * spreads these handlers on its root, so they hear its menus and dialogs
 * too.
 */
export function useFirstPressAfterDrag(): {
  readonly onDragStartCapture: () => void;
  readonly onPointerDownCapture: () => void;
  readonly onClickCapture: (event: MouseEvent<HTMLElement>) => void;
} {
  // Set as the drag starts: WebKit can end it with a drop and no dragend.
  const dragged = useRef(false);
  return {
    onDragStartCapture: () => {
      dragged.current = true;
    },
    onPointerDownCapture: () => {
      dragged.current = false;
    },
    onClickCapture: (event) => {
      if (!dragged.current || event.detail === 0) return;
      dragged.current = false;
      const target = event.target;
      const button =
        target instanceof Element
          ? target.closest<HTMLElement>("[data-react-aria-pressable]")
          : null;
      if (!button || button.closest("[aria-disabled=true], :disabled")) return;
      event.preventDefault();
      event.stopPropagation();
      button.click();
    },
  };
}
