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
