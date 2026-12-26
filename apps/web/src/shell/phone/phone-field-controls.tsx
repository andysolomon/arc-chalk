import { useId } from "react";

import type { PhoneFieldControlsParts } from "../chrome";
import { Icon } from "../kit/icons";
import "./phone.css";

/**
 * Compact floating buttons at the lower left of a phone's field, across from
 * Playback. One opens "All 11" with the Play's calls and assignments; a second
 * appears while a line is selected so its breaks stay draggable on the field
 * and its panel opens in one tap.
 */
export function PhoneFieldControls({
  parts,
}: {
  parts: PhoneFieldControlsParts;
}) {
  const countId = useId();
  const count = `${parts.assigned} of ${parts.total}`;
  return (
    <div className="next-phone-field-actions">
      <button
        aria-describedby={countId}
        aria-label={`Show all ${parts.total}`}
        className="next-phone-all"
        onClick={parts.onOpenAll}
        type="button"
      >
        <Icon name="formation" />
        <span className="next-phone-all-words" id={countId}>
          <span>{count}</span>
          {parts.calls ? <span>{parts.calls}</span> : null}
        </span>
      </button>
      {parts.selectedLine ? (
        <button
          className="next-phone-edit-line"
          onClick={parts.selectedLine.onEdit}
          type="button"
        >
          Edit {parts.selectedLine.kind}
        </button>
      ) : null}
    </div>
  );
}
