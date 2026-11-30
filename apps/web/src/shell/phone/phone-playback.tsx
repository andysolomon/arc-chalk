import { formatPlaybackClock } from "@chalk/domain";
import { PLAYBACK_RATES, type PlaybackRate } from "@chalk/editor";
import { useMemo } from "react";
import { Button } from "react-aria-components";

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
 * Playback on an iPhone's field (W-000018, board 11): play, the clock, the
 * speed and the phase, in a pill at the foot of the field. The app menu
 * does not carry it.
 */
export function PhonePlayback({ parts }: { parts: PhonePlaybackParts }) {
  const { plan, clock } = parts;
  const live = useLiveClock(clock, plan);
  const breaks = useMemo(() => playBreaks(plan), [plan]);
  const next =
    PLAYBACK_RATES[
      (PLAYBACK_RATES.indexOf(clock.rate) + 1) % PLAYBACK_RATES.length
    ] ?? PLAYBACK_RATES[0];
  const phase = playPhase(live.timeMs, breaks);
  return (
    <div
      aria-label="Playback"
      className="next-phone-playback"
      data-phase={phase}
      data-playback-playing={live.playing ? "true" : "false"}
      role="group"
    >
      <Button
        aria-label={live.playing ? "Pause" : "Play"}
        className="next-phone-toggle"
        onPress={parts.onPlay}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16">
          {live.playing ? (
            <path d="M5.5 4v8M10.5 4v8" />
          ) : (
            <path d="M5.5 3.8l6.5 4.2-6.5 4.2z" />
          )}
        </svg>
      </Button>
      <code className="next-phone-clock">
        {formatPlaybackClock(live.timeMs)}
      </code>
      <span aria-hidden="true" className="next-phone-rule" />
      <Button
        aria-label={`Speed ${rateWords(clock.rate)} — next ${rateWords(next)}`}
        className="next-phone-rate"
        onPress={() => parts.onRate(next)}
      >
        {rateWords(clock.rate)}
      </Button>
      <span aria-hidden="true" className="next-phone-rule" />
      <span className="next-phone-phase" role="status">
        {phase}
      </span>
    </div>
  );
}
