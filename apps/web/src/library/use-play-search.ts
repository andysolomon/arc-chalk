import type { PlaySearchProjection } from "@chalk/local-db";
import { useEffect, useMemo, useState } from "react";

import {
  createPlaySearchClient,
  projectionsForHits,
} from "./play-search-client";

/**
 * The Plays that answer what the Coach typed, best match first, ranked on
 * the worker. While an answer is on its way the last one stands, and
 * `pending` says so.
 */
export function usePlaySearch(
  plays: readonly PlaySearchProjection[],
  query: string,
): {
  readonly text: string;
  readonly hits: readonly PlaySearchProjection[];
  readonly pending: boolean;
} {
  const search = useMemo(() => createPlaySearchClient(), []);
  useEffect(() => () => search.dispose(), [search]);
  const text = query.trim();
  const [found, setFound] = useState<{
    readonly text: string;
    readonly plays: readonly PlaySearchProjection[];
    readonly hits: readonly PlaySearchProjection[];
  }>();
  useEffect(() => {
    if (!text) return;
    let cancelled = false;
    void search.search(plays, { text }).then((ranked) => {
      if (!cancelled) {
        setFound({ text, plays, hits: projectionsForHits(plays, ranked) });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [plays, search, text]);
  return {
    text,
    hits: found?.hits ?? [],
    pending: text !== "" && !(found?.text === text && found.plays === plays),
  };
}
