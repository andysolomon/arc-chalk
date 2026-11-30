import { localSaveMessage } from "@chalk/editor";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { Atom } from "effect/reactivity";

import {
  cloudPhase,
  type CloudPhase,
  type HeardSync,
} from "../state/cloud-atoms";
import type { Connectivity } from "../app/app-lifecycle";
import type { ChalkRuntime } from "../app/editor-runtime";
import { askToType, useFocusWhenAsked } from "../components/ask-to-type";
import { ShareLinkForm } from "../components/play-share-panel";
import { editFailed, type EditorAtoms } from "../state/editor-atoms";
import type { ChromePage, ChromePlay, TabBarParts } from "./chrome";
import { ChromeIcon } from "./chrome-icons";
import { TabBar, TabBarSeparator, TabLabel } from "./kit/controls";
import { Icon } from "./kit/icons";
import "./conflict-inbox.css";
import {
  allTabsClosedAtom,
  openBeside,
  openTabsAtom,
  shownTabs,
} from "./open-tabs";

/** What the tab bar's right end says about the open Play (#280, story 3). */
export type TabBarStatus =
  "saving" | "saved" | "save-failed" | "offline" | "sync-failed" | "synced";

/**
 * A save on this device comes first: until the Play is stored here the
 * cloud has nothing to say. Once it is, the cloud's news, if any, takes
 * over. Saved means stored on this device; Synced means it reached the
 * cloud.
 */
function tabBarStatus(
  save: "saving" | "saved" | "error",
  cloud: CloudPhase | undefined,
): TabBarStatus {
  if (save === "error") return "save-failed";
  if (save === "saving") return "saving";
  return cloud ?? "saved";
}

const WORDS: Record<TabBarStatus, string> = {
  saving: "Saving…",
  saved: "Saved",
  "save-failed": "save failed",
  offline: "Offline",
  "sync-failed": "Sync failed",
  synced: "Synced",
};

/** The kit's 16 px marks (its `ICONS`); "Saving…" has words alone. */
const CLOUD =
  "M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z";
const WARNING = "M8 2.5l6 10.5H2L8 2.5zM8 6.5v3M8 11.3h.01";
const MARKS: Partial<Record<TabBarStatus, string>> = {
  saved: "M3.5 8.5l3 3 6-6.5",
  synced: `${CLOUD}M6.2 9.1l1.4 1.4 2.4-2.6`,
  offline: `${CLOUD}M2.5 2.5l11 11`,
  "save-failed": WARNING,
  "sync-failed": WARNING,
};

function SaveState({
  atoms,
  sync,
  connectivity,
}: {
  atoms: EditorAtoms;
  sync: Atom.Atom<HeardSync | undefined>;
  connectivity: Atom.Atom<Connectivity>;
}) {
  const save = useAtomValue(atoms.savePhase);
  const local = useAtomValue(atoms.localSave);
  const edit = useAtomValue(atoms.applyEdit);
  const resetEdit = useAtomSet(atoms.applyEdit);
  const heard = useAtomValue(sync);
  const online = useAtomValue(connectivity);

  // A failed edit stands until a later save is stored; then it is history,
  // and the next save that has not landed reads "Saving…", not a failure.
  const failedEditStored = local?.phase === "saved" && editFailed(edit);
  useEffect(() => {
    if (failedEditStored) resetEdit(Atom.Reset);
  }, [failedEditStored, resetEdit]);

  if (!save || !local) return null;
  const status = tabBarStatus(
    save,
    cloudPhase(
      heard,
      online,
      local.phase === "saved" ? local.savedAtMs : undefined,
    ),
  );
  const mark = MARKS[status];
  return (
    <span
      aria-label={WORDS[status]}
      className="kit-save"
      data-status={status}
      role="status"
    >
      {mark ? (
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d={mark} />
        </svg>
      ) : null}
      <span className="kit-save-words">{WORDS[status]}</span>
    </span>
  );
}

/**
 * The way into the Conflict Inbox while a Play differs between two devices
 * (board 49): the amber cloud and the words the Account page uses. Under
 * 1024 px the cloud stands alone and the words name it.
 */
function ConflictEntry({
  sync,
  onOpen,
}: {
  sync: Atom.Atom<HeardSync | undefined>;
  onOpen: () => void;
}) {
  const count = useAtomValue(sync)?.snapshot.conflictCount ?? 0;
  if (count === 0) return null;
  const words = `Conflict Inbox (${count})`;
  return (
    <Button aria-label={words} className="kit-conflicts" onPress={onOpen}>
      <Icon name="cloud" />
      <span className="kit-conflicts-words">{words}</span>
    </Button>
  );
}

/**
 * A write this device refused waits for the Coach: "Retry" stores it again,
 * where today's status bar offers the same retry.
 */
function RetrySave({
  atoms,
  runtime,
}: {
  atoms: EditorAtoms;
  runtime: ChalkRuntime;
}) {
  const local = useAtomValue(atoms.localSave);
  if (local?.phase !== "error") return null;
  return (
    <Button
      aria-label={localSaveMessage(local)}
      className="next-zoom"
      onPress={() => {
        void runtime.editorStore.retryLocalSave().catch(() => undefined);
      }}
    >
      Retry
    </Button>
  );
}

/** The open Play's name, typed into its tab after a double click. */
function TabNameInput({ rename }: { rename: TabBarParts["rename"] }) {
  const focus = useFocusWhenAsked("play-name", { id: "tab", select: true });
  return (
    <input
      ref={focus}
      aria-label="Play name"
      className="next-tab-input"
      onBlur={rename.commit}
      onChange={(event) => rename.set(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          rename.reset();
          event.currentTarget.blur();
        }
      }}
      spellCheck={false}
      value={rename.draft}
    />
  );
}

/**
 * A tab for each open Play. The editor opening a Play opens its tab beside
 * the one it came from; closing the open Play's tab opens its neighbour,
 * and closing the last one leaves the editor's empty state.
 */
function PlayTabs({ parts }: { parts: TabBarParts }) {
  const [tabs, setTabs] = useAtom(openTabsAtom);
  const [allClosed, setAllClosed] = useAtom(allTabsClosedAtom);
  const [renaming, setRenaming] = useState(false);
  const seen = useRef<{ page?: ChromePage; id?: string }>({});
  const { page, play } = parts;

  useEffect(() => {
    const was = seen.current;
    seen.current = { page, id: play.id };
    if (page !== "editor") return;
    if (was.page === "editor" && was.id === play.id) return;
    setAllClosed(false);
    setTabs((current) => openBeside(current, play.id, was.id));
  }, [page, play.id, setAllClosed, setTabs]);

  const shown = allClosed ? [] : shownTabs(tabs, play, parts.plays);
  const active = page === "editor" && !allClosed ? play.id : undefined;

  const close = (tab: ChromePlay) => {
    const index = shown.findIndex(({ id }) => id === tab.id);
    const rest = shown.filter(({ id }) => id !== tab.id);
    setTabs(rest.map(({ id }) => id));
    if (tab.id !== active) return;
    const next = rest[Math.min(index, rest.length - 1)];
    if (next) parts.openPlay(next.id);
    else setAllClosed(true);
  };

  return (
    <div className="next-tab-strip">
      <nav aria-label="Open Plays" className="kit-tabs next-tabs">
        {shown.map((tab) => {
          const current = tab.id === active;
          return (
            <div
              aria-current={current ? "page" : undefined}
              className="kit-tab next-tab"
              data-unit={tab.unit}
              key={tab.id}
            >
              {current && renaming ? (
                <>
                  <span aria-hidden="true" className="kit-tab-dot" />
                  <TabNameInput
                    rename={{
                      ...parts.rename,
                      commit: () => {
                        parts.rename.commit();
                        setRenaming(false);
                      },
                    }}
                  />
                </>
              ) : (
                <button
                  className="next-tab-open"
                  onClick={() => parts.openPlay(tab.id)}
                  onDoubleClick={() => {
                    if (!current) return;
                    askToType("play-name", "tab");
                    setRenaming(true);
                  }}
                  title={
                    current ? `${tab.name} — double-click to rename` : tab.name
                  }
                  type="button"
                >
                  <TabLabel name={tab.name} />
                </button>
              )}
              <button
                aria-label={`Close ${tab.name}`}
                className="next-tab-close"
                onClick={() => close(tab)}
                type="button"
              >
                <ChromeIcon name="close" />
              </button>
            </div>
          );
        })}
      </nav>
      <div className="next-tab-new">
        {parts.newPlayMenu(<Icon name="plus" />)}
      </div>
    </div>
  );
}

function AppMenu({ parts }: { parts: TabBarParts }) {
  const { actions, undo } = parts;
  const run = (action: (() => void) | undefined) => () => action?.();
  // The words today's Undo and Redo buttons carry as their titles.
  const undoTitle = undo.undoLabel
    ? `Undo ${undo.undoLabel}`
    : "Nothing to undo";
  const redoTitle = undo.redoLabel
    ? `Redo ${undo.redoLabel}`
    : "Nothing to redo";
  return (
    <MenuTrigger>
      <Button aria-label="Menu" className="kit-tile">
        <Icon name="menu" />
      </Button>
      <Popover className="kit-popover" offset={4} placement="bottom start">
        <Menu aria-label="Menu" className="kit-list next-menu">
          <MenuItem
            aria-label={undoTitle}
            className="kit-list-row"
            data-command="undo"
            isDisabled={!undo.canUndo}
            onAction={undo.run}
            textValue={undoTitle}
          >
            <span>{undoTitle}</span>
            <kbd className="kit-keys">⌘Z</kbd>
          </MenuItem>
          <MenuItem
            aria-label={redoTitle}
            className="kit-list-row"
            data-command="redo"
            isDisabled={!undo.canRedo}
            onAction={undo.runRedo}
            textValue={redoTitle}
          >
            <span>{redoTitle}</span>
            <kbd className="kit-keys">⇧⌘Z</kbd>
          </MenuItem>
          <Separator className="next-menu-sep" />
          <MenuItem
            className="kit-list-row"
            isDisabled={!actions.present}
            onAction={run(actions.present)}
          >
            Present
          </MenuItem>
          <MenuItem
            className="kit-list-row"
            isDisabled={!actions.output}
            onAction={run(actions.output)}
          >
            Print & export
          </MenuItem>
          <Separator className="next-menu-sep" />
          <MenuItem
            className="kit-list-row"
            isDisabled={!actions.palette}
            onAction={run(actions.palette)}
            textValue="Command palette"
          >
            <span>Command palette</span>
            <kbd className="kit-keys">⌘K</kbd>
          </MenuItem>
          <MenuItem className="kit-list-row" onAction={run(actions.settings)}>
            Settings
          </MenuItem>
          <MenuItem className="kit-list-row" onAction={run(actions.shortcuts)}>
            Shortcuts
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

function ZoomMenu({ zoom }: { zoom: TabBarParts["zoom"] }) {
  const row = (label: string, keys: string, action: () => void) => (
    <MenuItem className="kit-list-row" onAction={action} textValue={label}>
      <span>{label}</span>
      <kbd className="kit-keys">{keys}</kbd>
    </MenuItem>
  );
  return (
    <MenuTrigger>
      <Button aria-label={`Zoom, ${zoom.percent}%`} className="next-zoom">
        <span>{zoom.percent}%</span>
        <Icon name="chevronDown" />
      </Button>
      <Popover className="kit-popover" offset={4} placement="bottom end">
        <Menu aria-label="Zoom" className="kit-list next-menu">
          {row("Zoom in", "⌘=", zoom.zoomIn)}
          {row("Zoom out", "⌘-", zoom.zoomOut)}
          {row("Zoom to fit", "⌘0", zoom.fit)}
          {row("Zoom to selection", "⌘2", zoom.fitSelection)}
          <Separator className="next-menu-sep" />
          {row("Snap to grid", zoom.snapping ? "On · S" : "Off · S", () =>
            zoom.toggleSnapping(),
          )}
          {row("Center on the ball", "", zoom.centerBall)}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** Share opens one panel: the Share Link first, then Present and Print. */
function ShareButton({
  parts,
  runtime,
}: {
  parts: TabBarParts;
  runtime: ChalkRuntime;
}) {
  return (
    <DialogTrigger>
      <Button className="next-share">Share</Button>
      <Popover
        className="kit-popover next-share-panel"
        offset={4}
        placement="bottom end"
      >
        <Dialog aria-label="Share" className="next-share-body">
          {({ close }) => (
            <>
              <ShareLinkForm runtime={runtime} />
              <div className="next-share-actions">
                <Button
                  className="kit-control"
                  onPress={() => {
                    close();
                    parts.actions.present?.();
                  }}
                >
                  Present
                </Button>
                <Button
                  className="kit-control"
                  onPress={() => {
                    close();
                    parts.actions.output?.();
                  }}
                >
                  Print & export
                </Button>
              </div>
            </>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

function initials(session: TabBarParts["session"]): string | undefined {
  if (session.status !== "signed_in") return undefined;
  const name = session.identity.email?.split("@")[0] ?? "";
  const letters = name
    .replace(/[^a-z]/gi, "")
    .slice(0, 2)
    .toUpperCase();
  return letters || undefined;
}

function Avatar({ parts }: { parts: TabBarParts }) {
  const letters = initials(parts.session);
  return (
    <Button
      aria-label="Account"
      className="next-avatar"
      onPress={parts.actions.account}
    >
      <span aria-hidden="true" className="next-avatar-face">
        {letters ?? <ChromeIcon name="user" />}
      </span>
    </Button>
  );
}

/**
 * The new shell's tab bar, drawn from the Paper chrome kit's boards 02 and
 * 13 and 49: the menu, Playbooks and Game Plans, a tab for each open Play
 * and "+", then the way into the Conflict Inbox while a Play differs between
 * two devices, the save state, Zoom, Share and the avatar. Zoom and Share
 * show only while a Play is open.
 */
export function NextTabBar({
  atoms,
  sync,
  connectivity,
  onOpenConflicts,
  parts,
  runtime,
}: {
  atoms: EditorAtoms;
  sync: Atom.Atom<HeardSync | undefined>;
  connectivity: Atom.Atom<Connectivity>;
  onOpenConflicts: () => void;
  parts: TabBarParts;
  runtime: ChalkRuntime;
}) {
  const allClosed = useAtomValue(allTabsClosedAtom);
  const playOpen = parts.page === "editor" && !allClosed;
  const nav = (label: string, page: ChromePage, action?: () => void) => (
    <Button
      aria-current={parts.page === page ? "page" : undefined}
      className="kit-nav"
      data-selected={parts.page === page ? "true" : undefined}
      onPress={action}
    >
      {label}
    </Button>
  );
  return (
    <TabBar>
      <AppMenu parts={parts} />
      {nav("Playbooks", "playbooks", parts.actions.playbooks)}
      {nav("Game Plans", "game-plans", parts.actions.gamePlans)}
      <TabBarSeparator />
      <PlayTabs parts={parts} />
      <ConflictEntry onOpen={onOpenConflicts} sync={sync} />
      <SaveState atoms={atoms} connectivity={connectivity} sync={sync} />
      <RetrySave atoms={atoms} runtime={runtime} />
      {playOpen ? <ZoomMenu zoom={parts.zoom} /> : null}
      {playOpen ? <ShareButton parts={parts} runtime={runtime} /> : null}
      <Avatar parts={parts} />
    </TabBar>
  );
}

/** Board 28's empty state, where the editor stands while no Play is open. */
export function NoPlayOpen({ parts }: { parts: TabBarParts }) {
  return (
    <main aria-label="No Play open" className="next-empty">
      <div className="next-empty-card">
        <span aria-hidden="true" className="next-empty-mark">
          <Icon name="formation" />
        </span>
        <h2 className="next-empty-title">No Play open</h2>
        <p className="next-empty-words">
          Open one from Playbooks, or start a new Play.
        </p>
        <div className="next-empty-actions">
          <Button className="next-button" onPress={parts.actions.playbooks}>
            Playbooks
          </Button>
          <Button
            className="next-button next-button-primary"
            onPress={parts.actions.newOffensivePlay}
          >
            + New play
          </Button>
        </div>
      </div>
    </main>
  );
}
