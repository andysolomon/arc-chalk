import type { ManCoverageScheme } from "@chalk/domain";

/** Whom a defender in man covers, for the Covers row (ADR 0060). */
export interface PlayerCoverage {
  /** The receiver his line follows, if there is one for him. */
  readonly receiverId?: string;
  /** Whether the Coach picked him, rather than the defense matching him. */
  readonly chosen: boolean;
  /** Everyone he could be given, named the way the field reads them. */
  readonly receivers: readonly { readonly id: string; readonly name: string }[];
  /** The man coverage the field shows, which says whether he lines up. */
  readonly scheme?: ManCoverageScheme;
}

/** The Covers list's first choice, which names whom the defense gives him. */
export function bestMatchName(coverage: PlayerCoverage): string {
  if (coverage.chosen) return "Best match";
  const current = coverage.receivers.find(
    ({ id }) => id === coverage.receiverId,
  );
  return current ? `Best match — ${current.name}` : "Best match — nobody left";
}

/** The note under the Covers row: the scheme and what he does in it. */
export function coverageNote(coverage: PlayerCoverage): string {
  if (coverage.receivers.length === 0)
    return "Nobody on offense to cover yet. Put a set on the field and the defense gives him his man.";
  return coverage.scheme?.linesUp
    ? `${coverage.scheme.name} — nobody deep behind him, so he lines up a yard inside his man and goes where his man goes.`
    : `${coverage.scheme?.name ?? "Man"} — with help deep he stays where he is put; his arrow shows his man.`;
}
