import {
  formatPlaybackClock,
  formatPlaybackDuration,
  type PlayAnimationPlan,
} from "@chalk/domain";
import {
  PLAYBACK_RATES,
  tickPlayback,
  type PlaybackClock,
  type PlaybackRate,
} from "@chalk/editor";
import type { SvgRenderScene } from "@chalk/render";
import { useEffect, useMemo, useState, type Ref } from "react";
import { Button } from "react-aria-components";

import type { PresentView } from "../../components/chalk-app";
import { FieldDiagram } from "../../components/field-diagram";
import { SegmentedControl } from "../kit/controls";
import { Slider } from "../kit/slider";
import { PLAYBACK_STEP_MS, playBreaks } from "./play-breaks";
import "./present.css";

/** The kit's 16 px marks for the bar, from `primitives.ts`. */
const MARKS = {
  play: <path d="M5 3.5l7 4.5-7 4.5v-9z" />,
  pause: <path d="M5.5 3.5v9M10.5 3.5v9" />,
  back: <path d="M9.5 4L5.5 8l4 4" />,
  chevronRight: <path d="M6.5 4.5L10 8l-3.5 3.5" />,
  reset: (
    <>
      <path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2L3.5 6" />
      <path d="M3.5 3v3h3" />
    </>
  ),
} as const;

function PresentTile({
  mark,
  label,
  className,
  isActive = false,
  onPress,
}: {
  readonly mark: keyof typeof MARKS;
  readonly label: string;
  readonly className?: string;
  readonly isActive?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Button
      aria-label={label}
      className={`kit-tile${className ? ` ${className}` : ""}`}
      data-selected={isActive || undefined}
      onPress={onPress}
    >
      <svg
        aria-hidden="true"
        className="kit-icon"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.45}
        viewBox="0 0 16 16"
      >
        {MARKS[mark]}
      </svg>
    </Button>
  );
}

const rateLabel = (rate: PlaybackRate) =>
  rate === 0.5 ? "0.5×" : rate === 1 ? "1×" : "2×";
const RATE_LABELS: readonly string[] = PLAYBACK_RATES.map(rateLabel);

/**
 * The clock as playback runs. The editor paints the field each frame without
 * React; the bar follows the same clock on its own frames, so the handle
 * and the time move while the Play runs and settle on the editor's clock
 * when it stops.
 */
function useLiveClock(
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

/**
 * The field on the desk, in its card (board 32). A Share Link's page shows
 * the same field (W-000012).
 */
export function PresentStage({
  scene,
  svgRef,
  playbackTimeMs,
}: {
  readonly scene: SvgRenderScene;
  readonly svgRef?: Ref<SVGSVGElement>;
  /** The time the field is drawn at, while playback rests. */
  readonly playbackTimeMs?: number;
}) {
  return (
    <div className="next-present-stage">
      <div className="next-present-field" data-playback-time={playbackTimeMs}>
        <FieldDiagram scene={scene} svgRef={svgRef} />
      </div>
    </div>
  );
}

/**
 * Play and pause, the scrubber with a mark at each break, the clock, the
 * speed and Reset. Arrow keys on the handle step playback by a tenth of a
 * second. A Share Link's page shows the same controls (W-000012).
 */
export function PresentPlayback({
  clock,
  plan,
  onPlay,
  onRate,
  onReset,
  onSeek,
}: Pick<
  PresentView,
  "clock" | "plan" | "onPlay" | "onRate" | "onReset" | "onSeek"
>) {
  const live = useLiveClock(clock, plan);
  const breaks = useMemo(() => playBreaks(plan), [plan]);
  const still = plan.items.length === 0;
  const nextRate =
    PLAYBACK_RATES[
      (PLAYBACK_RATES.indexOf(clock.rate) + 1) % PLAYBACK_RATES.length
    ] ?? PLAYBACK_RATES[0];
  return (
    <div
      className="next-present-playback"
      data-breaks={breaks.length}
      data-playback-playing={live.playing ? "true" : "false"}
    >
      <PresentTile
        className="next-present-play"
        isActive={live.playing}
        label={live.playing ? "Pause" : "Play"}
        mark={live.playing ? "pause" : "play"}
        onPress={onPlay}
      />
      <Slider
        formatOptions={{
          style: "unit",
          unit: "millisecond",
          unitDisplay: "long",
        }}
        isDisabled={still}
        label="Scrub the play"
        marks={breaks}
        maxValue={still ? plan.startMs + PLAYBACK_STEP_MS : plan.endMs}
        minValue={plan.startMs}
        onChange={onSeek}
        step={PLAYBACK_STEP_MS}
        value={live.timeMs}
      />
      <code className="next-present-clock">
        {`${formatPlaybackClock(live.timeMs)} / ${formatPlaybackDuration(plan.endMs)}`}
      </code>
      <div className="next-present-speed">
        <SegmentedControl
          label="Speed"
          onChange={(label) => {
            const rate = PLAYBACK_RATES[RATE_LABELS.indexOf(label)];
            if (rate !== undefined) onRate(rate);
          }}
          options={RATE_LABELS}
          value={rateLabel(clock.rate)}
        />
      </div>
      <Button
        aria-label={`Speed ${rateLabel(clock.rate)} — next ${rateLabel(nextRate)}`}
        className="next-present-button next-present-rate"
        onPress={() => onRate(nextRate)}
      >
        {rateLabel(clock.rate)}
      </Button>
      <PresentTile
        className="next-present-reset"
        label="Reset positions"
        mark="reset"
        onPress={onReset}
      />
    </div>
  );
}

function Separator() {
  return <span aria-hidden="true" className="next-present-sep" />;
}

/**
 * Present in the new shell (#280, W-000013): the field and one bar, from
 * the Paper kit's boards 32 to 34. On a desktop and an iPad the bar holds
 * the variations, the playback controls and the way back. Under 668 px it
 * splits in two: playback over the variations and Back.
 */
export function NextPresent(view: PresentView) {
  const {
    clock,
    onLeave,
    onPlay,
    onStep,
    playName,
    positionLine,
    scene,
    svgRef,
  } = view;
  return (
    <div
      aria-label="Present"
      className="next-present"
      // Present is dark in either theme, as today's is, for a room's screen.
      data-theme="dark"
      onKeyDown={(event) => {
        // The handle is a range input, so the editor's keys leave it alone;
        // Escape still leaves and Space still plays.
        const range =
          event.target instanceof HTMLInputElement &&
          event.target.type === "range";
        if (!range) return;
        if (event.key === "Escape") {
          event.preventDefault();
          onLeave();
        } else if (event.key === " ") {
          event.preventDefault();
          onPlay();
        }
      }}
      role="region"
    >
      <PresentStage
        playbackTimeMs={clock.playing ? undefined : clock.timeMs}
        scene={scene}
        svgRef={svgRef}
      />
      <div className="next-present-bar">
        <div className="next-present-lead">
          <PresentTile
            label="Previous variation"
            mark="back"
            onPress={() => onStep(-1)}
          />
          <PresentTile
            label="Next variation"
            mark="chevronRight"
            onPress={() => onStep(1)}
          />
          <div className="next-present-name">
            <span className="next-present-title">{playName}</span>
            <span className="next-present-position">{positionLine}</span>
          </div>
        </div>
        <Separator />
        <PresentPlayback {...view} />
        <Separator />
        <div className="next-present-tail">
          <span className="next-present-hint">← → variations</span>
          <Button
            aria-label="Back to the editor"
            className="next-present-button"
            onPress={onLeave}
          >
            Back
            <kbd aria-hidden="true" className="kit-keys">
              esc
            </kbd>
          </Button>
        </div>
      </div>
    </div>
  );
}
