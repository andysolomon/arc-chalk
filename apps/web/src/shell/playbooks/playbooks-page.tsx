/**
 * Playbooks in the new shell (#280, W-000019), drawn from the Paper kit's
 * boards 07 (desktop), 19 (iPad) and 18 (iPhone). Today's editor still
 * owns the library: it hands this page its Plays, its books and the
 * actions that open, start, print and delete a Play, and the page only
 * finds and shows them. The cards sit on the virtual grid in
 * `play-grid.tsx`.
 */
import {
  playUnits,
  type Formation,
  type PlayTypeDefinition,
  type PlayUnit,
} from "@chalk/domain";
import type { PlaySearchProjection, PlaybookSummary } from "@chalk/local-db";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Input,
  ListBox,
  ListBoxItem,
  Menu,
  MenuItem,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover,
  SearchField,
  Select,
  SelectValue,
} from "react-aria-components";

import type { ChalkLibrary } from "../../app/editor-runtime";
import { ANY } from "../../library/filter-chip";
import {
  emptyPlayFilters,
  matchesPlayFilters,
  playFilterChoices,
  playFiltersNarrow,
  type PlayFilterValues,
} from "../../library/play-filters";
import { sortPlays } from "../../library/play-order";
import {
  createPlaySearchClient,
  projectionsForHits,
} from "../../library/play-search-client";
import { SegmentedControl } from "../kit/controls";
import { Icon } from "../kit/icons";
import { PlayGrid, type GridLayout, type PageLayout } from "./play-grid";
import "./playbooks.css";

/** What today's editor gives the page: its library and what it can do with a Play. */
export interface PlaybooksPageData {
  readonly library: ChalkLibrary;
  /** Every Play on this device, across its books. */
  readonly plays: readonly PlaySearchProjection[];
  readonly playbooks: readonly PlaybookSummary[];
  readonly playTypes: readonly PlayTypeDefinition[];
  /** Every set a Play could stand in, for its card and the Formation filter. */
  readonly formations: readonly Formation[];
  /** The Play open in the editor. */
  readonly currentPlayId: string;
  /** Only a Play of the open book can be deleted from here. */
  readonly deletable: (play: PlaySearchProjection) => boolean;
  /** What deleting this Play also does, said before the Coach confirms. */
  readonly deletePrompt: (playId: string) => string;
  readonly onDelete: (playId: string) => void;
  readonly onNewPlay: (unit: PlayUnit) => void;
  readonly onOpen: (playId: string) => void;
  readonly onPrint: () => void;
  /** The shell's tab bar, with "Playbooks" current. */
  readonly tabBar: ReactNode;
}

const TABLET_QUERY = "(max-width: 1023px)";
const PHONE_QUERY = "(max-width: 667px)";

function matches(query: string): boolean {
  return (
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia(query).matches
  );
}

/** Under 1024 px the library list is a drawer; under 668 px the page is a phone's. */
function usePageLayout(): PageLayout {
  return useSyncExternalStore(
    (listener) => {
      if (typeof globalThis.matchMedia !== "function") return () => undefined;
      const queries = [TABLET_QUERY, PHONE_QUERY].map((query) =>
        globalThis.matchMedia(query),
      );
      for (const query of queries) query.addEventListener("change", listener);
      return () => {
        for (const query of queries) {
          query.removeEventListener("change", listener);
        }
      };
    },
    () =>
      matches(PHONE_QUERY)
        ? "phone"
        : matches(TABLET_QUERY)
          ? "tablet"
          : "desk",
  );
}

function plays(count: number): string {
  return `${count} ${count === 1 ? "play" : "plays"}`;
}

type Sort = "recent" | "name";

interface Option {
  readonly value: string;
  readonly name: string;
}

const UNIT_OPTIONS: readonly Option[] = [
  { value: ANY, name: "All" },
  ...playUnits.map(({ id, name }) => ({ value: id, name })),
];
const SORT_OPTIONS: readonly Option[] = [
  { value: "recent", name: "Recent" },
  { value: "name", name: "Name" },
];

/** A filter as the boards draw it: "Unit: All", and a list under it. */
function FilterPicker({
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

/** "+ New play": a menu with the two sides of the ball, as board 25 draws it. */
function NewPlayMenu({
  label,
  onNewPlay,
}: {
  readonly label: string;
  readonly onNewPlay: (unit: PlayUnit) => void;
}) {
  return (
    <MenuTrigger>
      <Button className="pb-button" data-kind="primary">
        {label}
      </Button>
      <Popover className="pb-popover" offset={4} placement="bottom end">
        <Menu
          aria-label="New play"
          className="pb-menu"
          onAction={(key) =>
            onNewPlay(key === "defense" ? "defense" : "offense")
          }
        >
          <MenuItem className="pb-menu-row" id="offense">
            Offensive Play
          </MenuItem>
          <MenuItem className="pb-menu-row" id="defense">
            Defensive Play
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** "All Plays", then each book on the shelf, each with its count. */
function LibraryList({
  books,
  book,
  total,
  onChoose,
}: {
  readonly books: readonly PlaybookSummary[];
  readonly book: string;
  readonly total: number;
  readonly onChoose: (book: string) => void;
}) {
  const row = (id: string, name: string, count: number) => (
    <Button
      aria-current={book === id ? "page" : undefined}
      className="pb-library-row"
      key={id}
      onPress={() => onChoose(id)}
    >
      <span className="pb-library-name">{name}</span>
      <span className="pb-library-count">{count}</span>
    </Button>
  );
  return (
    <nav aria-label="Library" className="pb-library">
      <div className="pb-library-group">
        <span className="pb-library-head">Library</span>
        {row(ANY, "All Plays", total)}
      </div>
      <div className="pb-library-rule" />
      <div className="pb-library-group">
        <span className="pb-library-head">Playbooks</span>
        {books.map(({ id, name, playCount }) => row(id, name, playCount))}
      </div>
    </nav>
  );
}

/** On an iPad the library list slides in from the left, over the page. */
function LibraryDrawer({
  children,
}: {
  readonly children: (close: () => void) => ReactNode;
}) {
  return (
    <DialogTrigger>
      <Button aria-label="Library" className="pb-tile">
        <svg aria-hidden="true" className="kit-icon" viewBox="0 0 16 16">
          <rect height="11" rx="1.5" width="12" x="2" y="2.5" />
          <path d="M6 2.5v11" />
        </svg>
      </Button>
      <ModalOverlay className="pb-scrim" isDismissable>
        <Modal className="pb-drawer">
          <Dialog aria-label="Library" className="pb-drawer-body">
            {({ close }) => children(close)}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}

export function PlaybooksPage({
  tabBar,
  library,
  plays: everyPlay,
  playbooks,
  playTypes,
  formations,
  currentPlayId,
  deletable,
  deletePrompt,
  onDelete,
  onNewPlay,
  onOpen,
  onPrint,
}: PlaybooksPageData) {
  const layout = usePageLayout();
  const [query, setQuery] = useState("");
  const [values, setValues] = useState<PlayFilterValues>(emptyPlayFilters);
  const [sort, setSort] = useState<Sort>("recent");
  const [chosenGrid, setGrid] = useState<GridLayout>("grid");
  // A phone draws cards in one column and offers no list.
  const grid: GridLayout = layout === "phone" ? "grid" : chosenGrid;

  const books = useMemo(
    () => playbooks.filter(({ archivedAtMs }) => archivedAtMs === undefined),
    [playbooks],
  );
  const shelved = useMemo(() => new Set(books.map(({ id }) => id)), [books]);
  const shelf = useMemo(
    () => everyPlay.filter(({ playbookId }) => shelved.has(playbookId)),
    [everyPlay, shelved],
  );
  const formationsById = useMemo(
    () => new Map(formations.map((formation) => [formation.id, formation])),
    [formations],
  );
  const choices = useMemo(
    () =>
      playFilterChoices({
        concepts: [],
        formationsById,
        members: shelf,
        playbooks: books,
        playTypes,
        unit: values.unit,
      }),
    [books, formationsById, shelf, playTypes, values.unit],
  );
  const typeOptions: readonly Option[] = [
    { value: ANY, name: "Any" },
    ...choices.playTypes.filter(({ count }) => (count ?? 0) > 0),
  ];
  const formationOptions: readonly Option[] = [
    { value: ANY, name: "Any" },
    ...choices.formationGroups,
  ];
  const setValue = <K extends keyof PlayFilterValues>(
    key: K,
    next: PlayFilterValues[K],
  ) => setValues((current) => ({ ...current, [key]: next }));

  const scoped = useMemo(
    () =>
      shelf.filter((play) => matchesPlayFilters(play, values, formationsById)),
    [formationsById, shelf, values],
  );

  // A search ranks on the worker, best match first; without one the sort holds.
  const search = useMemo(() => createPlaySearchClient(), []);
  useEffect(() => () => search.dispose(), [search]);
  const text = query.trim();
  const [found, setFound] = useState<{
    readonly text: string;
    readonly scoped: readonly PlaySearchProjection[];
    readonly hits: readonly PlaySearchProjection[];
  }>();
  useEffect(() => {
    if (!text) return;
    let cancelled = false;
    void search.search(scoped, { text }).then((ranked) => {
      if (!cancelled) {
        setFound({ text, scoped, hits: projectionsForHits(scoped, ranked) });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [scoped, search, text]);
  const answered = found?.text === text && found.scoped === scoped;
  const shown = useMemo(
    () =>
      text
        ? answered
          ? found.hits
          : (found?.hits ?? [])
        : sortPlays(scoped, sort),
    [answered, found, scoped, sort, text],
  );
  const pending = text !== "" && !answered;

  const clear = () => {
    setQuery("");
    setValues(emptyPlayFilters);
  };

  const chosenBook = books.find(({ id }) => id === values.playbookId);
  const title = chosenBook?.name ?? "All Plays";
  const subtitle = chosenBook
    ? plays(chosenBook.playCount)
    : `${plays(shelf.length)} across ${books.length} ${
        books.length === 1 ? "Playbook" : "Playbooks"
      }`;

  const libraryList = (then?: () => void) => (
    <LibraryList
      book={values.playbookId}
      books={books}
      onChoose={(book) => {
        setValue("playbookId", book);
        then?.();
      }}
      total={shelf.length}
    />
  );
  const filters = (
    <div aria-label="Filter plays" className="pb-filters" role="group">
      <FilterPicker
        label="Unit"
        onChange={(unit) =>
          setValues((current) => ({
            ...current,
            unit: unit === "offense" || unit === "defense" ? unit : ANY,
            // A Type belongs to its Unit, so the Type opens back up.
            playType: ANY,
          }))
        }
        options={UNIT_OPTIONS}
        value={values.unit}
      />
      <FilterPicker
        label="Type"
        onChange={(type) => setValue("playType", type)}
        options={typeOptions}
        value={values.playType}
      />
      <FilterPicker
        label="Formation"
        onChange={(group) => setValue("formationGroup", group)}
        options={formationOptions}
        value={values.formationGroup}
      />
      <FilterPicker
        label="Sort"
        onChange={(next) => setSort(next === "name" ? "name" : "recent")}
        options={SORT_OPTIONS}
        value={sort}
      />
    </div>
  );
  const searchField = (
    <SearchField
      aria-label="Search plays"
      className="pb-search"
      onChange={setQuery}
      value={query}
    >
      <svg aria-hidden="true" className="kit-icon" viewBox="0 0 16 16">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.4 10.4l3.1 3.1" />
      </svg>
      <Input
        className="pb-search-input"
        placeholder="Search plays, concepts, tags…"
        spellCheck={false}
      />
    </SearchField>
  );
  const layoutChoice =
    layout === "phone" ? null : (
      <div className="pb-layout-choice">
        <SegmentedControl
          label="Layout"
          onChange={(next) => setGrid(next === "List" ? "list" : "grid")}
          options={["Grid", "List"]}
          value={grid === "list" ? "List" : "Grid"}
        />
      </div>
    );

  return (
    <div className="pb-shell" data-layout={layout}>
      {tabBar}
      <div className="pb-body">
        {layout === "desk" ? (
          <aside className="pb-sidebar">{libraryList()}</aside>
        ) : null}
        <main aria-label="Playbooks" className="pb-main">
          <div className="pb-head">
            {layout === "tablet" ? (
              <LibraryDrawer>{libraryList}</LibraryDrawer>
            ) : null}
            <div className="pb-title">
              <Heading className="pb-title-name" level={1}>
                {title}
              </Heading>
              <span className="pb-title-sub">{subtitle}</span>
            </div>
            {layout === "phone" ? null : (
              <div className="pb-head-actions">
                <Button className="pb-button" onPress={onPrint}>
                  Print playbook
                </Button>
                <NewPlayMenu label="+ New play" onNewPlay={onNewPlay} />
              </div>
            )}
          </div>
          <div className="pb-tools">
            {searchField}
            {layout === "phone" ? (
              <NewPlayMenu label="+ New" onNewPlay={onNewPlay} />
            ) : null}
            {layout === "desk" ? filters : null}
            {layoutChoice}
          </div>
          {layout === "desk" ? null : filters}
          <PlayGrid
            currentPlayId={currentPlayId}
            deletable={deletable}
            deletePrompt={deletePrompt}
            empty={
              // Until the shelf is read there is no book, and nothing to say.
              books.length === 0 ? null : shelf.length === 0 ? (
                <div className="pb-empty">
                  <span aria-hidden="true" className="pb-empty-mark">
                    <Icon name="formation" />
                  </span>
                  <Heading className="pb-empty-title" level={2}>
                    No Plays yet
                  </Heading>
                  <span className="pb-empty-text">
                    Start from a formation, or draw on a blank field.
                  </span>
                  <NewPlayMenu label="+ New play" onNewPlay={onNewPlay} />
                </div>
              ) : pending ? null : (
                <div className="pb-empty" role="status">
                  <Heading className="pb-empty-title" level={2}>
                    No Plays match
                  </Heading>
                  <span className="pb-empty-text">
                    {text
                      ? `Nothing in ${title} matches "${text}".`
                      : `Nothing in ${title} matches these filters.`}
                  </span>
                  {text || playFiltersNarrow(values) ? (
                    <Button className="pb-button" onPress={clear}>
                      Clear search and filters
                    </Button>
                  ) : null}
                </div>
              )
            }
            formationsById={formationsById}
            grid={grid}
            layout={layout}
            library={library}
            onDelete={onDelete}
            onOpen={onOpen}
            plays={shown}
          />
        </main>
      </div>
    </div>
  );
}
