import { playbookNameKey, tidyPlaybookName } from "@chalk/domain";

import { useState } from "react";

import { type TypingField, useFocusWhenAsked } from "../components/ask-to-type";

/**
 * A name field and Save: the shelf's New playbook and a book's Rename. A
 * book is found by its name, so a name another book on this device already
 * answers to is refused rather than saved twice.
 */
export function PlaybookNameForm({
  className,
  field,
  initial = "",
  label,
  onCancel,
  onSave,
  placeholder,
  taken,
}: {
  className: string;
  /** The field the Coach's press asks to type into, when one opened this form. */
  field?: TypingField;
  initial?: string;
  label: string;
  onCancel?: () => void;
  onSave: (name: string) => void | Promise<void>;
  placeholder: string;
  /** The names of the other books on this device. */
  taken: readonly string[];
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const input = useFocusWhenAsked(field);
  const name = tidyPlaybookName(draft);
  const clash = taken.find(
    (other) => playbookNameKey(other) === playbookNameKey(name),
  );
  const canSave =
    !saving && name.length > 0 && clash === undefined && name !== initial;
  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(name);
      setDraft(initial === "" ? "" : name);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form
      aria-label={label}
      className={`playbook-name-form ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <input
        aria-describedby={clash ? `${className}-clash` : undefined}
        aria-invalid={clash !== undefined}
        aria-label={label}
        maxLength={80}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !onCancel) return;
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }}
        placeholder={placeholder}
        ref={input}
        spellCheck={false}
        type="text"
        value={draft}
      />
      <button className="playbook-name-save" disabled={!canSave} type="submit">
        Save
      </button>
      {onCancel ? (
        <button
          className="playbook-name-cancel"
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
      ) : null}
      {clash ? (
        <span className="playbook-name-clash" id={`${className}-clash`}>
          {clash} is already on this device.
        </span>
      ) : null}
    </form>
  );
}

/** What the shelf can do with a book beyond opening it (issue #166). */
export interface ShelfActions {
  readonly onRename: (playbookId: string, name: string) => Promise<void>;
  readonly onDuplicate: (playbookId: string) => Promise<void>;
  readonly onArchive: (playbookId: string, archived: boolean) => Promise<void>;
  readonly onDelete: (playbookId: string) => Promise<void>;
}
