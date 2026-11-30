import { RegistryProvider, useAtomSet } from "@effect/atom-react";
import { useMemo, useState, type ComponentProps } from "react";

import type { ChalkRuntime } from "../app/editor-runtime";
import { ChalkApp } from "../components/chalk-app";
import { connectivityAtom, syncAtom } from "../state/cloud-atoms";
import { editorAtoms, type EditorAtoms } from "../state/editor-atoms";
import { ConflictInbox } from "./conflict-inbox";
import { NextTabBar } from "./next-tab-bar";
import { PrintExport } from "./print/print-export";
import { NextPresent } from "./present/next-present";
import { NextSettings } from "./settings/next-settings";
import "./kit/tokens.css";
import "./kit/controls.css";

type NextShellProps = Omit<
  ComponentProps<typeof ChalkApp>,
  "tabBar" | "present" | "conflictInbox"
>;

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

function NextShellBody(props: NextShellProps) {
  const atoms = editorAtoms(props.runtime.editorStore);
  const runtime = useEditsThroughAtoms(props.runtime, atoms);
  const { sync } = props;
  const [inboxOpen, setInboxOpen] = useState(false);
  return (
    <>
      <ChalkApp
        {...props}
        printExport={(screen) => <PrintExport {...screen} />}
        present={NextPresent}
        // Today's ways in, the status bar and Settings' Account page, open
        // the new inbox too.
        conflictInbox={
          sync
            ? (close) => <ConflictInbox onClose={close} sync={sync} />
            : undefined
        }
        runtime={runtime}
        settingsDialog={(settings) => (
          <NextSettings {...settings} atoms={atoms} />
        )}
        tabBar={
          <NextTabBar
            atoms={atoms}
            connectivity={connectivityAtom(props.lifecycle)}
            onOpenConflicts={() => setInboxOpen(true)}
            sync={syncAtom(sync)}
          />
        }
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
