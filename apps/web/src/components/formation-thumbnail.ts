import { yardsToLegacyCanvas, type Formation } from "@chalk/domain";
import { PLAYER_RADIUS } from "@chalk/render";

/**
 * A card carries the shape of a set, not only its name — a Coach reads the
 * picture first. Each one is scaled into its own thumbnail on its own bounds,
 * in the frame the original measured them in, so the arithmetic here is its
 * own rather than a second reading of it.
 *
 * Canvas coordinates are snapped to a tenth of a pixel before the layout
 * math, matching the original's `toFixed(1)` and keeping a converted line
 * of scrimmage as one row instead of five slightly different ones.
 */
const tenth = (value: number): number => Number(value.toFixed(1));

/**
 * The picture's frame. A set is wide and shallow — the deepest stock one,
 * an I, is 19 units tall here — so the frame is cut to that shape rather
 * than leaving most of every card blank below the players (issue #167).
 */
export const FORMATION_THUMBNAIL = { width: 140, height: 48 } as const;

/** The biggest a man gets, on a tight set. */
const MOST_REACH = 3.9;

/** A man on a set's card: his radius, and the ring drawn half outside it. */
export interface CardMan {
  readonly radius: number;
  readonly ring: number;
}

/**
 * The size a man is drawn on a card at `scale` card units to a field pixel.
 * He takes no more room than he does on the field, ring and all, so men who
 * stand clear of each other there stand clear on the card. `most` is the
 * biggest he gets on a tight set.
 */
export function cardMan(scale: number, most: number): CardMan {
  const reach = Math.min(most, PLAYER_RADIUS * scale);
  const ring = Math.min(1, reach * 0.35);
  return { radius: reach - ring / 2, ring };
}

export function formationThumbnail(formation: Formation): {
  readonly dots: readonly {
    readonly x: number;
    readonly y: number;
    readonly filled: boolean;
  }[];
  readonly man: CardMan;
  readonly lineOfScrimmage: number;
} {
  const drawn = formation.slots.map((slot) => {
    const at = yardsToLegacyCanvas(slot.position);
    return {
      x: tenth(at.x),
      y: tenth(at.y),
      filled: slot.symbol === "square" || slot.symbol === "triangle",
    };
  });
  const xs = drawn.map(({ x }) => x);
  const ys = drawn.map(({ y }) => y);
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  // A tight set is drawn closer than a spread one, up to this.
  const spanX = Math.max(480, Math.max(...xs) - Math.min(...xs) + 40);
  const scaleX = 132 / spanX;
  // A deep set is drawn shallower, so its first and last men are whole.
  const depth = Math.max(...ys) - Math.min(...ys);
  const room = FORMATION_THUMBNAIL.height - MOST_REACH * 2 - 1;
  const scaleY = Math.min(scaleX, room / depth);
  // The set sits in the middle of its card, not along the top edge with
  // two-thirds of the picture empty below it (issue #167).
  const drawnHeight = depth * scaleY;
  const down = (y: number) =>
    tenth(
      FORMATION_THUMBNAIL.height / 2 -
        drawnHeight / 2 +
        (y - Math.min(...ys)) * scaleY,
    );

  // The line is wherever most of them are standing, which is the five up
  // front in every set worth drawing.
  const crowd = new Map<number, number>();
  for (const y of ys) crowd.set(y, (crowd.get(y) ?? 0) + 1);
  const busiest = [...crowd.entries()].sort(
    (left, right) => right[1] - left[1] || left[0] - right[0],
  )[0]![0];

  return {
    dots: drawn.map(({ x, y, filled }) => ({
      x: tenth(70 + (x - middle) * scaleX),
      y: down(y),
      filled,
    })),
    man: cardMan(Math.min(scaleX, scaleY), MOST_REACH),
    lineOfScrimmage: down(busiest),
  };
}
