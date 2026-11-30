/**
 * The controls every page of Playbooks shares: a filter chip with its list,
 * and the search box. Taken out of `playbooks-page.tsx` so the Concepts and
 * Formations pages draw the same ones (W-000021).
 */
import {
  Button,
  Input,
  ListBox,
  ListBoxItem,
  Popover,
  SearchField,
  Select,
  SelectValue,
} from "react-aria-components";

import { Icon } from "../kit/icons";

export interface Option {
  readonly value: string;
  readonly name: string;
}

/** A filter as the boards draw it: "Unit: All", and a list under it. */
export function FilterPicker({
  label,
  options,
  value,
  onChange,
}: {
  readonly label: string;
  readonly options: readonly Option[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <Select
      aria-label={label}
      className="pb-filter"
      onSelectionChange={(key) => {
        if (key !== null) onChange(String(key));
      }}
      selectedKey={value}
    >
      <Button className="pb-chip">
        <span aria-hidden="true">{label}:</span>
        <SelectValue className="pb-chip-value" />
        <Icon name="chevronDown" />
      </Button>
      <Popover className="pb-popover" offset={4} placement="bottom start">
        <ListBox className="pb-menu">
          {options.map((option) => (
            <ListBoxItem
              className="pb-menu-row"
              id={option.value}
              key={option.value}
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

export function SearchBox({
  label,
  placeholder,
  value,
  onChange,
}: {
  readonly label: string;
  readonly placeholder: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <SearchField
      aria-label={label}
      className="pb-search"
      onChange={onChange}
      value={value}
    >
      <svg aria-hidden="true" className="kit-icon" viewBox="0 0 16 16">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.4 10.4l3.1 3.1" />
      </svg>
      <Input
        className="pb-search-input"
        placeholder={placeholder}
        spellCheck={false}
      />
    </SearchField>
  );
}
