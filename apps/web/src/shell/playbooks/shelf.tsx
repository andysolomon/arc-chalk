/**
 * The shelf in the new shell (W-000030): every Playbook on this device, one
 * card each, from the library list's "Playbooks" heading. It makes a new
 * book by name, opens one, and renames, duplicates, archives, restores and
 * deletes them through today's shelf actions. No board draws it, so it
 * keeps the cards, chips, menus and dialogs the rest of Playbooks uses.
 */
import type { PlaybookSummary } from "@chalk/local-db";
import { useState, type ReactNode } from "react";
import { Button, MenuItem } from "react-aria-components";

import { agoStamp } from "../../components/ago-stamp";
import { askToType } from "../../components/ask-to-type";
import {
  PlaybookNameForm,
  type ShelfActions,
} from "../../library/playbooks-shelf";
import { sortShelf, type ShelfSort } from "../../library/shelf-order";
import { playCount } from "./library-counts";
import { ActionMenu, FilterPicker, PageDialog } from "./pb-controls";

const SORTS = [
  { value: "recent", name: "Recently edited" },
  { value: "name", name: "Name" },
];

/** "8 plays · 7 offense · 1 defense", as today's shelf counts a book. */
function bookUnits(book: PlaybookSummary): string {
  return book.playCount > 0
    ? `${playCount(book.playCount)} · ${book.offenseCount} offense · ${book.defenseCount} defense`
    : playCount(book.playCount);
}

const KEEP_ONE =
  "The only playbook on the shelf stays. Make another to archive or delete this one.";

function BookCard({
  book,
  open,
  lastOnShelf,
  saved,
  onOpen,
  onRestore,
  onAct,
}: {
  readonly book: PlaybookSummary;
  /** The book the editor works in. */
  readonly open: boolean;
  readonly lastOnShelf: boolean;
  /** Its saved sets and fronts, which only the open book's card knows. */
  readonly saved: string;
  readonly onOpen: () => void;
  readonly onRestore: () => void;
  readonly onAct: (
    action: "rename" | "duplicate" | "archive" | "delete",
  ) => void;
}) {
  const away = book.archivedAtMs !== undefined;
  return (
    <div
      className="pb-book"
      data-archived={away ? "true" : undefined}
      data-open={open ? "true" : undefined}
      data-playbook-id={book.id}
    >
      <span aria-hidden="true" className="pb-book-spine" />
      <div className="pb-book-text">
        <span className="pb-card-line">
          <strong className="pb-card-name">{book.name}</strong>
          {open ? <span className="pb-pill">Current</span> : null}
        </span>
        <span className="pb-book-units">{bookUnits(book)}</span>
        <span className="pb-book-when">
          {saved}
          {away
            ? `Archived ${agoStamp(book.archivedAtMs ?? book.updatedAtMs)}`
            : `Edited ${agoStamp(book.updatedAtMs)}`}
        </span>
      </div>
      <div className="pb-book-buttons">
        {away ? (
          <Button
            aria-label={`Restore ${book.name}`}
            className="pb-button"
            onPress={onRestore}
          >
            Restore
          </Button>
        ) : (
          <Button
            aria-label={`Open ${book.name}`}
            className="pb-button"
            data-kind={open ? undefined : "primary"}
            onPress={onOpen}
          >
            Open
          </Button>
        )}
        <ActionMenu
          buttonClass="pb-tile"
          buttonLabel={`Actions for ${book.name}`}
          menuLabel={book.name}
          onAction={(key) => {
            if (
              key === "rename" ||
              key === "duplicate" ||
              key === "archive" ||
              key === "delete"
            ) {
              onAct(key);
            }
          }}
        >
          <MenuItem className="pb-menu-row" id="rename">
            Rename…
          </MenuItem>
          <MenuItem className="pb-menu-row" id="duplicate">
            Duplicate
          </MenuItem>
          <MenuItem
            className="pb-menu-row"
            id="archive"
            isDisabled={lastOnShelf}
          >
            {away ? "Restore to the shelf" : "Archive"}
          </MenuItem>
          <MenuItem
            className="pb-menu-row"
            data-danger
            id="delete"
            isDisabled={lastOnShelf}
          >
            Delete…
          </MenuItem>
        </ActionMenu>
      </div>
    </div>
  );
}

export function ShelfSection({
  books,
  openPlaybookId,
  sort,
  savedSets,
  savedFronts,
  actions,
  onSort,
  onCreate,
  onOpen,
  lead,
}: {
  /** Every book on this device, archived ones too. */
  readonly books: readonly PlaybookSummary[];
  readonly openPlaybookId: string;
  readonly sort: ShelfSort;
  readonly savedSets: number;
  readonly savedFronts: number;
  readonly actions: ShelfActions;
  readonly onSort: (sort: ShelfSort) => void;
  readonly onCreate: (name: string) => Promise<void>;
  readonly onOpen: (playbookId: string) => void;
  /** What starts the tools row: the library button on a phone. */
  readonly lead?: ReactNode;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const [acting, setActing] = useState<{
    readonly id: string;
    readonly step: "rename" | "delete";
  }>();
  /** A delete under way, or why the last one failed. */
  const [deleting, setDeleting] = useState(false);
  const [deleteProblem, setDeleteProblem] = useState<string>();
  const stopActing = () => {
    setActing(undefined);
    setDeleteProblem(undefined);
  };
  const sorted = sortShelf(books, sort);
  const live = sorted.filter(({ archivedAtMs }) => archivedAtMs === undefined);
  const archived = sorted.filter(
    ({ archivedAtMs }) => archivedAtMs !== undefined,
  );
  const target = books.find(({ id }) => id === acting?.id);
  const lastOnShelf = (book: PlaybookSummary) =>
    book.archivedAtMs === undefined &&
    live.filter(({ id }) => id !== book.id).length === 0;
  const savedLine = [
    savedSets > 0
      ? `${savedSets} saved ${savedSets === 1 ? "set" : "sets"} · `
      : "",
    savedFronts > 0
      ? `${savedFronts} saved ${savedFronts === 1 ? "front" : "fronts"} · `
      : "",
  ].join("");

  const card = (book: PlaybookSummary) => (
    <BookCard
      book={book}
      key={book.id}
      lastOnShelf={lastOnShelf(book)}
      onAct={(action) => {
        if (action === "rename") {
          askToType("playbook-name");
          setActing({ id: book.id, step: "rename" });
        } else if (action === "delete") {
          setActing({ id: book.id, step: "delete" });
        } else if (action === "duplicate") {
          void actions.onDuplicate(book.id);
        } else {
          void actions.onArchive(book.id, book.archivedAtMs === undefined);
        }
      }}
      onOpen={() => onOpen(book.id)}
      onRestore={() => void actions.onArchive(book.id, false)}
      open={book.id === openPlaybookId}
      saved={book.id === openPlaybookId ? savedLine : ""}
    />
  );

  return (
    <section aria-label="Shelf" className="pb-shelf">
      <div className="pb-tools">
        {lead}
        <PlaybookNameForm
          className="pb-name-form pb-shelf-new"
          label="New playbook name"
          onSave={onCreate}
          placeholder="Name a new playbook…"
          taken={books.map(({ name }) => name)}
        />
        <div aria-label="Sort playbooks" className="pb-filters" role="group">
          <FilterPicker
            label="Sort"
            onChange={(next) => onSort(next === "name" ? "name" : "recent")}
            options={SORTS}
            value={sort}
          />
        </div>
      </div>
      <div className="pb-scroll pb-shelf-scroll">
        <div className="pb-books">{live.map(card)}</div>
        {archived.length > 0 ? (
          <section aria-label="Archived playbooks" className="pb-archived">
            <Button
              aria-expanded={showArchived}
              className="pb-archived-toggle"
              onPress={() => setShowArchived((shown) => !shown)}
            >
              <span>Archived</span>
              <span className="pb-library-count">{archived.length}</span>
            </Button>
            {showArchived ? (
              <div className="pb-books">{archived.map(card)}</div>
            ) : null}
          </section>
        ) : null}
      </div>
      {target && acting?.step === "rename" ? (
        <PageDialog
          onClose={() => setActing(undefined)}
          title={`Rename “${target.name}”`}
        >
          <PlaybookNameForm
            className="pb-name-form"
            field="playbook-name"
            initial={target.name}
            label="Playbook name"
            onCancel={() => setActing(undefined)}
            onSave={async (name) => {
              await actions.onRename(target.id, name);
              setActing(undefined);
            }}
            placeholder="Name this playbook…"
            taken={books
              .filter(({ id }) => id !== target.id)
              .map(({ name }) => name)}
          />
        </PageDialog>
      ) : null}
      {target && acting?.step === "delete" ? (
        <PageDialog
          alert
          onClose={stopActing}
          title={`Delete “${target.name}”?`}
        >
          <p className="pb-confirm-text">
            {target.playCount > 0
              ? `Its ${playCount(target.playCount)} go to the Trash, and its game plans and saved sets are removed with it. This can’t be undone.`
              : "Its game plans and saved sets are removed with it. This can’t be undone."}
          </p>
          {lastOnShelf(target) ? (
            <p className="pb-confirm-text">{KEEP_ONE}</p>
          ) : null}
          {deleteProblem ? (
            <p className="pb-confirm-text pb-confirm-problem" role="alert">
              {deleteProblem}
            </p>
          ) : null}
          <div className="pb-confirm-actions">
            <Button className="pb-button" onPress={stopActing}>
              Keep it
            </Button>
            <Button
              className="pb-button"
              data-kind="danger"
              isDisabled={lastOnShelf(target) || deleting}
              onPress={() => {
                // The dialog stays until the book is gone, and says why if
                // it could not be deleted.
                setDeleting(true);
                actions.onDelete(target.id).then(
                  () => {
                    setDeleting(false);
                    stopActing();
                  },
                  (error: unknown) => {
                    setDeleting(false);
                    setDeleteProblem(
                      error instanceof Error ? error.message : String(error),
                    );
                  },
                );
              }}
            >
              Delete playbook
            </Button>
          </div>
        </PageDialog>
      ) : null}
    </section>
  );
}
