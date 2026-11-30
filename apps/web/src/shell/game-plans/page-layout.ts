import { useSyncExternalStore } from "react";

/** A desk at 1024 px and wider, an iPad under it, a phone under 668 px. */
export type GamePlansLayout = "desk" | "tablet" | "phone";

const TABLET_QUERY = "(max-width: 1023px)";
const PHONE_QUERY = "(max-width: 667px)";

function matches(query: string): boolean {
  return (
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia(query).matches
  );
}

function subscribe(listener: () => void): () => void {
  if (typeof globalThis.matchMedia !== "function") return () => undefined;
  const queries = [TABLET_QUERY, PHONE_QUERY].map((query) =>
    globalThis.matchMedia(query),
  );
  for (const query of queries) query.addEventListener("change", listener);
  return () => {
    for (const query of queries) query.removeEventListener("change", listener);
  };
}

function current(): GamePlansLayout {
  return matches(PHONE_QUERY)
    ? "phone"
    : matches(TABLET_QUERY)
      ? "tablet"
      : "desk";
}

/** Which of the three layouts the window is wide enough for. */
export function useGamePlansLayout(): GamePlansLayout {
  return useSyncExternalStore(subscribe, current);
}

/** Board 67's desktop width: the reader has room for "Up next" beside the field. */
const ROOM_FOR_NEXT_QUERY = "(min-width: 1280px)";

function subscribeRoomForNext(listener: () => void): () => void {
  if (typeof globalThis.matchMedia !== "function") return () => undefined;
  const query = globalThis.matchMedia(ROOM_FOR_NEXT_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/**
 * Whether the Game Day reader shows "Up next": at 1280 px and wider, so an
 * iPad held sideways at 1194 px keeps board 21's two columns.
 */
export function useRoomForNext(): boolean {
  return useSyncExternalStore(subscribeRoomForNext, () =>
    matches(ROOM_FOR_NEXT_QUERY),
  );
}
