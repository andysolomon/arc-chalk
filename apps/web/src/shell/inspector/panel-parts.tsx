/**
 * The pieces the new shell's inspector panels share (W-000015), drawn from
 * `panels.ts` in the Paper kit: the head that names who is picked, the three
 * dots that hold what he seldom needs, wells that hold text, a grid of quick
 * calls and colour swatches.
 */
import type { Color } from "@chalk/domain";
import {
  use,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";
import { createPortal } from "react-dom";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Popover,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";

import { sceneColors } from "../../components/field-marks";
import { ScrubNumber } from "../kit/controls";
import { Icon } from "../kit/icons";
import { KitSheet } from "../menus/kit-sheet";
import { KeepKeys } from "../menus/menu-parts";
import { SheetHeadEnd } from "./sheet-head";

/** The panel: a column the inspector scrolls. */
export function NextPanel({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div aria-label={label} className="next-panel" role="region">
      <div className="next-panel-body">{children}</div>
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

/**
 * What is picked: the back arrow, a man's letter in his unit's colour, and
 * what he plays or what the line or note is. The three dots, when the panel
 * has them, stand at the right.
 */
export function PanelHead({
  backLabel,
  children,
  letter,
  name,
  unit,
  onBack,
}: {
  readonly backLabel?: string | undefined;
  /** What stands at the head's right end. */
  readonly children?: ReactNode;
  readonly letter?: string;
  readonly name: string;
  readonly unit?: "offense" | "defense";
  readonly onBack: () => void;
}) {
  return (
    <div className="next-head">
      <BackArrow label={backLabel} onBack={onBack} />
      {letter === undefined ? null : (
        <span aria-hidden="true" className="next-token" data-unit={unit}>
          {letter}
        </span>
      )}
      <Heading className="next-head-name" level={2}>
        {name}
      </Heading>
      {children}
    </div>
  );
}

/**
 * The three dots at a panel's head: what a Coach reaches for once in a while,
 * such as a man's shape or Clear his lines. The things in it change the Play
 * at once. One that is done with after a press closes it with `close`.
 */
export function More({
  name,
  children,
}: {
  /** Who or what it is for: "Y", "MAX SPLIT +4". */
  readonly name: string;
  readonly children: (close: () => void) => ReactNode;
}) {
  const sheetHead = use(SheetHeadEnd);
  const label = `More for ${name}`;
  const dots = (
    <Button aria-label={label} className="kit-tile next-more">
      <Icon name="more" />
    </Button>
  );
  if (sheetHead === null) return null;
  // A phone's own sheet leaves no room under its head for a popover, so the
  // dots open a sheet of their own.
  if (sheetHead)
    return createPortal(
      <DialogTrigger>
        {dots}
        <KitSheet className="next-more-sheet" label={label} shortcuts>
          {(close) => <div className="next-more-body">{children(close)}</div>}
        </KitSheet>
      </DialogTrigger>,
      sheetHead,
    );
  return (
    <DialogTrigger>
      {dots}
      <Popover
        className="kit-popover next-more-popover"
        offset={4}
        placement="bottom end"
      >
        <KeepKeys shortcuts>
          <Dialog aria-label={label} className="next-more-body">
            {({ close }) => children(close)}
          </Dialog>
        </KeepKeys>
      </Popover>
    </DialogTrigger>
  );
}

/** Text in a well, with a short name at its left: "Letter Y", "Tag Y-Stick". */
export function TextWell({
  inputRef,
  label,
  prefix,
  value,
  placeholder,
  maxLength,
  narrow = false,
  onChange,
  onCommit,
  onEnter,
}: {
  readonly inputRef?: Ref<HTMLInputElement>;
  readonly label: string;
  /** Left out, the text has the whole well. */
  readonly prefix?: string;
  readonly value: string;
  readonly placeholder?: string;
  readonly maxLength?: number;
  /** A short value, such as a letter, takes a narrow well. */
  readonly narrow?: boolean;
  readonly onChange: (value: string) => void;
  readonly onCommit?: () => void;
  /** What Enter does after the text is kept. Left out, it puts the caret away. */
  readonly onEnter?: () => void;
}) {
  // A well taken off the page with the caret in it is never blurred, so it
  // keeps the text as it goes.
  const typing = useRef(false);
  const commit = useEffectEvent(() => onCommit?.());
  useEffect(
    () => () => {
      if (typing.current) commit();
    },
    [],
  );
  return (
    <label className="next-well" data-narrow={narrow ? "true" : undefined}>
      {prefix === undefined ? null : (
        <span aria-hidden="true" className="next-well-prefix">
          {prefix}
        </span>
      )}
      <input
        aria-label={label}
        className="next-well-input"
        maxLength={maxLength}
        onBlur={() => {
          typing.current = false;
          onCommit?.();
        }}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => {
          typing.current = true;
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          if (onEnter) onEnter();
          else event.currentTarget.blur();
        }}
        placeholder={placeholder}
        ref={inputRef}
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

/**
 * A row the width of the panel that does one thing, with its key. A row that
 * is off for a reason a Coach can act on says the reason at its right.
 */
export function ActionRow({
  children,
  keys,
  reason,
  isSelected,
  isDisabled = false,
  onPress,
  tone,
}: {
  readonly children: ReactNode;
  readonly keys?: string;
  /** Why it is off, such as "Already level". It turns the row off. */
  readonly reason?: string | undefined;
  /**
   * For a row that is on or off: board 24's "Draw route" while the route is
   * drawn, board 27's "Zone drop" while he has one. A row that only does
   * something leaves it out.
   */
  readonly isSelected?: boolean;
  readonly isDisabled?: boolean;
  readonly onPress: () => void;
  readonly tone?: "danger";
}) {
  const id = useId();
  return (
    <Button
      {...(isSelected === undefined ? {} : { "aria-pressed": isSelected })}
      {...(reason
        ? { "aria-labelledby": `${id}-name`, "aria-describedby": `${id}-why` }
        : {})}
      className="next-action"
      data-selected={isSelected ? "true" : undefined}
      data-tone={tone}
      isDisabled={isDisabled || reason !== undefined}
      onPress={onPress}
    >
      <span className="next-action-label" id={`${id}-name`}>
        {children}
      </span>
      {reason ? (
        <span className="next-action-reason" id={`${id}-why`}>
          {reason}
        </span>
      ) : keys ? (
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

/** The longest name three quick calls to a row leave room for. */
const THREE_ACROSS_NAME = 11;

/**
 * Quick calls as a grid of three, the call he is running in blue. A group
 * with a longer name goes two to a row. Pressing the one he runs again is
 * what takes it off him, as today's grid does.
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
    <div
      aria-label={label}
      className="next-calls"
      data-columns={
        calls.some(({ name }) => name.length > THREE_ACROSS_NAME)
          ? 2
          : undefined
      }
      role="group"
    >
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
function swatchColor(color: Color): string {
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
  readonly colors: readonly Color[];
  readonly value?: Color | undefined;
  readonly onPick: (color: Color) => void;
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
          style={{ backgroundColor: swatchColor(color) }}
        />
      ))}
    </div>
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
