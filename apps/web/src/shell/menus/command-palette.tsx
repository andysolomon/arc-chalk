import { useState } from "react";
import {
  Autocomplete,
  Dialog,
  Header,
  Input,
  Keyboard,
  Menu,
  MenuItem,
  MenuSection,
  Modal,
  ModalOverlay,
  Text,
  TextField,
} from "react-aria-components";

import { useFocusWhenAsked } from "../../components/ask-to-type";
import type {
  ActionId,
  MenuEntry,
} from "../../components/editor-command-surface";
import type { PaletteParts } from "../chrome";
import { MenuIcon, type MenuIconName } from "./menu-icons";
import { KeepKeys } from "./menu-parts";
import "./menus.css";

interface Group {
  readonly head: string;
  readonly prefix: string;
  readonly icon: MenuIconName;
  readonly most: number;
}

/** Board 26's sections, in its order. Actions are every command with no prefix. */
const GROUPS: readonly Group[] = [
  { head: "Formations", prefix: "formation:", icon: "formation", most: 4 },
  { head: "Defenses", prefix: "defense:", icon: "formation", most: 4 },
  { head: "Plays", prefix: "open:", icon: "book", most: 4 },
];
const ACTIONS = "Actions";
const MOST_ACTIONS = 8;
/** What the palette lists before the Coach types: the first actions. */
const MOST_UNTYPED = 10;

/** The words the shared list puts before a Formation, a Defense or a Play. */
const PREFIXES = ["Formation: ", "Defense: ", "Open: "];

function shown(label: string): string {
  const prefix = PREFIXES.find((start) => label.startsWith(start));
  return prefix ? label.slice(prefix.length) : label;
}

function actionIcon(id: ActionId): MenuIconName | undefined {
  if (id.startsWith("concept:")) return "route";
  if (id.startsWith("export") || id.startsWith("print")) return "download";
  if (id.startsWith("clear")) return "trash";
  if (id.startsWith("reset")) return "reset";
  if (id.startsWith("draw")) return "route";
  const marks: Partial<Record<ActionId, MenuIconName>> = {
    focus: "eye",
    showPanels: "eye",
    present: "present",
    print: "print",
    settings: "gear",
    account: "user",
    shortcuts: "keyboard",
    demo: "play",
    toolSelect: "pointer",
    toggleSidebar: "sidebar",
    toggleInspector: "sidebar",
    toggleRail: "sidebar",
    group: "group",
    ungroup: "group",
    newOffensivePlay: "plus",
    newDefensivePlay: "plus",
    duplicatePlay: "plus",
    newVariation: "plus",
    playbooks: "book",
    gamePlans: "book",
  };
  return marks[id];
}

/**
 * Focus mode has its own key in the new shell, and while it is on the
 * same row brings both panels back (board 26).
 */
function withFocus(
  commands: readonly MenuEntry[],
  focused: boolean,
): readonly MenuEntry[] {
  return commands.map((entry) =>
    entry.id !== "focus"
      ? entry
      : focused
        ? { id: "showPanels", label: "Show both panels", shortcut: "⌘." }
        : { ...entry, shortcut: "⌘." },
  );
}

interface Section {
  readonly head: string;
  readonly icon?: MenuIconName;
  readonly entries: readonly MenuEntry[];
}

/** The commands that hold what the Coach typed, in board 26's sections. */
function paletteSections(
  commands: readonly MenuEntry[],
  query: string,
): readonly Section[] {
  const search = query.trim().toLowerCase();
  const actions = commands.filter(
    ({ id }) => !GROUPS.some(({ prefix }) => id.startsWith(prefix)),
  );
  if (!search) {
    return [{ head: ACTIONS, entries: actions.slice(0, MOST_UNTYPED) }];
  }
  const hits = (entries: readonly MenuEntry[]) =>
    entries.filter(({ label }) => label.toLowerCase().includes(search));
  return [
    ...GROUPS.map((group) => ({
      head: group.head,
      icon: group.icon,
      entries: hits(
        commands.filter(({ id }) => id.startsWith(group.prefix)),
      ).slice(0, group.most),
    })),
    { head: ACTIONS, entries: hits(actions).slice(0, MOST_ACTIONS) },
  ].filter(({ entries }) => entries.length > 0);
}

/**
 * The command palette (board 26), over the editor or over Focus mode. It
 * lists today's commands, the Formations, the Defenses and the Playbook's
 * Plays from the one list the old palette reads. Typing filters it, the
 * arrow keys move through it, and Enter runs the row picked out.
 */
export function CommandPalette({
  actions,
  commands,
  focused,
  onClose,
}: PaletteParts) {
  const [query, setQuery] = useState("");
  const field = useFocusWhenAsked("command-palette");
  const sections = paletteSections(withFocus(commands, focused), query);

  const run = (id: ActionId) => {
    const action = actions[id];
    if (!action) return;
    onClose();
    action();
  };

  return (
    <ModalOverlay
      className="nm-palette-overlay"
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="nm-palette">
        <KeepKeys>
          <Dialog aria-label="Command palette" className="nm-palette-body">
            <Autocomplete inputValue={query} onInputChange={setQuery}>
              <TextField
                aria-label="Command palette"
                className="nm-palette-field"
              >
                <MenuIcon name="search" />
                <Input
                  className="nm-palette-input"
                  placeholder="Type a command — formation, defense, export, clear…"
                  ref={field}
                  spellCheck={false}
                />
                <Keyboard className="nm-keys">esc</Keyboard>
              </TextField>
              <Menu
                aria-label="Commands"
                className="nm-palette-list"
                onAction={(key) => run(key as ActionId)}
                renderEmptyState={() => (
                  <div className="nm-palette-empty" role="status">
                    No command matches "{query.trim()}"
                  </div>
                )}
              >
                {sections.map((section) => (
                  <MenuSection
                    className="nm-palette-section"
                    key={section.head}
                  >
                    <Header className="nm-head">{section.head}</Header>
                    {section.entries.map((entry) => {
                      const label = shown(entry.label);
                      const icon = section.icon ?? actionIcon(entry.id);
                      return (
                        <MenuItem
                          className="nm-row"
                          id={entry.id}
                          isDisabled={!actions[entry.id]}
                          key={entry.id}
                          textValue={label}
                        >
                          {icon ? (
                            <MenuIcon name={icon} />
                          ) : (
                            <span aria-hidden="true" className="nm-icon" />
                          )}
                          <Text className="nm-label" slot="label">
                            {label}
                          </Text>
                          {entry.shortcut ? (
                            <Keyboard className="nm-keys nm-palette-key">
                              {entry.shortcut}
                            </Keyboard>
                          ) : null}
                          <span aria-hidden="true" className="nm-keys nm-enter">
                            ⏎
                          </span>
                        </MenuItem>
                      );
                    })}
                  </MenuSection>
                ))}
              </Menu>
            </Autocomplete>
          </Dialog>
        </KeepKeys>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * Board 26's note in the field's corner while Focus mode is on. Pressing it
 * brings both panels back, as ⌘. does.
 */
export function FocusModeHint({ onShow }: { onShow?: () => void }) {
  return (
    <button
      aria-label="Focus mode. Show both panels"
      className="nm-focus-hint"
      onClick={onShow}
      type="button"
    >
      <span>Focus mode</span>
      <span aria-hidden="true" className="nm-focus-bar">
        |
      </span>
      <kbd className="nm-keys">⌘.</kbd>
      <span>shows both panels</span>
    </button>
  );
}
