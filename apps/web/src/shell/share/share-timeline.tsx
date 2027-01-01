import {
  formatPlaybackClock,
  formatPlaybackDuration,
  type PlayAnimationPlan,
} from "@chalk/domain";
import {
  PLAYBACK_RATES,
  type PlaybackClock,
  type PlaybackRate,
} from "@chalk/editor";
import {
  Button,
  Slider,
  SliderThumb,
  SliderTrack,
  ToggleButton,
} from "react-aria-components";

import { SegmentedControl } from "../kit/controls";
import { ShareIcon } from "./share-icons";

const rateLabel = (rate: PlaybackRate) =>
  rate === 0.5 ? "0.5×" : rate === 1 ? "1×" : "2×";

export interface TimelineProps {
  readonly clock: PlaybackClock;
  readonly plan: PlayAnimationPlan;
  readonly onPlay: () => void;
  readonly onRate: (rate: PlaybackRate) => void;
  readonly onReset: () => void;
  readonly onSeek: (timeMs: number) => void;
}

/** Play or pause: a tile that stays on while the Play runs. */
export function PlayTile({
  clock,
  onPlay,
}: Pick<TimelineProps, "clock" | "onPlay">) {
  return (
    <ToggleButton
      aria-label={clock.playing ? "Pause" : "Play"}
      className="kit-tile"
      isSelected={clock.playing}
      onChange={onPlay}
    >
      <ShareIcon name={clock.playing ? "pause" : "play"} />
    </ToggleButton>
  );
}

/** The timeline: what has played, the snap's tick, and the handle. */
export function Scrubber({
  clock,
  plan,
  onSeek,
}: Pick<TimelineProps, "clock" | "plan" | "onSeek">) {
  const span = Math.max(1, plan.endMs - plan.startMs);
  const at = (timeMs: number) =>
    Math.min(100, Math.max(0, ((timeMs - plan.startMs) / span) * 100));
  return (
    <Slider
      aria-label="Scrub the play"
      className="share-next-scrubber"
      maxValue={plan.endMs}
      minValue={plan.startMs}
      onChange={(value: number | number[]) =>
        onSeek(typeof value === "number" ? value : (value[0] ?? plan.startMs))
      }
      step={100}
      value={clock.timeMs}
    >
      <SliderTrack className="share-next-track">
        <span
          className="share-next-fill"
          style={{ width: `${at(clock.timeMs)}%` }}
        />
        {plan.hasMotion ? (
          <span
            aria-hidden="true"
            className="share-next-snap"
            style={{ left: `${at(0)}%` }}
          />
        ) : null}
        <SliderThumb className="share-next-thumb" />
      </SliderTrack>
    </Slider>
  );
}

export function Clock({ clock, plan }: Pick<TimelineProps, "clock" | "plan">) {
  return (
    <code className="share-next-clock">
      {formatPlaybackClock(clock.timeMs)} / {formatPlaybackDuration(plan.endMs)}
    </code>
  );
}

/** The three speeds side by side, where the bar has room. */
export function Speeds({
  clock,
  onRate,
}: Pick<TimelineProps, "clock" | "onRate">) {
  return (
    <div className="share-next-speeds">
      <SegmentedControl
        label="Speed"
        onChange={(label) => {
          const rate = PLAYBACK_RATES.find((each) => rateLabel(each) === label);
          if (rate !== undefined) onRate(rate);
        }}
        options={PLAYBACK_RATES.map(rateLabel)}
        value={rateLabel(clock.rate)}
      />
    </div>
  );
}

/** One button that steps through the speeds, on a phone. */
export function SpeedStep({
  clock,
  onRate,
}: Pick<TimelineProps, "clock" | "onRate">) {
  const next =
    PLAYBACK_RATES[
      (PLAYBACK_RATES.indexOf(clock.rate) + 1) % PLAYBACK_RATES.length
    ] ?? PLAYBACK_RATES[0];
  return (
    <Button
      aria-label={`Speed ${rateLabel(clock.rate)}, next ${rateLabel(next)}`}
      className="share-next-button"
      onPress={() => onRate(next)}
    >
      {rateLabel(clock.rate)}
    </Button>
  );
}

/** Takes the Play back to its start, paused. */
export function StepBackTile({ onReset }: Pick<TimelineProps, "onReset">) {
  return (
    <Button aria-label="Step back" className="kit-tile" onPress={onReset}>
      <ShareIcon name="stepBack" />
    </Button>
  );
}
