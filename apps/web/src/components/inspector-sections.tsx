import { useId, useState } from "react";

/**
 * The inspector's progressive disclosure (issue #64). The idle panel used to
 * show everything at once — six line calls, ten concepts, the whole library,
 * field profiles, five page layouts, three type presets, four layer toggles
 * — and the coach's next action sat below the fold. A Disclosure keeps a
 * section's heading and a one-line summary in view and unfolds the controls
 * on request; whether it stands open is remembered per device.
 */
export function Disclosure({
  badge,
  children,
  id,
  onToggle,
  open,
  summary,
  title,
}: {
  badge?: string;
  children: React.ReactNode;
  id: string;
  onToggle: (id: string) => void;
  open: boolean;
  /** What the section currently says, shown beside the heading when folded. */
  summary?: string;
  title: string;
}) {
  const bodyId = useId();
  return (
    <section
      className={`inspector-section disclosure${open ? " open" : ""}`}
      data-disclosure={id}
    >
      <div className="section-heading disclosure-heading">
        <button
          aria-controls={bodyId}
          aria-expanded={open}
          className="disclosure-toggle"
          onClick={() => onToggle(id)}
          type="button"
        >
          <span aria-hidden="true" className="disclosure-caret">
            {open ? "▾" : "▸"}
          </span>
          <span>{title}</span>
          {badge ? <span className="scope-tag">{badge}</span> : null}
        </button>
        {!open && summary ? (
          <span className="disclosure-summary" title={summary}>
            {summary}
          </span>
        ) : null}
      </div>
      {open ? (
        <div className="disclosure-body" id={bodyId}>
          {children}
        </div>
      ) : null}
    </section>
  );
}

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
