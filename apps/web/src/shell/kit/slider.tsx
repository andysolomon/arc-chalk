/**
 * The kit's slider (#280, W-000013), drawn from the Paper kit's timeline in
 * `screens.ts`: a 4 px track, the part already played in blue, a tick at
 * each mark, and a round handle. React Aria Components supplies the
 * behaviour: a drag, a press on the track, and the arrow keys, which move
 * one step. The handle is a control-sized target, so it is 44 px under a
 * finger while the dot inside it stays 22 px.
 */
import {
  Slider as AriaSlider,
  SliderFill,
  SliderThumb,
  SliderTrack,
} from "react-aria-components";

import "./slider.css";

export function Slider({
  label,
  value,
  minValue,
  maxValue,
  step = 1,
  marks = [],
  isDisabled = false,
  formatOptions,
  onChange,
  onChangeEnd,
}: {
  readonly label: string;
  readonly value: number;
  readonly minValue: number;
  readonly maxValue: number;
  readonly step?: number;
  /** Values that carry a tick on the track, such as the breaks in a Play. */
  readonly marks?: readonly number[];
  readonly isDisabled?: boolean;
  readonly formatOptions?: Intl.NumberFormatOptions;
  readonly onChange: (value: number) => void;
  /** The drag or the key press is over. */
  readonly onChangeEnd?: (value: number) => void;
}) {
  const span = maxValue - minValue;
  const percent = (mark: number) =>
    span > 0 ? ((mark - minValue) / span) * 100 : 0;
  return (
    <AriaSlider
      aria-label={label}
      className="kit-slider"
      formatOptions={formatOptions}
      isDisabled={isDisabled}
      maxValue={maxValue}
      minValue={minValue}
      onChange={(next) => {
        if (typeof next === "number") onChange(next);
      }}
      onChangeEnd={(next) => {
        if (typeof next === "number") onChangeEnd?.(next);
      }}
      step={step}
      value={value}
    >
      <SliderTrack className="kit-slider-track">
        <span aria-hidden="true" className="kit-slider-rail">
          <SliderFill className="kit-slider-fill" />
          {marks.map((mark) => (
            <span
              className="kit-slider-mark"
              data-mark={mark}
              key={mark}
              style={{ left: `${percent(mark)}%` }}
            />
          ))}
        </span>
        <SliderThumb className="kit-slider-thumb" />
      </SliderTrack>
    </AriaSlider>
  );
}
