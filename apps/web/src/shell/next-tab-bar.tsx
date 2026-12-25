import { localSaveDetail, localSaveMessage } from "@chalk/editor";
import { useAtomValue } from "@effect/atom-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { Atom } from "effect/reactivity";

import type { HeardSync } from "../state/cloud-atoms";
import type { Connectivity } from "../app/app-lifecycle";
import type { ChalkRuntime } from "../app/editor-runtime";
import { askToType, useFocusWhenAsked } from "../components/ask-to-type";
import type { EditorAtoms } from "../state/editor-atoms";
import type {
  ChromePage,
  PanelToggle,
  PanelToggles,
  TabBarParts,
} from "./chrome";
import { ChromeIcon, type ChromeIconName } from "./chrome-icons";
import { TabBar, TabBarSeparator, TabLabel } from "./kit/controls";
import { Icon } from "./kit/icons";
import "./conflict-inbox.css";
import { FocusModeHint } from "./menus/command-palette";
import { ShareButton } from "./menus/share-panel";
import {
  AccountMenu,
  AppMenu,
  NewPlayMenu,
  ZoomMenu,
} from "./menus/tab-bar-menus";
import { allTabsClosedAtom } from "./open-tabs";
import { usePlayTabs, useTrackOpenTabs } from "./play-tabs";
import { saveWords, useSaveStatus, type TabBarStatus } from "./save-status";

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

export function SaveState({
  atoms,
  sync,
  connectivity,
}: {
  atoms: EditorAtoms;
  sync: Atom.Atom<HeardSync | undefined>;
  connectivity: Atom.Atom<Connectivity>;
}) {
  const local = useAtomValue(atoms.localSave);
  const status = useSaveStatus(atoms, sync, connectivity);
  if (!status) return null;
  const mark = MARKS[status];
  return (
    <span
      aria-label={saveWords(status)}
      className="kit-save"
      data-save-duration-ms={
        local && "durationMs" in local ? local.durationMs : undefined
      }
      data-save-within-budget={
        local?.phase === "saved" ? local.withinBudget : undefined
      }
      data-status={status}
      role="status"
    >
      {mark ? (
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d={mark} />
        </svg>
      ) : null}
      <span className="kit-save-words">{saveWords(status)}</span>
    </span>
  );
}

/**
 * The way into the Conflict Inbox while a Play differs between two devices
 * (board 49): the amber cloud and the words the Account page uses. Under
 * 1024 px the cloud stands alone and the words name it.
 */
export function ConflictEntry({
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
export function RetrySave({
  atoms,
  runtime,
}: {
  atoms: EditorAtoms;
  runtime: ChalkRuntime;
}) {
  const local = useAtomValue(atoms.localSave);
  if (local?.phase !== "error") return null;
  return (
    <button
      aria-label={localSaveMessage(local)}
      className="next-zoom next-retry"
      onClick={() => {
        void runtime.editorStore.retryLocalSave().catch(() => undefined);
      }}
      title={localSaveDetail(local)}
      type="button"
    >
      Retry
    </button>
  );
}

/** The open Play's name, typed into its tab after a double click. */
export function TabNameInput({
  rename,
  className = "next-tab-input",
}: {
  rename: TabBarParts["rename"];
  className?: string;
}) {
  const focus = useFocusWhenAsked("play-name", { id: "tab", select: true });
  return (
    <input
      ref={focus}
      aria-label="Play name"
      className={className}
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

/** A tab for each open Play, and "+" after the last. */
function PlayTabs({ parts }: { parts: TabBarParts }) {
  useTrackOpenTabs(parts);
  const { shown, active, close } = usePlayTabs(parts);
  const [renaming, setRenaming] = useState(false);
  // More tabs than the bar holds scroll, and the open Play's tab stays in
  // view whichever one that is.
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active, shown.length]);

  return (
    <div className="next-tab-strip">
      <nav
        aria-label="Open Plays"
        className="kit-tabs next-tabs"
        onWheel={(event) => {
          // A mouse wheel turns one way; the tabs run the other.
          if (event.deltaX === 0)
            event.currentTarget.scrollLeft += event.deltaY;
        }}
        ref={strip}
      >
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
        <NewPlayMenu parts={parts} />
      </div>
    </div>
  );
}

/**
 * One panel's button, pressed while its panel shows. It is a plain button, as
 * "Retry" is, so that its title reaches the page.
 */
function PanelButton({
  icon,
  keys,
  name,
  panel: { control, disabled, shown, toggle },
}: {
  icon: ChromeIconName;
  keys: string;
  name: string;
  panel: PanelToggle;
}) {
  return (
    <button
      aria-label={name}
      aria-pressed={shown}
      className="kit-tile next-panel-toggle"
      data-panel={icon}
      disabled={disabled}
      onClick={(event) => {
        toggle();
        // A click leaves the keys to the field, as it does in Safari, so the
        // space bar plays. The keyboard's own press has no detail.
        if (event.detail > 0) event.currentTarget.blur();
      }}
      ref={control}
      title={`${name} on / off — ${keys}`}
      type="button"
    >
      <ChromeIcon name={icon} />
    </button>
  );
}

/**
 * The panels around the field (ADR 0094), in the order and the place T3 Code
 * keeps its own: the card over the field, the bar under it, and the panel at
 * its right.
 */
function PanelButtons({ panels }: { panels: PanelToggles }) {
  return (
    <div aria-label="Panels" className="next-panels" role="group">
      <PanelButton
        icon="details"
        keys="⌥4"
        name="Play details"
        panel={panels.details}
      />
      <PanelButton
        icon="bottomPanel"
        keys="⌥5"
        name="Playback bar"
        panel={panels.playback}
      />
      <PanelButton
        icon="rightPanel"
        keys="⌥1"
        name="Inspector"
        panel={panels.inspector}
      />
    </div>
  );
}

/**
 * The new shell's tab bar, drawn from the Paper chrome kit's boards 02 and
 * 13 and 49: the menu, Game Plans, a tab for each open Play and "+", then the way into the Conflict Inbox while a Play differs between
 * two devices, the save state, Zoom, Share, the panels' buttons and the
 * avatar. Zoom, Share and the panels show only while a Play is open. The
 * boards' Playbooks is in the menu, since the sidebar lists the Plays (ADR
 * 0095).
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
  const conflicts = useAtomValue(sync)?.snapshot.conflictCount ?? 0;
  const playOpen = parts.page === "editor" && !allClosed;
  // Focus mode puts the tab bar away too, and leaves a note in its corner
  // (board 26).
  if (playOpen && parts.focused) {
    return <FocusModeHint onShow={parts.actions.showPanels} />;
  }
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
      {parts.showPlays ? (
        // A phone's other pages lead back to its first screen (ADR 0096).
        <Button
          aria-label="Back to plays"
          className="kit-tile"
          onPress={parts.showPlays}
        >
          <Icon name="back" />
        </Button>
      ) : null}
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
      {playOpen && parts.panels ? <PanelButtons panels={parts.panels} /> : null}
      <AccountMenu
        conflicts={conflicts}
        onOpenConflicts={onOpenConflicts}
        parts={parts}
      />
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
