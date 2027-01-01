import { isLineman } from "./classifications";
import {
  at,
  lateral,
  readConceptAlignment,
  type ConceptDefinition,
  type ConceptJob,
  type ConceptMan,
  type Sign,
} from "./concept-alignment";
import {
  distance,
  legacyDepthSpanToYards,
  legacyLateralSpanToYards,
  yardsToLegacyCanvas,
} from "./geometry";
import { assignRoles } from "./formations";
import { motionPointsAmong } from "./motion-calls";
import { blockPointsToward, linePresetByKey } from "./route-catalogue";
import type { Coordinate, PathPoint } from "./schema";

/**
 * The run concepts (ADR 0114), drawn by where the men stand, as the pass
 * concepts are. A run is a scheme for all eleven: the line and anyone
 * attached to it block, one man carries, the other backs lead, and the
 * receivers split out stalk the men over them.
 *
 * Everything is drawn toward the play side. That is the side with more men
 * attached to the line. When the sides match it is away from a back who is
 * offset, because he crosses the quarterback to take the ball.
 */

/** How far outside the end man a tight end or a wing can be and be attached. */
const ATTACHED_YARDS = 3.5;
/** Deeper than this and he is off the ball rather than on the line. */
const ON_LINE_YARDS = -2.2;
/** A back this far off the ball is offset. */
const OFFSET_YARDS = 1;
/** A concept names five linemen, so it needs five. */
const LINE_MEN = 5;
/** How far outside the end man the last gap is. */
const EDGE_GAP_YARDS = 1;
/** The depths a puller runs behind the line at, the second one deeper. */
const PULL_DEPTH_YARDS = -3.1;
const SECOND_PULL_DEPTH_YARDS = -3.9;
/** Where a run through the line turns up: just behind it. */
const TURN_UP_YARDS = -2.6;
/** How long a draw waits while the line shows pass. */
const DRAW_DELAY_MS = 700;

/** The offense as a run reads it, with the play side picked out. */
interface RunFront {
  readonly ball: number;
  /** The play side. */
  readonly side: Sign;
  readonly center: ConceptMan;
  /** Everyone each side of the centre, from the guard out. */
  readonly play: FrontSide;
  readonly back: FrontSide;
  /** The deepest back, who carries it. */
  readonly carrier: ConceptMan | undefined;
  /** The backs in front of him, nearest the ball first. */
  readonly leads: readonly ConceptMan[];
  /** The quarterback and the backs, whom a path in the backfield goes round. */
  readonly backfield: readonly ConceptMan[];
  /** The receivers split out from the line. */
  readonly split: readonly ConceptMan[];
}

interface FrontSide {
  readonly guard: ConceptMan;
  readonly tackle: ConceptMan;
  /** Any sixth lineman, the tight end, then the wing, going out. */
  readonly attached: readonly ConceptMan[];
}

type Drawn = Omit<ConceptJob, "playerId">;
type Give = (man: ConceptMan | undefined, drawn: Drawn | undefined) => void;

/** The men attached to the line on one side, each near the one inside him. */
function attachedTo(
  tackle: ConceptMan,
  sign: Sign,
  receivers: readonly ConceptMan[],
): ConceptMan[] {
  const attached: ConceptMan[] = [];
  let end = lateral(tackle);
  const goingOut = [...receivers].sort(
    (left, right) => (lateral(left) - lateral(right)) * sign,
  );
  for (const man of goingOut) {
    const beyond = (lateral(man) - end) * sign;
    if (beyond <= 0) continue;
    if (beyond > ATTACHED_YARDS) break;
    attached.push(man);
    end = lateral(man);
  }
  return attached;
}

function readRunFront(
  offense: readonly ConceptMan[],
  ball: number,
): RunFront | undefined {
  const linemen = offense.filter((man) => isLineman(man));
  if (linemen.length < LINE_MEN) return undefined;
  const center = linemen.reduce((best, man) =>
    Math.abs(lateral(man) - ball) < Math.abs(lateral(best) - ball) ? man : best,
  );
  const { backs, strong, weak } = readConceptAlignment(
    offense.filter((man) => !isLineman(man)),
    ball,
  );
  const receivers = [...strong.men, ...weak.men];
  const sideOf = (sign: Sign): FrontSide | undefined => {
    const [guard, tackle, ...extra] = linemen
      .filter((man) => (lateral(man) - lateral(center)) * sign > 0)
      .sort((left, right) => (lateral(left) - lateral(right)) * sign);
    if (!guard || !tackle) return undefined;
    return {
      guard,
      tackle,
      attached: [
        ...extra,
        ...attachedTo(extra.at(-1) ?? tackle, sign, receivers),
      ],
    };
  };
  const right = sideOf(1);
  const left = sideOf(-1);
  if (!right || !left) return undefined;

  // The deepest man carries it. Of two level with each other, the one nearer
  // the ball does, and the other leads.
  const byDepth = [...backs].sort(
    (one, other) => other.position.depthYards - one.position.depthYards,
  );
  const carrier = backs.reduce<ConceptMan | undefined>(
    (deepest, man) =>
      deepest === undefined ||
      man.position.depthYards < deepest.position.depthYards - 0.1
        ? man
        : deepest,
    undefined,
  );
  const offset = carrier ? lateral(carrier) - ball : 0;
  const side: Sign =
    right.attached.length !== left.attached.length
      ? right.attached.length > left.attached.length
        ? 1
        : -1
      : Math.abs(offset) > OFFSET_YARDS
        ? offset > 0
          ? -1
          : 1
        : strong.sign;
  const attached = new Set([...right.attached, ...left.attached]);
  return {
    ball,
    side,
    center,
    play: side > 0 ? right : left,
    back: side > 0 ? left : right,
    carrier,
    leads: byDepth.filter((man) => man !== carrier),
    backfield: offense.filter(
      (man) => !isLineman(man) && !receivers.includes(man),
    ),
    split: receivers.filter((man) => !attached.has(man)),
  };
}

// ---------------------------------------------------------------------------
// What a man can be given
// ---------------------------------------------------------------------------

/** A call off the block catalogue, drawn toward the side given. */
function block(man: ConceptMan, key: string, toward: Sign): Drawn {
  const preset = linePresetByKey(key)!;
  return {
    kind: "block",
    preset: key,
    ending: "bar",
    ...(preset.style.line === "dashed" ? { dashed: true } : {}),
    points: blockPointsToward(key, man.position, toward),
  };
}

/** A puller: back off the line, along behind it, and up where he is sent. */
function pull(
  man: ConceptMan,
  key: "kick" | "trap" | "wrap",
  toward: Sign,
  depth: number,
  turn: number,
  end: Coordinate,
): Drawn {
  const from = lateral(man);
  return {
    kind: "block",
    preset: key,
    ending: "bar",
    dashed: true,
    points: [
      man.position,
      {
        ...at(from + toward * 1.2, depth),
        control: at(from + toward * 0.3, depth),
      },
      at(turn, depth),
      end,
    ],
  };
}

/** How near another man's middle a path can pass before it is through him. */
const CLEAR_PX = 19;
/** How far off his middle a path is carried to go round him. */
const ROUND_LATERAL_YARDS = legacyLateralSpanToYards(22);
const ROUND_DEPTH_YARDS = legacyDepthSpanToYards(21);

/** How near a straight line comes to a man, in the field's own pixels. */
function clearance(from: Coordinate, to: Coordinate, man: Coordinate): number {
  const [a, b, c] = [from, to, man].map(yardsToLegacyCanvas) as [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
  ];
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
  const along = Math.max(
    0,
    Math.min(
      1,
      ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y)) / length,
    ),
  );
  return Math.hypot(
    a.x + (b.x - a.x) * along - c.x,
    a.y + (b.y - a.y) * along - c.y,
  );
}

/**
 * The breaks that take a back round the men between him and a spot. He goes
 * outside a man in front of him, to the side the play is going, and in front
 * of a quarterback beside him, where the ball is handed off. A toss and a
 * lead for a man in motion go `behind` the quarterback.
 */
function round(
  { backfield }: RunFront,
  man: ConceptMan,
  start: Coordinate,
  to: Coordinate,
  toward: Sign,
  behind = false,
): Coordinate[] {
  const breaks: Coordinate[] = [];
  let from = start;
  const inWay = backfield
    .filter((other) => other !== man)
    .sort(
      (one, other) =>
        distance(start, one.position) - distance(start, other.position),
    );
  for (const { position } of inWay) {
    if (clearance(from, to, position) >= CLEAR_PX) continue;
    const across = Math.abs(position.lateralYards - from.lateralYards);
    const up = Math.abs(position.depthYards - from.depthYards);
    from =
      across > up
        ? at(
            position.lateralYards,
            position.depthYards + (behind ? -1 : 1) * ROUND_DEPTH_YARDS,
          )
        : at(
            position.lateralYards + toward * ROUND_LATERAL_YARDS,
            position.depthYards,
          );
    breaks.push(from);
  }
  return breaks;
}

/** A back's block: up to the line, then through to the man he takes. */
function lead(
  front: RunFront,
  man: ConceptMan,
  key: "kick" | "wrap",
  turn: Coordinate,
  end: Coordinate,
  behind = false,
): Drawn {
  const toward: Sign = turn.lateralYards < front.ball ? -1 : 1;
  return {
    kind: "block",
    preset: key,
    ending: "bar",
    dashed: true,
    points: [
      man.position,
      ...round(front, man, man.position, turn, toward, behind),
      turn,
      end,
    ],
  };
}

/** The ball carrier's path. */
function carry(
  front: RunFront,
  man: ConceptMan,
  assignment: string,
  points: readonly PathPoint[],
  delayMs?: number,
): Drawn {
  const [turn, ...rest] = points;
  return {
    kind: "route",
    assignment,
    ending: "arrow",
    ...(delayMs === undefined ? {} : { delayMs }),
    points: [
      man.position,
      ...round(front, man, man.position, turn!, front.side),
      turn!,
      ...rest,
    ],
  };
}

const opposite = (side: Sign): Sign => (side === 1 ? -1 : 1);

const endManOf = ({ attached, tackle }: FrontSide): ConceptMan =>
  attached.at(-1) ?? tackle;

/** Halfway between two men: the gap they leave. */
const between = (one: ConceptMan, other: ConceptMan): number =>
  (lateral(one) + lateral(other)) / 2;

/**
 * Up through a hole and past the line before he leans out. Two men in the
 * line stand so near each other that a path with any lean to it clips one.
 */
const throughHole = (
  hole: number,
  turnDepth: number,
  drift: number,
): Coordinate[] => [at(hole, turnDepth), at(hole, 0.5), at(hole + drift, 7)];

/** The off-tackle hole: outside the tackle, inside whoever is next to him. */
function offTackle({ play, side }: RunFront): number {
  const next = play.attached[0];
  return next
    ? between(play.tackle, next)
    : lateral(play.tackle) + side * EDGE_GAP_YARDS;
}

/** Where the end man is kicked out: outside the hole the carrier runs in. */
const kickSpot = (front: RunFront): number =>
  front.side *
  Math.max(
    (lateral(endManOf(front.play)) + front.side * 1.4) * front.side,
    (offTackle(front) + front.side * 2.2) * front.side,
  );

/**
 * A back sent to block the last man on the line away from an inside run. He
 * holds the defense and keeps out of the carrier's way. A back who lines up
 * on the play side takes the last man there, since the way across is through
 * the quarterback.
 */
function splitAway(front: RunFront, man: ConceptMan): Drawn {
  const { back, ball, play, side } = front;
  const across = (lateral(man) - ball) * side <= OFFSET_YARDS;
  const toward = across ? opposite(side) : side;
  const edge = lateral(endManOf(across ? back : play));
  return lead(
    front,
    man,
    "kick",
    at(edge + toward * 0.8, TURN_UP_YARDS - 1),
    at(edge + toward * 2, 0.6),
  );
}

const everyLineman = ({ back, center, play }: RunFront): ConceptMan[] => [
  center,
  play.guard,
  play.tackle,
  ...play.attached,
  back.guard,
  back.tackle,
  ...back.attached,
];

/** A man blocking on the play side of a gap scheme: down, away from the hole. */
const down = (man: ConceptMan, { side }: RunFront) => block(man, "down", side);

/** The backside cuts off the men over it, toward the play. */
function cutOffBackside(
  { back, side }: RunFront,
  give: Give,
  pulling: readonly ConceptMan[] = [],
): void {
  for (const man of [back.guard, back.tackle, ...back.attached]) {
    if (!pulling.includes(man)) give(man, block(man, "reach", side));
  }
}

interface RunRecipe {
  readonly key: string;
  readonly name: string;
  readonly hint: string;
  /** What it needs, when that is not just a back. */
  readonly needs?: string;
  /** Gives the jobs, or returns false when the set cannot run it. */
  readonly draw: (
    front: RunFront,
    give: Give,
    offense: readonly ConceptMan[],
  ) => boolean;
}

const recipes: readonly RunRecipe[] = [
  {
    key: "insidezone",
    name: "Inside Zone",
    hint: "the line steps together to the play side, back reads the inside gaps",
    draw(front, give) {
      const { carrier, center, leads, play, side } = front;
      if (!carrier) return false;
      for (const man of everyLineman(front)) {
        give(man, block(man, "zone", side));
      }
      const gap = between(center, play.guard);
      for (const man of leads) give(man, splitAway(front, man));
      give(
        carrier,
        carry(front, carrier, "INSIDE ZONE", [
          at(gap, TURN_UP_YARDS),
          at(gap, 7),
        ]),
      );
      return true;
    },
  },
  {
    key: "outsidezone",
    name: "Outside Zone",
    hint: "the line reaches the play side, back stretches it to the edge",
    draw(front, give) {
      const { carrier, leads, play, side } = front;
      if (!carrier) return false;
      for (const man of everyLineman(front)) {
        give(man, block(man, "reach", side));
      }
      const edge = lateral(endManOf(play));
      for (const man of leads) {
        give(
          man,
          lead(
            front,
            man,
            "kick",
            at(edge + side * 2.9, TURN_UP_YARDS - 0.8),
            at(edge + side * 4.6, 1),
          ),
        );
      }
      give(
        carrier,
        carry(front, carrier, "OUTSIDE ZONE", [
          at(edge + side * 2, TURN_UP_YARDS - 1.8),
          at(edge + side * 2.9, 7),
        ]),
      );
      return true;
    },
  },
  {
    key: "duo",
    name: "Duo",
    hint: "double teams inside with nobody pulling, back reads the linebacker",
    draw(front, give) {
      const { back, carrier, center, leads, play, side } = front;
      if (!carrier) return false;
      const away = opposite(side);
      // The inside man of each pair drives, and the outside man comes down to
      // him and climbs. A tackle with nobody outside him has no partner.
      const [end, ...wings] = play.attached;
      give(center, block(center, "drive", side));
      give(play.guard, block(play.guard, "doubl", away));
      give(play.tackle, block(play.tackle, "drive", side));
      give(end, end && block(end, "doubl", away));
      for (const man of wings) give(man, block(man, "drive", side));
      give(back.guard, block(back.guard, "drive", side));
      give(back.tackle, block(back.tackle, "doubl", side));
      for (const man of back.attached) give(man, block(man, "reach", side));
      const hole = between(play.guard, play.tackle);
      const edge = lateral(endManOf(play));
      for (const man of leads) {
        give(
          man,
          lead(
            front,
            man,
            "kick",
            at(edge - side * 0.4, TURN_UP_YARDS),
            at(edge + side * 1.2, 0.6),
          ),
        );
      }
      give(
        carrier,
        carry(front, carrier, "DUO", [at(hole, TURN_UP_YARDS), at(hole, 7)]),
      );
      return true;
    },
  },
  {
    key: "power",
    name: "Power",
    hint: "play side blocks down, backside guard pulls and leads through the hole",
    draw(front, give) {
      const { back, carrier, center, leads, play, side } = front;
      if (!carrier) return false;
      const hole = offTackle(front);
      const kick = kickSpot(front);
      const [kicker, ...others] = leads;
      give(center, down(center, front));
      give(play.guard, down(play.guard, front));
      give(play.tackle, down(play.tackle, front));
      // With a back to kick the end out, the tight end blocks down too.
      // Without one he turns the end out himself.
      for (const man of play.attached) {
        give(man, kicker ? down(man, front) : block(man, "reach", side));
      }
      give(
        back.guard,
        pull(
          back.guard,
          "wrap",
          side,
          PULL_DEPTH_YARDS,
          hole - side * 1.2,
          at(hole - side * 0.3, 2.6),
        ),
      );
      cutOffBackside(front, give, [back.guard]);
      give(
        kicker,
        kicker &&
          lead(
            front,
            kicker,
            "kick",
            at(kick - side * 1.6, TURN_UP_YARDS - 1),
            at(kick, 0.6),
          ),
      );
      for (const man of others) {
        give(
          man,
          lead(front, man, "wrap", at(hole, TURN_UP_YARDS), at(hole, 4)),
        );
      }
      give(
        carrier,
        carry(
          front,
          carrier,
          "POWER",
          throughHole(hole, TURN_UP_YARDS - 1.2, side * 0.9),
        ),
      );
      return true;
    },
  },
  {
    key: "counter",
    name: "Counter",
    hint: "back steps away, backside guard kicks out and tackle leads through",
    draw(front, give) {
      const { back, carrier, center, leads, play, side } = front;
      if (!carrier) return false;
      const hole = offTackle(front);
      const kick = kickSpot(front);
      for (const man of [center, play.guard, play.tackle, ...play.attached]) {
        give(man, down(man, front));
      }
      give(
        back.guard,
        pull(
          back.guard,
          "kick",
          side,
          PULL_DEPTH_YARDS,
          kick - side * 1.8,
          at(kick, 0.6),
        ),
      );
      give(
        back.tackle,
        pull(
          back.tackle,
          "wrap",
          side,
          SECOND_PULL_DEPTH_YARDS,
          hole - side * 1.2,
          at(hole - side * 0.3, 2.6),
        ),
      );
      cutOffBackside(front, give, [back.guard, back.tackle]);
      // The backs in front of him fill where the guard and tackle left.
      const vacated = between(back.guard, back.tackle);
      for (const man of leads) {
        give(
          man,
          lead(
            front,
            man,
            "wrap",
            at(vacated, TURN_UP_YARDS),
            at(vacated, 0.8),
            true,
          ),
        );
      }
      // He steps up and away, or back and away with a man in front of him.
      const from = carrier.position;
      const behindLead = leads.some(
        (man) => Math.abs(lateral(man) - lateral(carrier)) < OFFSET_YARDS,
      );
      const step = at(
        from.lateralYards - side * 1.8,
        from.depthYards + (behindLead ? -0.5 : 1.6),
      );
      const [turn, ...upfield] = throughHole(
        hole,
        TURN_UP_YARDS - 2,
        side * 0.9,
      );
      give(
        carrier,
        carry(front, carrier, "COUNTER", [
          step,
          ...round(front, carrier, step, turn!, side),
          turn!,
          ...upfield,
        ]),
      );
      return true;
    },
  },
  {
    key: "trap",
    name: "Trap",
    hint: "backside guard traps the first man past center, back hits it fast",
    draw(front, give) {
      const { back, carrier, center, leads, play, side } = front;
      if (!carrier) return false;
      give(center, down(center, front));
      // He lets his man go for the trap and climbs to the linebacker.
      give(play.guard, {
        kind: "block",
        preset: "climb",
        ending: "bar",
        points: [
          play.guard.position,
          at(lateral(play.guard) - side * 0.5, 4.4),
        ],
      });
      give(play.tackle, block(play.tackle, "reach", side));
      for (const man of play.attached) give(man, block(man, "drive", side));
      const contact = between(play.guard, play.tackle);
      give(
        back.guard,
        pull(
          back.guard,
          "trap",
          side,
          PULL_DEPTH_YARDS,
          contact - side * 1.2,
          at(contact + side * 0.3, 0.5),
        ),
      );
      cutOffBackside(front, give, [back.guard]);
      for (const man of leads) give(man, splitAway(front, man));
      const gap = between(center, play.guard);
      give(
        carrier,
        carry(front, carrier, "TRAP", [at(gap, TURN_UP_YARDS), at(gap, 7)]),
      );
      return true;
    },
  },
  {
    key: "iso",
    name: "Iso",
    needs: "Needs two backs",
    hint: "the line turns the front out, fullback leads on the linebacker",
    draw(front, give) {
      const { back, carrier, center, leads, play, side } = front;
      const [fullback, ...others] = leads;
      // The fullback on the linebacker is the play, so it needs two backs.
      if (!carrier || !fullback) return false;
      const away = opposite(side);
      give(center, block(center, "drive", side));
      give(play.guard, block(play.guard, "doubl", away));
      for (const man of [play.tackle, ...play.attached]) {
        give(man, block(man, "reach", side));
      }
      for (const man of [back.guard, back.tackle, ...back.attached]) {
        give(man, block(man, "drive", side));
      }
      const hole = between(play.guard, play.tackle);
      for (const man of [fullback, ...others]) {
        give(
          man,
          lead(
            front,
            man,
            "wrap",
            at(hole - side * 0.3, TURN_UP_YARDS),
            at(hole - side * 0.3, 3.4),
          ),
        );
      }
      give(
        carrier,
        carry(
          front,
          carrier,
          "ISO",
          throughHole(hole, TURN_UP_YARDS - 1, side * 1.1),
        ),
      );
      return true;
    },
  },
  {
    key: "toss",
    name: "Toss",
    hint: "pitched wide, play side tackle pulls around to lead",
    draw(front, give) {
      const { carrier, center, leads, play, side, split } = front;
      if (!carrier) return false;
      const edge = lateral(endManOf(play));
      give(center, block(center, "reach", side));
      give(play.guard, block(play.guard, "reach", side));
      // With a tight end to seal the edge the tackle is free to pull.
      if (play.attached.length > 0) {
        for (const man of play.attached) give(man, down(man, front));
        give(
          play.tackle,
          pull(
            play.tackle,
            "wrap",
            side,
            PULL_DEPTH_YARDS,
            edge + side * 1.6,
            at(edge + side * 2.6, 2.6),
          ),
        );
      } else {
        give(play.tackle, block(play.tackle, "reach", side));
      }
      cutOffBackside(front, give);
      for (const man of leads) {
        give(
          man,
          lead(
            front,
            man,
            "kick",
            at(edge + side * 2.6, TURN_UP_YARDS - 2),
            at(edge + side * 5.4, 1),
          ),
        );
      }
      // Around the end, and inside a receiver who is standing there.
      const inWay = split.find(
        (man) => Math.abs(lateral(man) - (edge + side * 4)) < 2,
      );
      const wide = inWay ? lateral(inWay) - side * 2 : edge + side * 4;
      const around = round(
        front,
        carrier,
        carrier.position,
        at(edge, carrier.position.depthYards),
        side,
        true,
      );
      const deep = (around.at(-1) ?? carrier.position).depthYards;
      give(carrier, {
        kind: "route",
        assignment: "TOSS",
        ending: "arrow",
        points: [
          carrier.position,
          ...around,
          {
            ...at(wide, TURN_UP_YARDS - 1),
            control: at(wide - side * 1.5, deep - (around.length ? 0 : 1)),
          },
          at(wide + side * 0.6, 7),
        ],
      });
      return true;
    },
  },
  {
    key: "jetsweep",
    name: "Jet Sweep",
    needs: "Needs a man off the line",
    hint: "receiver in jet motion takes it on the move around the edge",
    draw(front, give, offense) {
      const { ball, center, leads, carrier: back } = front;
      // Anyone off the line can be in motion at the snap. A split receiver
      // does it before a wing, a receiver before a tight end, and the man
      // who runs to the play side before the man who runs away from it.
      const attached = [...front.play.attached, ...front.back.attached];
      // A man on a Play carries no role of his own, so it is read off him.
      const roles = assignRoles(offense);
      const rank = (man: ConceptMan): number =>
        (attached.includes(man) ? 4 : 0) +
        (roles[offense.indexOf(man)] === "TE" ? 2 : 0) +
        ((lateral(man) - ball) * front.side > 0 ? 1 : 0);
      const [runner] = [...front.split, ...attached]
        .filter(
          (man) => !isLineman(man) && man.position.depthYards <= ON_LINE_YARDS,
        )
        .sort(
          (one, other) =>
            rank(one) - rank(other) ||
            Math.abs(lateral(one) - ball) - Math.abs(lateral(other) - ball),
        );
      const motion =
        runner && motionPointsAmong(offense, center.position, runner.id, "jet");
      if (!runner || !motion) return false;
      const side: Sign = lateral(runner) < ball ? 1 : -1;
      const near = side === front.side ? front.play : front.back;
      const edge = lateral(endManOf(near));

      for (const man of everyLineman(front)) {
        if (man !== runner) give(man, block(man, "reach", side));
      }
      const mesh = motion.at(-1)!;
      give(runner, {
        kind: "motion",
        preset: "jet",
        ending: "arrow",
        points: motion,
      });
      give(runner, {
        kind: "route",
        assignment: "JET SWEEP",
        ending: "arrow",
        points: [
          at(mesh.lateralYards, mesh.depthYards),
          at(edge + side * 1.5, mesh.depthYards),
          at(edge + side * 3.6, 7),
        ],
      });
      // The back nearest the edge leads around it, and another fills inside
      // on the side the play leaves.
      const [first, ...others] = [...leads, ...(back ? [back] : [])].sort(
        (one, other) => (lateral(other) - lateral(one)) * side,
      );
      give(
        first,
        first &&
          lead(
            front,
            first,
            "kick",
            at(edge + side * 1, Math.min(mesh.depthYards, -3) - 1.6),
            at(edge + side * 4.6, 1),
            true,
          ),
      );
      const far = side === front.side ? front.back : front.play;
      const fill = between(far.guard, far.tackle);
      for (const man of others) {
        give(
          man,
          lead(front, man, "wrap", at(fill, TURN_UP_YARDS), at(fill, 1)),
        );
      }
      return true;
    },
  },
  {
    key: "draw",
    name: "Draw",
    hint: "the line sets as if to pass, back waits and runs inside",
    draw(front, give) {
      const { carrier, center, leads, play, side } = front;
      if (!carrier) return false;
      for (const man of everyLineman(front)) {
        give(man, block(man, "passset", side));
      }
      const gap = between(center, play.guard);
      for (const man of leads) {
        const hole = between(play.guard, play.tackle);
        give(
          man,
          lead(front, man, "wrap", at(hole, TURN_UP_YARDS), at(hole, 3)),
        );
      }
      give(
        carrier,
        carry(
          front,
          carrier,
          "DRAW",
          [at(gap, TURN_UP_YARDS), at(gap, 7)],
          DRAW_DELAY_MS,
        ),
      );
      return true;
    },
  },
];

function toDefinition(
  recipe: RunRecipe,
): Omit<ConceptDefinition, "assignments"> {
  return {
    key: recipe.key,
    name: recipe.name,
    hint: recipe.hint,
    type: "run",
    needs: recipe.needs ?? "Needs a back",
    jobsFor(offense, ballLateralYards) {
      const front = readRunFront(offense, ballLateralYards);
      if (!front) return [];
      const given = new Map<ConceptMan, Drawn[]>();
      const give: Give = (man, drawn) => {
        if (man && drawn) given.set(man, [...(given.get(man) ?? []), drawn]);
      };
      if (!recipe.draw(front, give, offense)) return [];
      // A receiver split out with nothing else to do stalks the man over him.
      for (const man of front.split) {
        if (!given.has(man)) give(man, block(man, "stalk", front.side));
      }
      return offense.flatMap((man) =>
        (given.get(man) ?? []).map((drawn) => ({ playerId: man.id, ...drawn })),
      );
    },
  };
}

export const runConcepts: readonly Omit<ConceptDefinition, "assignments">[] =
  Object.freeze(recipes.map(toDefinition));
