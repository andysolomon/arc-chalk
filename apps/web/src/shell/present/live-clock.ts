import type { PlayAnimationPlan } from "@chalk/domain";
import { tickPlayback, type PlaybackClock } from "@chalk/editor";
import { useEffect, useState } from "react";

/**
 * The clock as playback runs. The editor paints the field each frame without
 * React; the bar follows the same clock on its own frames, so the handle
 * and the time move while the Play runs and settle on the editor's clock
 * when it stops.
 */
export function useLiveClock(
  clock: PlaybackClock,
  plan: PlayAnimationPlan,
): PlaybackClock {
  const [live, setLive] = useState<{
    readonly from: PlaybackClock;
    readonly at: PlaybackClock;
  }>();
  useEffect(() => {
    if (!clock.playing) return;
    const bounds = { startMs: plan.startMs, endMs: plan.endMs };
    let frame = 0;
    const loop = (now: number) => {
      setLive({ from: clock, at: tickPlayback(clock, now, bounds) });
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [clock, plan.startMs, plan.endMs]);
  return clock.playing && live?.from === clock ? live.at : clock;
}
