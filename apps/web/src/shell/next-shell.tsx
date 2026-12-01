import { RegistryProvider, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useMemo, useState, type ComponentProps } from "react";

import type { ChalkRuntime } from "../app/editor-runtime";
import { ChalkApp } from "../components/chalk-app";
import { connectivityAtom, syncAtom } from "../state/cloud-atoms";
import { editorAtoms, type EditorAtoms } from "../state/editor-atoms";
import { ConflictInbox } from "./conflict-inbox";
import { CommandPalette } from "./menus/command-palette";
import { PrintExport } from "./print/print-export";
import { NextPresent } from "./present/next-present";
import { NextRail, NextSidebar } from "./next-sidebar";
import { NextTabBar, NoPlayOpen } from "./next-tab-bar";
import { NextPhoneBar } from "./phone/phone-bar";
import { PhonePlayback } from "./phone/phone-playback";
import { PhoneSheet } from "./phone/phone-sheet";
import { allTabsClosedAtom } from "./open-tabs";
import { DrawingCapsule } from "./inspector/drawing-capsule";
import { GroupPanel } from "./inspector/group-panel";
import { PlayerPanel } from "./inspector/player-panel";
import { RoutePanel } from "./inspector/route-panel";
import { PlaybooksPage } from "./playbooks/playbooks-page";
import { GamePlansPage } from "./game-plans/game-plans-page";
import { NextSettings } from "./settings/next-settings";
import "./kit/tokens.css";
import "./kit/season.css";
import "./kit/controls.css";
import "./next-editor.css";
import "./inspector/inspector.css";

type NextShellProps = Omit<
  ComponentProps<typeof ChalkApp>,
  | "tabBar"
  | "present"
  | "conflictInbox"
  | "nextChrome"
  | "nextPlaybooks"
  | "initialView"
  | "nextGamePlans"
>;

/**
 * `?page=playbooks` opens the new shell on Playbooks (W-000019), and
 * `?page=game-plans` on Game Plans (W-000020).
 */
function initialView(): "Playbooks" | "Game Plans" | undefined {
  const page = new URLSearchParams(globalThis.location?.search ?? "").get(
    "page",
  );
  return page === "playbooks"
    ? "Playbooks"
    : page === "game-plans"
      ? "Game Plans"
      : undefined;
}

/** The inspector's panels for each selection (W-000015). */
const INSPECTOR_PANELS = {
  player: PlayerPanel,
  route: RoutePanel,
  group: GroupPanel,
} as const;

/**
 * The redesign's shell (#280). Today's sidebar, field and inspector render
 * inside it under the new tab bar until each one is redrawn.
 */
export default function NextShell(props: NextShellProps) {
  return (
    <RegistryProvider>
      <NextShellBody {...props} />
    </RegistryProvider>
  );
}

/** Each opening of Print & export hands it a new spec; this numbers them. */
const openings = new WeakMap<object, number>();
let lastOpening = 0;
function openingKey(spec: object | undefined): number {
  if (!spec) return 0;
  let key = openings.get(spec);
  if (key === undefined) {
    lastOpening += 1;
    key = lastOpening;
    openings.set(spec, key);
  }
  return key;
}

function NextShellBody(props: NextShellProps) {
  const atoms = editorAtoms(props.runtime.editorStore);
  const runtime = useEditsThroughAtoms(props.runtime, atoms);
  const { sync } = props;
  const [inboxOpen, setInboxOpen] = useState(false);
  const allClosed = useAtomValue(allTabsClosedAtom);
  const [opensOn] = useState(initialView);
  return (
    <>
      <ChalkApp
        {...props}
        initialView={opensOn}
        nextPlaybooks={PlaybooksPage}
        nextGamePlans={GamePlansPage}
        printExport={(screen) => (
          // Each way in, a Recent entry included, opens the screen afresh on
          // its own format and source, even the same entry pressed twice.
          <PrintExport key={openingKey(screen.initial)} {...screen} />
        )}
        present={NextPresent}
        // Today's ways in, the status bar and Settings' Account page, open
        // the new inbox too.
        conflictInbox={
          sync
            ? (close) => <ConflictInbox onClose={close} sync={sync} />
            : undefined
        }
        nextChrome={{
          tabBar: (parts) => (
            <NextTabBar
              atoms={atoms}
              connectivity={connectivityAtom(props.lifecycle)}
              onOpenConflicts={() => setInboxOpen(true)}
              parts={parts}
              runtime={runtime}
              sync={syncAtom(sync)}
            />
          ),
          sidebar: (parts) => <NextSidebar parts={parts} />,
          rail: (parts) => <NextRail parts={parts} />,
          ...(allClosed
            ? { empty: (parts) => <NoPlayOpen parts={parts} /> }
            : {}),
          palette: (parts) => <CommandPalette {...parts} />,
          inspector: INSPECTOR_PANELS,
          drawingCapsule: (parts) => <DrawingCapsule {...parts} />,
          phoneBar: (parts) => (
            <NextPhoneBar
              atoms={atoms}
              connectivity={connectivityAtom(props.lifecycle)}
              onOpenConflicts={() => setInboxOpen(true)}
              parts={parts}
              runtime={runtime}
              sync={syncAtom(sync)}
            />
          ),
          phoneSheet: ({ ref, ...parts }) => (
            <PhoneSheet parts={parts} sheetRef={ref} />
          ),
          phonePlayback: (parts) => <PhonePlayback parts={parts} />,
        }}
        runtime={runtime}
        settingsDialog={(settings) => (
          <NextSettings {...settings} atoms={atoms} />
        )}
      />
      {inboxOpen && sync ? (
        <ConflictInbox onClose={() => setInboxOpen(false)} sync={sync} />
      ) : null}
    </>
  );
}

/**
 * Today's editor, with every `applyEdit` it makes run as the `applyEdit`
 * atom. The store's queue still orders and saves each edit; the atom gives
 * the edit a typed error that the tab bar reads, and the caller still gets
 * its own edit's outcome.
 */
function useEditsThroughAtoms(
  runtime: ChalkRuntime,
  atoms: EditorAtoms,
): ChalkRuntime {
  const runEdit = useAtomSet(atoms.applyEdit);
  return useMemo(
    () => ({
      ...runtime,
      editorStore: {
        ...runtime.editorStore,
        applyEdit: (build, options) =>
          new Promise((resolve, reject) => {
            runEdit({
              build,
              ...(options === undefined ? {} : { options }),
              queued: (outcome) => {
                outcome.then(resolve, reject);
              },
            });
          }),
      },
    }),
    [runtime, runEdit],
  );
}
