import { useId, useState } from "react";

/**
 * Short contextual help. The original explains each panel in a paragraph
 * that is always there; here the sentence is a tap or a hover away, so the
 * controls come first and the words are still the Coach's to read.
 */
export function Hint({
  about,
  children,
}: {
  /** What the help is about, for the button's name. */
  about: string;
  children: React.ReactNode;
}) {
  const [shown, setShown] = useState(false);
  const bodyId = useId();
  return (
    <span className="hint">
      <button
        aria-controls={bodyId}
        aria-expanded={shown}
        aria-label={`About ${about}`}
        className="hint-toggle"
        onClick={() => setShown((value) => !value)}
        title="What this does"
        type="button"
      >
        ?
      </button>
      {shown ? (
        <p className="hint-body" id={bodyId}>
          {children}
        </p>
      ) : null}
    </span>
  );
}

/**
 * Show on the field — the layer toggles, moved off the idle panel into a
 * popover the Coach opens when he means to change what is drawn. They still
 * change exports too, as they did. The other unit's shadow is listed with
 * them (ADR 0053): it is the one drawn thing that is not the Play's own.
 */
/** One field layer the Coach can show or hide: reads, assignments, notes, text, shadow. */
export interface FieldLayerToggle {
  readonly id: string;
  readonly name: string;
  readonly on: boolean;
}
