import type { PrepareReport } from "./use-game-plans";

/**
 * What Prepare for game says it did, in both shells: the calls it froze,
 * the Plays it carried from the last revision, and the Plays it could not
 * find. "Prepared 3 calls · 1 carried from the last revision".
 */
export function prepareReportWords(result: PrepareReport): string {
  return [
    `Prepared ${result.callCount} ${result.callCount === 1 ? "call" : "calls"}`,
    result.carriedPlayIds.length
      ? `${result.carriedPlayIds.length} carried from the last revision`
      : undefined,
    result.missingPlayIds.length
      ? `${result.missingPlayIds.length} missing`
      : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}
