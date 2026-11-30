import type { LocalSaveState } from "@chalk/editor";
import { useAtomValue } from "@effect/atom-react";

import type { EditorAtoms } from "../state/editor-atoms";

/** The words the tab bar uses for each save phase (#280, story 3). */
function saveWords(localSave: LocalSaveState): string {
  switch (localSave.phase) {
    case "saving":
      return "Saving…";
    case "saved":
      return "Saved";
    case "error":
      return "save failed";
  }
}

function SaveState({ atoms }: { atoms: EditorAtoms }) {
  const localSave = useAtomValue(atoms.localSave);
  if (!localSave) return null;
  return (
    <span className="tab-bar-save" data-phase={localSave.phase} role="status">
      {localSave.phase === "saved" ? (
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      ) : null}
      <span className="tab-bar-save-words">{saveWords(localSave)}</span>
    </span>
  );
}

function PlayTab({ atoms }: { atoms: EditorAtoms }) {
  const name = useAtomValue(atoms.playName);
  const unit = useAtomValue(atoms.playUnit);
  if (name === undefined) return null;
  return (
    <span
      aria-current="page"
      className="tab-bar-tab"
      data-unit={unit}
      title={name}
    >
      <span aria-hidden="true" className="tab-bar-dot" />
      <span className="tab-bar-name">{name}</span>
    </span>
  );
}

/**
 * The new shell's tab bar, drawn from the Paper chrome kit's board 13. It
 * holds the open Play's tab and, at its right end, the save state. Both
 * read atoms over the editor store; the rest of the bar arrives with later
 * stories.
 */
export function NextTabBar({ atoms }: { atoms: EditorAtoms }) {
  return (
    <header aria-label="Tab bar" className="tab-bar">
      <nav aria-label="Open Plays" className="tab-bar-tabs">
        <PlayTab atoms={atoms} />
      </nav>
      <SaveState atoms={atoms} />
    </header>
  );
}
