import type { PlayDocument } from "@chalk/domain";
import { buildRenderScene, buildSvgRenderScene } from "@chalk/render";
import type { ConflictInboxItem, SyncOrchestrator } from "@chalk/sync";
import { combinePlayDocuments } from "@chalk/sync";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";

import { playFrame } from "../components/export-diagram";
import { FieldDiagram } from "../components/field-diagram";
import { Icon } from "./kit/icons";
import "./conflict-inbox.css";

type Resolve = SyncOrchestrator["resolveConflict"];

const NOTE = "Both branches are kept. Unrelated Plays keep syncing.";
type Side = "local" | "remote";

/**
 * The redesign's Conflict Inbox (#280, W-000026), drawn from the Paper kit's
 * board 49: a dialog over the editor on a desktop and a full sheet on an
 * iPhone. It settles conflicts through `sync.resolveConflict`, as today's
 * inbox does, with the same buttons and the same rule for disabling them.
 * Sync's model takes the inbox to cover the editor, so it is modal.
 */
export function ConflictInbox({
  sync,
  onClose,
}: {
  readonly sync: SyncOrchestrator;
  readonly onClose: () => void;
}) {
  const [conflicts, setConflicts] = useState<readonly ConflictInboxItem[]>();
  useEffect(() => {
    let live = true;
    const load = () => {
      void sync.listConflicts().then((items) => {
        if (live) setConflicts(items);
      });
    };
    load();
    // A conflict that arrives while the inbox is open joins the list.
    let count = sync.getSnapshot().conflictCount;
    const stop = sync.subscribe(() => {
      const next = sync.getSnapshot().conflictCount;
      if (next === count) return;
      count = next;
      load();
    });
    return () => {
      live = false;
      stop();
    };
  }, [sync]);

  return (
    <ModalOverlay
      className="kit-inbox-scrim"
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="kit-inbox-modal">
        <Dialog className="kit-inbox">
          <header className="kit-inbox-head">
            <div className="kit-inbox-title">
              <Heading level={2} slot="title">
                Conflict Inbox
              </Heading>
              <p>{NOTE}</p>
            </div>
            <Button className="kit-inbox-close" onPress={onClose}>
              <Icon name="close" />
              <span className="kit-inbox-close-words">Close</span>
            </Button>
          </header>
          <p className="kit-inbox-sheet-note">{NOTE}</p>
          {conflicts === undefined ? null : conflicts.length === 0 ? (
            <div className="kit-inbox-empty">
              <p>No unresolved conflicts.</p>
              <Button className="kit-button" onPress={onClose}>
                Close
              </Button>
            </div>
          ) : (
            <InboxBody
              conflicts={conflicts}
              onResolve={async (id, resolution, options) => {
                await sync.resolveConflict(id, resolution, options);
                setConflicts(await sync.listConflicts());
              }}
            />
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function InboxBody({
  conflicts,
  onResolve,
}: {
  readonly conflicts: readonly ConflictInboxItem[];
  readonly onResolve: Resolve;
}) {
  const [activeId, setActiveId] = useState(conflicts[0]?.id);
  const [mode, setMode] = useState<"compare" | "combine">("compare");
  const [base, setBase] = useState<Side>("local");
  const [picks, setPicks] = useState<Picks>(NO_PICKS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const active = conflicts.find((item) => item.id === activeId) ?? conflicts[0];
  if (!active) return null;

  const local = active.localDocument;
  const remote = active.remoteDocument;
  const donor = base === "local" ? remote : local;
  const receiver = base === "local" ? local : remote;

  const settle = (...args: Parameters<Resolve>) => {
    setBusy(true);
    setError(undefined);
    onResolve(...args)
      .then(() => {
        setMode("compare");
        setPicks(NO_PICKS);
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : String(cause));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div className="kit-inbox-body">
      <div className="kit-inbox-plays">
        <span className="kit-inbox-count">
          {conflicts.length === 1 ? "1 Play" : `${conflicts.length} Plays`}
        </span>
        <ToggleButtonGroup
          aria-label="Plays in conflict"
          className="kit-inbox-play-list"
          disallowEmptySelection
          onSelectionChange={(keys: Set<Key>) => {
            const [key] = keys;
            if (typeof key !== "string") return;
            setActiveId(key);
            setMode("compare");
            setPicks(NO_PICKS);
          }}
          selectedKeys={[active.id]}
          selectionMode="single"
        >
          {conflicts.map((conflict) => (
            <ToggleButton
              className="kit-inbox-play"
              id={conflict.id}
              key={conflict.id}
            >
              <span className="kit-inbox-play-name">{conflict.playName}</span>
              <span className="kit-inbox-play-device">
                {conflict.remoteDeviceLabel ?? "Unknown device"}
              </span>
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>
      <div className="kit-inbox-main">
        <div className="kit-inbox-copies">
          <InboxCopy
            busy={busy}
            deviceLabel={active.localDeviceLabel}
            document={local}
            keep="Use this device's version"
            label="This device"
            onKeep={() => settle(active.id, "local")}
            onSelect={() => setBase("local")}
            selected={base === "local"}
            updatedAtMs={active.localUpdatedAtMs ?? active.createdAtMs}
          />
          <InboxCopy
            busy={busy}
            deviceLabel={active.remoteDeviceLabel}
            document={remote}
            keep="Use the other version"
            label="Other device"
            onKeep={() => settle(active.id, "remote")}
            onSelect={() => setBase("remote")}
            selected={base === "remote"}
            updatedAtMs={active.remoteUpdatedAtMs ?? active.createdAtMs}
          />
        </div>
        {mode === "combine" && donor && receiver ? (
          <div className="kit-inbox-combine">
            <p>
              Copy from the other branch onto{" "}
              {base === "local" ? "this device" : "the other device"}.
            </p>
            <PickLists donor={donor} onChange={setPicks} picks={picks} />
          </div>
        ) : null}
        {error ? (
          <p className="kit-inbox-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="kit-inbox-actions">
          <Button
            className="kit-button"
            isDisabled={busy}
            onPress={() => settle(active.id, "keep-both")}
          >
            Keep both as separate Plays
          </Button>
          {mode === "combine" ? (
            <Button
              className="kit-button"
              data-kind="primary"
              isDisabled={busy || !receiver || !donor}
              onPress={() => {
                if (!receiver || !donor) return;
                const combined = combinePlayDocuments(receiver, donor, {
                  playerIds: picks.players,
                  pathIds: picks.paths,
                  labelIds: picks.labels,
                  assignmentIds: picks.assignments,
                });
                settle(active.id, "combine", { combined });
              }}
            >
              Save combined Play
            </Button>
          ) : (
            <Button
              className="kit-button"
              data-kind="quiet"
              isDisabled={busy}
              onPress={() => setMode("combine")}
            >
              Combine manually
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * One copy of the Play: whose it is, when it was saved, its diagram, and
 * the button that keeps it. Pressing its head makes it the base Combine
 * manually copies onto, and the base carries a blue edge.
 */
function InboxCopy({
  label,
  document,
  deviceLabel,
  updatedAtMs,
  selected,
  keep,
  busy,
  onSelect,
  onKeep,
}: {
  readonly label: string;
  readonly document?: PlayDocument;
  readonly deviceLabel?: string;
  readonly updatedAtMs: number;
  readonly selected: boolean;
  readonly keep: string;
  readonly busy: boolean;
  readonly onSelect: () => void;
  readonly onKeep: () => void;
}) {
  return (
    <section
      aria-label={label}
      className="kit-inbox-copy"
      data-selected={selected || undefined}
    >
      <ToggleButton
        className="kit-inbox-copy-head"
        isSelected={selected}
        onChange={onSelect}
      >
        <span className="kit-inbox-copy-label">{label}</span>
        <span className="kit-inbox-copy-counts">
          {document
            ? `${document.players.length}P · ${document.paths.length}R`
            : "Diagram unavailable"}
        </span>
        <span className="kit-inbox-copy-device">
          {deviceLabel ?? "Unknown device"} ·{" "}
          {new Date(updatedAtMs).toLocaleString()}
        </span>
      </ToggleButton>
      <div aria-hidden="true" className="field-wrap kit-inbox-diagram">
        {document ? <CopyDiagram document={document} /> : null}
      </div>
      <div className="kit-inbox-copy-foot">
        <Button
          className="kit-button"
          isDisabled={busy || !document}
          onPress={onKeep}
        >
          {keep}
        </Button>
      </div>
    </section>
  );
}

/** The Play drawn the way the editor draws it, cropped to what it uses. */
function CopyDiagram({ document }: { readonly document: PlayDocument }) {
  const scene = useMemo(
    () => buildSvgRenderScene(buildRenderScene(document)),
    [document],
  );
  return <FieldDiagram camera={playFrame(scene)} scene={scene} />;
}

interface Picks {
  readonly players: readonly string[];
  readonly paths: readonly string[];
  readonly labels: readonly string[];
  readonly assignments: readonly string[];
}

const NO_PICKS: Picks = { players: [], paths: [], labels: [], assignments: [] };

function PickLists({
  donor,
  picks,
  onChange,
}: {
  readonly donor: PlayDocument;
  readonly picks: Picks;
  readonly onChange: (picks: Picks) => void;
}) {
  const groups: readonly {
    readonly key: keyof Picks;
    readonly label: string;
    readonly items: readonly { readonly id: string; readonly name: string }[];
  }[] = [
    {
      key: "players",
      label: "Players",
      items: donor.players.map((player) => ({
        id: player.id,
        name: player.label || player.role || player.id,
      })),
    },
    {
      key: "paths",
      label: "Routes",
      items: donor.paths.map((path) => ({ id: path.id, name: path.kind })),
    },
    {
      key: "labels",
      label: "Notes",
      items: donor.labels.map((label) => ({
        id: label.id,
        name: label.text || "Note",
      })),
    },
    {
      key: "assignments",
      label: "Assignments",
      items: donor.assignments.map((assignment) => ({
        id: assignment.id,
        name: assignment.text || assignment.id,
      })),
    },
  ];
  return (
    <>
      {groups.map(({ key, label, items }) => (
        <fieldset className="kit-inbox-picks" key={key}>
          <legend>{label}</legend>
          {items.map((item) => (
            <label key={item.id}>
              <input
                checked={picks[key].includes(item.id)}
                onChange={(event) => {
                  const selected = picks[key];
                  onChange({
                    ...picks,
                    [key]: event.target.checked
                      ? [...selected, item.id]
                      : selected.filter((id) => id !== item.id),
                  });
                }}
                type="checkbox"
              />
              {item.name}
            </label>
          ))}
        </fieldset>
      ))}
    </>
  );
}
