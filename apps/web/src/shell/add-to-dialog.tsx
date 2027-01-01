import { playbookNameKey, tidyPlaybookName } from "@chalk/domain";
import { useState, type ReactNode } from "react";
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";

import { useFocusWhenAsked } from "../components/ask-to-type";
import { Icon } from "./kit/icons";
import { MenuIcon, type MenuIconName } from "./menus/menu-icons";
import { KeepKeys } from "./menus/menu-parts";
import "./add-to-dialog.css";

/** A place the Play can go: a Play group or a Playbook. */
export interface AddToPlace {
  readonly id: string;
  readonly name: string;
  readonly mark: ReactNode;
  readonly count?: string;
  /** The Play is here already. */
  readonly on?: boolean;
}

/**
 * Where a Play goes (ADR 0117), laid out as T3 Code's "Add to group" is: a
 * name for a new place, over the places there are. What is typed also
 * narrows the list, so a name he half remembers finds the one he has.
 */
export function AddToDialog({
  kind,
  icon,
  places,
  taken,
  onPick,
  onCreate,
  onClose,
}: {
  readonly kind: "group" | "playbook";
  readonly icon: MenuIconName;
  readonly places: readonly AddToPlace[];
  /** Every name in use, the ones the list leaves out included. */
  readonly taken: readonly string[];
  readonly onPick: (id: string) => void;
  readonly onCreate: (name: string) => void;
  readonly onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const input = useFocusWhenAsked("add-to");
  const name = tidyPlaybookName(draft);
  const key = playbookNameKey(name);
  const shown = places.filter((place) =>
    playbookNameKey(place.name).includes(key),
  );
  const clash = taken.find((other) => playbookNameKey(other) === key);
  // A place in the list answers for itself. One the list leaves out is named.
  const hidden =
    clash !== undefined &&
    !places.some((place) => playbookNameKey(place.name) === key);
  const canCreate = name.length > 0 && clash === undefined;
  return (
    <KeepKeys>
      <ModalOverlay
        className="add-to-scrim"
        isDismissable
        isOpen
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <Modal className="add-to-modal">
          <Dialog className="add-to">
            <header className="add-to-head">
              <MenuIcon name={icon} />
              <Heading className="add-to-title" slot="title">
                Add to {kind}
              </Heading>
              <Button
                aria-label="Close"
                className="kit-tile add-to-close"
                onPress={onClose}
              >
                <Icon name="close" />
              </Button>
            </header>
            <form
              className="add-to-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!canCreate) return;
                onClose();
                onCreate(name);
              }}
            >
              <div className="add-to-body">
                <input
                  aria-describedby={hidden ? "add-to-clash" : undefined}
                  aria-invalid={hidden}
                  aria-label={kind === "group" ? "Group name" : "Playbook name"}
                  className="add-to-name"
                  maxLength={80}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={
                    kind === "group" ? "Group name" : "Playbook name"
                  }
                  ref={input}
                  spellCheck={false}
                  type="text"
                  value={draft}
                />
                {hidden ? (
                  <p className="add-to-clash" id="add-to-clash">
                    {clash} is already on this device.
                  </p>
                ) : null}
                {shown.length > 0 ? (
                  <div
                    aria-label={kind === "group" ? "Groups" : "Playbooks"}
                    className="add-to-places"
                    role="group"
                  >
                    {shown.map((place) => (
                      <Button
                        aria-current={place.on ? "true" : undefined}
                        className="add-to-place"
                        key={place.id}
                        onPress={() => {
                          onClose();
                          if (!place.on) onPick(place.id);
                        }}
                      >
                        {place.mark}
                        <span className="add-to-place-name">{place.name}</span>
                        {place.count ? (
                          <span className="add-to-place-count">
                            {place.count}
                          </span>
                        ) : null}
                        {place.on ? <Icon name="check" /> : null}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>
              <footer className="add-to-foot">
                <Button className="pb-button" onPress={onClose}>
                  Cancel
                </Button>
                <Button
                  className="pb-button"
                  data-kind="primary"
                  isDisabled={!canCreate}
                  type="submit"
                >
                  Create {kind}
                </Button>
              </footer>
            </form>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </KeepKeys>
  );
}
