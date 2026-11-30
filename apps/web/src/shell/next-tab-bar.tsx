import type { LocalSaveState } from "@chalk/editor";
import { useAtomValue } from "@effect/atom-react";

import type { EditorAtoms } from "../state/editor-atoms";
import { TabBar, TabLabel } from "./kit/controls";
import { Icon } from "./kit/icons";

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
    <span className="kit-save" data-phase={localSave.phase} role="status">
      {localSave.phase === "saved" ? <Icon name="check" /> : null}
      <span className="kit-save-words">{saveWords(localSave)}</span>
    </span>
  );
}

function PlayTab({ atoms }: { atoms: EditorAtoms }) {
  const name = useAtomValue(atoms.playName);
  const unit = useAtomValue(atoms.playUnit);
  if (name === undefined) return null;
  return (
    <span aria-current="page" className="kit-tab" data-unit={unit} title={name}>
      <TabLabel name={name} />
    </span>
  );
}

/**
 * The new shell's tab bar, drawn from the Paper chrome kit's board 13 with
 * the kit's tab bar control. It holds the open Play's tab and, at its right
 * end, the save state. Both read atoms over the editor store; the rest of
 * the bar arrives with later stories.
 */
export function NextTabBar({ atoms }: { atoms: EditorAtoms }) {
  return (
    <TabBar>
      <nav aria-label="Open Plays" className="kit-tabs">
        <PlayTab atoms={atoms} />
      </nav>
      <SaveState atoms={atoms} />
    </TabBar>
  );
}
