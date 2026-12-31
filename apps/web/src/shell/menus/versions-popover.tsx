import { useState, type RefObject } from "react";
import {
  Button,
  Dialog,
  Form,
  Heading,
  Input,
  Popover,
  TextField,
} from "react-aria-components";

import { agoStamp } from "../../components/ago-stamp";
import { askToType, useFocusWhenAsked } from "../../components/ask-to-type";
import type { VersionsParts } from "../chrome";
import { MenuIcon } from "./menu-icons";

function SnapshotForm({
  onDone,
  snapshot,
}: {
  onDone: () => void;
  snapshot: (label: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const field = useFocusWhenAsked("snapshot-name");
  const name = draft.trim();
  return (
    <Form
      className="nm-versions-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name) return;
        snapshot(name);
        onDone();
      }}
    >
      <TextField
        aria-label="Snapshot name"
        onChange={setDraft}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          onDone();
        }}
        value={draft}
      >
        <Input
          className="nm-input"
          placeholder="What this state is"
          ref={field}
          spellCheck={false}
        />
      </TextField>
      <div className="nm-versions-actions">
        <Button className="next-button" onPress={onDone}>
          Cancel
        </Button>
        <Button
          className="next-button next-button-primary"
          isDisabled={!name}
          type="submit"
        >
          Snapshot
        </Button>
      </div>
      <p className="nm-versions-hint">
        Lands in History with that name. No new row in the library.
      </p>
    </Form>
  );
}

/**
 * "Versions…" from the app menu, or ⌘S: every edit is already saved, so it
 * offers what makes a new thing, a Variation in the library or a Snapshot
 * in History, and the Snapshots this Play has.
 */
export function VersionsPopover({
  triggerRef,
  versions,
  onSaveAsVariant,
}: {
  triggerRef: RefObject<HTMLElement | null>;
  versions: VersionsParts;
  onSaveAsVariant?: () => void;
}) {
  const [naming, setNaming] = useState(false);
  const close = () => {
    setNaming(false);
    versions.onOpenChange(false);
  };
  return (
    <Popover
      className="kit-popover nm-popover nm-versions"
      isOpen={versions.open}
      offset={4}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      placement="bottom start"
      triggerRef={triggerRef}
    >
      <Dialog aria-label="Snapshots" className="nm-versions-body">
        <Heading className="nm-versions-title" slot="title">
          Snapshots
        </Heading>
        {naming ? (
          <SnapshotForm
            onDone={() => setNaming(false)}
            snapshot={versions.snapshot}
          />
        ) : (
          <div className="nm-versions-make">
            {onSaveAsVariant ? (
              <Button
                className="nm-versions-row"
                onPress={() => {
                  close();
                  onSaveAsVariant();
                }}
              >
                <MenuIcon name="plus" />
                <span>Save as variation</span>
              </Button>
            ) : null}
            <Button
              className="nm-versions-row"
              onPress={() => {
                askToType("snapshot-name");
                setNaming(true);
              }}
            >
              <MenuIcon name="clock" />
              <span>Snapshot</span>
            </Button>
          </div>
        )}
        {versions.list.length > 0 ? (
          <ul aria-label="Snapshots" className="nm-versions-list">
            {versions.list.map((version) => {
              const label = version.label ?? "Unnamed snapshot";
              return (
                <li className="nm-versions-item" key={version.id}>
                  <span className="nm-versions-name" title={label}>
                    {label}
                  </span>
                  <span className="nm-versions-ago">
                    {agoStamp(version.createdAtMs)}
                  </span>
                  <Button
                    aria-label={`Restore ${label}`}
                    className="next-button"
                    onPress={() => {
                      close();
                      versions.restore(version.id);
                    }}
                  >
                    Restore
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="nm-versions-hint">No snapshots yet.</p>
        )}
      </Dialog>
    </Popover>
  );
}
