import { useAtom, useAtomSet } from "@effect/atom-react";
import { useEffect, useRef } from "react";

import type { ChromePage, ChromePlay, TabBarParts } from "./chrome";
import {
  allTabsClosedAtom,
  openBeside,
  openTabsAtom,
  shownTabs,
} from "./open-tabs";

/**
 * The editor opening a Play opens its tab beside the one it came from. One
 * part of the chrome keeps the tabs: the tab bar, or on an iPhone the bar
 * that stands in its place (W-000018).
 */
export function useTrackOpenTabs(parts: TabBarParts): void {
  const setTabs = useAtomSet(openTabsAtom);
  const setAllClosed = useAtomSet(allTabsClosedAtom);
  const seen = useRef<{ page?: ChromePage; id?: string }>({});
  const { page, play } = parts;

  useEffect(() => {
    const was = seen.current;
    seen.current = { page, id: play.id };
    if (page !== "editor") return;
    if (was.page === "editor" && was.id === play.id) return;
    setAllClosed(false);
    setTabs((current) => openBeside(current, play.id, was.id));
  }, [page, play.id, setAllClosed, setTabs]);
}

/**
 * The open Plays, the one the editor holds, and closing one: closing the
 * open Play's tab opens its neighbour, and closing the last one leaves the
 * editor's empty state.
 */
export function usePlayTabs(parts: TabBarParts) {
  const [tabs, setTabs] = useAtom(openTabsAtom);
  const [allClosed, setAllClosed] = useAtom(allTabsClosedAtom);
  const { page, play } = parts;
  const shown = allClosed ? [] : shownTabs(tabs, play, parts.plays);
  const active = page === "editor" && !allClosed ? play.id : undefined;

  const close = (tab: ChromePlay) => {
    const index = shown.findIndex(({ id }) => id === tab.id);
    const rest = shown.filter(({ id }) => id !== tab.id);
    setTabs(rest.map(({ id }) => id));
    if (tab.id !== active) return;
    const next = rest[Math.min(index, rest.length - 1)];
    if (next) parts.openPlay(next.id);
    else setAllClosed(true);
  };
  return { shown, active, close };
}
