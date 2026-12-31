import type { PlayDocument } from "@chalk/domain";
import { useMemo } from "react";

import { useFieldTheme } from "../app/theme";
import { callPictures } from "./call-pictures";
import { PRESET_GROUP_NAMES, type PresetChoice } from "./preset-choices";

/** What the cards say when nobody on the field could be given one. */
const NOBODY_TO_CALL: Readonly<Record<PresetChoice["group"], string>> = {
  concept:
    "Put a formation on first. A concept is drawn for the men in the set.",
  line: "Put a formation on first. A line call is given to the men on the line.",
  coverage: "Put a defense on first. A coverage is given to the men who drop.",
  front: "Put a defense on first. A front call is given to the men up front.",
  linebackers:
    "Put a defense on first. A linebacker call is given to the linebackers.",
};

/** Why a card is off while others of its kind can be called. */
const WHY_OFF: Readonly<Record<PresetChoice["group"], string>> = {
  concept: "This set has no men for it",
  line: "This line has no men for it",
  coverage: "Nobody is there to drop",
  front: "Nobody is up front",
  linebackers: "No linebackers on the field",
};

/**
 * The calls of one kind, each drawn on the Coach's own men: the offense's
 * Concepts or Line calls, or one of the defense's unit calls (ADR 0075). The
 * button that opens it has already said which kind, and each kind fits on a
 * screen, so there is nothing to search or narrow. A press puts the call on.
 * A press on the one that is on takes it off.
 */
export function CallCards({
  choices,
  document,
  group,
  onClose,
  onPick,
}: {
  choices: readonly PresetChoice[];
  document: PlayDocument;
  group: PresetChoice["group"];
  onClose: () => void;
  onPick: (choice: PresetChoice) => void;
}) {
  const title = PRESET_GROUP_NAMES[group];
  const theme = useFieldTheme();
  const pictures = useMemo(
    () => callPictures(document, group, theme),
    [document, group, theme],
  );
  const cards = choices.filter((choice) => choice.group === group);

  return (
    <div
      className="overlay browser-overlay"
      onClick={onClose}
      role="presentation"
    >
      <div
        aria-label={title}
        className="browser call-cards"
        data-group={group}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="browser-head">
          <div className="browser-title">{title}</div>
          <button
            aria-label="Close"
            className="browser-close"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>
        <div className="browser-body">
          {cards.some(({ available }) => available) ? (
            <div className="browser-grid">
              {cards.map((choice) => (
                <button
                  aria-pressed={choice.on}
                  className="call-card"
                  disabled={!choice.available}
                  key={choice.key}
                  onClick={() => {
                    onPick(choice);
                    onClose();
                  }}
                  title={choice.hint}
                  type="button"
                >
                  <img alt="" src={pictures.get(choice.key)} />
                  <span className="call-card-foot">
                    <span className="call-card-name">{choice.name}</span>
                    {choice.on ? (
                      <span className="call-card-off">Take off</span>
                    ) : null}
                    {choice.available ? null : (
                      <span className="call-card-why">
                        {choice.whyOff ?? WHY_OFF[choice.group]}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="playbook-empty">{NOBODY_TO_CALL[group]}</p>
          )}
        </div>
      </div>
    </div>
  );
}
