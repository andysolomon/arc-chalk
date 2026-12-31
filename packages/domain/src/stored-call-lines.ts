import { defensiveLineKinds } from "./classifications";
import { stockDefensiveCalls } from "./defense-catalogue";
import type { PlayDocument, Player } from "./schema";

/**
 * Whether these men's lines are the ones their defensive call drew before
 * Chalk marked such lines as the units' (ADR 0075). A Play stored then keeps
 * them unmarked, as a man's own call is, so they are told apart by the call
 * the Play remembers: every man it gives a line has that line, and nobody has
 * another. If the Coach has changed one of them since, they are all taken for
 * the men's own.
 */
export function drawnByStoredCall(
  play: Pick<PlayDocument, "paths" | "defensiveCallSource">,
  men: readonly Player[],
): boolean {
  const source = play.defensiveCallSource;
  const call = stockDefensiveCalls.find(
    ({ formation }) => formation.id === source?.callId,
  );
  if (!source || !call) return false;
  const slotOf = new Map(
    source.slotBindings.map(({ playerId, slotId }) => [playerId, slotId]),
  );
  return men.every(({ id }) => {
    const given = call.assignments.find(
      ({ slotId }) => slotId === slotOf.get(id),
    );
    const lines = play.paths.filter(
      (path) =>
        path.playerId === id &&
        defensiveLineKinds.has(path.kind) &&
        path.trigger !== "scramble",
    );
    if (!given) return lines.length === 0;
    const [line] = lines;
    return (
      line !== undefined &&
      lines.length === 1 &&
      line.unitCall === undefined &&
      line.kind === (given.kind === "blitz" ? "blitz" : "zone") &&
      // A line stored before quick assignments were named has no name.
      (line.preset === undefined || line.preset === given.preset)
    );
  });
}
