/**
 * The Playbooks page's cards (#280, W-000019) on a virtual grid: only the
 * rows in view, and a few either side, are in the page, so a book of 500
 * Plays scrolls as one of nine does. Each card carries its own menu, and
 * deleting a Play from it asks first. A card's ring, its menu's "Select"
 * or a ⌘-click picks it for a move (W-000021, boards 60 and 62).
 */
import type { Formation } from "@chalk/domain";
import type { PlaySearchProjection } from "@chalk/local-db";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Button,
  Dialog,
  Heading,
  Menu,
  MenuItem,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover,
  ToggleButton,
  type PressEvent,
} from "react-aria-components";

import type { ChalkLibrary } from "../../app/editor-runtime";
import { agoStamp } from "../../components/ago-stamp";
import { playFacets } from "../../library/play-filters";
import {
  createThumbnailScheduler,
  type ThumbnailRequest,
} from "../../library/thumbnail-scheduler";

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
  const [src, setSrc] = useState<string>();
  // The library is read again on every visit; the same revision keeps its picture.
  const { playId, documentHash, fieldProfileRevision } = play;
  useEffect(() => {
    const abort = new AbortController();
    void urlFor(
      {
        playId,
        documentHash,
        ...(fieldProfileRevision === undefined ? {} : { fieldProfileRevision }),
      },
      abort.signal,
    ).then((url) => {
      if (!abort.signal.aborted && url) setSrc(url);
    });
    return () => abort.abort();
  }, [documentHash, fieldProfileRevision, playId, urlFor]);
  return (
    <span className="pb-card-thumb">
      {src ? <img alt="" src={src} /> : null}
    </span>
  );
}

function MoreIcon() {
  return (
    <svg aria-hidden="true" className="kit-icon" viewBox="0 0 16 16">
      <circle cx="3.5" cy="8" r="1.1" />
      <circle cx="8" cy="8" r="1.1" />
      <circle cx="12.5" cy="8" r="1.1" />
    </svg>
  );
}

/** A press with ⌘, Ctrl or Shift held picks a card instead of opening it. */
const picksOnPress = (event: PressEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey;

function PlayCard({
  play,
  current,
  formation,
  book,
  canDelete,
  picking,
  picked,
  onOpen,
  onDelete,
  onPick,
  urlFor,
}: {
  readonly play: PlaySearchProjection;
  readonly current: boolean;
  readonly formation?: string;
  /** The Playbook it is kept in, which the list shows. */
  readonly book?: string;
  readonly canDelete: boolean;
  /** Whether a press picks the card rather than opening it. */
  readonly picking: boolean;
  readonly picked: boolean;
  readonly onOpen: () => void;
  readonly onDelete: () => void;
  readonly onPick: () => void;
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
      data-current={current ? "true" : undefined}
      data-picked={picked ? "true" : undefined}
      data-play-id={play.playId}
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
        isSelected={picked}
        onChange={onPick}
      >
        <svg aria-hidden="true" className="kit-icon" viewBox="0 0 16 16">
          <path d="M3.5 8.5l3 3 6-6.5" />
        </svg>
      </ToggleButton>
      <MenuTrigger>
        <Button
          aria-label={`Actions for ${play.name}`}
          className="pb-card-more"
        >
          <MoreIcon />
        </Button>
        <Popover className="pb-popover" offset={4} placement="bottom end">
          <Menu
            aria-label={play.name}
            className="pb-menu"
            onAction={(key) => {
              if (key === "open") onOpen();
              if (key === "pick") onPick();
              if (key === "delete") onDelete();
            }}
          >
            <MenuItem className="pb-menu-row" id="open">
              {current ? "Back to the editor" : "Open in editor"}
            </MenuItem>
            <MenuItem className="pb-menu-row" id="pick">
              {picked ? "Deselect" : "Select"}
            </MenuItem>
            {canDelete ? (
              <MenuItem className="pb-menu-row" data-danger id="delete">
                Delete…
              </MenuItem>
            ) : null}
          </Menu>
        </Popover>
      </MenuTrigger>
    </div>
  );
}

/** Deleting asks once, because nothing brings a deleted Play back. */
function ConfirmDelete({
  play,
  detail,
  onCancel,
  onDelete,
}: {
  readonly play: PlaySearchProjection;
  readonly detail: string;
  readonly onCancel: () => void;
  readonly onDelete: () => void;
}) {
  return (
    <ModalOverlay
      className="pb-scrim pb-scrim-center"
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <Modal className="pb-confirm">
        <Dialog className="pb-confirm-body" role="alertdialog">
          <Heading className="pb-confirm-title" slot="title">
            Delete "{play.name}"?
          </Heading>
          <p className="pb-confirm-text">{detail}</p>
          <div className="pb-confirm-actions">
            <Button className="pb-button" onPress={onCancel}>
              Cancel
            </Button>
            <Button className="pb-button" data-kind="danger" onPress={onDelete}>
              Delete play
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

export function PlayGrid({
  plays,
  layout,
  grid,
  library,
  formationsById,
  currentPlayId,
  deletable,
  deletePrompt,
  onOpen,
  onDelete,
  empty,
  picking = false,
  picked,
  onPick,
  bookName,
}: {
  readonly plays: readonly PlaySearchProjection[];
  readonly layout: PageLayout;
  readonly grid: GridLayout;
  readonly library: ChalkLibrary;
  readonly formationsById: ReadonlyMap<string, Formation>;
  readonly currentPlayId: string;
  readonly deletable: (play: PlaySearchProjection) => boolean;
  readonly deletePrompt: (playId: string) => string;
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
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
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

  // TanStack Virtual returns functions the compiler cannot memoize.
  // eslint-disable-next-line react-hooks/incompatible-library -- virtualizer API
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollerRef.current,
    estimateSize: () => rowHeight,
    overscan: 3,
  });
  useEffect(() => {
    virtualizer.measure();
  }, [rowHeight, virtualizer]);

  const [deleting, setDeleting] = useState<PlaySearchProjection>();

  return (
    <div
      className="pb-scroll"
      data-columns={columns}
      data-grid={grid}
      data-count={plays.length}
      data-picking={picking ? "true" : undefined}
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
        style={{ height: virtualizer.getTotalSize(), position: "relative" }}
      >
        {virtualizer.getVirtualItems().map((row) => (
          <div
            className="pb-row"
            data-index={row.index}
            key={row.key}
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              transform: `translateY(${row.start}px)`,
            }}
          >
            {(rows[row.index] ?? []).map((play) => (
              <PlayCard
                book={bookName?.(play.playbookId)}
                canDelete={deletable(play)}
                current={play.playId === currentPlayId}
                formation={playFacets(play, formationsById).formation?.name}
                key={play.playId}
                onDelete={() => setDeleting(play)}
                onOpen={() => onOpen(play.playId)}
                onPick={() => onPick?.(play.playId)}
                picked={picked?.has(play.playId) ?? false}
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
          detail={deletePrompt(deleting.playId)}
          onCancel={() => setDeleting(undefined)}
          onDelete={() => {
            setDeleting(undefined);
            onDelete(deleting.playId);
          }}
          play={deleting}
        />
      ) : null}
    </div>
  );
}
