/**
 * The capsule over the field while a line is in hand (W-000015, board 24):
 * how many breaks it has, Free draw as a check box, Done and Cancel. ⌥F
 * turns Free draw on or off from the keyboard while the capsule shows.
 */
import { useEffect } from "react";
import { Button, Checkbox } from "react-aria-components";

import type { DrawingCapsuleParts } from "../chrome";
import { Icon } from "../kit/icons";

export function DrawingCapsule({
  noun,
  breaks,
  freeDraw,
  setFreeDraw,
  finish,
  cancel,
}: DrawingCapsuleParts) {
  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (!event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.code !== "KeyF") return;
      event.preventDefault();
      setFreeDraw(!freeDraw);
    };
    window.addEventListener("keydown", toggle);
    return () => window.removeEventListener("keydown", toggle);
  }, [freeDraw, setFreeDraw]);

  const name = noun.charAt(0).toUpperCase() + noun.slice(1);
  return (
    <div
      aria-label={`${name} in hand`}
      className="next-capsule next-drawing-capsule"
      // With focus on the check box the field's keys do not hear Escape
      // and Enter, so the capsule answers them itself.
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          cancel();
        } else if (
          event.key === "Enter" &&
          event.target instanceof HTMLInputElement
        ) {
          event.preventDefault();
          event.stopPropagation();
          finish();
        }
      }}
      role="group"
    >
      <span className="next-capsule-count">
        {breaks} {breaks === 1 ? "break" : "breaks"}
      </span>
      <Checkbox
        className="next-capsule-chip next-capsule-check"
        isSelected={freeDraw}
        onChange={setFreeDraw}
      >
        <span aria-hidden="true" className="next-check-box">
          {freeDraw ? <Icon name="check" /> : null}
        </span>
        Free draw
        <kbd aria-hidden="true" className="next-capsule-keys">
          ⌥F
        </kbd>
      </Checkbox>
      <Button
        aria-label="Finish the route — ⏎"
        className="next-capsule-chip"
        data-tone="primary"
        onPress={finish}
      >
        Done
        <kbd aria-hidden="true" className="next-capsule-keys">
          ⏎
        </kbd>
      </Button>
      <Button
        aria-label="Cancel the route — esc"
        className="next-capsule-chip"
        onPress={cancel}
      >
        Cancel
        <kbd aria-hidden="true" className="next-capsule-keys">
          esc
        </kbd>
      </Button>
    </div>
  );
}
