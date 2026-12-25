/**
 * The new shell's controls (#280, W-000010), drawn from the Paper kit's
 * `primitives.ts` and board 01. React Aria Components supplies the
 * behaviour (W-000008). Each control takes its sizes from the `--dim-*`
 * tokens, so it is 28 px under POINTER and 44 px under TOUCH. The device
 * picks the density, and a `data-density` attribute overrides it for
 * everything inside.
 */
import {
  useId,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  Group,
  Heading,
  Input,
  ListBox,
  ListBoxItem,
  NumberField,
  Popover,
  Select,
  SelectValue,
  Separator,
  ToggleButton,
  ToggleButtonGroup,
  Toolbar,
  type Key,
} from "react-aria-components";

import { Icon, type IconName } from "./icons";

function Keys({ keys }: { readonly keys?: string }) {
  return keys ? (
    <kbd aria-hidden="true" className="kit-keys">
      {keys}
    </kbd>
  ) : null;
}

/** A control-height row in a well: a label and its shortcut. */
export function Control({
  children,
  keys,
  onPress,
}: {
  readonly children: ReactNode;
  readonly keys?: string;
  readonly onPress?: () => void;
}) {
  return (
    <Button className="kit-control" onPress={onPress}>
      <span className="kit-control-label">{children}</span>
      <Keys keys={keys} />
    </Button>
  );
}

/** A control that stays on: an active mode, such as "Draw route". On, it carries a blue edge. */
export function ControlToggle({
  children,
  keys,
  isSelected,
  onChange,
}: {
  readonly children: ReactNode;
  readonly keys?: string;
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
}) {
  return (
    <ToggleButton
      className="kit-control"
      isSelected={isSelected}
      onChange={onChange}
    >
      <span className="kit-control-label">{children}</span>
      <Keys keys={keys} />
    </ToggleButton>
  );
}

/**
 * The theme and density around an element. A popover is drawn at the end
 * of the page, so it takes them from its trigger to match it.
 */
function scopeOf(element: Element | null) {
  return {
    theme: element?.closest<HTMLElement>("[data-theme]")?.dataset.theme,
    density: element?.closest<HTMLElement>("[data-density]")?.dataset.density,
  };
}

/** A control that opens a list: the value at the left, what it picks at the right. */
export function Picker({
  label,
  options,
  value,
  onChange,
}: {
  readonly label: string;
  readonly options: readonly string[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scope, setScope] = useState(() => scopeOf(null));
  return (
    <Select
      aria-label={label}
      className="kit-picker"
      onChange={(key) => {
        if (typeof key === "string") onChange(key);
      }}
      onOpenChange={(isOpen) => {
        if (isOpen) setScope(scopeOf(ref.current));
      }}
      ref={ref}
      value={value}
    >
      <Button className="kit-control">
        <SelectValue className="kit-control-label" />
        <span className="kit-control-aside">
          {label}
          <Icon name="chevronDown" />
        </span>
      </Button>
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
              id={option}
              key={option}
              textValue={option}
            >
              {option}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}

/** A row of choices in a well. The chosen one carries an edge. */
export function SegmentedControl({
  label,
  options,
  value,
  onChange,
}: {
  readonly label: string;
  readonly options: readonly string[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      className="kit-segmented"
      disallowEmptySelection
      onSelectionChange={(keys: Set<Key>) => {
        const [key] = keys;
        if (typeof key === "string") onChange(key);
      }}
      selectedKeys={[value]}
      selectionMode="single"
    >
      {options.map((option) => (
        <ToggleButton className="kit-segment" id={option} key={option}>
          {option}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

/** How far the pointer moves, in px, for one step of a scrub. */
const SCRUB_PX_PER_STEP = 4;

/**
 * A number in a well, such as Depth "D 6 yd". Arrow keys step it, a drag
 * across its letter scrubs it, and a typed value outside its range is
 * refused: the field keeps the value it had. With no letter, as in "11.0 yd
 * deep", the drag is across the unit.
 */
export function ScrubNumber({
  label,
  prefix,
  unit,
  value,
  onChange,
  minValue,
  maxValue,
  step = 1,
  fractionDigits = 0,
}: {
  readonly label: string;
  readonly prefix?: string;
  readonly unit?: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly minValue: number;
  readonly maxValue: number;
  readonly step?: number;
  readonly fractionDigits?: number;
}) {
  const scrub = useRef<{ x: number; from: number } | null>(null);
  const inRange = (next: number) =>
    Number.isFinite(next) && next >= minValue && next <= maxValue;
  const round = (next: number) =>
    Number(next.toFixed(Math.max(fractionDigits, 0)));

  const startScrub = (event: PointerEvent<HTMLSpanElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    scrub.current = { x: event.clientX, from: value };
  };
  const moveScrub = (event: PointerEvent<HTMLSpanElement>) => {
    if (!scrub.current) return;
    const steps = Math.round(
      (event.clientX - scrub.current.x) / SCRUB_PX_PER_STEP,
    );
    const next = round(
      Math.min(maxValue, Math.max(minValue, scrub.current.from + steps * step)),
    );
    if (next !== value) onChange(next);
  };
  const endScrub = () => {
    scrub.current = null;
  };
  const handle = {
    onLostPointerCapture: endScrub,
    onPointerCancel: endScrub,
    onPointerDown: startScrub,
    onPointerMove: moveScrub,
    onPointerUp: endScrub,
  };

  return (
    <NumberField
      aria-label={label}
      className="kit-scrub-field"
      commitBehavior="validate"
      formatOptions={{
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
        useGrouping: false,
      }}
      maxValue={maxValue}
      minValue={minValue}
      onChange={(next) => {
        if (inRange(next)) onChange(next);
      }}
      step={step}
      value={value}
    >
      <Group className="kit-scrub">
        {prefix === undefined ? null : (
          <span aria-hidden="true" className="kit-scrub-prefix" {...handle}>
            {prefix}
          </span>
        )}
        <Input
          aria-valuemax={maxValue}
          aria-valuemin={minValue}
          aria-valuenow={value}
          aria-valuetext={unit ? `${value} ${unit}` : undefined}
          className="kit-scrub-input"
          role="spinbutton"
        />
        {unit ? (
          <span
            aria-hidden="true"
            className="kit-scrub-unit"
            {...(prefix === undefined
              ? { ...handle, "data-handle": true }
              : {})}
          >
            {unit}
          </span>
        ) : null}
      </Group>
    </NumberField>
  );
}

/** A panel: the chrome's card, such as the inspector. */
export function Panel({
  title,
  children,
}: {
  readonly title?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="kit-panel">
      {title ? <div className="kit-panel-head">{title}</div> : null}
      {children}
    </div>
  );
}

/** One section of a panel: a title, what it notes at the right, and its controls. */
export function PanelSection({
  title,
  aside,
  children,
}: {
  readonly title: string;
  readonly aside?: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={title} className="kit-section">
      <div className="kit-section-head">
        <Heading className="kit-section-title" level={3}>
          {title}
        </Heading>
        {aside ? <span className="kit-section-aside">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/**
 * A panel row that folds, such as "Read progression". Its chevron points down
 * while it is folded and up while it is open. A row that goes to another
 * panel points right instead.
 */
export function AddRow({
  title,
  summary,
  defaultExpanded = false,
  isExpanded,
  onExpandedChange,
  children,
}: {
  readonly title: string;
  /**
   * What is under the row, said beside its title while it is folded. Parts
   * joined by " · " show whole, and the ones with no room are left out.
   */
  readonly summary?: string | undefined;
  readonly defaultExpanded?: boolean;
  /** Open or folded when the caller remembers it, such as per device. */
  readonly isExpanded?: boolean;
  readonly onExpandedChange?: (isExpanded: boolean) => void;
  readonly children: ReactNode;
}) {
  const summaryId = useId();
  return (
    <Disclosure
      className="kit-add-row"
      defaultExpanded={defaultExpanded}
      {...(isExpanded === undefined ? {} : { isExpanded })}
      {...(onExpandedChange ? { onExpandedChange } : {})}
    >
      {({ isExpanded }) => {
        const said = summary && !isExpanded ? summary : undefined;
        return (
          <>
            <Heading className="kit-add-row-heading" level={3}>
              <Button
                aria-describedby={said ? summaryId : undefined}
                aria-label={said ? title : undefined}
                className="kit-add-row-trigger"
                slot="trigger"
              >
                <span className="kit-add-row-title">{title}</span>
                {said ? (
                  <span className="kit-add-row-summary" id={summaryId}>
                    {said.split(" · ").map((part, index) => (
                      <span key={index}>{index > 0 ? ` · ${part}` : part}</span>
                    ))}
                  </span>
                ) : null}
                <Icon name="chevronDown" />
              </Button>
            </Heading>
            <DisclosurePanel className="kit-add-row-panel">
              <div className="kit-add-row-body">{children}</div>
            </DisclosurePanel>
          </>
        );
      }}
    </Disclosure>
  );
}

/** A square button the size of a control, holding an icon. */
export function Tile({
  icon,
  label,
  onPress,
}: {
  readonly icon: IconName;
  readonly label: string;
  readonly onPress?: () => void;
}) {
  return (
    <Button aria-label={label} className="kit-tile" onPress={onPress}>
      <Icon name={icon} />
    </Button>
  );
}

/** A tile that stays on, such as the active tool. On, it carries an edge. */
export function TileToggle({
  icon,
  label,
  isSelected,
  onChange,
}: {
  readonly icon: IconName;
  readonly label: string;
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
}) {
  return (
    <ToggleButton
      aria-label={label}
      className="kit-tile"
      isSelected={isSelected}
      onChange={onChange}
    >
      <Icon name={icon} />
    </ToggleButton>
  );
}

/** The bar across the top of the shell: 38 px under POINTER, 52 px under TOUCH. */
export function TabBar({
  label = "Tab bar",
  children,
}: {
  readonly label?: string;
  readonly children: ReactNode;
}) {
  return (
    <header aria-label={label} className="kit-tab-bar">
      {children}
    </header>
  );
}

export function TabBarSeparator() {
  return <span aria-hidden="true" className="kit-tab-bar-sep" />;
}

export type Unit = "offense" | "defense";

/** What a Play's tab shows: its unit's dot and its name. */
export function TabLabel({ name }: { readonly name: string }) {
  return (
    <>
      <span aria-hidden="true" className="kit-tab-dot" />
      <span className="kit-tab-name">{name}</span>
    </>
  );
}

export interface TabSpec {
  readonly id: string;
  readonly name: string;
  readonly unit: Unit;
}

/**
 * The pages and open Plays in the tab bar, one of them active. Arrow keys
 * move between them and Tab leaves the group.
 */
export function TabBarPages({
  label,
  pages,
  tabs,
  value,
  onChange,
}: {
  readonly label: string;
  readonly pages: readonly string[];
  readonly tabs: readonly TabSpec[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      className="kit-tab-bar-pages"
      disallowEmptySelection
      onSelectionChange={(keys: Set<Key>) => {
        const [key] = keys;
        if (typeof key === "string") onChange(key);
      }}
      selectedKeys={[value]}
      selectionMode="single"
    >
      {pages.map((page) => (
        <ToggleButton className="kit-nav" id={page} key={page}>
          {page}
        </ToggleButton>
      ))}
      <TabBarSeparator />
      {tabs.map((tab) => (
        <ToggleButton
          className="kit-tab"
          data-unit={tab.unit}
          id={tab.id}
          key={tab.id}
        >
          <TabLabel name={tab.name} />
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export type ToolId = "select" | "hand" | "draw" | "text";

interface ToolSpec {
  readonly icon: IconName;
  readonly label: string;
  readonly tool?: ToolId;
}

/** The rail's tools in board 02's order, in three groups. */
const RAIL: readonly (readonly ToolSpec[])[] = [
  [
    { icon: "pointer", label: "Select", tool: "select" },
    { icon: "hand", label: "Hand", tool: "hand" },
  ],
  [
    { icon: "formation", label: "Formations" },
    { icon: "concept", label: "Draw route", tool: "draw" },
    { icon: "text", label: "Text", tool: "text" },
  ],
  [
    { icon: "clearLines", label: "Clear lines" },
    { icon: "trash", label: "Delete" },
  ],
];

/**
 * The tool rail beside the field: 40 px wide under POINTER, 52 px under
 * TOUCH. Arrow keys move along it and the active tool carries an edge.
 */
export function ToolRail({
  tool,
  onToolChange,
  onAction,
}: {
  readonly tool: ToolId;
  readonly onToolChange: (tool: ToolId) => void;
  readonly onAction?: (label: string) => void;
}) {
  return (
    <Toolbar
      aria-label="Tools"
      className="kit-tool-rail"
      orientation="vertical"
    >
      {RAIL.map((group, index) => (
        <ToolGroup
          group={group}
          key={group[0]?.label}
          onAction={onAction}
          onToolChange={onToolChange}
          separated={index > 0}
          tool={tool}
        />
      ))}
    </Toolbar>
  );
}

function ToolGroup({
  group,
  separated,
  tool,
  onToolChange,
  onAction,
}: {
  readonly group: readonly ToolSpec[];
  readonly separated: boolean;
  readonly tool: ToolId;
  readonly onToolChange: (tool: ToolId) => void;
  readonly onAction?: (label: string) => void;
}) {
  return (
    <>
      {separated ? (
        <Separator className="kit-tool-rail-sep" orientation="horizontal" />
      ) : null}
      {group.map((spec) =>
        spec.tool ? (
          <TileToggle
            icon={spec.icon}
            isSelected={spec.tool === tool}
            key={spec.label}
            label={spec.label}
            onChange={() => {
              if (spec.tool) onToolChange(spec.tool);
            }}
          />
        ) : (
          <Tile
            icon={spec.icon}
            key={spec.label}
            label={spec.label}
            onPress={() => onAction?.(spec.label)}
          />
        ),
      )}
    </>
  );
}
