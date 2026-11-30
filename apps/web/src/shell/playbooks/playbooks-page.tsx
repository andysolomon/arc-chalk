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
 */
import { useAtom } from "@effect/atom-react";
import {
  playUnits,
  type Concept,
  type Formation,
  type PlayTypeDefinition,
  type PlayUnit,
} from "@chalk/domain";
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

import type { ChalkLibrary, PlayMove } from "../../app/editor-runtime";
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
import { playCount, savedSets } from "./library-counts";
import { CardBones, ConceptsSection, FormationsSection } from "./library-pages";
import { FilterPicker, SearchBox, type Option } from "./pb-controls";
import { PlayGrid, type GridLayout, type PageLayout } from "./play-grid";
import { MoveToast, PickCapsule } from "./play-selection";
import {
  librarySectionAtom,
  moveNoticeAtom,
  pickedPlaysAtom,
  pickingAtom,
  type LibrarySection,
} from "./playbooks-atoms";
import { usePickKeys } from "./use-pick-keys";
import "./playbooks.css";
import "./playbooks-pages.css";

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

type Sort = "recent" | "name";

const UNIT_OPTIONS: readonly Option[] = [
  { value: ANY, name: "All" },
  ...playUnits.map(({ id, name }) => ({ value: id, name })),
];
const SORT_OPTIONS: readonly Option[] = [
  { value: "recent", name: "Recent" },
  { value: "name", name: "Name" },
];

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
}: {
  readonly books: readonly PlaybookSummary[];
  readonly place: Place;
  readonly counts: Readonly<Record<LibrarySection, number | undefined>>;
  readonly loading: boolean;
  readonly onChoose: (place: Place) => void;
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
        <span className="pb-library-head">Playbooks</span>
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
  deletable,
  deletePrompt,
  loadConcepts,
  onDelete,
  onMove,
  onUndoMove,
  onNewPlay,
  onOpen,
  onPrint,
}: PlaybooksPageData) {
  const layout = usePageLayout();
  const [section, setSection] = useAtom(librarySectionAtom);
  const [pickedIds, setPicked] = useAtom(pickedPlaysAtom);
  const [picking, setPicking] = useAtom(pickingAtom);
  const [notice, setNotice] = useAtom(moveNoticeAtom);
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
    () => concepts?.filter(({ playbookId }) => shelved.has(playbookId)),
    [concepts, shelved],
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
  const undo = () => {
    const last = notice?.move;
    if (!last) return;
    setNotice({ text: "Putting the plays back…", pending: true });
    onUndoMove(last).then(
      () => setNotice(undefined),
      () => setNotice({ text: "The move could not be undone" }),
    );
  };
  usePickKeys({
    picking,
    undoable: notice?.move !== undefined,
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
  const chosenConcept = concepts?.find(({ id }) => id === values.conceptId);
  const chosenFormation = formationsById.get(values.formationId);
  const across = `across ${books.length} ${
    books.length === 1 ? "Playbook" : "Playbooks"
  }`;
  const saved = savedSets(formations);
  const conceptCount = shelvedConcepts?.length;
  const [title, subtitle] =
    section === "concepts"
      ? [
          "Concepts",
          conceptCount === undefined
            ? ""
            : `${conceptCount} ${conceptCount === 1 ? "concept" : "concepts"} ${across}`,
        ]
      : section === "formations"
        ? [
            "Formations",
            `${formations.length} formations${saved > 0 ? `, ${saved} you saved` : ""}`,
          ]
        : chosenBook
          ? [chosenBook.name, playCount(chosenBook.playCount)]
          : chosenConcept
            ? [chosenConcept.name, `Concept, ${playCount(scoped.length)}`]
            : chosenFormation
              ? [chosenFormation.name, `Formation, ${playCount(scoped.length)}`]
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
      place={place}
    />
  );
  const drawer =
    layout === "desk" ? null : <LibraryDrawer>{libraryList}</LibraryDrawer>;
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
        {layout === "desk" ? filters : null}
        {layoutChoice}
      </div>
      {layout === "desk" ? null : filters}
      {loading ? (
        <CardBones label="Reading the library" layout={layout} />
      ) : (
        <PlayGrid
          bookName={bookName}
          currentPlayId={currentPlayId}
          deletable={deletable}
          deletePrompt={deletePrompt}
          empty={
            shelf.length === 0 ? (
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
          onPick={pick}
          picked={picked}
          picking={picking}
          plays={shown}
        />
      )}
    </>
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
            {layout === "tablet" ? drawer : null}
            <div className="pb-title">
              <Heading className="pb-title-name" level={1}>
                {title}
              </Heading>
              {loading ? (
                <span aria-hidden="true" className="pb-bone" data-size="sub" />
              ) : (
                <span className="pb-title-sub">{subtitle}</span>
              )}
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
          {section === "concepts" ? (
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
              formations={formations}
              lead={layout === "phone" ? drawer : null}
              onChoose={showFormation}
              plays={shelf}
            />
          ) : (
            playsPage
          )}
          {notice || (picking && section === "plays") ? (
            // A toast sits over the capsule, as board 28 stacks them.
            <div className="pb-float">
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
                  onMove={(target) => void move(target)}
                />
              ) : null}
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
