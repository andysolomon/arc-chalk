import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffect } from "react";
import { Button } from "react-aria-components";
import { Atom } from "effect/reactivity";

import {
  cloudPhase,
  type CloudPhase,
  type HeardSync,
} from "../state/cloud-atoms";
import type { Connectivity } from "../app/app-lifecycle";
import { editFailed, type EditorAtoms } from "../state/editor-atoms";
import { TabBar, TabLabel } from "./kit/controls";
import { Icon } from "./kit/icons";
import "./conflict-inbox.css";

/** What the tab bar's right end says about the open Play (#280, story 3). */
export type TabBarStatus =
  "saving" | "saved" | "save-failed" | "offline" | "sync-failed" | "synced";

/**
 * A save on this device comes first: until the Play is stored here the
 * cloud has nothing to say. Once it is, the cloud's news, if any, takes
 * over. Saved means stored on this device; Synced means it reached the
 * cloud.
 */
function tabBarStatus(
  save: "saving" | "saved" | "error",
  cloud: CloudPhase | undefined,
): TabBarStatus {
  if (save === "error") return "save-failed";
  if (save === "saving") return "saving";
  return cloud ?? "saved";
}

const WORDS: Record<TabBarStatus, string> = {
  saving: "Saving…",
  saved: "Saved",
  "save-failed": "save failed",
  offline: "Offline",
  "sync-failed": "Sync failed",
  synced: "Synced",
};

/** The kit's 16 px marks (its `ICONS`); "Saving…" has words alone. */
const CLOUD =
  "M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z";
const WARNING = "M8 2.5l6 10.5H2L8 2.5zM8 6.5v3M8 11.3h.01";
const MARKS: Partial<Record<TabBarStatus, string>> = {
  saved: "M3.5 8.5l3 3 6-6.5",
  synced: `${CLOUD}M6.2 9.1l1.4 1.4 2.4-2.6`,
  offline: `${CLOUD}M2.5 2.5l11 11`,
  "save-failed": WARNING,
  "sync-failed": WARNING,
};

function SaveState({
  atoms,
  sync,
  connectivity,
}: {
  atoms: EditorAtoms;
  sync: Atom.Atom<HeardSync | undefined>;
  connectivity: Atom.Atom<Connectivity>;
}) {
  const save = useAtomValue(atoms.savePhase);
  const local = useAtomValue(atoms.localSave);
  const edit = useAtomValue(atoms.applyEdit);
  const resetEdit = useAtomSet(atoms.applyEdit);
  const heard = useAtomValue(sync);
  const online = useAtomValue(connectivity);

  // A failed edit stands until a later save is stored; then it is history,
  // and the next save that has not landed reads "Saving…", not a failure.
  const failedEditStored = local?.phase === "saved" && editFailed(edit);
  useEffect(() => {
    if (failedEditStored) resetEdit(Atom.Reset);
  }, [failedEditStored, resetEdit]);

  if (!save || !local) return null;
  const status = tabBarStatus(
    save,
    cloudPhase(
      heard,
      online,
      local.phase === "saved" ? local.savedAtMs : undefined,
    ),
  );
  const mark = MARKS[status];
  return (
    <span
      aria-label={WORDS[status]}
      className="kit-save"
      data-status={status}
      role="status"
    >
      {mark ? (
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d={mark} />
        </svg>
      ) : null}
      <span className="kit-save-words">{WORDS[status]}</span>
    </span>
  );
}

/**
 * The way into the Conflict Inbox while a Play differs between two devices
 * (board 49): the amber cloud and the words the Account page uses. Under
 * 1024 px the cloud stands alone and the words name it.
 */
function ConflictEntry({
  sync,
  onOpen,
}: {
  sync: Atom.Atom<HeardSync | undefined>;
  onOpen: () => void;
}) {
  const count = useAtomValue(sync)?.snapshot.conflictCount ?? 0;
  if (count === 0) return null;
  const words = `Conflict Inbox (${count})`;
  return (
    <Button aria-label={words} className="kit-conflicts" onPress={onOpen}>
      <Icon name="cloud" />
      <span className="kit-conflicts-words">{words}</span>
    </Button>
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
 * The new shell's tab bar, drawn from the Paper chrome kit's boards 13 and
 * 46 to 49. It holds the open Play's tab and, at its right end, the way
 * into the Conflict Inbox and the save and sync state. Both read atoms over the editor store and sync; the rest
 * of the bar arrives with later stories.
 */
export function NextTabBar({
  atoms,
  sync,
  connectivity,
  onOpenConflicts,
}: {
  atoms: EditorAtoms;
  sync: Atom.Atom<HeardSync | undefined>;
  connectivity: Atom.Atom<Connectivity>;
  onOpenConflicts: () => void;
}) {
  return (
    <TabBar>
      <nav aria-label="Open Plays" className="kit-tabs">
        <PlayTab atoms={atoms} />
      </nav>
      <ConflictEntry onOpen={onOpenConflicts} sync={sync} />
      <SaveState atoms={atoms} connectivity={connectivity} sync={sync} />
    </TabBar>
  );
}
