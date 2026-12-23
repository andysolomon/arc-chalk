import type { PlayDocument } from "./schema";

/**
 * Whether two versions of a Play have the same unit calls on (ADR 0092). An
 * edit that leaves them alone is the Coach adjusting his men, and moves
 * nobody he did not adjust.
 */
export function sameUnitCalls(
  left: Pick<PlayDocument, "unitCalls">,
  right: Pick<PlayDocument, "unitCalls">,
): boolean {
  return (["coverage", "front", "linebackers"] as const).every(
    (unit) => left.unitCalls?.[unit] === right.unitCalls?.[unit],
  );
}
