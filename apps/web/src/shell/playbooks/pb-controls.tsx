/**
 * The controls every page of Playbooks shares: a filter chip with its list,
 * and the search box. Taken out of `playbooks-page.tsx` so the Concepts and
 * Formations pages draw the same ones (W-000021).
 *
 * W-000030: a chip's list counts the Plays behind each choice, says what a
 * choice means on a second line ("1 RB, 1 TE, 3 WR"), and offers a line to
 * filter a long list by, as today's pickers do. On a phone it rises from
 * the bottom as a sheet.
 */
import { useContext, useState, type ReactNode } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Input,
  Menu,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover,
  SearchField,
  type Key,
} from "react-aria-components";

import { ANY } from "../../library/filter-chip";
import { Icon } from "../kit/icons";
import { PickerSheet } from "./picker-sheet";

export interface Option {
  readonly value: string;
  readonly name: string;
  /** A second line under the name: what 11 personnel puts on the field. */
  readonly detail?: string;
  /** How many Plays or sets the choice finds. */
  readonly count?: number;
}

/** Enough choices that a line to filter them by earns its place. */
const SEARCH_FROM = 8;

function ChoiceList({
  label,
  options,
  value,
  onPick,
}: {
  readonly label: string;
  readonly options: readonly Option[];
  readonly value: string;
  readonly onPick: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  const lower = label.toLowerCase();
  const needle = query.trim().toLowerCase();
  // The list takes focus at its chosen row, so the arrow keys and a screen
  // reader start there, and no field raises a phone's keyboard.
  const focusAt =
    options.find((option) => option.value === value)?.value ??
    options[0]?.value;
  const shown = needle
    ? options.filter(
        (option) =>
          option.value !== ANY &&
          `${option.name} ${option.detail ?? ""}`
            .toLowerCase()
            .includes(needle),
      )
    : options;
  return (
    <>
      {options.length >= SEARCH_FROM ? (
        <SearchField
          aria-label={`Filter ${lower}`}
          className="pb-picker-search"
          onChange={setQuery}
          onSubmit={() => {
            const first = shown[0];
            if (first) onPick(first.value);
          }}
          value={query}
        >
          <Input
            className="pb-search-input"
            placeholder={`Filter ${lower}…`}
            spellCheck={false}
          />
        </SearchField>
      ) : null}
      <div className="pb-menu pb-picker-list" role="listbox">
        {shown.map((option) => (
          <button
            aria-selected={option.value === value}
            autoFocus={!needle && option.value === focusAt}
            className="pb-menu-row pb-choice"
            key={option.value}
            onClick={() => onPick(option.value)}
            role="option"
            type="button"
          >
            <span className="pb-choice-name">
              {option.name}
              {option.detail ? (
                <span className="pb-choice-detail">{option.detail}</span>
              ) : null}
            </span>
            {option.count === undefined ? null : (
              <span className="pb-choice-count">{option.count}</span>
            )}
          </button>
        ))}
        {shown.length === 0 ? (
          <p className="pb-choice-none">Nothing called that.</p>
        ) : null}
      </div>
    </>
  );
}

/**
 * A filter as the boards draw it: "Unit: All", and a list under it. Left
 * open, the chip is named for its axis ("Personnel"); set, for its choice
 * ("Personnel: 11").
 */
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
  const sheet = useContext(PickerSheet);
  const chosen = options.find((option) => option.value === value);
  const name =
    value === ANY || chosen === undefined ? label : `${label}: ${chosen.name}`;
  const body = (
    <Dialog aria-label={`Filter ${label.toLowerCase()}`} className="pb-picker">
      {({ close }) => (
        <ChoiceList
          label={label}
          onPick={(next) => {
            close();
            onChange(next);
          }}
          options={options}
          value={value}
        />
      )}
    </Dialog>
  );
  return (
    <span className="pb-filter">
      <DialogTrigger>
        <Button
          aria-label={name}
          className="pb-chip"
          data-lit={
            options[0]?.value === ANY && value !== ANY && chosen
              ? "true"
              : undefined
          }
        >
          <span aria-hidden="true">{label}:</span>
          <span className="pb-chip-value">{chosen?.name ?? ""}</span>
          <Icon name="chevronDown" />
        </Button>
        {sheet ? (
          <ModalOverlay className="pb-scrim pb-sheet-scrim" isDismissable>
            <Modal className="pb-sheet">{body}</Modal>
          </ModalOverlay>
        ) : (
          <Popover
            className="pb-popover pb-picker-popover"
            offset={4}
            placement="bottom start"
          >
            {body}
          </Popover>
        )}
      </DialogTrigger>
    </span>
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

export function MoreIcon() {
  return (
    <svg aria-hidden="true" className="kit-icon" viewBox="0 0 16 16">
      <circle cx="3.5" cy="8" r="1.1" />
      <circle cx="8" cy="8" r="1.1" />
      <circle cx="12.5" cy="8" r="1.1" />
    </svg>
  );
}

/**
 * The "…" on a card and the menu it opens: a list under the button on a
 * desk or an iPad, a sheet up from the bottom on a phone, where a thumb
 * reaches it.
 */
export function ActionMenu({
  buttonLabel,
  buttonClass,
  buttonText,
  menuLabel,
  onAction,
  children,
}: {
  readonly buttonLabel: string;
  readonly buttonClass: string;
  /** Words on the button in place of the "…". */
  readonly buttonText?: string;
  readonly menuLabel: string;
  readonly onAction: (key: Key) => void;
  readonly children: ReactNode;
}) {
  const sheet = useContext(PickerSheet);
  const button = (
    <Button
      aria-label={buttonText ? undefined : buttonLabel}
      className={buttonClass}
    >
      {buttonText ?? <MoreIcon />}
    </Button>
  );
  if (sheet) {
    return (
      <DialogTrigger>
        {button}
        <ModalOverlay className="pb-scrim pb-sheet-scrim" isDismissable>
          <Modal className="pb-sheet">
            <Dialog aria-label={menuLabel} className="pb-picker">
              {({ close }) => (
                <>
                  <span className="pb-sheet-title">{menuLabel}</span>
                  <Menu
                    aria-label={buttonLabel}
                    className="pb-menu"
                    onAction={(key) => {
                      close();
                      onAction(key);
                    }}
                  >
                    {children}
                  </Menu>
                </>
              )}
            </Dialog>
          </Modal>
        </ModalOverlay>
      </DialogTrigger>
    );
  }
  return (
    <MenuTrigger>
      {button}
      <Popover className="pb-popover" offset={4} placement="bottom end">
        <Menu aria-label={buttonLabel} className="pb-menu" onAction={onAction}>
          {children}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/**
 * A small window over the page for one step: a name to type, a book to
 * pick, a delete to confirm. A sheet from the bottom on a phone.
 */
export function PageDialog({
  title,
  alert = false,
  onClose,
  children,
}: {
  readonly title: string;
  /** A question that needs an answer, such as a delete. */
  readonly alert?: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
}) {
  const sheet = useContext(PickerSheet);
  return (
    <ModalOverlay
      className={sheet ? "pb-scrim pb-sheet-scrim" : "pb-scrim pb-scrim-center"}
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className={sheet ? "pb-sheet" : "pb-confirm"}>
        <Dialog
          aria-label={title}
          className="pb-confirm-body"
          role={alert ? "alertdialog" : "dialog"}
        >
          <Heading className="pb-confirm-title" slot="title">
            {title}
          </Heading>
          {children}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
