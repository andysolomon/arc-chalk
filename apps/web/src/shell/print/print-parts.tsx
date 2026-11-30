import { useRef, useState, type ReactNode } from "react";
import {
  Button,
  Checkbox,
  Group,
  Input,
  ListBox,
  ListBoxItem,
  NumberField,
  Popover,
  Select,
  SelectValue,
  TextField,
} from "react-aria-components";

/**
 * The small parts Print & export draws its Options with (#280, W-000024
 * and W-000025), each from the Paper kit's boards 35 to 37 and 50 to 54.
 */

export function Labelled({
  label,
  hidden = false,
  children,
}: {
  readonly label: string;
  readonly hidden?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className="pe-labelled">
      {hidden ? null : (
        <span aria-hidden="true" className="pe-label">
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

/** A check box: 16 px, blue with a white check when on. */
export function Check({
  children,
  isSelected,
  onChange,
  value,
}: {
  readonly children: ReactNode;
  readonly isSelected?: boolean;
  readonly onChange?: (on: boolean) => void;
  /** Its value, inside a CheckboxGroup. */
  readonly value?: string;
}) {
  return (
    <Checkbox
      className="pe-check"
      {...(isSelected === undefined ? {} : { isSelected })}
      {...(onChange ? { onChange } : {})}
      {...(value === undefined ? {} : { value })}
    >
      <span aria-hidden="true" className="pe-check-box">
        <PrintIcon name="check" />
      </span>
      <span className="pe-check-label">{children}</span>
    </Checkbox>
  );
}

/** A grey line under a group of Options: what it adds up to. */
export function Note({ children }: { readonly children: ReactNode }) {
  return <p className="pe-note">{children}</p>;
}

/** What will not print as it should, said before printing. */
export function Warnings({
  warnings,
}: {
  readonly warnings: readonly string[];
}) {
  return (
    <ul aria-label="Before printing" className="pe-warnings">
      {warnings.map((warning) => (
        <li key={warning}>{warning}</li>
      ))}
    </ul>
  );
}

/** A square button with a small mark, for moving and removing a row. */
export function RowTile({
  icon,
  label,
  isDisabled = false,
  onPress,
}: {
  readonly icon: IconName;
  readonly label: string;
  readonly isDisabled?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Button
      aria-label={label}
      className="pe-row-tile"
      isDisabled={isDisabled}
      onPress={onPress}
    >
      <PrintIcon name={icon} />
    </Button>
  );
}

/** A "+ name" chip: something left off that can go back on. */
export function AddChip({
  children,
  onPress,
}: {
  readonly children: ReactNode;
  readonly onPress: () => void;
}) {
  return (
    <Button className="pe-add-chip" onPress={onPress}>
      <PrintIcon name="plus" />
      {children}
    </Button>
  );
}

/** A name in a well, with the name it stands in for as its placeholder. */
export function TextWell({
  label,
  value,
  placeholder,
  onChange,
  onBlur,
}: {
  readonly label: string;
  readonly value: string;
  readonly placeholder: string;
  readonly onChange: (value: string) => void;
  readonly onBlur?: () => void;
}) {
  return (
    <TextField
      aria-label={label}
      className="pe-text"
      onChange={onChange}
      value={value}
    >
      <Input
        className="pe-text-input"
        onBlur={onBlur}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        placeholder={placeholder}
      />
    </TextField>
  );
}

/** A number in a well: a word at the left, the unit at the right. */
export function NumberWell({
  label,
  prefix,
  unit,
  value,
  onChange,
  minValue,
  maxValue,
  step,
}: {
  readonly label: string;
  readonly prefix?: string;
  readonly unit?: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly minValue: number;
  readonly maxValue: number;
  readonly step: number;
}) {
  return (
    <NumberField
      aria-label={label}
      className="kit-scrub-field"
      formatOptions={{ maximumFractionDigits: 3, useGrouping: false }}
      maxValue={maxValue}
      minValue={minValue}
      onChange={(next) => {
        if (Number.isFinite(next) && next > 0) onChange(next);
      }}
      step={step}
      value={value}
    >
      <Group className="kit-scrub">
        {prefix ? (
          <span aria-hidden="true" className="kit-scrub-prefix">
            {prefix}
          </span>
        ) : null}
        <Input className="kit-scrub-input" />
        {unit ? (
          <span aria-hidden="true" className="kit-scrub-unit">
            {unit}
          </span>
        ) : null}
      </Group>
    </NumberField>
  );
}

export interface PickOption {
  readonly id: string;
  readonly name: string;
  readonly disabled?: boolean;
}

/** The theme and density a popover takes from its trigger, as the kit's Picker does. */
function scopeOf(element: Element | null) {
  return {
    theme: element?.closest<HTMLElement>("[data-theme]")?.dataset.theme,
    density: element?.closest<HTMLElement>("[data-density]")?.dataset.density,
  };
}

/**
 * A list that opens from a well (the iPad's pickers) or from a row (the
 * iPhone's): the value, what it notes, and a chevron.
 */
export function WellPicker({
  label,
  options,
  value,
  onChange,
  aside,
  rowLabel,
  variant = "well",
}: {
  readonly label: string;
  /** What a row shows at its left, such as "1 · Source". */
  readonly rowLabel?: string;
  readonly options: readonly PickOption[];
  readonly value: string;
  readonly onChange: (id: string) => void;
  readonly aside: string;
  readonly variant?: "well" | "row";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scope, setScope] = useState(() => scopeOf(null));
  return (
    <Select
      aria-label={label}
      className="kit-picker"
      disabledKeys={options.filter((o) => o.disabled).map(({ id }) => id)}
      onChange={(key) => {
        if (typeof key === "string") onChange(key);
      }}
      onOpenChange={(isOpen) => {
        if (isOpen) setScope(scopeOf(ref.current));
      }}
      ref={ref}
      value={value}
    >
      {variant === "row" ? (
        <Button className="pe-value-row">
          <span className="pe-value-label">{rowLabel ?? label}</span>
          <SelectValue className="pe-value" />
          <PrintIcon name="chevronRight" />
        </Button>
      ) : (
        <Button className="kit-control">
          <SelectValue className="kit-control-label" />
          <span className="kit-control-aside">
            {aside}
            <PrintIcon name="chevronDown" />
          </span>
        </Button>
      )}
      <Popover
        className="kit-popover"
        data-density={scope.density}
        data-theme={scope.theme}
        offset={4}
        placement="bottom start"
      >
        <ListBox className="kit-list">
          {options.map((option) => (
            <ListBoxItem
              className="kit-list-row"
              id={option.id}
              key={option.id}
              textValue={option.name}
            >
              {option.name}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}

const ICON_PATHS = {
  print:
    "M4.5 5.5V2.5h7v3M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5M4.5 9h7v4.5h-7V9z",
  check: "M3.5 8.5l3 3 6-6.5",
  chevronDown: "M4.5 6.5L8 10l3.5-3.5",
  chevronUp: "M4.5 9.5L8 6l3.5 3.5",
  chevronRight: "M6.5 4.5L10 8l-3.5 3.5",
  back: "M9.5 4L5.5 8l4 4",
  close: "M4 4l8 8M12 4l-8 8",
  plus: "M8 3.2v9.6M3.2 8h9.6",
  grip: "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01",
} as const;

export type IconName = keyof typeof ICON_PATHS;

/** The kit's marks this screen draws beyond the controls' own (`primitives.ts`). */
export function PrintIcon({ name }: { readonly name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      className="kit-icon pe-icon"
      data-icon={name}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={name === "grip" ? 2.2 : 1.45}
      viewBox="0 0 16 16"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
