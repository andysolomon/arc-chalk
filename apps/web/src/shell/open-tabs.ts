import { Atom } from "effect/reactivity";

import { readSavedPlace } from "../app/session-place";
import type { ChromePlay } from "./chrome";

const initialPlace = readSavedPlace();

/**
 * The Plays open as tabs in the new shell's tab bar (#280, W-000014), in
 * the order they opened. They are remembered on this device so a reload
 * restores the Coach's open tabs.
 */
export const openTabsAtom = Atom.keepAlive(
  Atom.make<readonly string[]>(initialPlace?.openTabs ?? []),
);

/** The Coach closed the last tab: the editor shows its empty state. */
export const allTabsClosedAtom = Atom.keepAlive(
  Atom.make(initialPlace?.allClosed ?? false),
);

/** `id` opened beside `after`, or at the end when `after` is not open. */
export function openBeside(
  tabs: readonly string[],
  id: string,
  after: string | undefined,
): readonly string[] {
  if (tabs.includes(id)) return tabs;
  const at = after === undefined ? -1 : tabs.indexOf(after);
  return at < 0
    ? [...tabs, id]
    : [...tabs.slice(0, at + 1), id, ...tabs.slice(at + 1)];
}

/**
 * The tabs as the bar draws them. The open Play speaks for itself; every
 * other tab takes its name from the open Playbook, and a Play that has left
 * the Playbook leaves the bar.
 */
export function shownTabs(
  tabs: readonly string[],
  open: ChromePlay,
  plays: readonly ChromePlay[],
): readonly ChromePlay[] {
  return tabs.flatMap((id) => {
    if (id === open.id) return [open];
    const play = plays.find((candidate) => candidate.id === id);
    return play ? [play] : [];
  });
}
