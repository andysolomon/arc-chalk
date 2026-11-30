import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffect } from "react";
import { Atom } from "effect/reactivity";

import type { Connectivity } from "../app/app-lifecycle";
import {
  cloudPhase,
  type CloudPhase,
  type HeardSync,
} from "../state/cloud-atoms";
import { editFailed, type EditorAtoms } from "../state/editor-atoms";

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

/** What the save state says now, once the Play has been stored or tried. */
export function useSaveStatus(
  atoms: EditorAtoms,
  sync: Atom.Atom<HeardSync | undefined>,
  connectivity: Atom.Atom<Connectivity>,
): TabBarStatus | undefined {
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

  if (!save || !local) return undefined;
  return tabBarStatus(
    save,
    cloudPhase(
      heard,
      online,
      local.phase === "saved" ? local.savedAtMs : undefined,
    ),
  );
}

/** The save state's words: "Saved", "Synced", "Offline". */
export const saveWords = (status: TabBarStatus): string => WORDS[status];
