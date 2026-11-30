import { distance, type PlayAnimationPlan } from "@chalk/domain";

/** How far a scrubber step moves playback, as today's timeline does. */
export const PLAYBACK_STEP_MS = 100;

/** A corner of a line and the same point on its drawn path, in yards. */
const SAME_POINT_YARDS = 0.15;

/**
 * Where each break sits on the scrubber (#280, W-000013). A break is a
 * corner in a route, a block or a blitz: the moment its man reaches it ends
 * one phase of the Play and starts the next. Each mark lands on the first
 * step at or after the break, so dragging onto a mark and stepping from it
 * agree, and the field it shows has the man past his corner. A Play whose
 * lines run straight has one phase and no marks. Motion comes before the
 * snap and is left out, as `playKeyFrames` leaves it out.
 */
export function playBreaks(
  plan: PlayAnimationPlan,
  stepMs: number = PLAYBACK_STEP_MS,
): readonly number[] {
  const lastStepMs =
    plan.startMs + Math.floor((plan.endMs - plan.startMs) / stepMs) * stepMs;
  const marks = new Set<number>();
  for (const item of plan.items) {
    if (item.kind === "motion" || item.geometry.lengthYards <= 0) continue;
    let from = 1;
    for (const corner of item.path.points.slice(1, -1)) {
      const index = item.geometry.points.findIndex(
        (point, at) => at >= from && distance(point, corner) < SAME_POINT_YARDS,
      );
      if (index < 0) continue;
      from = index + 1;
      const along = item.geometry.cumulativeYards[index] ?? 0;
      const atMs =
        item.startMs + (along / item.geometry.lengthYards) * item.durationMs;
      const onStep =
        plan.startMs + Math.ceil((atMs - plan.startMs) / stepMs) * stepMs;
      if (onStep > plan.startMs && onStep < lastStepMs) marks.add(onStep);
    }
  }
  return [...marks].sort((left, right) => left - right);
}
