import { useRef } from "react";
import {
  Button,
  Menu,
  MenuSection,
  MenuTrigger,
  Popover,
} from "react-aria-components";

import type { TabBarParts } from "../chrome";
import { ChromeIcon } from "../chrome-icons";
import { Icon } from "../kit/icons";
import { afterFocusReturns } from "./after-focus-returns";
import { KeepKeys, MenuHead, MenuRow, MenuRule } from "./menu-parts";
import { VersionsPopover } from "./versions-popover";
import "./menus.css";

const run = (action: (() => void) | undefined) => () => action?.();

/**
 * The app menu, at the left of the tab bar (board 25): what the old top
 * bar and status bar showed all the time. Present, Print and the exports
 * are Share's, and "Versions…" opens beside this button.
 */
export function AppMenu({ parts }: { parts: TabBarParts }) {
  const { actions, undo, versions } = parts;
  const button = useRef<HTMLButtonElement>(null);
  // The words today's Undo and Redo buttons carry as their titles.
  const undoTitle = undo.undoLabel
    ? `Undo ${undo.undoLabel}`
    : "Nothing to undo";
  const redoTitle = undo.redoLabel
    ? `Redo ${undo.redoLabel}`
    : "Nothing to redo";
  return (
    <>
      <MenuTrigger>
        <Button aria-label="Menu" className="kit-tile" ref={button}>
          <Icon name="menu" />
        </Button>
        <Popover
          className="kit-popover nm-popover"
          offset={4}
          placement="bottom start"
        >
          <KeepKeys>
            <Menu aria-label="Menu" className="kit-list nm-menu">
              <MenuRow
                aria-label={undoTitle}
                data-command="undo"
                icon="undo"
                isDisabled={!undo.canUndo}
                keys="⌘Z"
                label="Undo"
                onAction={undo.run}
              />
              <MenuRow
                aria-label={redoTitle}
                data-command="redo"
                icon="redo"
                isDisabled={!undo.canRedo}
                keys="⇧⌘Z"
                label="Redo"
                onAction={undo.runRedo}
              />
              <MenuRule />
              <MenuRow
                icon="reset"
                isDisabled={!parts.resetPositions}
                label="Reset positions"
                onAction={run(parts.resetPositions)}
              />
              <MenuRow
                icon="clock"
                keys="⌘S"
                label="Snapshots…"
                onAction={() => versions.onOpenChange(true)}
              />
              <MenuRule />
              <MenuRow
                icon="book"
                isDisabled={!actions.playbooks}
                label="Playbooks"
                onAction={run(actions.playbooks)}
              />
              <MenuRow
                icon="search"
                isDisabled={!actions.palette}
                keys="⌘K"
                label="Command palette"
                onAction={run(actions.palette)}
              />
              <MenuRow
                icon="eye"
                keys="⌘."
                label={parts.focused ? "Show both panels" : "Focus mode"}
                onAction={run(
                  parts.focused ? actions.showPanels : actions.focus,
                )}
              />
              <MenuRow
                icon="sidebar"
                keys="⇧."
                label="Minimize UI to rail"
                onAction={run(actions.toggleSidebar)}
              />
              <MenuRule />
              <MenuRow
                icon="gear"
                keys="⌘,"
                label="Settings"
                onAction={run(actions.settings)}
              />
              <MenuRow
                icon="keyboard"
                keys="?"
                label="Shortcuts"
                onAction={run(actions.shortcuts)}
              />
              <MenuRow
                icon="play"
                isDisabled={!actions.demo}
                label="Demo"
                onAction={run(actions.demo)}
              />
              {parts.install ? (
                <>
                  <MenuRule />
                  <MenuRow
                    icon="download"
                    label="Install Chalk"
                    onAction={parts.install}
                  />
                </>
              ) : null}
            </Menu>
          </KeepKeys>
        </Popover>
      </MenuTrigger>
      <VersionsPopover
        onSaveAsVariant={
          actions.saveAsVariant
            ? afterFocusReturns(actions.saveAsVariant)
            : undefined
        }
        triggerRef={button}
        versions={versions}
      />
    </>
  );
}

/**
 * The "+" after the last tab (board 25). A Play starts as offense or
 * defense, and a Variation copies the open one into a Play of its own.
 */
export function NewPlayMenu({ parts }: { parts: TabBarParts }) {
  const { actions } = parts;
  const playOpen = parts.page === "editor";
  return (
    <MenuTrigger>
      <Button aria-label="New play" className="kit-tile next-tab-plus">
        <Icon name="plus" />
      </Button>
      <Popover
        className="kit-popover nm-popover"
        offset={4}
        placement="bottom start"
      >
        <KeepKeys>
          <Menu aria-label="New play" className="kit-list nm-menu">
            <MenuSection>
              <MenuHead>New</MenuHead>
              <MenuRow
                isDisabled={!actions.newOffensivePlay}
                label="Offensive Play"
                onAction={run(actions.newOffensivePlay)}
              />
              <MenuRow
                isDisabled={!actions.newDefensivePlay}
                label="Defensive Play"
                onAction={run(actions.newDefensivePlay)}
              />
            </MenuSection>
            <MenuRule />
            <MenuSection>
              <MenuRow
                isDisabled={!playOpen || !actions.newVariation}
                label="Duplicate this Play"
                onAction={afterFocusReturns(actions.newVariation)}
              />
            </MenuSection>
          </Menu>
        </KeepKeys>
      </Popover>
    </MenuTrigger>
  );
}

/** The percentage at the right of the tab bar (board 25). */
export function ZoomMenu({ zoom }: { zoom: TabBarParts["zoom"] }) {
  return (
    <MenuTrigger>
      <Button aria-label={`Zoom, ${zoom.percent}%`} className="next-zoom">
        <span>{zoom.percent}%</span>
        <Icon name="chevronDown" />
      </Button>
      <Popover
        className="kit-popover nm-popover"
        offset={4}
        placement="bottom end"
      >
        <KeepKeys>
          <Menu aria-label="Zoom" className="kit-list nm-menu">
            <MenuRow keys="⌘=" label="Zoom in" onAction={zoom.zoomIn} />
            <MenuRow keys="⌘-" label="Zoom out" onAction={zoom.zoomOut} />
            <MenuRow keys="⌘0" label="Zoom to fit" onAction={zoom.fit} />
            <MenuRow
              keys="⌘2"
              label="Zoom to selection"
              onAction={zoom.fitSelection}
            />
            <MenuRule />
            <MenuRow
              keys={zoom.snapping ? "On · S" : "Off · S"}
              label="Snap to grid"
              on={zoom.snapping}
              onAction={zoom.toggleSnapping}
              tone={zoom.snapping ? "accent" : undefined}
            />
            <MenuRow label="Center on the ball" onAction={zoom.centerBall} />
          </Menu>
        </KeepKeys>
      </Popover>
    </MenuTrigger>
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

/**
 * The avatar at the right end of the tab bar opens the Account menu
 * (board 25): who is signed in, the way to the Conflict Inbox while a Play
 * differs between two devices, and the backup.
 */
export function AccountMenu({
  conflicts,
  onOpenConflicts,
  parts,
}: {
  conflicts: number;
  onOpenConflicts: () => void;
  parts: TabBarParts;
}) {
  const { actions, session } = parts;
  const letters = initials(session);
  const signedIn = session.status === "signed_in";
  return (
    <MenuTrigger>
      <Button aria-label="Account" className="next-avatar">
        <span aria-hidden="true" className="next-avatar-face">
          {letters ?? <ChromeIcon name="user" />}
        </span>
      </Button>
      <Popover
        className="kit-popover nm-popover"
        offset={4}
        placement="bottom end"
      >
        <KeepKeys>
          <Menu aria-label="Account" className="kit-list nm-menu">
            <MenuSection>
              <MenuHead>
                {signedIn
                  ? (session.identity.email ?? "Signed in")
                  : "Not signed in"}
              </MenuHead>
              <MenuRow
                icon="user"
                label="Account"
                onAction={run(actions.account)}
              />
              {conflicts > 0 ? (
                <MenuRow
                  icon="cloud"
                  keys="Open"
                  label={`${conflicts} ${conflicts === 1 ? "change" : "changes"} to review`}
                  onAction={onOpenConflicts}
                  tone="accent"
                />
              ) : null}
              <MenuRow
                icon="download"
                label="Back up Playbooks…"
                onAction={run(actions.account)}
              />
            </MenuSection>
            {signedIn ? (
              <>
                <MenuRule />
                <MenuSection>
                  <MenuRow
                    label="Sign out"
                    onAction={run(actions.account)}
                    tone="danger"
                  />
                </MenuSection>
              </>
            ) : null}
          </Menu>
        </KeepKeys>
      </Popover>
    </MenuTrigger>
  );
}
