/**
 * The keys of picking (W-000021): Escape stops picking, and ⌘Z undoes a
 * move while its toast shows.
 */
import { useEffect, useEffectEvent } from "react";

function typingIn(target: EventTarget | null): boolean {
  const node = target as HTMLElement | null;
  return (
    node?.isContentEditable === true ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(node?.tagName ?? "")
  );
}

/**
 * Escape stops picking before the shell's Escape leaves the page, and ⌘Z
 * undoes a move. Both listen ahead of the shell, on the window's capture.
 */
export function usePickKeys({
  picking,
  undoable,
  onStop,
  onUndo,
}: {
  readonly picking: boolean;
  readonly undoable: boolean;
  readonly onStop: () => void;
  readonly onUndo: () => void;
}) {
  const stop = useEffectEvent(onStop);
  const undo = useEffectEvent(onUndo);
  useEffect(() => {
    if (!picking && !undoable) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || typingIn(event.target)) return;
      // A menu or dialog open over the page takes its own Escape.
      if (document.querySelector(".pb-popover, .pb-confirm")) return;
      const meta = event.metaKey || event.ctrlKey;
      if (picking && event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        stop();
      } else if (
        undoable &&
        meta &&
        !event.shiftKey &&
        event.key.toLowerCase() === "z"
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        undo();
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, [picking, undoable]);
}

/**
 * Escape folds an open row of the page before the shell's Escape leaves the
 * page, the way it stops picking first.
 */
export function useEscapeFolds(open: boolean, onFold: () => void) {
  const fold = useEffectEvent(onFold);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (typingIn(event.target)) return;
      // A menu or dialog open over the page takes its own Escape.
      if (document.querySelector(".pb-popover, .pb-confirm")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      fold();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, [open]);
}
