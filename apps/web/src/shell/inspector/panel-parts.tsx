/**
 * The pieces the new shell's inspector panels share (W-000015), drawn from
 * `panels.ts` in the Paper kit: the head that names who is picked, wells
 * that hold text, the strip of icon tiles, a grid of quick calls, colour
 * swatches and the selection's colour at the panel's foot.
 */
import type { MovementPath } from "@chalk/domain";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  Button,
  Heading,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";

import { sceneColors } from "../../components/field-marks";
import { ScrubNumber } from "../kit/controls";
import { Icon, type IconName } from "../kit/icons";

/** The panel: a column the inspector scrolls, with its foot kept at the bottom. */
export function NextPanel({
  label,
  children,
  color,
}: {
  readonly label: string;
  readonly children: ReactNode;
  /** The colour the selection is drawn in, said at the panel's foot. */
  readonly color?: MovementPath["style"]["color"];
}) {
  return (
    <div aria-label={label} className="next-panel" role="region">
      <div className="next-panel-body">{children}</div>
      {color ? <SelectionColors color={color} /> : null}
    </div>
  );
}

/** One section: a title, what it notes at the right, and its controls. */
export function Section({
  title,
  aside,
  children,
  label,
}: {
  readonly title?: string;
  readonly aside?: string;
  readonly children: ReactNode;
  /** The section's name when it has no title of its own. */
  readonly label?: string;
}) {
  return (
    <section aria-label={title ?? label} className="next-section">
      {title ? (
        <div className="next-section-head">
          <Heading className="next-section-title" level={3}>
            {title}
          </Heading>
          {aside ? <span className="next-section-aside">{aside}</span> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** The back arrow at the head of a panel. */
export function BackArrow({
  label,
  onBack,
}: {
  readonly label?: string | undefined;
  readonly onBack: () => void;
}) {
  const name = label ? `Back to ${label}` : "Back to the play";
  return (
    <Button aria-label={name} className="next-back" onPress={onBack}>
      <Icon name="back" />
    </Button>
  );
}

/** Who is picked: the back arrow, his letter, what he plays and his unit. */
export function PanelHead({
  backLabel,
  letter,
  name,
  unit,
  onBack,
}: {
  readonly backLabel?: string | undefined;
  readonly letter: string;
  readonly name: string;
  readonly unit: "offense" | "defense";
  readonly onBack: () => void;
}) {
  return (
    <div className="next-head">
      <BackArrow label={backLabel} onBack={onBack} />
      <span aria-hidden="true" className="next-token">
        {letter}
      </span>
      <Heading className="next-head-name" level={2}>
        {name}
      </Heading>
      <span className="next-pill" data-unit={unit}>
        {unit === "defense" ? "Defense" : "Offense"}
      </span>
    </div>
  );
}

/** A count or a state at the head's right end, such as "2 breaks". */
export function Pill({ children }: { readonly children: ReactNode }) {
  return <span className="next-pill">{children}</span>;
}

/** Text in a well, with a short name at its left: "ID Y", "Tag Y-Stick". */
export function TextWell({
  label,
  prefix,
  value,
  placeholder,
  maxLength,
  narrow = false,
  onChange,
  onCommit,
}: {
  readonly label: string;
  readonly prefix: string;
  readonly value: string;
  readonly placeholder?: string;
  readonly maxLength?: number;
  /** A short value, such as a letter, takes a narrow well. */
  readonly narrow?: boolean;
  readonly onChange: (value: string) => void;
  readonly onCommit?: () => void;
}) {
  return (
    <label className="next-well" data-narrow={narrow ? "true" : undefined}>
      <span aria-hidden="true" className="next-well-prefix">
        {prefix}
      </span>
      <input
        aria-label={label}
        className="next-well-input"
        maxLength={maxLength}
        onBlur={onCommit}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        placeholder={placeholder}
        spellCheck={false}
        value={value}
      />
    </label>
  );
}

/** A value in a well that is read, not typed: "Shade Head up". */
export function ReadWell({
  prefix,
  value,
}: {
  readonly prefix: string;
  readonly value: string;
}) {
  return (
    <div className="next-well" role="group" aria-label={`${prefix} ${value}`}>
      <span aria-hidden="true" className="next-well-prefix">
        {prefix}
      </span>
      <span className="next-well-value">{value}</span>
    </div>
  );
}

export interface StripItem {
  readonly icon: IconName;
  readonly label: string;
  readonly onPress: () => void;
  readonly isDisabled?: boolean;
}

/** A row of icon tiles that share the panel's width. */
export function IconStrip({
  label,
  items,
}: {
  readonly label: string;
  readonly items: readonly StripItem[];
}) {
  return (
    <div aria-label={label} className="next-strip" role="group">
      {items.map((item) => (
        <Button
          aria-label={item.label}
          className="next-strip-tile"
          isDisabled={item.isDisabled ?? false}
          key={item.label}
          onPress={item.onPress}
        >
          <Icon name={item.icon} />
        </Button>
      ))}
    </div>
  );
}

/** A row the width of the panel that does one thing, with its key. */
export function ActionRow({
  children,
  keys,
  isSelected,
  isDisabled = false,
  onPress,
}: {
  readonly children: ReactNode;
  readonly keys?: string;
  /**
   * For a row that is on or off: board 24's "Draw route" while the route is
   * drawn, board 27's "Zone drop" while he has one. A row that only does
   * something leaves it out.
   */
  readonly isSelected?: boolean;
  readonly isDisabled?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Button
      {...(isSelected === undefined ? {} : { "aria-pressed": isSelected })}
      className="next-action"
      data-selected={isSelected ? "true" : undefined}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      <span className="next-action-label">{children}</span>
      {keys ? (
        <kbd aria-hidden="true" className="kit-keys">
          {keys}
        </kbd>
      ) : null}
    </Button>
  );
}

/** Two or three plain buttons that share a row, such as Flip and Straighten. */
export function ButtonRow({ children }: { readonly children: ReactNode }) {
  return <div className="next-button-row">{children}</div>;
}

export function PlainButton({
  children,
  isDisabled = false,
  onPress,
  tone,
}: {
  readonly children: ReactNode;
  readonly isDisabled?: boolean;
  readonly onPress: () => void;
  readonly tone?: "danger";
}) {
  return (
    <Button
      className="next-panel-button"
      data-tone={tone}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      {children}
    </Button>
  );
}

/**
 * Quick calls as a grid of three, the call he is running in blue. Pressing
 * the one he runs again is what takes it off him, as today's grid does.
 */
export function CallGrid({
  label,
  calls,
  running,
  onApply,
}: {
  readonly label: string;
  readonly calls: readonly { readonly key: string; readonly name: string }[];
  readonly running: ReadonlySet<string>;
  readonly onApply: (key: string) => void;
}) {
  return (
    <div aria-label={label} className="next-calls" role="group">
      {calls.map((call) => (
        <Button
          aria-pressed={running.has(call.key)}
          className="next-call"
          key={call.key}
          onPress={() => onApply(call.key)}
        >
          {call.name}
        </Button>
      ))}
    </div>
  );
}

/**
 * Choices in a well where none need be picked, such as a read number: the
 * picked one carries an edge, and pressing it again clears it.
 */
export function OptionalSegments({
  label,
  options,
  value,
  onChange,
}: {
  readonly label: string;
  readonly options: readonly { readonly id: string; readonly name: string }[];
  readonly value: string | undefined;
  readonly onChange: (value: string | undefined) => void;
}) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      className="kit-segmented"
      onSelectionChange={(keys: Set<Key>) => {
        const [key] = keys;
        onChange(typeof key === "string" ? key : undefined);
      }}
      selectedKeys={value === undefined ? [] : [value]}
      selectionMode="single"
    >
      {options.map((option) => (
        <ToggleButton className="kit-segment" id={option.id} key={option.id}>
          {option.name}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

/** A colour as the field draws it, for a swatch. */
function swatchColor(color: MovementPath["style"]["color"]): string {
  return color === "ink" ? "var(--color-ink)" : sceneColors[color];
}

/** Colour swatches: the one in use carries a ring. */
export function Swatches({
  label,
  colors,
  value,
  onPick,
}: {
  readonly label: string;
  readonly colors: readonly MovementPath["style"]["color"][];
  readonly value?: MovementPath["style"]["color"];
  readonly onPick: (color: MovementPath["style"]["color"]) => void;
}) {
  return (
    <div aria-label={label} className="next-swatches" role="group">
      {colors.map((color) => (
        <Button
          aria-label={color}
          aria-pressed={value === color}
          className="next-swatch"
          key={color}
          onPress={() => onPick(color)}
          style={{ background: swatchColor(color) }}
        />
      ))}
    </div>
  );
}

/**
 * A row that opens something else, drawn the way a "+" row is: Defensive
 * adjustments opens its dialog.
 */
export function OpenRow({
  title,
  onPress,
}: {
  readonly title: string;
  readonly onPress: () => void;
}) {
  return (
    <div className="kit-add-row">
      <Button className="kit-add-row-trigger" onPress={onPress}>
        <span>{title}</span>
        <Icon name="plus" />
      </Button>
    </div>
  );
}

/** The selection's colour at the panel's foot (board 03). */
function SelectionColors({
  color,
}: {
  readonly color: MovementPath["style"]["color"];
}) {
  // Ink follows the theme, so it is named rather than given one hex.
  const hex = color === "ink" ? "Ink" : sceneColors[color].toUpperCase();
  return (
    <footer aria-label="Selection colors" className="next-colors">
      <span className="next-colors-title">Selection colors</span>
      <div className="next-colors-row">
        <span
          aria-hidden="true"
          className="next-colors-dot"
          style={{ background: swatchColor(color) }}
        />
        <code className="next-colors-hex">{hex}</code>
        <span className="next-colors-alpha">100%</span>
      </div>
    </footer>
  );
}

/**
 * A scrub well whose value is put on the Play once, when the drag, the key
 * press or the typing ends. A well that moves men moves their lines too,
 * and that many changes would not join into one undo step as they went.
 */
export function SettledScrub({
  value,
  onCommit,
  ...well
}: Omit<ComponentProps<typeof ScrubNumber>, "onChange"> & {
  readonly onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<number>();
  const settle = () => {
    if (draft === undefined) return;
    setDraft(undefined);
    if (draft !== value) onCommit(draft);
  };
  return (
    <div
      className="next-scrub"
      onBlur={settle}
      onKeyUp={settle}
      onPointerUp={settle}
    >
      <ScrubNumber {...well} onChange={setDraft} value={draft ?? value} />
    </div>
  );
}
