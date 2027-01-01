import { assignRoles } from "./formations";
import type { Coordinate, PathPoint, Player } from "./schema";

/**
 * How a concept reads the men on the field, and what it gives each of them.
 * The pass concepts are in `concepts.ts` and the run concepts in
 * `run-concepts.ts`.
 */

export type Sign = 1 | -1;

/** Anyone a concept can be drawn on. */
export type ConceptMan = Pick<
  Player,
  "id" | "label" | "position" | "role" | "symbol" | "unit"
>;

export interface ConceptJob {
  readonly playerId: string;
  /**
   * What the man is told, in the words the card prints. A block has none: it
   * is named for its call, as one the Coach puts on is.
   */
  readonly assignment?: string;
  /** The call off a catalogue, where the line is exactly one. */
  readonly preset?: string;
  /** What kind of line it is. A pass concept draws only routes. */
  readonly kind: "route" | "block" | "motion";
  readonly ending: "arrow" | "hook" | "bar";
  /** A pull is dashed, the way the block catalogue draws one. */
  readonly dashed?: boolean;
  /** How long after the snap he waits before he goes. */
  readonly delayMs?: number;
  readonly points: readonly PathPoint[];
}

export interface ConceptDefinition {
  readonly key: string;
  readonly name: string;
  readonly hint: string;
  /** Whether the ball is thrown or handed off. */
  readonly type: "pass" | "run";
  /** What a set is missing when it cannot run this, as its card says it. */
  readonly needs?: string;
  /**
   * Every word this concept can put on a route, so a name it wrote can be
   * told apart from one the Coach typed (ADR 0064).
   */
  readonly assignments: readonly string[];
  /**
   * Every man's job in this concept, drawn from where he stands. The men are
   * the whole offense, the line with them. A pass concept gives the line
   * nothing and neither kind gives the quarterback anything. A run concept
   * the men on the field cannot run gives nobody a job.
   */
  jobsFor(
    men: readonly ConceptMan[],
    ballLateralYards: number,
  ): readonly ConceptJob[];
}

/** One side of the formation, its receivers counted in from the sideline. */
export interface Side {
  readonly sign: Sign;
  readonly men: readonly ConceptMan[];
}

/** The formation as a concept reads it. */
export interface ConceptAlignment {
  readonly ball: number;
  readonly strong: Side;
  readonly weak: Side;
  /** Nearest the ball first. */
  readonly backs: readonly ConceptMan[];
}

/**
 * A back stands in the backfield inside the tackle box. A man off the ball
 * but split wide — the point of a bunch — is still a receiver.
 */
const BACK_DEPTH_YARDS = -3.5;
const BACK_WIDTH_YARDS = 5.5;

export const lateral = (man: ConceptMan) => man.position.lateralYards;
export const at = (lateralYards: number, depthYards: number): Coordinate => ({
  lateralYards,
  depthYards,
});

/**
 * Who is where. The quarterback is whoever the letters say he is; everyone
 * else is a back or a receiver by alignment alone. Strength goes to the side
 * with more receivers, then to the Y, then to any tight end, then to the side
 * the back is offset to, and finally to the right.
 */
export function readConceptAlignment(
  men: readonly ConceptMan[],
  ball: number,
): ConceptAlignment {
  const roles = assignRoles(men);
  const roleOf = new Map(men.map((man, index) => [man, roles[index]]));
  const skill = men.filter((man) => roleOf.get(man) !== "QB");
  const off = (man: ConceptMan) => lateral(man) - ball;
  const isBack = (man: ConceptMan) =>
    man.position.depthYards <= BACK_DEPTH_YARDS &&
    Math.abs(off(man)) <= BACK_WIDTH_YARDS;

  const backs = skill
    .filter(isBack)
    .sort(
      (left, right) =>
        Math.hypot(off(left), left.position.depthYards) -
        Math.hypot(off(right), right.position.depthYards),
    );
  const receivers = skill.filter((man) => !isBack(man));
  // Outside in; of two men stacked at one split, the one on the ball is #1.
  const outsideIn = (list: readonly ConceptMan[]) =>
    [...list].sort(
      (left, right) =>
        Math.abs(off(right)) - Math.abs(off(left)) ||
        right.position.depthYards - left.position.depthYards,
    );
  const left = outsideIn(receivers.filter((man) => off(man) < 0));
  const right = outsideIn(receivers.filter((man) => off(man) >= 0));

  const sideOf = (man: ConceptMan | undefined): Sign | undefined =>
    man === undefined ? undefined : off(man) < 0 ? -1 : 1;
  const strongSign: Sign =
    left.length !== right.length
      ? left.length > right.length
        ? -1
        : 1
      : (sideOf(
          receivers.find((man) => man.label.trim().toUpperCase() === "Y"),
        ) ??
        sideOf(receivers.find((man) => roleOf.get(man) === "TE")) ??
        sideOf(backs.find((man) => Math.abs(off(man)) > 1)) ??
        1);

  const bySign = (sign: Sign): Side => ({
    sign,
    men: sign < 0 ? left : right,
  });
  return {
    ball,
    strong: bySign(strongSign),
    weak: bySign(strongSign === 1 ? -1 : 1),
    backs,
  };
}
