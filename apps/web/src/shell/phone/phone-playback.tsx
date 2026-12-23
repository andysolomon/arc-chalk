import { formatPlaybackClock } from "@chalk/domain";
import { PLAYBACK_RATES, type PlaybackRate } from "@chalk/editor";
import { useMemo, useRef } from "react";
import { Button } from "react-aria-components";

import { PlayPauseIcon } from "../../components/play-pause-icon";
import { usePlaybackFold } from "../../components/use-playback-fold";
import type { PhonePlaybackParts } from "../chrome";
import { playBreaks } from "../present/play-breaks";
import { useLiveClock } from "../present/live-clock";
import "./phone.css";

const rateWords = (rate: PlaybackRate) => `${rate.toFixed(1)}×`;

/**
 * Before the snap the Play is "Pre-snap". After it, each break a man
 * reaches ends one phase and starts the next, as Present's marks do.
 */
function playPhase(timeMs: number, breaks: readonly number[]): string {
  if (timeMs <= 0) return "Pre-snap";
  return `Phase ${1 + breaks.filter((at) => at <= timeMs).length}`;
}

/**
 * Playback on an iPhone's field (W-000018, board 11). At rest it is one
 * round play button in the field's bottom right corner. Playing opens it
 * leftward into a pill with the phase, the speed and the clock, and the
 * button stays under the thumb that pressed it. `usePlaybackFold` says when
 * it folds.
 */
export function PhonePlayback({ parts }: { parts: PhonePlaybackParts }) {
  const { plan, clock } = parts;
  const live = useLiveClock(clock, plan);
  const breaks = useMemo(() => playBreaks(plan), [plan]);
  const root = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDivElement>(null);
  // A keyboard on the speed keeps the pill open under it.
  const [open, unfold] = usePlaybackFold({
    clock,
    plan,
    root,
    keyboard: details,
  });

  const next =
    PLAYBACK_RATES[
      (PLAYBACK_RATES.indexOf(clock.rate) + 1) % PLAYBACK_RATES.length
    ] ?? PLAYBACK_RATES[0];
  const phase = playPhase(live.timeMs, breaks);
  return (
    <div
      aria-label="Playback"
      className="next-phone-playback"
      data-open={open ? "true" : "false"}
      data-phase={phase}
      data-playback-playing={live.playing ? "true" : "false"}
      ref={root}
      role="group"
    >
      <div className="next-phone-details" ref={details}>
        <div className="next-phone-details-row">
          <span className="next-phone-phase" role="status">
            {phase}
          </span>
          <span aria-hidden="true" className="next-phone-rule" />
          <Button
            aria-label={`Speed ${rateWords(clock.rate)} — next ${rateWords(next)}`}
            className="next-phone-rate"
            onPress={() => parts.onRate(next)}
          >
            {rateWords(clock.rate)}
          </Button>
          <span aria-hidden="true" className="next-phone-rule" />
          <code className="next-phone-clock">
            {formatPlaybackClock(live.timeMs)}
          </code>
        </div>
      </div>
      <Button
        aria-label={live.playing ? "Pause" : "Play"}
        className="next-phone-toggle"
        onPress={() => {
          // With reduced motion the Play goes straight to its end and never
          // reads as playing, so the press opens the pill as well.
          unfold();
          parts.onPlay();
        }}
      >
        <PlayPauseIcon playing={live.playing} />
      </Button>
    </div>
  );
}
