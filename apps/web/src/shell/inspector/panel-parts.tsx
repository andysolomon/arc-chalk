/**
 * The pieces the new shell's inspector panels share (W-000015, ADR 0108): the
 * head that names who is picked, the three dots that hold what he seldom
 * needs, wells that hold text, a grid of quick calls, colour swatches, and
 * the foot that goes on to the next man.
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
import type { PanelStep, PickedActions } from "../chrome";
import { ScrubNumber } from "../kit/controls";
import { Icon } from "../kit/icons";
import { KitSheet } from "../menus/kit-sheet";
import { KeepKeys } from "../menus/menu-parts";
import { SheetHeadEnd } from "./sheet-head";

/**
 * The panel: what is picked at the head, a body that scrolls, and the way on
 * to the next man at the foot.
 */
export function NextPanel({
  label,
  head,
  foot,
  of,
  children,
}: {
  readonly label: string;
  readonly head?: ReactNode;
  readonly foot?: ReactNode;
  /**
   * The one thing the body is about. Its scroll and the rows left open start
   * over with it, and the foot stays, so its button keeps the focus.
   */
  readonly of?: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <div aria-label={label} className="next-panel" role="region">
      {head}
      <div className="next-panel-body" key={of}>
        {children}
      </div>
      {foot}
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
 * what he plays or what the note is. The three dots, when the panel has
 * them, stand at the right.
 */
export function PanelHead({
  aside,
  backLabel,
  children,
  letter,
  name,
  unit,
  onBack,
}: {
  /** The piece the panel is narrowed to, such as "Segment 2". */
  readonly aside?: string | undefined;
  readonly backLabel?: string | undefined;
  /** What stands at the head's right end. */
  readonly children?: ReactNode;
  readonly letter?: string | undefined;
  readonly name: string;
  readonly unit?: "offense" | "defense" | undefined;
  /** Left out while there is nothing to go back to, such as a line in hand. */
  readonly onBack?: (() => void) | undefined;
}) {
  return (
    <div className="next-head">
      {onBack ? <BackArrow label={backLabel} onBack={onBack} /> : null}
      {letter ? (
        <span
          aria-hidden="true"
          className="next-token"
          data-long={letter.length > 1 ? "true" : undefined}
          data-unit={unit}
        >
          {letter}
        </span>
      ) : null}
      <Heading className="next-head-name" level={2}>
        {name}
      </Heading>
      {aside ? <span className="next-head-aside">{aside}</span> : null}
      {children}
    </div>
  );
}

/** On to the next man, without going back to the play for him. */
export function NextMan({
  onStep,
  step: { before, after, place, total },
}: {
  readonly onStep: (playerId: string) => void;
  readonly step: PanelStep;
}) {
  return (
    <div aria-label="Next man" className="next-foot" role="group">
      <Button
        aria-label={before ? `Previous, ${before.mark}` : "Previous"}
        className="next-foot-step"
        isDisabled={!before}
        onPress={() => before && onStep(before.id)}
      >
        <Icon name="back" />
        {before?.mark}
      </Button>
      <span className="next-foot-place">
        {place} of {total}
      </span>
      <Button
        aria-label={after ? `Next, ${after.mark}` : "Next"}
        className="next-foot-step"
        isDisabled={!after}
        onPress={() => after && onStep(after.id)}
      >
        {after?.mark}
        <Icon name="next" />
      </Button>
    </div>
  );
}

/**
 * What a button of the panel opens: a popover under it, or a sheet of its own
 * on a phone, whose panel leaves no room for a popover. The things in it
 * change the Play at once. One that is done with after a press closes it.
 */
export function Opened({
  children,
  className,
  label,
  trigger,
}: {
  readonly children: (close: () => void) => ReactNode;
  /** Told apart in the popover and in the sheet, such as "next-more". */
  readonly className: string;
  readonly label: string;
  readonly trigger: ReactNode;
}) {
  const isPhone = use(SheetHeadEnd) !== undefined;
  return (
    <DialogTrigger>
      {trigger}
      {isPhone ? (
        <KitSheet
          className={`next-opened ${className}`}
          label={label}
          shortcuts
        >
          {(close) => <div className="next-opened-body">{children(close)}</div>}
        </KitSheet>
      ) : (
        <Popover
          className={`kit-popover next-opened ${className}`}
          offset={4}
          placement="bottom end"
        >
          <KeepKeys shortcuts>
            <Dialog aria-label={label} className="next-opened-body">
              {({ close }) => children(close)}
            </Dialog>
          </KeepKeys>
        </Popover>
      )}
    </DialogTrigger>
  );
}

/**
 * The three dots at a panel's head: what a Coach reaches for once in a while,
 * such as a man's shape or Clear his lines. On a phone they stand in the head
 * of the sheet.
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
  if (sheetHead === null) return null;
  const dots = (
    <Opened
      className="next-more-opened"
      label={label}
      trigger={
        <Button aria-label={label} className="kit-tile next-more">
          <Icon name="more" />
        </Button>
      }
    >
      {children}
    </Opened>
  );
  return sheetHead ? createPortal(dots, sheetHead) : dots;
}

/** Things done once from the three dots, each a row that closes them. */
export function MoreActs({ children }: { readonly children: ReactNode }) {
  return <div className="next-more-acts">{children}</div>;
}

/** What the right-click menu does to a pick, for a hand that has no right click. */
export function PickedActs({
  close,
  picked,
}: {
  readonly close: () => void;
  readonly picked: PickedActions;
}) {
  const run = (act: () => void) => () => {
    close();
    act();
  };
  return (
    <MoreActs>
      <ActionRow keys="⌘D" onPress={run(picked.duplicate)}>
        Duplicate
      </ActionRow>
      <ActionRow keys="⌘]" onPress={run(picked.bringForward)}>
        Bring forward
      </ActionRow>
      <ActionRow keys="⌘[" onPress={run(picked.sendBack)}>
        Send back
      </ActionRow>
      <ActionRow keys="⌫" onPress={run(picked.remove)} tone="danger">
        Delete
      </ActionRow>
    </MoreActs>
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
  readonly tone?: "danger" | "primary";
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
  prefix,
  options,
  value,
  onChange,
}: {
  readonly label: string;
  /** What the choices are, said in the well. */
  readonly prefix?: string;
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
      {prefix === undefined ? null : (
        <span aria-hidden="true" className="next-segments-prefix">
          {prefix}
        </span>
      )}
      {options.map((option) => (
        <ToggleButton className="kit-segment" id={option.id} key={option.id}>
          {option.name}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

/** The quarterback's reads. A read past the fourth shows while a route has it. */
const READS = ["1", "2", "3", "4"];

/** Where a route comes in the quarterback's order. Pressing his read clears it. */
export function ReadOrder({
  value,
  onChange,
}: {
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  const reads =
    value === "" || READS.includes(value) ? READS : [...READS, value];
  return (
    <div className="next-reads">
      <OptionalSegments
        label="Read"
        onChange={(read) => onChange(read ?? "")}
        options={reads.map((read) => ({ id: read, name: read }))}
        prefix="Read"
        value={value === "" ? undefined : value}
      />
    </div>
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
 * A scrub well the Play follows as it moves. The changes join into one undo
 * step, which ends with the drag, the key press or the typing.
 */
export function FollowedScrub({
  onEnd,
  ...well
}: ComponentProps<typeof ScrubNumber> & { readonly onEnd: () => void }) {
  return (
    <div
      className="next-scrub"
      onBlur={onEnd}
      onKeyUp={onEnd}
      onPointerUp={onEnd}
    >
      <ScrubNumber {...well} />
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
