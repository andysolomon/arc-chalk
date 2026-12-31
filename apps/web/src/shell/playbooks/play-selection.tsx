/**
 * Picking several Plays and moving them in one step (W-000021), from the
 * Paper kit's boards 60 and 62: a capsule at the foot of the page counts
 * them, "Move to" lists the books, and a toast says what moved with one
 * Undo that puts every Play back. `use-pick-keys.ts` holds their keys.
 */
import type { PlaybookSummary } from "@chalk/local-db";
import { useEffect, useEffectEvent } from "react";
import {
  Button,
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
} from "react-aria-components";

import { Icon } from "../kit/icons";
import type { MoveNotice } from "./playbooks-atoms";

/** The toast holds a little longer than the editor's, since a move is bigger. */
const NOTICE_MS = 8000;

export function PickCapsule({
  count,
  books,
  onMove,
  onDelete,
  onCancel,
}: {
  readonly count: number;
  readonly books: readonly PlaybookSummary[];
  readonly onMove: (playbookId: string) => void;
  readonly onDelete: () => void;
  readonly onCancel: () => void;
}) {
  return (
    <div aria-label="Selected plays" className="pb-capsule" role="toolbar">
      <span aria-live="polite" className="pb-capsule-count">
        {count} selected
      </span>
      <MenuTrigger>
        <Button className="pb-capsule-chip" isDisabled={count === 0}>
          Move to
          <Icon name="chevronDown" />
        </Button>
        <Popover className="pb-popover" offset={6} placement="top">
          <Menu
            aria-label="Move to"
            className="pb-menu"
            onAction={(key) => onMove(String(key))}
          >
            <MenuSection>
              <Header className="pb-menu-head">Move to</Header>
              {books.map(({ id, name, playCount }) => (
                <MenuItem
                  className="pb-menu-row"
                  id={id}
                  key={id}
                  textValue={name}
                >
                  <span className="pb-menu-name">{name}</span>
                  <span className="pb-menu-count">{playCount}</span>
                </MenuItem>
              ))}
            </MenuSection>
          </Menu>
        </Popover>
      </MenuTrigger>
      <Button
        className="pb-capsule-chip"
        isDisabled={count === 0}
        onPress={onDelete}
      >
        Delete…
      </Button>
      <Button className="pb-capsule-chip" onPress={onCancel}>
        Cancel
        <kbd className="pb-capsule-key">esc</kbd>
      </Button>
    </div>
  );
}

/** What moved or was deleted, with one Undo that puts it all back. */
export function MoveToast({
  notice,
  onUndo,
  onDone,
}: {
  readonly notice: MoveNotice;
  readonly onUndo: () => void;
  readonly onDone: () => void;
}) {
  const done = useEffectEvent(onDone);
  useEffect(() => {
    if (notice.pending) return;
    const timer = setTimeout(() => done(), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <div className="pb-toast">
      {notice.pending ? null : (
        <span aria-hidden="true" className="pb-toast-mark">
          <Icon name="check" />
        </span>
      )}
      <span className="pb-toast-text" role="status">
        {notice.text}
      </span>
      {notice.move || notice.deleted?.length ? (
        <Button className="pb-toast-undo" onPress={onUndo}>
          Undo
        </Button>
      ) : null}
    </div>
  );
}
