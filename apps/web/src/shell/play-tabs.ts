import { useAtom } from "@effect/atom-react";
import { useEffect, useRef } from "react";

import { updateSavedTabs } from "../app/session-place";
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
  const [tabs, setTabs] = useAtom(openTabsAtom);
  const [allClosed, setAllClosed] = useAtom(allTabsClosedAtom);
  const seen = useRef<{ page?: ChromePage; id?: string }>({});
  const { page, play } = parts;

  useEffect(() => {
    const was = seen.current;
    seen.current = { page, id: play.id };
    if (page !== "editor") return;
    if (was.page === "editor" && was.id === play.id) return;
    // Keep the empty-tabs state after a reload until the Coach opens a Play.
    if (was.page === undefined && allClosed) return;
    setAllClosed(false);
    setTabs((current) => openBeside(current, play.id, was.id));
  }, [allClosed, page, play.id, setAllClosed, setTabs]);

  useEffect(() => {
    updateSavedTabs(tabs, allClosed);
  }, [allClosed, tabs]);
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
    const nextIds = rest.map(({ id }) => id);
    const closedAll = tab.id === active && nextIds.length === 0;
    setTabs(nextIds);
    updateSavedTabs(nextIds, closedAll);
    if (tab.id !== active) return;
    const next = rest[Math.min(index, rest.length - 1)];
    if (next) parts.openPlay(next.id);
    else setAllClosed(true);
  };
  return { shown, active, close };
}
