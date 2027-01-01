import type { PlayGroup } from "@chalk/domain";
import type { PlaybookSummary, PlaySearchProjection } from "@chalk/local-db";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  Autocomplete,
  Button,
  Dialog,
  DialogTrigger,
  Input,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  SearchField,
  Text,
} from "react-aria-components";

import type { PlayListFilter } from "../app/editor-runtime";
import { agoShort, agoStamp } from "../components/ago-stamp";
import { askToType } from "../components/ask-to-type";
import { UnitLetter } from "../components/chalk-toolbar-icons";
import { PlaybookNameForm } from "../library/playbooks-shelf";
import { usePlaySearch } from "../library/use-play-search";
import { AddToDialog } from "./add-to-dialog";
import type { ChromePlay, RailParts, SidebarParts } from "./chrome";
import { ChromeIcon } from "./chrome-icons";
import { SegmentedControl } from "./kit/controls";
import { Icon } from "./kit/icons";
import { MenuIcon, type MenuIconName } from "./menus/menu-icons";
import { KeepKeys, MenuHead, MenuRow, MenuRule } from "./menus/menu-parts";
import { allTabsClosedAtom, openBeside, openTabsAtom } from "./open-tabs";
import { playCount } from "./playbooks/library-counts";
import { ConfirmDelete } from "./playbooks/play-grid";
import { SwipeRow } from "./swipe-row";

/** Chalk's mark, at the head of the sidebar and of the iPhone's Plays. */
function ChalkMark() {
  return (
    <span aria-hidden="true" className="next-sidebar-mark">
      <svg viewBox="0 0 10 10">
        <polygon points="2,1 9,5 2,9" />
      </svg>
    </span>
  );
}

/**
 * A Playbook's two letters: the first of its first two words, or the first
 * two of a name of one word.
 */
function badgeLetters(name: string): string {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const [first = "", second] = words;
  return (
    second
      ? `${[...first][0]}${[...second][0]}`
      : [...first].slice(0, 2).join("")
  ).toUpperCase();
}

/** Eight hues a Coach can tell apart at a badge's size. */
const BADGE_HUES = [25, 70, 110, 150, 195, 245, 290, 335] as const;

/**
 * A hue for each Playbook. It starts from the id, so a renamed book keeps
 * it. Two books that start on one hue do not share it: the second moves
 * three places round, far enough to look like another colour. Past eight
 * books the hues come round again.
 */
function badgeHues(
  playbooks: readonly PlaybookSummary[],
): ReadonlyMap<string, number> {
  const taken = new Set<number>();
  const hues = new Map<string, number>();
  const ids = playbooks.map(({ id }) => id).sort();
  for (const id of ids) {
    let slot = 0;
    for (const letter of id) {
      slot = (slot * 31 + (letter.codePointAt(0) ?? 0)) >>> 0;
    }
    slot %= BADGE_HUES.length;
    if (taken.size === BADGE_HUES.length) taken.clear();
    while (taken.has(slot)) slot = (slot + 3) % BADGE_HUES.length;
    taken.add(slot);
    hues.set(id, BADGE_HUES[slot] ?? 0);
  }
  return hues;
}

/**
 * The square that marks a Playbook wherever the sidebar names one. In a row
 * it stands for the name, so a pointer held on it says the name.
 */
function PlaybookBadge({ hue, name }: { hue: number; name: string }) {
  return (
    <span
      aria-hidden="true"
      className="next-badge"
      style={{ "--badge-hue": hue } as CSSProperties}
      title={name}
    >
      {badgeLetters(name)}
    </span>
  );
}

/** The minute the sidebar's times are told from. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * A Play's name on one line. A Variation's own name comes last, where a long
 * name would be cut, so the cut falls before it.
 */
function PlayName({ name }: { name: string }) {
  const at = name.lastIndexOf(" — ");
  if (at <= 0) return <span className="next-play-name-head">{name}</span>;
  return (
    <>
      <span className="next-play-name-head">{name.slice(0, at + 1)}</span>
      <span className="next-play-name-tail">{name.slice(at + 1)}</span>
    </>
  );
}

/** A Play group as the list shows it (ADR 0098). */
interface ShownGroup {
  readonly id: string;
  readonly name: string;
  readonly playbookId: string;
  /** How many of its Plays the list holds, the ones folded away included. */
  readonly count: number;
  readonly closed: boolean;
}

/** One row of the list: a Play, or the heading over a group's Plays or over "Archived". */
type ListRow =
  | {
      readonly kind: "play";
      readonly play: PlaySearchProjection;
      /** Where the Play comes among every Play the list holds. */
      readonly position: number;
      readonly group?: ShownGroup;
      /** The last of its group's rows, where the rail ends. */
      readonly last?: boolean;
    }
  | { readonly kind: "group"; readonly group: ShownGroup }
  | { readonly kind: "archive"; readonly count: number };

/** Whether the Coach has put a Play away (ADR 0117). */
const isArchived = (
  { playId, playbookId }: PlaySearchProjection,
  playbooks: ReadonlyMap<string, PlaybookSummary>,
): boolean =>
  playbooks.get(playbookId)?.archivedPlayIds?.includes(playId) ?? false;

/**
 * The list's rows (ADR 0098). Every group stays at the top of the list,
 * ordered by its newest Play first, with its heading over its Plays. Every
 * ungrouped Play follows below the groups, newest edit first. A folded group
 * keeps its heading, and the open Play's row if the open Play is in it. The
 * Plays the Coach put away come last, under "Archived", which folds the same
 * way (ADR 0117).
 */
function listRows(
  plays: readonly PlaySearchProjection[],
  playbooks: ReadonlyMap<string, PlaybookSummary>,
  closed: readonly string[],
  archivedOpen: boolean,
  currentId: string | undefined,
): readonly ListRow[] {
  const groupOf = new Map<string, PlayGroup>();
  for (const { playGroups } of playbooks.values()) {
    for (const group of playGroups ?? []) {
      for (const playId of group.playIds) groupOf.set(playId, group);
    }
  }
  // A Play moved to another book has left its group, whatever the group says.
  const groupFor = ({ playId, playbookId }: PlaySearchProjection) => {
    const group = groupOf.get(playId);
    return group && playbooks.get(playbookId)?.playGroups?.includes(group)
      ? group
      : undefined;
  };
  const groups: PlayGroup[] = [];
  const members = new Map<string, PlaySearchProjection[]>();
  const ungrouped: PlaySearchProjection[] = [];
  const archived: PlaySearchProjection[] = [];
  for (const play of plays) {
    if (isArchived(play, playbooks)) {
      archived.push(play);
      continue;
    }
    const group = groupFor(play);
    if (!group) {
      ungrouped.push(play);
      continue;
    }
    const list = members.get(group.id);
    if (list) list.push(play);
    else {
      groups.push(group);
      members.set(group.id, [play]);
    }
  }
  const rows: ListRow[] = [];
  let position = 0;
  for (const group of groups) {
    const inGroup = members.get(group.id) ?? [];
    const first = inGroup[0];
    if (!first) continue;
    const shown: ShownGroup = {
      id: group.id,
      name: group.name,
      playbookId: first.playbookId,
      count: inGroup.length,
      closed: closed.includes(group.id),
    };
    rows.push({ kind: "group", group: shown });
    const from = position;
    position += inGroup.length;
    const drawn = inGroup
      .map((member, index) => ({ member, position: from + index + 1 }))
      .filter(({ member }) => !shown.closed || member.playId === currentId);
    drawn.forEach(({ member, position: at }, index) =>
      rows.push({
        kind: "play",
        play: member,
        position: at,
        group: shown,
        last: index === drawn.length - 1,
      }),
    );
  }
  for (const play of ungrouped) {
    position += 1;
    rows.push({ kind: "play", play, position });
  }
  if (archived.length > 0) {
    rows.push({ kind: "archive", count: archived.length });
  }
  for (const play of archived) {
    position += 1;
    if (archivedOpen || play.playId === currentId) {
      rows.push({ kind: "play", play, position });
    }
  }
  return rows;
}

/**
 * One Play in the list: two lines (ADR 0097) with its Playbook's badge and
 * its name, then its unit, type, Formation and when it was last edited.
 * Under a group's heading it keeps the same badge and indicators beside the
 * rail that ties the group together (ADR 0098).
 */
function PlayRow({
  play,
  playbook,
  hue,
  group,
  last,
  archived,
  current,
  formationName,
  now,
  onOpen,
  onMenu,
}: {
  play: PlaySearchProjection;
  playbook: PlaybookSummary;
  hue: number;
  group: ShownGroup | undefined;
  last: boolean;
  archived: boolean;
  current: boolean;
  formationName: string | undefined;
  now: number;
  onOpen: () => void;
  /** A right click, which opens the row's menu where "⋯" would. */
  onMenu: (() => void) | undefined;
}) {
  // A Play with nothing on it yet is stored with its first edit.
  const stored = play.updatedAtMs > 0;
  const about = [play.playTypeName, formationName].filter(Boolean).join(" · ");
  const time = stored ? (
    <span className="next-play-time">{agoShort(play.updatedAtMs, now)}</span>
  ) : null;
  return (
    <button
      aria-current={current ? "page" : undefined}
      aria-label={[
        play.name,
        playbook.name,
        ...(group ? [`in ${group.name}`] : []),
        ...(archived ? ["archived"] : []),
        ...(stored ? [`edited ${agoStamp(play.updatedAtMs, now)}`] : []),
      ].join(", ")}
      className="next-play-row"
      data-archived={archived ? "true" : undefined}
      data-member={group ? "true" : undefined}
      data-play={play.playId}
      onClick={(event) => {
        onOpen();
        // A click leaves the keys to the field, so space plays the Play that
        // was just opened. A key press leaves the row in hand.
        if (event.detail > 0) event.currentTarget.blur();
      }}
      onContextMenu={
        onMenu &&
        ((event) => {
          event.preventDefault();
          onMenu();
        })
      }
      title={play.name}
      type="button"
    >
      {group ? (
        <span
          aria-hidden="true"
          className="next-group-rail"
          data-last={last ? "true" : undefined}
        />
      ) : null}
      <PlaybookBadge hue={hue} name={playbook.name} />
      <span className="next-play-name">
        <PlayName name={play.name} />
      </span>
      <UnitLetter size={12} unit={play.unit} />
      <span className="next-play-about">
        <span className="next-play-about-words">
          {about || (play.unit === "defense" ? "Defense" : "Offense")}
        </span>
        {play.personnelLabel ? (
          <span className="next-play-personnel">{play.personnelLabel}</span>
        ) : null}
        {time}
      </span>
    </button>
  );
}

/** A Play group's new name, in a panel under the button that asked for it. */
function GroupName({
  anchor,
  open,
  onOpenChange,
  initial,
  taken,
  onSave,
}: {
  anchor: { readonly current: HTMLElement | null };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: string;
  /** The book's other groups, so no two answer to one name. */
  taken: readonly string[];
  onSave: (name: string) => Promise<void>;
}) {
  return (
    <Popover
      className="kit-popover next-filter next-group-name"
      isOpen={open}
      offset={4}
      onOpenChange={onOpenChange}
      placement="bottom end"
      triggerRef={anchor}
    >
      <KeepKeys>
        <Dialog aria-label="Rename group" className="next-filter-body">
          <p className="next-group-note">
            <strong>Rename group</strong>
            Its plays stay in it.
          </p>
          <PlaybookNameForm
            className="next-filter-name"
            field="group-name"
            initial={initial}
            label="Rename group"
            onCancel={() => onOpenChange(false)}
            onSave={async (name) => {
              await onSave(name);
              onOpenChange(false);
            }}
            placeholder="Name the group"
            taken={taken}
          />
        </Dialog>
      </KeepKeys>
    </Popover>
  );
}

/**
 * A row's "⋯": the group or the other Playbook the Play goes in, a copy of it
 * here, and the two ways to put it out of the list (ADR 0117).
 */
function PlayMenu({
  parts,
  play,
  playbook,
  hues,
  group,
  archived,
  open,
  onOpenChange,
  onDelete,
}: {
  parts: SidebarParts;
  play: PlaySearchProjection;
  playbook: PlaybookSummary;
  hues: ReadonlyMap<string, number>;
  group: ShownGroup | undefined;
  archived: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
}) {
  const [adding, setAdding] = useState<"group" | "playbook">();
  const groups = playbook.playGroups ?? [];
  // A search lists a Play out of its group, and it is still in it.
  const inGroup = groups.find(({ playIds }) => playIds.includes(play.playId));
  const books = parts.playbooks.filter(
    ({ archivedAtMs, id }) => archivedAtMs === undefined && id !== playbook.id,
  );
  const put = (to: Parameters<SidebarParts["groups"]["put"]>[1]) =>
    void parts.groups.put(play, to);
  const ask = (kind: "group" | "playbook") => {
    // The keyboard would cover the list a finger came to pick from.
    const some = (kind === "group" ? groups : books).length > 0;
    if (!some || !coarsePointer()?.matches) askToType("add-to");
    setAdding(kind);
  };
  return (
    <>
      <MenuTrigger isOpen={open} onOpenChange={onOpenChange}>
        <Button
          aria-label={`More for ${play.name}`}
          className="kit-tile next-row-more"
        >
          <Icon name="more" />
        </Button>
        <Popover
          className="kit-popover nm-popover"
          offset={4}
          placement="bottom end"
        >
          <KeepKeys>
            <Menu
              aria-label={`More for ${play.name}`}
              className="kit-list nm-menu"
              onAction={(key) => {
                if (key === "group" || key === "playbook") ask(key);
                else if (key === "leave") put(undefined);
                else if (key === "duplicate") {
                  void parts.duplicatePlay(play.playId);
                } else if (key === "archive") {
                  void parts.archive.put(play, !archived);
                } else if (key === "delete") onDelete();
              }}
            >
              <MenuSection aria-label="Add">
                {archived ? null : (
                  <MenuRow icon="tree" id="group" label="Add to group…" />
                )}
                {group ? (
                  <MenuRow icon="minus" id="leave" label="Remove from group" />
                ) : null}
                <MenuRow icon="book" id="playbook" label="Add to playbook…" />
              </MenuSection>
              <MenuRule />
              <MenuSection aria-label="Play">
                <MenuRow icon="copy" id="duplicate" label="Duplicate" />
                <MenuRow
                  icon={archived ? "undo" : "archive"}
                  id="archive"
                  label={archived ? "Restore" : "Archive"}
                />
                <MenuRow
                  icon="trash"
                  id="delete"
                  label="Delete…"
                  tone="danger"
                />
              </MenuSection>
            </Menu>
          </KeepKeys>
        </Popover>
      </MenuTrigger>
      {adding === "group" ? (
        <AddToDialog
          icon="tree"
          kind="group"
          onClose={() => setAdding(undefined)}
          onCreate={(name) => put({ name })}
          onPick={(id) => put({ id })}
          places={groups.map(({ id, name }) => ({
            id,
            name,
            mark: <MenuIcon name="tree" />,
            on: id === inGroup?.id,
          }))}
          taken={groups.map(({ name }) => name)}
        />
      ) : null}
      {adding === "playbook" ? (
        <AddToDialog
          icon="book"
          kind="playbook"
          onClose={() => setAdding(undefined)}
          onCreate={(name) =>
            void parts
              .createPlaybook(name)
              .then((id) => parts.addToPlaybook(play, { id, name }))
          }
          onPick={(id) => {
            const book = books.find((entry) => entry.id === id);
            if (book) void parts.addToPlaybook(play, book);
          }}
          places={books.map(({ id, name, playCount: count }) => ({
            id,
            name,
            mark: <PlaybookBadge hue={hues.get(id) ?? 0} name={name} />,
            count: playCount(count),
          }))}
          taken={parts.playbooks.map(({ name }) => name)}
        />
      ) : null}
    </>
  );
}

/** A heading in the list, which a press folds over the Plays under it. */
function FoldHead({
  name,
  label,
  title = name,
  count,
  closed,
  onPress,
}: {
  name: string;
  label: string;
  title?: string;
  count: number;
  closed: boolean;
  onPress: () => void;
}) {
  return (
    <button
      aria-expanded={!closed}
      aria-label={label}
      className="next-group-head"
      onClick={onPress}
      title={title}
      type="button"
    >
      <svg aria-hidden="true" className="next-group-fold" viewBox="0 0 10 10">
        <path d="M2 3.5 5 6.5 8 3.5" />
      </svg>
      <span className="next-group-title">{name}</span>
      <span aria-hidden="true" className="next-group-count">
        {count}
      </span>
    </button>
  );
}

/**
 * The heading over a group's Plays (ADR 0098): a press folds the group, and
 * "⋯" names it again or ends it.
 */
function GroupHead({
  parts,
  group,
  playbook,
}: {
  parts: SidebarParts;
  group: ShownGroup;
  playbook: PlaybookSummary;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [naming, setNaming] = useState(false);
  const { closed, onClosed } = parts.groups;
  return (
    <>
      <FoldHead
        closed={group.closed}
        count={group.count}
        label={`${group.name}, group of ${playCount(group.count)}`}
        name={group.name}
        onPress={() =>
          onClosed(
            group.closed
              ? closed.filter((id) => id !== group.id)
              : [...closed, group.id],
          )
        }
        title={`${group.name} — ${playbook.name}`}
      />
      <MenuTrigger>
        <Button
          aria-label={`More for the group ${group.name}`}
          className="kit-tile next-row-more"
          ref={button}
        >
          <Icon name="more" />
        </Button>
        <Popover
          className="kit-popover nm-popover"
          offset={4}
          placement="bottom end"
        >
          <KeepKeys>
            <Menu
              aria-label={`More for the group ${group.name}`}
              className="kit-list nm-menu"
              onAction={(key) => {
                if (key === "rename") {
                  askToType("group-name");
                  setNaming(true);
                } else void parts.groups.remove(group.playbookId, group.id);
              }}
            >
              <MenuSection>
                <MenuHead>{group.name}</MenuHead>
                <MenuRow id="rename" label="Rename group…" />
                <MenuRow id="ungroup" label="Ungroup plays" />
              </MenuSection>
            </Menu>
          </KeepKeys>
        </Popover>
      </MenuTrigger>
      <GroupName
        anchor={button}
        initial={group.name}
        onOpenChange={setNaming}
        onSave={(name) => parts.groups.rename(group.playbookId, group.id, name)}
        open={naming}
        taken={(playbook.playGroups ?? [])
          .filter(({ id }) => id !== group.id)
          .map(({ name }) => name)}
      />
    </>
  );
}

/**
 * Each kind of row is one height, so a book of 2,000 Plays scrolls without
 * measuring (ADR 0037). A row under a finger is taller. A group's heading
 * has one line; every Play row, grouped or not, has two (ADR 0097, 0098).
 */
const ROW_HEIGHT = {
  pointer: { play: 48, group: 32 },
  touch: { play: 56, group: 44 },
} as const;

const coarsePointer = () => globalThis.matchMedia?.("(pointer: coarse)");

/** Whether a finger works this screen, as `tokens.css` asks it. */
function useTouch(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = coarsePointer();
      query?.addEventListener("change", listener);
      return () => query?.removeEventListener("change", listener);
    },
    () => coarsePointer()?.matches ?? false,
    () => false,
  );
}

/** The rows in view, and the arrow keys that walk them. */
function PlayList({
  parts,
  plays,
  playbooks,
  hues,
  grouped,
  currentId,
  onOpen,
}: {
  parts: SidebarParts;
  plays: readonly PlaySearchProjection[];
  playbooks: ReadonlyMap<string, PlaybookSummary>;
  hues: ReadonlyMap<string, number>;
  /** A search lists what it found in one run, out of the groups. */
  grouped: boolean;
  currentId: string | undefined;
  onOpen: (playId: string) => void;
}) {
  const now = useNow();
  const heights = ROW_HEIGHT[useTouch() ? "touch" : "pointer"];
  const scroller = useRef<HTMLDivElement>(null);
  const [menuFor, setMenuFor] = useState<string>();
  const [deleting, setDeleting] = useState<PlaySearchProjection>();
  const { closed } = parts.groups;
  const archivedOpen = parts.archive.open;
  const rows = useMemo(
    () =>
      grouped
        ? listRows(plays, playbooks, closed, archivedOpen, currentId)
        : plays.map((play, index): ListRow => ({
            kind: "play",
            play,
            position: index + 1,
          })),
    [archivedOpen, closed, currentId, grouped, playbooks, plays],
  );
  // TanStack Virtual returns functions the compiler cannot memoize.
  // eslint-disable-next-line react-hooks/incompatible-library -- virtualizer API
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: (index) =>
      rows[index]?.kind === "play" ? heights.play : heights.group,
    getItemKey: (index) => {
      const row = rows[index];
      if (!row) return index;
      if (row.kind === "archive") return "archive";
      return row.kind === "play" ? row.play.playId : `group:${row.group.id}`;
    },
    overscan: 4,
  });
  // A mouse plugged into an iPad changes the height of every row, and a
  // Play that joins a group changes its own.
  useEffect(() => virtualizer.measure(), [heights, rows, virtualizer]);
  // The open Play's row comes into view as the Play opens, whichever way it
  // was opened. An edit that moves the row leaves the list where it is.
  const showRow = useEffectEvent((playId: string) => {
    const index = rows.findIndex(
      (row) => row.kind === "play" && row.play.playId === playId,
    );
    if (index >= 0) virtualizer.scrollToIndex(index, { align: "auto" });
  });
  useEffect(() => {
    if (currentId) showRow(currentId);
  }, [currentId]);

  const walk = (event: KeyboardEvent<HTMLUListElement>) => {
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || !(event.target instanceof HTMLElement)) return;
    // A row's menu is drawn outside the list, and its keys are its own.
    if (!event.currentTarget.contains(event.target)) return;
    const from = event.target.closest("li");
    // The arrows walk the list here. On the field they nudge what is picked.
    event.preventDefault();
    event.nativeEvent.stopPropagation();
    const next =
      step > 0 ? from?.nextElementSibling : from?.previousElementSibling;
    next?.querySelector("button")?.focus();
  };

  return (
    <div className="next-plays" ref={scroller}>
      <ul
        aria-label="Plays"
        className="next-plays-list"
        onKeyDown={walk}
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index];
          if (!row) return null;
          const place = {
            height: item.size,
            transform: `translateY(${item.start}px)`,
          };
          if (row.kind === "archive") {
            return (
              <li
                className="next-plays-item next-group-item"
                key={item.key}
                style={place}
              >
                <FoldHead
                  closed={!archivedOpen}
                  count={row.count}
                  label={`Archived, ${playCount(row.count)}`}
                  name="Archived"
                  onPress={() => parts.archive.onOpen(!archivedOpen)}
                />
              </li>
            );
          }
          const playbook = playbooks.get(
            row.kind === "play" ? row.play.playbookId : row.group.playbookId,
          );
          if (!playbook) return null;
          if (row.kind === "group") {
            return (
              <li
                className="next-plays-item next-group-item"
                key={item.key}
                style={place}
              >
                <GroupHead
                  group={row.group}
                  parts={parts}
                  playbook={playbook}
                />
              </li>
            );
          }
          const { play } = row;
          // A Play joins a group once it is stored, which its first edit does.
          const stored = play.updatedAtMs > 0;
          const archived = isArchived(play, playbooks);
          const line = (
            <PlayRow
              archived={archived}
              current={play.playId === currentId}
              formationName={
                play.formationId
                  ? parts.formationName(play.formationId)
                  : play.defenseCallName
              }
              group={row.group}
              hue={hues.get(playbook.id) ?? 0}
              last={row.last === true}
              now={now}
              onMenu={stored ? () => setMenuFor(play.playId) : undefined}
              onOpen={() => onOpen(play.playId)}
              play={play}
              playbook={playbook}
            />
          );
          return (
            <li
              aria-posinset={row.position}
              aria-setsize={plays.length}
              className="next-plays-item"
              key={item.key}
              style={place}
            >
              {stored ? (
                <SwipeRow
                  first={{
                    icon: archived ? "undo" : "archive",
                    label: archived ? "Restore" : "Archive",
                    name: `${archived ? "Restore" : "Archive"} ${play.name}`,
                    onPress: () => parts.archive.put(play, !archived),
                  }}
                  second={{
                    icon: "trash",
                    label: "Delete",
                    name: `Delete ${play.name}`,
                    onPress: () => setDeleting(play),
                  }}
                >
                  {line}
                  <PlayMenu
                    archived={archived}
                    group={row.group}
                    hues={hues}
                    onDelete={() => setDeleting(play)}
                    onOpenChange={(open) =>
                      setMenuFor(open ? play.playId : undefined)
                    }
                    open={menuFor === play.playId}
                    parts={parts}
                    play={play}
                    playbook={playbook}
                  />
                </SwipeRow>
              ) : (
                line
              )}
            </li>
          );
        })}
      </ul>
      {deleting ? (
        <KeepKeys>
          <ConfirmDelete
            detail={parts.deletePrompt(deleting.playId)}
            onCancel={() => setDeleting(undefined)}
            onDelete={() => {
              setDeleting(undefined);
              void parts.deletePlay(deleting);
            }}
            title={`Delete "${deleting.name}"?`}
          />
        </KeepKeys>
      ) : null}
    </div>
  );
}

const UNITS = {
  All: undefined,
  Offense: "offense",
  Defense: "defense",
} as const;
type UnitChoice = keyof typeof UNITS;

/** The row that lists every Playbook's Plays again. */
const EVERY_BOOK = "every-playbook";

/**
 * Which Playbook and which unit the list shows. It narrows the list alone:
 * the open Play and its Playbook stay as they are.
 */
function PlayFilter({
  parts,
  playbooks,
  hues,
  filter,
}: {
  parts: SidebarParts;
  playbooks: readonly PlaybookSummary[];
  hues: ReadonlyMap<string, number>;
  filter: PlayListFilter;
}) {
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState(false);
  const needle = query.trim().toLowerCase();
  const found = playbooks.filter(({ name }) =>
    name.toLowerCase().includes(needle),
  );
  const counts = useMemo(() => {
    const tally = new Map<string, number>();
    for (const { playbookId } of parts.plays) {
      tally.set(playbookId, (tally.get(playbookId) ?? 0) + 1);
    }
    return tally;
  }, [parts.plays]);
  const pick = (playbookId: string | undefined) =>
    parts.onFilter({
      ...(playbookId === undefined ? {} : { playbookId }),
      ...(filter.unit === undefined ? {} : { unit: filter.unit }),
    });
  const unit =
    (Object.keys(UNITS) as UnitChoice[]).find(
      (name) => UNITS[name] === filter.unit,
    ) ?? "All";
  return (
    <DialogTrigger
      onOpenChange={() => {
        setQuery("");
        setNaming(false);
      }}
    >
      <Button
        aria-label="Filter plays"
        className="kit-tile next-plays-tool"
        data-lit={
          filter.playbookId !== undefined || filter.unit !== undefined
            ? "true"
            : undefined
        }
      >
        <ChromeIcon name="filter" />
      </Button>
      <Popover
        className="kit-popover next-filter"
        offset={4}
        placement="bottom start"
      >
        <KeepKeys>
          <Dialog aria-label="Filter plays" className="next-filter-body">
            {({ close }) =>
              naming ? (
                <PlaybookNameForm
                  className="next-filter-name"
                  field="playbook-name"
                  label="New playbook"
                  onCancel={() => setNaming(false)}
                  onSave={async (name) => {
                    const made = await parts.createPlaybook(name);
                    parts.onFilter({ playbookId: made });
                    close();
                  }}
                  placeholder="Name the playbook"
                  taken={parts.playbooks.map(({ name }) => name)}
                />
              ) : (
                <>
                  <Autocomplete inputValue={query} onInputChange={setQuery}>
                    <SearchField
                      aria-label="Search playbooks"
                      className="next-search"
                    >
                      <MenuIcon name="search" />
                      <Input
                        className="next-search-input"
                        placeholder="Search playbooks…"
                        spellCheck={false}
                      />
                    </SearchField>
                    <Menu
                      aria-label="Playbooks"
                      className="kit-list next-filter-list"
                      onAction={(key) => {
                        if (key === "new") {
                          askToType("playbook-name");
                          setNaming(true);
                        }
                      }}
                      renderEmptyState={() => (
                        <p className="next-filter-none">
                          No playbook matches "{query.trim()}"
                        </p>
                      )}
                    >
                      {needle ? null : (
                        <MenuSection aria-label="Make a playbook">
                          <MenuRow
                            icon="plus"
                            id="new"
                            label="New playbook"
                            shouldCloseOnSelect={false}
                          />
                        </MenuSection>
                      )}
                      <MenuSection
                        aria-label="Show plays from"
                        disallowEmptySelection
                        onSelectionChange={(keys) => {
                          const [key] = keys === "all" ? [] : keys;
                          if (typeof key !== "string") return;
                          pick(key === EVERY_BOOK ? undefined : key);
                          close();
                        }}
                        selectedKeys={[filter.playbookId ?? EVERY_BOOK]}
                        selectionMode="single"
                      >
                        {needle ? null : (
                          <MenuItem
                            className="nm-row"
                            id={EVERY_BOOK}
                            textValue="All playbooks"
                          >
                            <MenuIcon name="book" />
                            <Text className="nm-label" slot="label">
                              All playbooks
                            </Text>
                            <Icon name="check" />
                          </MenuItem>
                        )}
                        {found.map(({ id, name }) => (
                          <MenuItem
                            className="nm-row"
                            id={id}
                            key={id}
                            textValue={name}
                          >
                            <PlaybookBadge
                              hue={hues.get(id) ?? 0}
                              name={name}
                            />
                            <Text className="nm-label" slot="label">
                              {name}
                            </Text>
                            <span aria-hidden="true" className="nm-keys">
                              {counts.get(id) ?? 0}
                            </span>
                            <Icon name="check" />
                          </MenuItem>
                        ))}
                      </MenuSection>
                    </Menu>
                  </Autocomplete>
                  <div className="next-filter-unit">
                    <SegmentedControl
                      label="Unit"
                      onChange={(next) => {
                        const chosen = UNITS[next as UnitChoice];
                        parts.onFilter({
                          ...(filter.playbookId === undefined
                            ? {}
                            : { playbookId: filter.playbookId }),
                          ...(chosen === undefined ? {} : { unit: chosen }),
                        });
                      }}
                      options={Object.keys(UNITS)}
                      value={unit}
                    />
                  </div>
                </>
              )
            }
          </Dialog>
        </KeepKeys>
      </Popover>
    </DialogTrigger>
  );
}

/** Starts a Play in the Playbook the list shows, or in the open one. */
function NewPlayButton({
  playbook,
  onNew,
}: {
  playbook: PlaybookSummary;
  onNew: (unit: ChromePlay["unit"]) => void;
}) {
  return (
    <MenuTrigger>
      <Button aria-label="New play" className="kit-tile next-plays-tool">
        <ChromeIcon name="compose" />
      </Button>
      <Popover
        className="kit-popover nm-popover"
        offset={4}
        placement="bottom end"
      >
        <KeepKeys>
          <Menu
            aria-label="New play"
            className="kit-list nm-menu"
            onAction={(key) => onNew(key === "defense" ? "defense" : "offense")}
          >
            <MenuSection>
              <MenuHead>New in {playbook.name}</MenuHead>
              <MenuRow id="offense" label="Offensive Play" />
              <MenuRow id="defense" label="Defensive Play" />
            </MenuSection>
          </Menu>
        </KeepKeys>
      </Popover>
    </MenuTrigger>
  );
}

/** One of the sidebar's foot buttons: a mark, and its words for a reader. */
function FootButton({
  icon,
  label,
  title = label,
  onPress,
}: {
  icon: MenuIconName;
  label: string;
  title?: string;
  onPress: (() => void) | undefined;
}) {
  return (
    <button
      aria-label={label}
      className="next-foot-button"
      onClick={onPress}
      title={title}
      type="button"
    >
      <MenuIcon name={icon} />
    </button>
  );
}

/** The Playbooks the list can show, and which of them the filter leaves in. */
function usePlayShelf(parts: SidebarParts) {
  const shelf = useMemo(
    () =>
      parts.playbooks.filter(({ archivedAtMs }) => archivedAtMs === undefined),
    [parts.playbooks],
  );
  const books = useMemo(
    () => new Map(shelf.map((book) => [book.id, book])),
    [shelf],
  );
  // An archived Playbook keeps its hue, so the others keep theirs.
  const hues = useMemo(() => badgeHues(parts.playbooks), [parts.playbooks]);
  // A Playbook deleted or archived since narrows nothing.
  const filter = useMemo((): PlayListFilter => {
    const { playbookId, unit } = parts.filter;
    return {
      ...(playbookId !== undefined && books.has(playbookId)
        ? { playbookId }
        : {}),
      ...(unit === undefined ? {} : { unit }),
    };
  }, [books, parts.filter]);
  const filtered =
    filter.playbookId === undefined ? undefined : books.get(filter.playbookId);
  return { shelf, books, hues, filter, filtered };
}

/**
 * Chalk's mark, what the list shows, and the button that puts it away. The
 * iPhone's list is a screen of its own, so it ends the line another way.
 */
export function SidebarTop({
  parts,
  end,
}: {
  parts: SidebarParts;
  end?: ReactNode;
}) {
  const { shelf, filtered } = usePlayShelf(parts);
  return (
    <div className="next-sidebar-top">
      <ChalkMark />
      <span className="next-sidebar-title">
        {filtered?.name ??
          (shelf.length === 1 ? shelf[0]?.name : "All playbooks")}
      </span>
      {end === undefined ? (
        <Button
          aria-label={parts.drawer ? "Close the sidebar" : "Fold the sidebar"}
          className="kit-tile next-sidebar-fold"
          onPress={parts.fold}
        >
          <ChromeIcon name={parts.drawer ? "close" : "sidebar"} />
        </Button>
      ) : (
        end
      )}
    </div>
  );
}

/**
 * Every Play on this device, the newest edit first, under a search, a filter
 * by Playbook and unit, and "New play". It is the iPhone's first screen too
 * (ADR 0096).
 */
export function SidebarPlays({ parts }: { parts: SidebarParts }) {
  const { current, openPlaybookId, plays } = parts;
  const [tabs, setTabs] = useAtom(openTabsAtom);
  const setAllClosed = useAtomSet(allTabsClosedAtom);
  const allClosed = useAtomValue(allTabsClosedAtom);
  const [query, setQuery] = useState("");
  const { shelf, books, hues, filter, filtered } = usePlayShelf(parts);

  // The open Play reads as it stands in the editor: by the name it has now,
  // and in the list before its first edit stores it.
  const listed = useMemo(() => {
    const stored = plays.find(({ playId }) => playId === current.id);
    const live: PlaySearchProjection = {
      ...(stored ?? {
        playId: current.id,
        playbookId: openPlaybookId,
        tags: [],
        playerRoles: [],
        assignmentText: [],
        notes: "",
        documentHash: "",
        updatedAtMs: 0,
      }),
      name: current.name,
      unit: current.unit,
    };
    const time = ({ playId, updatedAtMs }: PlaySearchProjection) =>
      playId === current.id && !stored ? Infinity : updatedAtMs;
    return [live, ...plays.filter(({ playId }) => playId !== current.id)]
      .filter(
        ({ playbookId, unit }) =>
          books.has(playbookId) &&
          (filter.playbookId === undefined ||
            playbookId === filter.playbookId) &&
          (filter.unit === undefined || unit === filter.unit),
      )
      .sort(
        (left, right) =>
          time(right) - time(left) || left.name.localeCompare(right.name),
      );
  }, [
    books,
    current.id,
    current.name,
    current.unit,
    filter,
    openPlaybookId,
    plays,
  ]);
  const { text, hits, pending } = usePlaySearch(listed, query);
  const shown = text ? hits : listed;

  const open = (playId: string) => {
    // With every tab closed the editor still holds the last Play, so opening
    // that one again has to bring its tab back here.
    if (allClosed) {
      setTabs(openBeside(tabs, playId, undefined));
      setAllClosed(false);
    }
    parts.openPlay(playId);
  };
  const newIn = filtered ?? books.get(openPlaybookId);

  return (
    <>
      <div className="next-plays-tools">
        <SearchField
          aria-label="Search plays"
          className="next-search"
          onChange={setQuery}
          value={query}
        >
          <MenuIcon name="search" />
          <Input
            className="next-search-input"
            placeholder="Search"
            spellCheck={false}
          />
        </SearchField>
        <PlayFilter
          filter={filter}
          hues={hues}
          parts={parts}
          playbooks={shelf}
        />
        {newIn ? (
          <NewPlayButton
            onNew={(unit) => {
              setAllClosed(false);
              parts.newPlay(unit, newIn.id);
            }}
            playbook={newIn}
          />
        ) : null}
      </div>
      {shown.length > 0 ? (
        <PlayList
          currentId={allClosed ? undefined : current.id}
          grouped={!text}
          hues={hues}
          onOpen={open}
          parts={parts}
          playbooks={books}
          plays={shown}
        />
      ) : (
        <p className="next-plays-none" role="status">
          {pending || shelf.length === 0
            ? null
            : text
              ? `No play matches "${text}"`
              : filter.unit === undefined
                ? "No plays in this playbook yet."
                : `No ${filter.unit === "defense" ? "defensive" : "offensive"} plays here yet.`}
        </p>
      )}
    </>
  );
}

/** How narrow and how wide the Coach can drag the sidebar. */
const SIDEBAR_WIDTH = { min: 220, max: 480, step: 16 } as const;

const withinSidebar = (width: number) =>
  Math.round(Math.min(SIDEBAR_WIDTH.max, Math.max(SIDEBAR_WIDTH.min, width)));

/**
 * The sidebar's right edge (ADR 0097). A drag sets the width, the arrow
 * keys move it a step, and a double click or Home goes back to the width
 * it came with. The device keeps the width.
 */
function SidebarEdge({
  nav,
  parts,
  onDrag,
}: {
  nav: { readonly current: HTMLElement | null };
  parts: SidebarParts;
  onDrag: (width: number | undefined) => void;
}) {
  const from = useRef<{ x: number; width: number; now: number }>(undefined);
  const shown = () => nav.current?.getBoundingClientRect().width ?? 0;
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = from.current;
    if (!start) return;
    start.now = withinSidebar(start.width + event.clientX - start.x);
    onDrag(start.now);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    const start = from.current;
    if (!start) return;
    from.current = undefined;
    event.currentTarget.releasePointerCapture(event.pointerId);
    if (start.now !== start.width) parts.onWidth(start.now);
    onDrag(undefined);
  };
  return (
    <div
      aria-label="Sidebar width"
      aria-orientation="vertical"
      aria-valuemax={SIDEBAR_WIDTH.max}
      aria-valuemin={SIDEBAR_WIDTH.min}
      aria-valuenow={parts.width}
      className="next-sidebar-edge"
      onDoubleClick={() => parts.onWidth(undefined)}
      onKeyDown={(event) => {
        const step =
          event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (step === 0 && event.key !== "Home") return;
        // The arrows size the sidebar here. On the field they nudge.
        event.preventDefault();
        event.nativeEvent.stopPropagation();
        parts.onWidth(
          step === 0
            ? undefined
            : withinSidebar(shown() + step * SIDEBAR_WIDTH.step),
        );
      }}
      onPointerCancel={end}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        const width = Math.round(shown());
        from.current = { x: event.clientX, width, now: width };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={end}
      role="separator"
      tabIndex={0}
      title="Drag to resize. Double click to reset."
    />
  );
}

/**
 * The left sidebar (ADR 0094): every Play on this device, the way T3 Code
 * lists its threads, with Settings, Shortcuts and Demo under it.
 */
export function NextSidebar({ parts }: { parts: SidebarParts }) {
  const nav = useRef<HTMLElement>(null);
  // The width under the pointer while the edge is dragged.
  const [dragged, setDragged] = useState<number>();
  const width = dragged ?? parts.width;
  return (
    <nav
      aria-label="Sidebar"
      className="next-sidebar"
      data-drawer={parts.drawer ? "true" : undefined}
      ref={nav}
      style={
        parts.drawer || width === undefined
          ? undefined
          : ({ "--next-sidebar-width": `${width}px` } as CSSProperties)
      }
    >
      {parts.drawer ? null : (
        <SidebarEdge nav={nav} onDrag={setDragged} parts={parts} />
      )}
      <SidebarTop parts={parts} />
      <SidebarPlays parts={parts} />
      <div className="next-sidebar-foot">
        <FootButton
          icon="gear"
          label="Settings"
          onPress={() => parts.settings()}
          title="Settings — field, playbook, appearance, account"
        />
        <FootButton
          icon="keyboard"
          label="Shortcuts"
          onPress={parts.actions.shortcuts}
          title="Shortcuts — ?"
        />
        <FootButton icon="play" label="Demo" onPress={parts.actions.demo} />
      </div>
    </nav>
  );
}

/**
 * The tool rail. While the sidebar is put away the rail's first tile brings
 * it back: as a drawer upright on an iPad (board 68), and beside the field
 * elsewhere (ADR 0094).
 */
export function NextRail({ parts }: { parts: RailParts }) {
  return (
    <nav aria-label="Drawing tools" className="tool-rail next-rail">
      {parts.openSidebar ? (
        <>
          <Button
            aria-label="Show the sidebar"
            className="kit-tile next-rail-sidebar"
            onPress={parts.openSidebar}
          >
            <ChromeIcon name="sidebar" />
          </Button>
          <span aria-hidden="true" className="rail-divider" />
        </>
      ) : null}
      {parts.tools}
    </nav>
  );
}
