import type { PlayAnimationPlan } from "@chalk/domain";
import type { PlaybackClock } from "@chalk/editor";
import { useEffect, useState, type RefObject } from "react";

import { useDismissOnPressOutside } from "./page-press";

/** How long the pill waits after the Play ends before it folds away. */
const FOLD_AFTER_MS = 2500;

/**
 * When the playback pill is open and when it is folded into its round play
 * button, on a phone and on a desktop alike. Playing opens it. It folds a
 * moment after the Play ends. Paused part way it stays open, because the
 * Coach is reading that moment, until they press something else.
 */
export function usePlaybackFold({
  clock,
  plan,
  root,
  keyboard,
  held = false,
}: {
  readonly clock: PlaybackClock;
  readonly plan: PlayAnimationPlan;
  /** The pill. A press outside it folds it. */
  readonly root: RefObject<HTMLElement | null>;
  /** A control in here with the keyboard on it keeps the pill open. */
  readonly keyboard: RefObject<HTMLElement | null>;
  /** The mouse is over the pill, so it stays open. */
  readonly held?: boolean;
}): readonly [open: boolean, unfold: () => void] {
  const [open, setOpen] = useState(clock.playing);
  // The space bar starts the Play too, so the clock opens the pill.
  if (clock.playing && !open) setOpen(true);

  const partWay = clock.timeMs > plan.startMs && clock.timeMs < plan.endMs;
  useDismissOnPressOutside(open && !clock.playing, [root], () =>
    setOpen(false),
  );
  useEffect(() => {
    if (!open || clock.playing || partWay || held) return;
    const waiting = setInterval(() => {
      if (keyboard.current?.querySelector(":focus-visible")) return;
      setOpen(false);
    }, FOLD_AFTER_MS);
    return () => clearInterval(waiting);
  }, [open, clock.playing, clock.rate, partWay, held, keyboard]);

  return [open, () => setOpen(true)];
}
