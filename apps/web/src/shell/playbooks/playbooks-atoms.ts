import { Atom } from "effect/reactivity";

import type { PlayMove } from "../../app/editor-runtime";
import type { GridLayout } from "./play-grid";

/**
 * What the Playbooks page holds while it is open (W-000021). Only the grid
 * or list choice is kept alive: leaving the page drops the selection and
 * the move it could undo.
 */

/** Which page of the library list is showing; "shelf" is every Playbook. */
export type LibrarySection = "plays" | "concepts" | "formations" | "shelf";
export const librarySectionAtom = Atom.make<LibrarySection>("plays");

/** Cards or a list, kept when the Coach leaves Playbooks and comes back (W-000030). */
export const gridLayoutAtom = Atom.keepAlive(Atom.make<GridLayout>("grid"));

/** The Plays picked for a move, in the order the Coach picked them. */
export const pickedPlaysAtom = Atom.make<readonly string[]>([]);

/** Whether a press on a card picks it rather than opening it. */
export const pickingAtom = Atom.make(false);

/**
 * The last move or delete, said in a toast with one Undo that puts it all
 * back.
 */
export interface MoveNotice {
  readonly text: string;
  readonly move?: PlayMove;
  /** The Plays a delete put in the Trash, which Undo brings back. */
  readonly deleted?: readonly string[];
  /** Still under way: no mark, no Undo, and it stays until the work ends. */
  readonly pending?: boolean;
}
export const moveNoticeAtom = Atom.make<MoveNotice | undefined>(undefined);
