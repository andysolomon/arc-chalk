import { useState } from "react";
import { Button, Menu, MenuTrigger, Popover } from "react-aria-components";
import { Atom } from "effect/reactivity";

import type { Connectivity } from "../../app/app-lifecycle";
import type { ChalkRuntime } from "../../app/editor-runtime";
import type { HeardSync } from "../../state/cloud-atoms";
import type { EditorAtoms } from "../../state/editor-atoms";
import type { PhoneBarParts } from "../chrome";
import { Icon } from "../kit/icons";
import { KeepKeys, MenuRow, MenuRule } from "../menus/menu-parts";
import { ShareSheet } from "../menus/share-panel";
import { askToType } from "../../components/ask-to-type";
import {
  ConflictEntry,
  RetrySave,
  SaveState,
  TabNameInput,
} from "../next-tab-bar";
import { useTrackOpenTabs } from "../play-tabs";
import { saveWords, useSaveStatus } from "../save-status";
import "../menus/menus.css";
import "./phone.css";

const run = (action: (() => void) | undefined) => () => action?.();

/**
 * More, at the right of an iPhone's bar (board 45): the Play's details, what
 * the tab bar's right end holds on a wider screen, and Present. Share opens
 * the Share panel as a sheet.
 */
function MoreMenu({
  atoms,
  connectivity,
  parts,
  runtime,
  sync,
}: {
  atoms: EditorAtoms;
  connectivity: Atom.Atom<Connectivity>;
  parts: PhoneBarParts;
  runtime: ChalkRuntime;
  sync: Atom.Atom<HeardSync | undefined>;
}) {
  const { actions, zoom } = parts;
  const [sharing, setSharing] = useState(false);
  const status = useSaveStatus(atoms, sync, connectivity);
  return (
    <>
      <MenuTrigger>
        <Button aria-label="More" className="kit-tile next-phone-tile">
          <Icon name="more" />
        </Button>
        <Popover
          className="kit-popover nm-popover next-phone-more"
          offset={4}
          placement="bottom end"
        >
          <KeepKeys>
            <Menu aria-label="More" className="kit-list nm-menu">
              <MenuRow
                icon="formation"
                label="Play details"
                onAction={parts.showDetails}
              />
              <MenuRule />
              <MenuRow
                icon="link"
                label="Share…"
                onAction={() => setSharing(true)}
              />
              <MenuRow
                icon="present"
                isDisabled={!actions.present}
                label="Present"
                onAction={run(actions.present)}
              />
              <MenuRow
                icon="print"
                isDisabled={!actions.output}
                label="Print & export"
                onAction={run(actions.output)}
              />
              <MenuRule />
              <MenuRow icon="search" label="Zoom to fit" onAction={zoom.fit} />
              <MenuRow
                icon="search"
                label="Zoom to selection"
                onAction={zoom.fitSelection}
              />
              <MenuRule />
              <MenuRow
                icon="user"
                keys={status ? saveWords(status) : undefined}
                label="Account"
                onAction={run(actions.account)}
              />
              {parts.install ? (
                <MenuRow
                  icon="download"
                  label="Install Chalk"
                  onAction={parts.install}
                />
              ) : null}
            </Menu>
          </KeepKeys>
        </Popover>
      </MenuTrigger>
      <ShareSheet
        onOpenChange={setSharing}
        open={sharing}
        parts={parts}
        runtime={runtime}
      />
    </>
  );
}

/**
 * An iPhone's bar (W-000018, board 11): the way back to the list of Plays
 * (ADR 0096), the Play's name with its save state after it, then Undo, Redo
 * and More. Under 668 px the list stands in for the tabs, so this bar keeps
 * the open Plays' tabs in their place.
 */
export function NextPhoneBar({
  atoms,
  connectivity,
  onOpenConflicts,
  parts,
  runtime,
  sync,
}: {
  atoms: EditorAtoms;
  connectivity: Atom.Atom<Connectivity>;
  onOpenConflicts: () => void;
  parts: PhoneBarParts;
  runtime: ChalkRuntime;
  sync: Atom.Atom<HeardSync | undefined>;
}) {
  useTrackOpenTabs(parts);
  const { undo, play } = parts;
  const [renaming, setRenaming] = useState(false);
  return (
    <header
      aria-label="Tab bar"
      className="next-phone-bar"
      inert={parts.covered}
    >
      <Button
        aria-label="Back to plays"
        className="kit-tile next-phone-tile"
        onPress={parts.showPlays}
      >
        <Icon name="back" />
      </Button>
      <div className="next-phone-name">
        <span
          aria-hidden="true"
          className="kit-tab-dot"
          data-unit={play.unit}
        />
        {renaming ? (
          <TabNameInput
            className="next-phone-title-input"
            rename={{
              ...parts.rename,
              commit: () => {
                parts.rename.commit();
                setRenaming(false);
              },
            }}
          />
        ) : (
          // A tap on the name types a new one in its place, as a double
          // click on a wider screen's tab does.
          <h1 className="next-phone-title">
            <button
              className="next-phone-title-button"
              onClick={() => {
                askToType("play-name", "tab");
                setRenaming(true);
              }}
              title={`${play.name} — tap to rename`}
              type="button"
            >
              {play.name}
            </button>
          </h1>
        )}
        <SaveState atoms={atoms} connectivity={connectivity} sync={sync} />
        <ConflictEntry onOpen={onOpenConflicts} sync={sync} />
        <RetrySave atoms={atoms} runtime={runtime} />
      </div>
      <Button
        aria-label={undo.undoLabel ? `Undo ${undo.undoLabel}` : "Undo"}
        className="kit-tile next-phone-tile"
        data-command="undo"
        isDisabled={!undo.canUndo}
        onPress={undo.run}
      >
        <Icon name="undo" />
      </Button>
      <Button
        aria-label={undo.redoLabel ? `Redo ${undo.redoLabel}` : "Redo"}
        className="kit-tile next-phone-tile"
        data-command="redo"
        isDisabled={!undo.canRedo}
        onPress={undo.runRedo}
      >
        <Icon name="redo" />
      </Button>
      <MoreMenu
        atoms={atoms}
        connectivity={connectivity}
        parts={parts}
        runtime={runtime}
        sync={sync}
      />
    </header>
  );
}
