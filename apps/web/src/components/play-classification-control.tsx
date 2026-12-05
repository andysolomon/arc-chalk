import {
  UNCLASSIFIED_PLAY_TYPE_NAME,
  playTypesForUnit,
  reclassifyPlay,
  unitName,
  type Concept,
  type Formation,
  type PlayCommand,
  type PlayDocument,
  type PlayTypeDefinition,
  type PlayUnit,
  type Playbook,
} from "@chalk/domain";
import { useState } from "react";
import { keepInViewport } from "./keep-in-viewport";

export type AddPlayTypeOutcome =
  | { readonly ok: true; readonly playType: PlayTypeDefinition }
  | { readonly ok: false; readonly reason: string };

/**
 * The pill's panel. Today's header pill is its home (ADR 0074); the new
 * shell opens it from the sidebar's Play type row.
 */
export function ClassificationPanel({
  concepts,
  formations,
  onAddPlayType,
  onApply,
  onDismiss,
  play,
  playbook,
}: {
  concepts: readonly Concept[];
  formations: readonly Formation[];
  onAddPlayType: (name: string, unit: PlayUnit) => Promise<AddPlayTypeOutcome>;
  onApply: (build: (document: PlayDocument) => PlayCommand | undefined) => void;
  onDismiss: () => void;
  play: PlayDocument;
  playbook: Playbook;
}) {
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string>();
  const context = { playTypes: playbook.playTypes, concepts, formations };
  const types = playTypesForUnit(playbook.playTypes, play.unit);
  const currentTypeId = play.playType?.id;
  // A Type the Play carries but the Playbook no longer offers — archived, or
  // from another Coach's export — still shows as what it is.
  const orphanType =
    play.playType && !types.some(({ id }) => id === currentTypeId)
      ? play.playType
      : undefined;

  const chooseType = (playType: PlayTypeDefinition | undefined) => {
    setNotice(undefined);
    onApply(
      (document) =>
        reclassifyPlay(
          document,
          {
            unit: document.unit,
            ...(playType
              ? { playType: { id: playType.id, name: playType.name } }
              : {}),
          },
          context,
        )?.command,
    );
    onDismiss();
  };

  const addType = async () => {
    const name = draft.trim();
    if (!name || adding) return;
    setAdding(true);
    try {
      const outcome = await onAddPlayType(name, play.unit);
      if (!outcome.ok) {
        setNotice(outcome.reason);
        return;
      }
      setDraft("");
      chooseType(outcome.playType);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      aria-label="Play classification"
      className="menu-panel classify-panel"
      ref={keepInViewport}
      role="group"
    >
      <div className="menu-head">{unitName(play.unit).toUpperCase()} TYPE</div>
      <div className="classify-types" role="group" aria-label="Type">
        <button
          aria-pressed={currentTypeId === undefined}
          className={`menu-item${currentTypeId === undefined ? " active" : ""}`}
          onClick={() => chooseType(undefined)}
          title="Leave the play at its unit with no type"
          type="button"
        >
          <span className="menu-item-name">{UNCLASSIFIED_PLAY_TYPE_NAME}</span>
        </button>
        {types.map((definition) => (
          <button
            aria-pressed={definition.id === currentTypeId}
            className={`menu-item${definition.id === currentTypeId ? " active" : ""}`}
            key={definition.id}
            onClick={() => chooseType(definition)}
            type="button"
          >
            <span className="menu-item-name">{definition.name}</span>
          </button>
        ))}
        {orphanType ? (
          <button
            aria-pressed
            className="menu-item active"
            title="A type this Playbook no longer offers — the play keeps it until you choose another"
            type="button"
          >
            <span className="menu-item-name">{orphanType.name}</span>
          </button>
        ) : null}
      </div>
      <form
        className="classify-add"
        onSubmit={(event) => {
          event.preventDefault();
          void addType();
        }}
      >
        <input
          aria-label={`New ${unitName(play.unit).toLowerCase()} type`}
          disabled={adding}
          onChange={(event) => {
            setDraft(event.target.value);
            setNotice(undefined);
          }}
          placeholder="New type…"
          spellCheck={false}
          value={draft}
        />
        <button disabled={adding || !draft.trim()} type="submit">
          Add
        </button>
      </form>
      {notice ? (
        <p className="menu-hint classify-notice" role="status">
          {notice}
        </p>
      ) : null}
      <p className="menu-hint">
        {play.unit === "defense"
          ? "A defensive play stays one. "
          : "An offensive play stays one. "}
        Formation, personnel and situation stay their own — this is only what
        the play is filed as.
      </p>
    </div>
  );
}
