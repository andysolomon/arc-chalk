import { Atom } from "effect/reactivity";

import type { PlayMove } from "../../app/editor-runtime";

/**
 * What the Playbooks page holds while it is open (W-000021). None is kept
 * alive: leaving the page drops the selection and the move it could undo.
 */

/** Which page of the library list is showing. */
export type LibrarySection = "plays" | "concepts" | "formations";
export const librarySectionAtom = Atom.make<LibrarySection>("plays");

/** The Plays picked for a move, in the order the Coach picked them. */
export const pickedPlaysAtom = Atom.make<readonly string[]>([]);

/** Whether a press on a card picks it rather than opening it. */
export const pickingAtom = Atom.make(false);

/** The last move, said in a toast with one Undo that puts it all back. */
export interface MoveNotice {
  readonly text: string;
  readonly move?: PlayMove;
  /** Still under way: no mark, no Undo, and it stays until the work ends. */
  readonly pending?: boolean;
}
export const moveNoticeAtom = Atom.make<MoveNotice | undefined>(undefined);
