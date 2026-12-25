import { openedDatabase } from "./device-accounts";

/**
 * Where the Coach is. The address names the screen and the Play, so a reload
 * comes back to both and the browser's Back and Forward buttons move between
 * them. The open tabs and the Play last on screen are kept on this device,
 * for the tab bar and for opening Chalk at its bare address.
 */

export type PlaceView =
  "Editor" | "Playbooks" | "GamePlans" | "Print" | "Present" | "Demo";

export interface SavedPlace {
  readonly playId?: string;
  readonly openTabs: readonly string[];
  readonly allClosed?: boolean;
}

export interface LocationPlace {
  readonly view: PlaceView;
  readonly playId?: string;
}

/**
 * Each account's tabs are kept apart, as its Plays are (ADR 0103). Shared,
 * they would close one account's tabs when another signs in.
 */
const SESSION_PLACE_KEY = `chalk.session.v1:${openedDatabase}`;

export function readSavedPlace(): SavedPlace | undefined {
  try {
    const raw = globalThis.localStorage?.getItem(SESSION_PLACE_KEY);
    if (!raw) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return undefined;
    }
    const record = parsed as Record<string, unknown>;
    const openTabs = Array.isArray(record.openTabs)
      ? record.openTabs.filter((id): id is string => typeof id === "string")
      : [];
    return {
      ...(typeof record.playId === "string" && record.playId
        ? { playId: record.playId }
        : {}),
      openTabs,
      ...(record.allClosed === true ? { allClosed: true } : {}),
    };
  } catch {
    return undefined;
  }
}

export function writeSavedPlace(place: SavedPlace): void {
  try {
    globalThis.localStorage?.setItem(SESSION_PLACE_KEY, JSON.stringify(place));
  } catch {
    // Private browsing or blocked storage: keep working in memory.
  }
}

/** For when the Plays these tabs name leave this device. */
export function forgetSavedPlace(): void {
  try {
    globalThis.localStorage?.removeItem(SESSION_PLACE_KEY);
  } catch {
    // Blocked storage kept nothing to forget.
  }
}

export function updateSavedTabs(
  openTabs: readonly string[],
  allClosed: boolean,
): void {
  const current = readSavedPlace();
  writeSavedPlace({
    ...(current?.playId ? { playId: current.playId } : {}),
    openTabs,
    ...(allClosed ? { allClosed: true } : {}),
  });
}

export function parseLocationPlace(
  pathname: string,
): LocationPlace | undefined {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") return undefined;
  if (clean === "/playbooks") return { view: "Playbooks" };
  if (clean === "/game-plans") return { view: "GamePlans" };
  if (clean === "/print") return { view: "Print" };
  if (clean === "/present") return { view: "Present" };
  if (clean === "/demo") return { view: "Demo" };
  if (clean.startsWith("/plays/")) {
    const encoded = clean.slice("/plays/".length);
    if (!encoded) return { view: "Editor" };
    try {
      return { view: "Editor", playId: decodeURIComponent(encoded) };
    } catch {
      return { view: "Editor" };
    }
  }
  return undefined;
}

export function placePath(place: LocationPlace): string {
  switch (place.view) {
    case "Playbooks":
      return "/playbooks";
    case "GamePlans":
      return "/game-plans";
    case "Print":
      return "/print";
    case "Present":
      return "/present";
    case "Demo":
      return "/demo";
    case "Editor":
      return place.playId ? `/plays/${encodeURIComponent(place.playId)}` : "/";
  }
}
