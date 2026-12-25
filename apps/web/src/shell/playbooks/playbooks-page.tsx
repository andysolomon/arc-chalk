/**
 * Playbooks in the new shell (#280, W-000019), drawn from the Paper kit's
 * boards 07 (desktop), 19 (iPad) and 18 (iPhone). Today's editor still
 * owns the library: it hands this page its Plays, its books and the
 * actions that open, start, print, move and delete a Play, and the page
 * only finds and shows them. The cards sit on the virtual grid in
 * `play-grid.tsx`.
 *
 * W-000021 adds the library list's Concepts and Formations pages (boards
 * 57 and 58), the list (59), picking several Plays to move in one step
 * (60 and 62), and the first load before the shelf is read (61).
 *
 * W-000030 brings what today's Playbooks does and the boards leave out:
 * the shelf, a Play's Rename, Copy to, Move to and install order, its
 * Preview card, the Playbook, Set and Personnel filters with an Advanced
 * row, defensive fronts on the Formations page, and on a phone a page that
 * scrolls the document.
 */
import { useAtom } from "@effect/atom-react";
import {
  movePlayInOrder,
  playUnits,
  type Concept,
  type DefensiveCall,
  type Formation,
  type PlayTypeDefinition,
  type PlayUnit,
} from "@chalk/domain";
import type { Presentation } from "@chalk/render";
import type { PlaySearchProjection, PlaybookSummary } from "@chalk/local-db";
import {
  useEffect,
  useEffectEvent,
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
  Menu,
  MenuItem,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover,
} from "react-aria-components";

import type {
  ChalkLibrary,
  PlaybookSort,
  PlayMove,
} from "../../app/editor-runtime";
import { askToType } from "../../components/ask-to-type";
import { ANY } from "../../library/filter-chip";
import {
  emptyPlayFilters,
  matchesPlayFilters,
  playFilterChoices,
  playFiltersNarrow,
  shelfConceptsOf,
  type PlayFilterValues,
} from "../../library/play-filters";
import { sortPlays } from "../../library/play-order";
import {
  PlaybookNameForm,
  type ShelfActions,
} from "../../library/playbooks-shelf";
import type { ShelfSort } from "../../library/shelf-order";
import { usePlaySearch } from "../../library/use-play-search";
import { SegmentedControl } from "../kit/controls";
import { Icon } from "../kit/icons";
import { playCount, savedSets } from "./library-counts";
import { CardBones, ConceptsSection, FormationsSection } from "./library-pages";
import {
  FilterPicker,
  PageDialog,
  SearchBox,
  type Option,
} from "./pb-controls";
import { PickerSheet } from "./picker-sheet";
import {
  ConfirmDelete,
  PlayGrid,
  type GridLayout,
  type PageLayout,
  type PlayEdits,
} from "./play-grid";
import { MoveToast, PickCapsule } from "./play-selection";
import {
  gridLayoutAtom,
  librarySectionAtom,
  moveNoticeAtom,
  pickedPlaysAtom,
  pickingAtom,
  type LibrarySection,
} from "./playbooks-atoms";
import { ShelfSection } from "./shelf";
import { useEscapeFolds, usePickKeys } from "./use-pick-keys";
import "./playbooks.css";
import "./playbooks-pages.css";
import "./playbooks-more.css";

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
  /** What deleting these Plays also does, said before the Coach confirms. */
  readonly deletePrompt: (playIds: readonly string[]) => string;
  /**
   * Deletes the Plays, in whichever books they are kept, and says which of
   * them Undo can bring back; nothing when the editor is busy saving.
   */
  readonly onDelete: (
    playIds: readonly string[],
  ) => Promise<readonly string[] | undefined>;
  /** Brings back the Plays one delete took. */
  readonly onUndoDelete: (playIds: readonly string[]) => Promise<void>;
  /** Every shelved book's Concepts, read when the Concepts page opens. */
  readonly loadConcepts: () => Promise<readonly Concept[]>;
  /** Moves the Plays into a book in one step; nothing when the editor is busy saving. */
  readonly onMove: (
    playIds: readonly string[],
    playbookId: string,
  ) => Promise<PlayMove | undefined>;
  /** Puts back every Play one move took. */
  readonly onUndoMove: (move: PlayMove) => Promise<void>;
  readonly onNewPlay: (unit: PlayUnit) => void;
  readonly onOpen: (playId: string) => void;
  /** Prints one book, or every Play on the shelf when none is named. */
  readonly onPrint: (playbookId: string | undefined) => void;
  /** The shell's tab bar, with "Playbooks" current. */
  readonly tabBar: ReactNode;
  /** The book the editor works in, which a new Play goes into. */
  readonly openPlaybookId: string;
  /** The open book's install order, which its exports read in. */
  readonly playOrder: readonly string[] | undefined;
  /** How the shelf lists its books, kept on this device. */
  readonly shelfSort: ShelfSort;
  readonly onShelfSort: (sort: ShelfSort) => void;
  /** Saves a new, empty book and opens it; its id, or nothing when the editor is busy. */
  readonly onCreateBook: (name: string) => Promise<string | undefined>;
  /** Makes a book the open one; false when the editor is busy saving. */
  readonly onOpenBook: (playbookId: string) => Promise<boolean>;
  readonly shelfActions: ShelfActions;
  /** The sets and fronts the Coach saved into the open book. */
  readonly savedSets: number;
  readonly savedFronts: number;
  readonly onRenamePlay: (playId: string, name: string) => Promise<void>;
  readonly onTransfer: (
    playId: string,
    playbookId: string,
    mode: "copy" | "move",
  ) => Promise<void>;
  /** Saves the open book's install order. */
  readonly onReorder: (order: readonly string[]) => Promise<void>;
  /** Every defensive call, for the fronts on the Formations page. */
  readonly calls: readonly DefensiveCall[];
  /** Starts a blank Play of the open book in a set, or with a call. */
  readonly onStartIn: (
    pick: { readonly formationId: string } | { readonly callId: string },
  ) => void;
  readonly presentation: Presentation;
  /** What the last copy, move or shelf action did, said once. */
  readonly notice: string | undefined;
  readonly onNoticeDone: () => void;
  /**
   * How the Plays are sorted, kept on this device with today's Playbooks,
   * so a Full playbook starts from it in Print & export.
   */
  readonly sort: PlaybookSort | undefined;
  readonly onSort: (sort: PlaybookSort) => void;
}

const TABLET_QUERY = "(max-width: 1023px)";
const PHONE_QUERY = "(max-width: 667px)";
/** Glass too short for a box of cards: a phone held sideways. */
const SHORT_QUERY = "(max-height: 520px)";

function matches(query: string): boolean {
  return (
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia(query).matches
  );
}

/** Whether the page scrolls the document rather than a box (W-000030). */
function usePageScroll(layout: PageLayout): boolean {
  const short = useSyncExternalStore(
    (listener) => {
      if (typeof globalThis.matchMedia !== "function") return () => undefined;
      const query = globalThis.matchMedia(SHORT_QUERY);
      query.addEventListener("change", listener);
      return () => query.removeEventListener("change", listener);
    },
    () => matches(SHORT_QUERY),
  );
  return layout === "phone" || short;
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

type Sort = "recent" | "name" | "order";

const UNIT_OPTIONS: readonly Option[] = [
  { value: ANY, name: "All" },
  ...playUnits.map(({ id, name }) => ({ value: id, name })),
];
const SORT_OPTIONS: readonly Option[] = [
  { value: "recent", name: "Recent" },
  { value: "name", name: "Name" },
];
/** A book's own order, offered while the page shows the open book. */
const ORDER_OPTION: Option = { value: "order", name: "Install order" };
const MOTION_OPTIONS: readonly Option[] = [{ value: ANY, name: "All" }];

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

/** Where the library list stands: one of its three pages, or a book. */
type Place = LibrarySection | { readonly book: string };

/**
 * "All Plays", "Concepts" and "Formations", then each book on the shelf,
 * each with its count. Before the shelf is read the counts and the books
 * are bars (board 61).
 */
function LibraryList({
  books,
  place,
  counts,
  loading,
  onChoose,
  onNewBook,
}: {
  readonly books: readonly PlaybookSummary[];
  readonly place: Place;
  readonly counts: Readonly<
    Record<Exclude<LibrarySection, "shelf">, number | undefined>
  >;
  readonly loading: boolean;
  readonly onChoose: (place: Place) => void;
  readonly onNewBook: () => void;
}) {
  const count = (value: number | undefined) =>
    loading || value === undefined ? (
      <span aria-hidden="true" className="pb-bone" data-size="count" />
    ) : (
      <span className="pb-library-count">{value}</span>
    );
  const row = (
    key: string,
    name: string,
    value: number | undefined,
    current: boolean,
    to: Place,
  ) => (
    <Button
      aria-current={current ? "page" : undefined}
      className="pb-library-row"
      key={key}
      onPress={() => onChoose(to)}
    >
      <span className="pb-library-name">{name}</span>
      {count(value)}
    </Button>
  );
  return (
    <nav aria-label="Library" className="pb-library">
      <div className="pb-library-group">
        <span className="pb-library-head">Library</span>
        {row("plays", "All Plays", counts.plays, place === "plays", "plays")}
        {row(
          "concepts",
          "Concepts",
          counts.concepts,
          place === "concepts",
          "concepts",
        )}
        {row(
          "formations",
          "Formations",
          counts.formations,
          place === "formations",
          "formations",
        )}
      </div>
      <div className="pb-library-rule" />
      <div className="pb-library-group">
        <div className="pb-library-head-row">
          <Button
            aria-current={place === "shelf" ? "page" : undefined}
            aria-label="Playbooks on this device"
            className="pb-library-head pb-library-shelf"
            onPress={() => onChoose("shelf")}
          >
            Playbooks
          </Button>
          <Button
            aria-label="New Playbook"
            className="pb-tile pb-library-add"
            onPress={onNewBook}
          >
            <Icon name="plus" />
          </Button>
        </div>
        {loading
          ? (["long", "mid", "short"] as const).map((size) => (
              <span aria-hidden="true" className="pb-library-bone" key={size}>
                <span className="pb-bone" data-size={size} />
                <span className="pb-bone" data-size="count" />
              </span>
            ))
          : books.map(({ id, name, playCount: value }) =>
              row(
                id,
                name,
                value,
                typeof place === "object" && place.book === id,
                { book: id },
              ),
            )}
      </div>
    </nav>
  );
}

/** Under 1024 px the library list slides in from the left, over the page. */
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
  deletePrompt,
  loadConcepts,
  onDelete,
  onUndoDelete,
  onMove,
  onUndoMove,
  onNewPlay: startNewPlay,
  onOpen,
  onPrint,
  openPlaybookId,
  playOrder,
  shelfSort,
  onShelfSort,
  onCreateBook,
  onOpenBook,
  shelfActions,
  savedSets: savedSetCount,
  savedFronts,
  onRenamePlay,
  onTransfer,
  onReorder,
  calls,
  onStartIn,
  presentation,
  notice: libraryNotice,
  onNoticeDone,
  sort: storedSort,
  onSort: setSort,
}: PlaybooksPageData) {
  const layout = usePageLayout();
  const pageScroll = usePageScroll(layout);
  const [section, setSection] = useAtom(librarySectionAtom);
  const [pickedIds, setPicked] = useAtom(pickedPlaysAtom);
  const [picking, setPicking] = useAtom(pickingAtom);
  const [notice, setNotice] = useAtom(moveNoticeAtom);
  const [query, setQuery] = useState("");
  const [values, setValues] = useState<PlayFilterValues>(emptyPlayFilters);
  const chosenSort: Sort = storedSort ?? "recent";
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  useEscapeFolds(advanced || filtersOpen, () => {
    if (advanced) setAdvanced(false);
    else setFiltersOpen(false);
  });
  const [creatingBook, setCreatingBook] = useState(false);
  /** The picked Plays, while the page asks before deleting them. */
  const [deletingPicked, setDeletingPicked] = useState(false);
  const [renamingBook, setRenamingBook] = useState(false);
  const [chosenGrid, setGrid] = useAtom(gridLayoutAtom);
  // A phone draws cards in one column and offers no list.
  const grid: GridLayout = layout === "phone" ? "grid" : chosenGrid;

  const books = useMemo(
    () => playbooks.filter(({ archivedAtMs }) => archivedAtMs === undefined),
    [playbooks],
  );
  // Until the shelf is read there is no book: the page draws its bones.
  const loading = books.length === 0;
  const shelved = useMemo(() => new Set(books.map(({ id }) => id)), [books]);
  const shelf = useMemo(
    () => everyPlay.filter(({ playbookId }) => shelved.has(playbookId)),
    [everyPlay, shelved],
  );
  const formationsById = useMemo(
    () => new Map(formations.map((formation) => [formation.id, formation])),
    [formations],
  );

  // The Concepts are read again whenever the Plays change, since a move or
  // an undo can make or remove one.
  const [concepts, setConcepts] = useState<readonly Concept[]>();
  const read = useEffectEvent(loadConcepts);
  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    void read().then((next) => {
      if (!cancelled) setConcepts(next);
    });
    return () => {
      cancelled = true;
    };
  }, [loading, everyPlay]);
  const shelvedConcepts = useMemo(
    () =>
      concepts === undefined
        ? undefined
        : shelfConceptsOf(
            concepts.filter(({ playbookId }) => shelved.has(playbookId)),
            shelf,
          ),
    [concepts, shelf, shelved],
  );

  // On a book's page the chips count that book's Plays; the Playbook chip
  // still counts every book, so another is one pick away.
  const choices = useMemo(() => {
    const count = (members: readonly PlaySearchProjection[]) =>
      playFilterChoices({
        concepts: shelvedConcepts ?? [],
        formationsById,
        members,
        playbooks: books,
        playTypes,
        unit: values.unit,
      });
    const book = values.playbookId;
    if (book === ANY) return count(shelf);
    return {
      ...count(shelf.filter(({ playbookId }) => playbookId === book)),
      playbooks: count(shelf).playbooks,
    };
  }, [
    books,
    formationsById,
    shelf,
    shelvedConcepts,
    playTypes,
    values.playbookId,
    values.unit,
  ]);
  // A book with no Plays has nothing to count, and is still the book in
  // view: the chip names it.
  const viewedBook = books.find(({ id }) => id === values.playbookId);
  const playbookOptions: readonly Option[] =
    viewedBook &&
    !choices.playbooks.some(({ value }) => value === viewedBook.id)
      ? [
          ...choices.playbooks,
          { value: viewedBook.id, name: viewedBook.name, count: 0 },
        ]
      : choices.playbooks;
  const typeOptions: readonly Option[] = [
    { value: ANY, name: "Any" },
    ...choices.playTypes.filter(({ count }) => (count ?? 0) > 0),
  ];
  const formationOptions: readonly Option[] = [
    { value: ANY, name: "Any" },
    ...choices.formationGroups,
  ];
  const optionsOf = (list: readonly Option[]): readonly Option[] => [
    { value: ANY, name: "All" },
    ...list,
  ];
  const setValue = <K extends keyof PlayFilterValues>(
    key: K,
    next: PlayFilterValues[K],
  ) => setValues((current) => ({ ...current, [key]: next }));

  const scoped = useMemo(
    () =>
      shelf.filter((play) =>
        matchesPlayFilters(play, values, formationsById, shelvedConcepts ?? []),
      ),
    [formationsById, shelf, shelvedConcepts, values],
  );

  // A search ranks on the worker, best match first; without one the sort holds.
  const { text, hits, pending } = usePlaySearch(scoped, query);
  // The install order is the open book's own, so it is offered on its page.
  const ordered = values.playbookId === openPlaybookId && section === "plays";
  const sort: Sort = chosenSort === "order" && !ordered ? "recent" : chosenSort;
  const shown = useMemo(
    () => (text ? hits : sortPlays(scoped, sort, playOrder)),
    [hits, playOrder, scoped, sort, text],
  );

  const clear = () => {
    setQuery("");
    setValues(emptyPlayFilters);
  };

  // Picking: the cards a press picks, the capsule, and the move.
  const picked = useMemo(() => new Set(pickedIds), [pickedIds]);
  const stopPicking = () => {
    setPicked([]);
    setPicking(false);
  };
  const pick = (playId: string) => {
    setPicking(true);
    setPicked((current) =>
      current.includes(playId)
        ? current.filter((id) => id !== playId)
        : [...current, playId],
    );
  };
  const bookName = (id: string) => books.find((book) => book.id === id)?.name;
  const move = async (target: string) => {
    const ids = pickedIds;
    const name = bookName(target) ?? "that Playbook";
    stopPicking();
    setNotice({
      text: `Moving ${playCount(ids.length)} to ${name}…`,
      pending: true,
    });
    let done: PlayMove | undefined;
    try {
      done = await onMove(ids, target);
    } catch {
      done = undefined;
    }
    if (!done) {
      // Nothing moved: the picks stay, so the Coach can try again.
      setPicked(ids);
      setPicking(true);
      setNotice({ text: `The plays could not move to ${name}` });
      return;
    }
    const first = shelf.find(({ playId }) => playId === done.moved[0]?.from);
    setNotice(
      done.moved.length === 0
        ? { text: `Already in ${name}` }
        : {
            text:
              done.moved.length === 1 && first
                ? `${first.name} moved to ${name}`
                : `${playCount(done.moved.length)} moved to ${name}`,
            move: done,
          },
    );
  };
  // One card's Delete and the capsule's both come here. What Undo can
  // bring back rides on the toast, as a move does.
  const remove = async (ids: readonly string[]) => {
    const first = shelf.find(({ playId }) => playId === ids[0]);
    const wasPicking = picking;
    stopPicking();
    setNotice({ text: `Deleting ${playCount(ids.length)}…`, pending: true });
    let restorable: readonly string[] | undefined;
    try {
      restorable = await onDelete(ids);
    } catch {
      restorable = undefined;
    }
    if (!restorable) {
      // Nothing went: the picks stay, so the Coach can try again.
      if (wasPicking) {
        setPicked(ids);
        setPicking(true);
      }
      setNotice({ text: "The plays could not be deleted" });
      return;
    }
    setNotice({
      text:
        ids.length === 1 && first
          ? `${first.name} deleted`
          : `${playCount(ids.length)} deleted`,
      ...(restorable.length > 0 ? { deleted: restorable } : {}),
    });
  };
  const undoable =
    notice?.move !== undefined || (notice?.deleted?.length ?? 0) > 0;
  const undo = () => {
    const move = notice?.move;
    const deleted = notice?.deleted;
    if (move) {
      setNotice({ text: "Putting the plays back…", pending: true });
      onUndoMove(move).then(
        () => setNotice(undefined),
        () => setNotice({ text: "The move could not be undone" }),
      );
    } else if (deleted && deleted.length > 0) {
      setNotice({ text: "Putting the plays back…", pending: true });
      onUndoDelete(deleted).then(
        () => setNotice(undefined),
        () => setNotice({ text: "The delete could not be undone" }),
      );
    }
  };
  usePickKeys({
    picking,
    undoable,
    onStop: stopPicking,
    onUndo: undo,
  });

  const place: Place =
    section !== "plays"
      ? section
      : values.playbookId !== ANY
        ? { book: values.playbookId }
        : values.conceptId !== ANY
          ? "concepts"
          : values.formationId !== ANY
            ? "formations"
            : "plays";
  const go = (to: Place) => {
    stopPicking();
    setQuery("");
    setRenamingBook(false);
    // Another page opens at its top, where the document is what scrolls.
    if (pageScroll) globalThis.scrollTo(0, 0);
    if (typeof to === "object") {
      setSection("plays");
      setValues({ ...emptyPlayFilters, playbookId: to.book });
    } else {
      setSection(to);
      setValues(emptyPlayFilters);
    }
  };
  const showConcept = (concept: Concept) => {
    setSection("plays");
    setQuery("");
    setValues({ ...emptyPlayFilters, conceptId: concept.id });
  };
  const showFormation = (formation: Formation) => {
    setSection("plays");
    setQuery("");
    setValues({ ...emptyPlayFilters, formationId: formation.id });
  };

  const chosenBook = books.find(({ id }) => id === values.playbookId);
  const chosenConcept = shelvedConcepts?.find(
    ({ id }) => id === values.conceptId,
  );
  const chosenFormation = formationsById.get(values.formationId);
  const across = `across ${books.length} ${
    books.length === 1 ? "Playbook" : "Playbooks"
  }`;
  const saved = savedSets(formations);
  const conceptCount = shelvedConcepts?.length;
  const bookCount = books.length;
  const [title, subtitle] =
    section === "shelf"
      ? [
          "Playbooks",
          `${bookCount} ${bookCount === 1 ? "playbook" : "playbooks"} on this device`,
        ]
      : section === "concepts"
        ? [
            "Concepts",
            conceptCount === undefined
              ? ""
              : `${conceptCount} ${conceptCount === 1 ? "concept" : "concepts"} ${across}`,
          ]
        : section === "formations"
          ? [
              "Formations",
              `${formations.length} formations, ${calls.length} defensive calls${saved > 0 ? `, ${saved} you saved` : ""}`,
            ]
          : chosenBook
            ? [chosenBook.name, playCount(chosenBook.playCount)]
            : chosenConcept
              ? [chosenConcept.name, `Concept, ${playCount(scoped.length)}`]
              : chosenFormation
                ? [
                    chosenFormation.name,
                    `Formation, ${playCount(scoped.length)}`,
                  ]
                : ["All Plays", `${playCount(shelf.length)} ${across}`];

  const libraryList = (then?: () => void) => (
    <LibraryList
      books={books}
      counts={{
        plays: shelf.length,
        concepts: conceptCount,
        formations: formations.length,
      }}
      loading={loading}
      onChoose={(to) => {
        go(to);
        then?.();
      }}
      onNewBook={() => {
        then?.();
        askToType("playbook-name");
        setCreatingBook(true);
      }}
      place={place}
    />
  );
  const drawer =
    layout === "desk" ? null : <LibraryDrawer>{libraryList}</LibraryDrawer>;
  const sortOptions = ordered ? [...SORT_OPTIONS, ORDER_OPTION] : SORT_OPTIONS;
  // How many of the Plays in view the filters leave, and a way back to all.
  const placeTotal =
    values.playbookId === ANY
      ? shelf.length
      : shelf.filter(({ playbookId }) => playbookId === values.playbookId)
          .length;
  const activeFilterCount = [
    values.unit !== ANY,
    values.playType !== ANY,
    section === "plays" && !chosenBook && values.playbookId !== ANY,
    values.formationGroup !== ANY,
    values.set !== ANY,
    values.personnel !== ANY,
    values.conceptId !== ANY,
    values.tag !== ANY,
    values.motion !== ANY,
  ].filter(Boolean).length;
  const filters =
    placeTotal === 0 ? null : (
      <div aria-label="Filter plays" className="pb-filters" role="group">
        <Button
          aria-expanded={filtersOpen}
          className="pb-chip"
          data-lit={activeFilterCount > 0 ? "true" : undefined}
          onPress={() =>
            setFiltersOpen((open) => {
              if (open) setAdvanced(false);
              return !open;
            })
          }
        >
          {activeFilterCount > 0 ? `Filter (${activeFilterCount})` : "Filter"}
          <Icon name="chevronDown" />
        </Button>
        {filtersOpen ? (
          <>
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
              label="Playbook"
              onChange={(id) => setValue("playbookId", id)}
              options={optionsOf(playbookOptions)}
              value={values.playbookId}
            />
            <FilterPicker
              label="Formation"
              onChange={(group) => setValue("formationGroup", group)}
              options={formationOptions}
              value={values.formationGroup}
            />
            <FilterPicker
              label="Set"
              onChange={(set) => setValue("set", set)}
              options={optionsOf(choices.sets)}
              value={values.set}
            />
            <FilterPicker
              label="Personnel"
              onChange={(label) => setValue("personnel", label)}
              options={optionsOf(choices.personnel)}
              value={values.personnel}
            />
            <Button
              aria-expanded={advanced}
              className="pb-chip"
              data-lit={
                values.conceptId !== ANY ||
                values.tag !== ANY ||
                values.motion !== ANY
                  ? "true"
                  : undefined
              }
              onPress={() => setAdvanced((open) => !open)}
            >
              Advanced
              <Icon name="chevronDown" />
            </Button>
          </>
        ) : null}
        <FilterPicker
          label="Sort"
          onChange={(next) =>
            setSort(next === "name" || next === "order" ? next : "recent")
          }
          options={sortOptions}
          value={sort}
        />
      </div>
    );
  const moreFilters =
    placeTotal > 0 && filtersOpen && advanced ? (
      <div aria-label="More filters" className="pb-filters" role="group">
        <FilterPicker
          label="Concept"
          onChange={(id) => setValue("conceptId", id)}
          options={optionsOf(choices.concepts)}
          value={values.conceptId}
        />
        <FilterPicker
          label="Tag"
          onChange={(tag) => setValue("tag", tag)}
          options={optionsOf(choices.tags)}
          value={values.tag}
        />
        <FilterPicker
          label="Motion"
          onChange={(motion) =>
            setValue(
              "motion",
              motion === "with" || motion === "without" ? motion : ANY,
            )
          }
          options={[...MOTION_OPTIONS, ...choices.motion]}
          value={values.motion}
        />
      </div>
    ) : null;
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

  // A new Play goes into the open book, so a Play started on another
  // book's page opens that book first.
  const onNewPlay = (unit: PlayUnit) => {
    const book = values.playbookId;
    if (section !== "plays" || book === ANY || book === openPlaybookId) {
      startNewPlay(unit);
      return;
    }
    void onOpenBook(book).then((opened) => {
      if (opened) startNewPlay(unit);
    });
  };

  // The install order as last set here, until the book reads it back.
  const [held, setHeld] = useState<{
    readonly from: readonly string[] | undefined;
    readonly order: readonly string[];
  }>();
  const order = held && held.from === playOrder ? held.order : playOrder;
  const orderedShown = useMemo(
    () =>
      sort === "order" && !text ? sortPlays(scoped, "order", order) : shown,
    [order, scoped, shown, sort, text],
  );
  const placePlay = (
    playId: string,
    targetId: string,
    where: "before" | "after",
  ) => {
    if (playId === targetId) return;
    const whole = sortPlays(
      shelf.filter(({ playbookId }) => playbookId === openPlaybookId),
      "order",
      order,
    ).map((play) => play.playId);
    const next = movePlayInOrder(whole, playId, targetId, where);
    setHeld({ from: playOrder, order: next });
    void onReorder(next);
  };
  const edits: PlayEdits = {
    onRename: onRenamePlay,
    destinations: (play) => books.filter(({ id }) => id !== play.playbookId),
    onTransfer: (playId, playbookId, mode) =>
      void onTransfer(playId, playbookId, mode),
    ...(sort === "order" && !text ? { reorder: { onPlace: placePlay } } : {}),
    presentation,
  };

  const bookShown =
    section === "plays" && chosenBook && !chosenConcept && !chosenFormation
      ? chosenBook
      : undefined;
  const clearHere = () => {
    setQuery("");
    setValues({
      ...emptyPlayFilters,
      playbookId: bookShown ? bookShown.id : ANY,
    });
  };
  const narrowedHere =
    text !== "" ||
    playFiltersNarrow({
      ...values,
      playbookId: bookShown ? ANY : values.playbookId,
    });
  const countLine = narrowedHere ? (
    <div className="pb-count-line">
      <span className="pb-count" role="status">
        {pending ? "" : `${shown.length} of ${playCount(placeTotal)}`}
      </span>
      <Button className="pb-button" data-kind="quiet" onPress={clearHere}>
        Clear
      </Button>
    </div>
  ) : null;

  const playsPage = (
    <>
      <div className="pb-tools">
        {layout === "phone" ? drawer : null}
        <SearchBox
          label="Search plays"
          onChange={setQuery}
          placeholder="Search plays, concepts, tags…"
          value={query}
        />
        {layout === "phone" ? (
          <NewPlayMenu label="+ New" onNewPlay={onNewPlay} />
        ) : null}
        {layoutChoice}
      </div>
      {filters}
      {moreFilters}
      {countLine}
      {loading ? (
        <CardBones label="Reading the library" layout={layout} />
      ) : (
        <PlayGrid
          bookName={bookName}
          currentPlayId={currentPlayId}
          deletePrompt={deletePrompt}
          edits={edits}
          empty={
            placeTotal === 0 ? (
              <div className="pb-empty">
                <span aria-hidden="true" className="pb-empty-mark">
                  <Icon name="formation" />
                </span>
                <Heading className="pb-empty-title" level={2}>
                  No Plays yet
                </Heading>
                <span className="pb-empty-text">
                  Start from a formation, or pick a defensive call.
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
                {narrowedHere ? (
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
          onDelete={(playId) => void remove([playId])}
          onOpen={onOpen}
          onPick={pick}
          picked={picked}
          picking={picking}
          plays={orderedShown}
          windowed={pageScroll}
        />
      )}
    </>
  );

  const shownNotice = useMemo(
    () => (libraryNotice ? { text: libraryNotice } : undefined),
    [libraryNotice],
  );
  const titleBlock =
    bookShown && renamingBook ? (
      <PlaybookNameForm
        className="pb-name-form pb-title-rename"
        field="playbook-name"
        initial={bookShown.name}
        label="Playbook name"
        onCancel={() => setRenamingBook(false)}
        onSave={async (name) => {
          await shelfActions.onRename(bookShown.id, name);
          setRenamingBook(false);
        }}
        placeholder="Name this playbook…"
        taken={playbooks
          .filter(({ id }) => id !== bookShown.id)
          .map(({ name }) => name)}
      />
    ) : (
      <div className="pb-title">
        <span className="pb-title-line">
          <Heading className="pb-title-name" level={1}>
            {title}
          </Heading>
          {bookShown ? (
            <Button
              aria-label={`Rename ${bookShown.name}`}
              className="pb-button"
              data-kind="quiet"
              onPress={() => {
                askToType("playbook-name");
                setRenamingBook(true);
              }}
            >
              Rename
            </Button>
          ) : null}
        </span>
        {loading ? (
          <span aria-hidden="true" className="pb-bone" data-size="sub" />
        ) : (
          <span className="pb-title-sub">{subtitle}</span>
        )}
      </div>
    );

  return (
    <PickerSheet value={layout === "phone"}>
      <div
        className="pb-shell"
        data-layout={layout}
        data-scroll={pageScroll ? "page" : undefined}
      >
        {tabBar}
        <div className="pb-body">
          {layout === "desk" ? (
            <aside className="pb-sidebar">{libraryList()}</aside>
          ) : null}
          <main aria-label="Playbooks" className="pb-main">
            <div className="pb-head">
              {layout === "tablet" ? drawer : null}
              {titleBlock}
              {layout === "phone" ? null : (
                <div className="pb-head-actions">
                  <Button
                    className="pb-button"
                    onPress={() =>
                      onPrint(
                        values.playbookId === ANY
                          ? undefined
                          : values.playbookId,
                      )
                    }
                  >
                    Print playbook
                  </Button>
                  <NewPlayMenu label="+ New play" onNewPlay={onNewPlay} />
                </div>
              )}
            </div>
            {section === "shelf" ? (
              <ShelfSection
                actions={shelfActions}
                books={playbooks}
                lead={layout === "phone" ? drawer : null}
                onCreate={async (name) => {
                  const id = await onCreateBook(name);
                  if (id) go({ book: id });
                }}
                onOpen={(id) =>
                  void onOpenBook(id).then((opened) => {
                    if (opened) go({ book: id });
                  })
                }
                onSort={onShelfSort}
                openPlaybookId={openPlaybookId}
                savedFronts={savedFronts}
                savedSets={savedSetCount}
                sort={shelfSort}
              />
            ) : section === "concepts" ? (
              <ConceptsSection
                books={books}
                concepts={shelvedConcepts}
                lead={layout === "phone" ? drawer : null}
                library={library}
                onChoose={showConcept}
                plays={shelf}
              />
            ) : section === "formations" ? (
              <FormationsSection
                books={books}
                calls={calls}
                formations={formations}
                lead={layout === "phone" ? drawer : null}
                onChoose={showFormation}
                onStartIn={onStartIn}
                plays={shelf}
              />
            ) : (
              playsPage
            )}
            {notice || shownNotice || (picking && section === "plays") ? (
              // A toast sits over the capsule, as board 28 stacks them.
              <div className="pb-float">
                {shownNotice ? (
                  <MoveToast
                    notice={shownNotice}
                    onDone={onNoticeDone}
                    onUndo={() => undefined}
                  />
                ) : null}
                {notice ? (
                  <MoveToast
                    notice={notice}
                    onDone={() => setNotice(undefined)}
                    onUndo={undo}
                  />
                ) : null}
                {picking && section === "plays" ? (
                  <PickCapsule
                    books={books}
                    count={pickedIds.length}
                    onCancel={stopPicking}
                    onDelete={() => setDeletingPicked(true)}
                    onMove={(target) => void move(target)}
                  />
                ) : null}
              </div>
            ) : null}
            {deletingPicked && pickedIds.length > 0 ? (
              <ConfirmDelete
                action={`Delete ${playCount(pickedIds.length)}`}
                detail={deletePrompt(pickedIds)}
                onCancel={() => setDeletingPicked(false)}
                onDelete={() => {
                  setDeletingPicked(false);
                  void remove(pickedIds);
                }}
                title={
                  pickedIds.length === 1
                    ? `Delete "${shelf.find(({ playId }) => playId === pickedIds[0])?.name ?? "this play"}"?`
                    : `Delete ${playCount(pickedIds.length)}?`
                }
              />
            ) : null}
            {creatingBook ? (
              <PageDialog
                onClose={() => setCreatingBook(false)}
                title="New Playbook"
              >
                <PlaybookNameForm
                  className="pb-name-form"
                  field="playbook-name"
                  label="Playbook name"
                  onCancel={() => setCreatingBook(false)}
                  onSave={async (name) => {
                    const id = await onCreateBook(name);
                    setCreatingBook(false);
                    if (id) go({ book: id });
                  }}
                  placeholder="Name this playbook…"
                  taken={playbooks.map(({ name }) => name)}
                />
              </PageDialog>
            ) : null}
          </main>
        </div>
      </div>
    </PickerSheet>
  );
}
