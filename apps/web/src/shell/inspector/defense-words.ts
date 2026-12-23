/** What a defender's adjustments are, in the words of their controls. */
import {
  defenderCoachingActions,
  type PlayDocument,
  type Player,
} from "@chalk/domain";

/** The technique every one of these men plays, or nothing when they differ. */
export function shared<Key extends "depthShade" | "leverage" | "aggressive">(
  men: readonly Player[],
  key: Key,
): NonNullable<Player["defensiveTechnique"]>[Key] | undefined {
  const first = men[0]?.defensiveTechnique?.[key];
  return men.every((man) => man.defensiveTechnique?.[key] === first)
    ? first
    : undefined;
}

/** Whether every one of these men is walked up to show blitz. */
export const showingBlitz = (men: readonly Player[]): boolean =>
  men.length > 0 &&
  men.every((man) => man.defensiveTechnique?.showBlitzFromDepth !== undefined);

/** The techniques these men play, in the words of the controls. */
export function techniqueWords(men: readonly Player[]): string {
  const shade = shared(men, "depthShade");
  const leverage = shared(men, "leverage");
  return [
    shade && (shade === "underneath" ? "Under" : "Over"),
    leverage && (leverage === "inside" ? "Inside" : "Outside"),
    shared(men, "aggressive") && "Aggressive",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** What a defender is given to read, as his panel's folded row says it. */
export function readWords(document: PlayDocument, player: Player): string {
  return defenderCoachingActions(document, player.id)
    .map((action) =>
      action.kind === "read"
        ? action.perspective === "offense-key"
          ? "Read by the offense"
          : "Has a read"
        : "Plaster",
    )
    .join(" · ");
}
