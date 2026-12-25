/**
 * The Playbooks page's cards (#280, W-000019) on a virtual grid: only the
 * rows in view, and a few either side, are in the page, so a book of 500
 * Plays scrolls as one of nine does. Each card carries its own menu, and
 * deleting a Play from it asks first. A card's ring, its menu's "Select"
 * or a ⌘-click picks it for a move (W-000021, boards 60 and 62).
 */
import type { Formation } from "@chalk/domain";
import type { PlaySearchProjection, PlaybookSummary } from "@chalk/local-db";
import type { Presentation } from "@chalk/render";
import { useVirtualizer, useWindowVirtualizer } from "@tanstack/react-virtual";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Button,
  MenuItem,
  ToggleButton,
  type PressEvent,
} from "react-aria-components";

import type { ChalkLibrary } from "../../app/editor-runtime";
import { useFieldTheme } from "../../app/theme";
import { agoStamp } from "../../components/ago-stamp";
import { askToType } from "../../components/ask-to-type";
import { playFacets } from "../../library/play-filters";
import { PlaybookNameForm } from "../../library/playbooks-shelf";
import {
  createThumbnailScheduler,
  type ThumbnailRequest,
} from "../../library/thumbnail-scheduler";
import { playCount } from "./library-counts";
import { ActionMenu, PageDialog } from "./pb-controls";
import { PlayCardDialog } from "./play-card-dialog";

/** Which board the page follows: 07 on a desk, 19 on an iPad, 18 on a phone. */
export type PageLayout = "desk" | "tablet" | "phone";
export type GridLayout = "grid" | "list";

/** A card's art and the gap under each row, from boards 07, 19 and 18. */
const CARD: Record<
  PageLayout,
  { readonly thumb: number; readonly gap: number }
> = {
  desk: { thumb: 156, gap: 14 },
  tablet: { thumb: 170, gap: 14 },
  phone: { thumb: 150, gap: 10 },
};
/** The art sits in an 8 px inset. */
const THUMB_INSET = 16;
/** The name and pill, the set and when, and the card's edges. */
const CARD_INFO = 64;
/** A card wants about this much width before the grid adds a column. */
const CARD_MIN_WIDTH = 300;
const LIST_ROW = 72;
const LIST_GAP = 8;

function columnsFor(width: number, layout: PageLayout, grid: GridLayout) {
  if (grid === "list" || layout === "phone") return 1;
  const gap = CARD[layout].gap;
  if (!(width > 0)) return layout === "tablet" ? 2 : 3;
  return Math.max(1, Math.floor((width + gap) / (CARD_MIN_WIDTH + gap)));
}

type UrlFor = (
  request: ThumbnailRequest,
  signal?: AbortSignal,
) => Promise<string | undefined>;

export function Thumbnail({
  play,
  urlFor,
}: {
  readonly play: PlaySearchProjection;
  readonly urlFor: UrlFor;
}) {
  const theme = useFieldTheme();
  // The picture is kept with the theme it was drawn for, so a change of
  // theme never shows the other theme's picture while the new one is made.
  const [drawn, setDrawn] = useState<{
    readonly src: string;
    readonly theme: string;
  }>();
  // The library is read again on every visit; the same revision keeps its picture.
  const { playId, documentHash, fieldProfileRevision } = play;
  useEffect(() => {
    const abort = new AbortController();
    void urlFor(
      {
        playId,
        documentHash,
        ...(fieldProfileRevision === undefined ? {} : { fieldProfileRevision }),
        theme,
      },
      abort.signal,
    ).then((url) => {
      if (!abort.signal.aborted && url) setDrawn({ src: url, theme });
    });
    return () => abort.abort();
  }, [documentHash, fieldProfileRevision, playId, theme, urlFor]);
  const src = drawn?.theme === theme ? drawn.src : undefined;
  return (
    <span className="pb-card-thumb pb-play-thumb">
      {src ? <img alt="" src={src} /> : null}
    </span>
  );
}

/** A press with ⌘, Ctrl or Shift held picks a card instead of opening it. */
const picksOnPress = (event: PressEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey;

/** What a Play's menu can do, on its card and on its Preview. */
type PlayAction =
  | "open"
  | "preview"
  | "pick"
  | "rename"
  | "copy"
  | "move"
  | "earlier"
  | "later"
  | "delete";
const PLAY_ACTIONS: ReadonlySet<string> = new Set<PlayAction>([
  "open",
  "preview",
  "pick",
  "rename",
  "copy",
  "move",
  "earlier",
  "later",
  "delete",
]);

/** What the page lets a Play's menu offer. */
interface PlayOffers {
  readonly current: boolean;
  readonly picked: boolean;
  readonly canRename: boolean;
  /** Another book it could be copied or moved into. */
  readonly canTransfer: boolean;
  /** Where it stands in the install order, while the page reads in it. */
  readonly step?: { readonly first: boolean; readonly last: boolean };
}

function PlayMenu({
  play,
  offers,
  onAct,
  buttonClass,
  buttonText,
}: {
  readonly play: PlaySearchProjection;
  readonly offers: PlayOffers;
  readonly onAct: (action: PlayAction) => void;
  readonly buttonClass: string;
  readonly buttonText?: string;
}) {
  return (
    <ActionMenu
      buttonClass={buttonClass}
      buttonLabel={`Actions for ${play.name}`}
      buttonText={buttonText}
      menuLabel={play.name}
      onAction={(key) => {
        if (PLAY_ACTIONS.has(String(key))) onAct(key as PlayAction);
      }}
    >
      <MenuItem className="pb-menu-row" id="open">
        {offers.current ? "Back to the editor" : "Open in editor"}
      </MenuItem>
      {buttonText ? null : (
        <MenuItem className="pb-menu-row" id="preview">
          Preview
        </MenuItem>
      )}
      <MenuItem className="pb-menu-row" id="pick">
        {offers.picked ? "Deselect" : "Select"}
      </MenuItem>
      {offers.canRename ? (
        <MenuItem className="pb-menu-row" id="rename">
          Rename…
        </MenuItem>
      ) : null}
      {offers.canTransfer ? (
        <>
          <MenuItem className="pb-menu-row" id="copy">
            Copy to…
          </MenuItem>
          <MenuItem className="pb-menu-row" id="move">
            Move to…
          </MenuItem>
        </>
      ) : null}
      {offers.step ? (
        <>
          <MenuItem
            className="pb-menu-row"
            id="earlier"
            isDisabled={offers.step.first}
          >
            Move earlier
          </MenuItem>
          <MenuItem
            className="pb-menu-row"
            id="later"
            isDisabled={offers.step.last}
          >
            Move later
          </MenuItem>
        </>
      ) : null}
      <MenuItem className="pb-menu-row" data-danger id="delete">
        Delete…
      </MenuItem>
    </ActionMenu>
  );
}

function PlayCard({
  play,
  formation,
  book,
  offers,
  picking,
  draggable,
  onOpen,
  onPick,
  onAct,
  onDropOn,
  urlFor,
}: {
  readonly play: PlaySearchProjection;
  readonly formation?: string;
  /** The Playbook it is kept in, which the list shows. */
  readonly book?: string;
  readonly offers: PlayOffers;
  /** Whether a press picks the card rather than opening it. */
  readonly picking: boolean;
  /** Whether it drags into place in the install order. */
  readonly draggable: boolean;
  readonly onOpen: () => void;
  readonly onPick: () => void;
  readonly onAct: (action: PlayAction) => void;
  /** Another card dropped on this one, before or after it. */
  readonly onDropOn: (playId: string, place: "before" | "after") => void;
  readonly urlFor: UrlFor;
}) {
  const type =
    play.playTypeId === undefined
      ? play.unit === "defense"
        ? "Defense"
        : "Offense"
      : (play.playTypeName ?? play.playTypeId);
  return (
    <div
      className="pb-card"
      data-current={offers.current ? "true" : undefined}
      data-picked={offers.picked ? "true" : undefined}
      data-play-id={play.playId}
      draggable={draggable ? true : undefined}
      onDragOver={
        draggable
          ? (event) => {
              if (event.dataTransfer.types.includes(DRAG_TYPE)) {
                event.preventDefault();
              }
            }
          : undefined
      }
      onDragStart={
        draggable
          ? (event) => {
              event.dataTransfer.setData(DRAG_TYPE, play.playId);
              event.dataTransfer.effectAllowed = "move";
            }
          : undefined
      }
      onDrop={
        draggable
          ? (event) => {
              const from = event.dataTransfer.getData(DRAG_TYPE);
              if (!from) return;
              event.preventDefault();
              const rect = event.currentTarget.getBoundingClientRect();
              onDropOn(
                from,
                event.clientY < rect.top + rect.height / 2 ? "before" : "after",
              );
            }
          : undefined
      }
    >
      <Button
        className="pb-card-open"
        onPress={(event) => {
          if (picking || picksOnPress(event)) onPick();
          else onOpen();
        }}
      >
        <Thumbnail play={play} urlFor={urlFor} />
        <span className="pb-card-info">
          <span className="pb-card-line">
            <strong className="pb-card-name">{play.name}</strong>
            <span className="pb-pill" data-unit={play.unit}>
              {type}
            </span>
          </span>
          <span className="pb-card-line pb-card-meta">
            <span className="pb-card-set">{formation ?? ""}</span>
            <span className="pb-card-book">{book ?? ""}</span>
            <span className="pb-card-when">{agoStamp(play.updatedAtMs)}</span>
          </span>
        </span>
      </Button>
      <ToggleButton
        aria-label={`Select ${play.name}`}
        className="pb-card-check"
        isSelected={offers.picked}
        onChange={onPick}
      >
        <svg aria-hidden="true" className="kit-icon" viewBox="0 0 16 16">
          <path d="M3.5 8.5l3 3 6-6.5" />
        </svg>
      </ToggleButton>
      <PlayMenu
        buttonClass="pb-card-more"
        offers={offers}
        onAct={onAct}
        play={play}
      />
    </div>
  );
}

const DRAG_TYPE = "application/x-chalk-play";

/** Deleting asks once, and says whether Undo can bring the Play back. */
export function ConfirmDelete({
  title,
  detail,
  action = "Delete play",
  onCancel,
  onDelete,
}: {
  readonly title: string;
  readonly detail: string;
  readonly action?: string;
  readonly onCancel: () => void;
  readonly onDelete: () => void;
}) {
  return (
    <PageDialog alert onClose={onCancel} title={title}>
      <p className="pb-confirm-text">{detail}</p>
      <div className="pb-confirm-actions">
        <Button className="pb-button" onPress={onCancel}>
          Cancel
        </Button>
        <Button className="pb-button" data-kind="danger" onPress={onDelete}>
          {action}
        </Button>
      </div>
    </PageDialog>
  );
}

/** Copy to… and Move to…: the other books, each with its count. */
function TransferDialog({
  play,
  mode,
  books,
  onCancel,
  onPick,
}: {
  readonly play: PlaySearchProjection;
  readonly mode: "copy" | "move";
  readonly books: readonly PlaybookSummary[];
  readonly onCancel: () => void;
  readonly onPick: (playbookId: string) => void;
}) {
  return (
    <PageDialog
      onClose={onCancel}
      title={`${mode === "copy" ? "Copy" : "Move"} “${play.name}” to…`}
    >
      <p className="pb-confirm-text">
        {mode === "copy"
          ? "The copy keeps its type, concept and saved set; this one stays where it is."
          : "It keeps its type, concept and saved set, and leaves this book."}
      </p>
      <div
        aria-label={mode === "copy" ? "Copy to" : "Move to"}
        className="pb-menu"
        role="group"
      >
        {books.map((book) => (
          <Button
            className="pb-menu-row pb-choice"
            key={book.id}
            onPress={() => onPick(book.id)}
          >
            <span className="pb-choice-name">{book.name}</span>
            <span className="pb-choice-count">{playCount(book.playCount)}</span>
          </Button>
        ))}
      </div>
      <div className="pb-confirm-actions">
        <Button className="pb-button" onPress={onCancel}>
          Cancel
        </Button>
      </div>
    </PageDialog>
  );
}

/** What can happen to the Plays on the grid beyond opening and picking. */
export interface PlayEdits {
  /** Names a Play anew; the one in the editor through the editor. */
  readonly onRename: (playId: string, name: string) => Promise<void>;
  /** The books a Play could be copied or moved into. */
  readonly destinations: (
    play: PlaySearchProjection,
  ) => readonly PlaybookSummary[];
  readonly onTransfer: (
    playId: string,
    playbookId: string,
    mode: "copy" | "move",
  ) => void;
  /** Set while the page reads in the open book's install order. */
  readonly reorder?: {
    readonly onPlace: (
      playId: string,
      targetId: string,
      place: "before" | "after",
    ) => void;
  };
  readonly presentation: Presentation;
}

export function PlayGrid({
  plays,
  layout,
  grid,
  library,
  formationsById,
  currentPlayId,
  deletePrompt,
  onOpen,
  onDelete,
  empty,
  picking = false,
  picked,
  onPick,
  bookName,
  edits,
  windowed = false,
}: {
  readonly plays: readonly PlaySearchProjection[];
  readonly layout: PageLayout;
  readonly grid: GridLayout;
  readonly library: ChalkLibrary;
  readonly formationsById: ReadonlyMap<string, Formation>;
  readonly currentPlayId: string;
  readonly deletePrompt: (playIds: readonly string[]) => string;
  readonly onOpen: (playId: string) => void;
  readonly onDelete: (playId: string) => void;
  /** What the page shows when no card is left to show. */
  readonly empty: ReactNode;
  /** Whether a press on a card picks it for a move. */
  readonly picking?: boolean;
  readonly picked?: ReadonlySet<string>;
  readonly onPick?: (playId: string) => void;
  /** The name of the Playbook each Play is kept in, for the list. */
  readonly bookName?: (playbookId: string) => string | undefined;
  /** Renaming, copying, moving and the install order (W-000030). */
  readonly edits?: PlayEdits;
  /**
   * Whether the document scrolls rather than the grid's own box: a phone,
   * so its browser can fold its bars away, or glass too short for a box.
   */
  readonly windowed?: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = scrollerRef.current;
    if (!node || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry?.contentRect.width ?? node.clientWidth));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const thumbnails = useMemo(
    () => createThumbnailScheduler(library),
    [library],
  );
  useEffect(() => () => thumbnails.dispose(), [thumbnails]);

  const columns = columnsFor(width, layout, grid);
  const { thumb, gap } = CARD[layout];
  const cardHeight =
    grid === "list" ? LIST_ROW : thumb + THUMB_INSET + CARD_INFO;
  const rowGap = grid === "list" ? LIST_GAP : gap;
  const rowHeight = cardHeight + rowGap;

  const rows = useMemo(() => {
    const grouped: PlaySearchProjection[][] = [];
    for (let index = 0; index < plays.length; index += columns) {
      grouped.push(plays.slice(index, index + columns));
    }
    return grouped;
  }, [columns, plays]);

  // Where the document scrolls, the rows are virtual against the window.
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    if (!windowed) return;
    const node = rowsRef.current;
    if (!node) return;
    const measure = () =>
      setMargin(
        Math.round(node.getBoundingClientRect().top + globalThis.scrollY),
      );
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [windowed]);
  // TanStack Virtual returns functions the compiler cannot memoize.
  // eslint-disable-next-line react-hooks/incompatible-library -- virtualizer API
  const boxed = useVirtualizer({
    count: rows.length,
    enabled: !windowed,
    getScrollElement: () => scrollerRef.current,
    estimateSize: () => rowHeight,
    overscan: 3,
  });
  const paged = useWindowVirtualizer({
    count: rows.length,
    enabled: windowed,
    estimateSize: () => rowHeight,
    overscan: 3,
    scrollMargin: margin,
  });
  const virtualizer = windowed ? paged : boxed;
  const offset = windowed ? margin : 0;
  useEffect(() => {
    virtualizer.measure();
  }, [rowHeight, virtualizer]);

  const [deleting, setDeleting] = useState<PlaySearchProjection>();
  const [renaming, setRenaming] = useState<PlaySearchProjection>();
  const [moving, setMoving] = useState<{
    readonly play: PlaySearchProjection;
    readonly mode: "copy" | "move";
  }>();
  const [previewId, setPreviewId] = useState<string>();
  const previewAt = plays.findIndex(({ playId }) => playId === previewId);
  const preview = previewAt < 0 ? undefined : plays[previewAt];

  const reorder = edits?.reorder;
  const offersFor = (play: PlaySearchProjection, at: number): PlayOffers => ({
    current: play.playId === currentPlayId,
    picked: picked?.has(play.playId) ?? false,
    canRename: edits !== undefined,
    canTransfer: (edits?.destinations(play).length ?? 0) > 0,
    ...(reorder
      ? { step: { first: at === 0, last: at === plays.length - 1 } }
      : {}),
  });
  const step = (play: PlaySearchProjection, by: -1 | 1) => {
    const at = plays.findIndex(({ playId }) => playId === play.playId);
    const target = plays[at + by];
    if (at < 0 || !target) return;
    reorder?.onPlace(play.playId, target.playId, by < 0 ? "before" : "after");
  };
  const act = (play: PlaySearchProjection, action: PlayAction) => {
    if (action === "open") onOpen(play.playId);
    else if (action === "preview") setPreviewId(play.playId);
    else if (action === "pick") onPick?.(play.playId);
    else if (action === "delete") setDeleting(play);
    else if (action === "rename") {
      askToType("play-name");
      setRenaming(play);
    } else if (action === "copy" || action === "move") {
      setMoving({ play, mode: action });
    } else step(play, action === "earlier" ? -1 : 1);
  };

  return (
    <div
      className="pb-scroll"
      data-columns={columns}
      data-grid={grid}
      data-count={plays.length}
      data-picking={picking ? "true" : undefined}
      data-windowed={windowed ? "true" : undefined}
      ref={scrollerRef}
      style={
        {
          "--pb-thumb": `${thumb}px`,
          "--pb-card": `${cardHeight}px`,
          "--pb-gap": `${rowGap}px`,
        } as CSSProperties
      }
    >
      <div
        className="pb-rows"
        ref={rowsRef}
        style={{ height: virtualizer.getTotalSize(), position: "relative" }}
      >
        {virtualizer.getVirtualItems().map((row) => (
          <div
            className="pb-row"
            data-index={row.index}
            key={row.key}
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              transform: `translateY(${row.start - offset}px)`,
            }}
          >
            {(rows[row.index] ?? []).map((play, column) => (
              <PlayCard
                book={bookName?.(play.playbookId)}
                draggable={reorder !== undefined}
                formation={
                  playFacets(play, formationsById).formation?.name ??
                  play.defenseCallName
                }
                key={play.playId}
                offers={offersFor(play, row.index * columns + column)}
                onAct={(action) => act(play, action)}
                onDropOn={(from, place) =>
                  reorder?.onPlace(from, play.playId, place)
                }
                onOpen={() => onOpen(play.playId)}
                onPick={() => onPick?.(play.playId)}
                picking={picking}
                play={play}
                urlFor={thumbnails.urlFor}
              />
            ))}
          </div>
        ))}
      </div>
      {plays.length === 0 ? empty : null}
      {deleting ? (
        <ConfirmDelete
          detail={deletePrompt([deleting.playId])}
          onCancel={() => setDeleting(undefined)}
          onDelete={() => {
            setDeleting(undefined);
            setPreviewId(undefined);
            onDelete(deleting.playId);
          }}
          title={`Delete "${deleting.name}"?`}
        />
      ) : null}
      {renaming && edits ? (
        <PageDialog
          onClose={() => setRenaming(undefined)}
          title={`Rename “${renaming.name}”`}
        >
          <PlaybookNameForm
            className="pb-name-form"
            field="play-name"
            initial={renaming.name}
            label="Play name"
            onCancel={() => setRenaming(undefined)}
            onSave={async (name) => {
              await edits.onRename(renaming.playId, name);
              setRenaming(undefined);
            }}
            placeholder="Name this play…"
            taken={[]}
          />
        </PageDialog>
      ) : null}
      {moving && edits ? (
        <TransferDialog
          books={edits.destinations(moving.play)}
          mode={moving.mode}
          onCancel={() => setMoving(undefined)}
          onPick={(playbookId) => {
            setMoving(undefined);
            edits.onTransfer(moving.play.playId, playbookId, moving.mode);
          }}
          play={moving.play}
        />
      ) : null}
      {preview && edits ? (
        <PlayCardDialog
          current={preview.playId === currentPlayId}
          library={library}
          more={
            <PlayMenu
              buttonClass="pb-button"
              buttonText="More…"
              offers={offersFor(preview, previewAt)}
              onAct={(action) => act(preview, action)}
              play={preview}
            />
          }
          onClose={() => setPreviewId(undefined)}
          onOpen={() => {
            setPreviewId(undefined);
            onOpen(preview.playId);
          }}
          onRename={
            preview.playId === currentPlayId
              ? (name) => edits.onRename(preview.playId, name)
              : undefined
          }
          onStep={(by) => {
            const next = plays[previewAt + by];
            if (next) setPreviewId(next.playId);
          }}
          place={{ index: previewAt + 1, total: plays.length }}
          play={preview}
          presentation={edits.presentation}
          set={playFacets(preview, formationsById).formation?.name}
        />
      ) : null}
    </div>
  );
}
