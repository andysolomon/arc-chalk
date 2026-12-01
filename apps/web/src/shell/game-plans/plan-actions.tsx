/**
 * What a plan on the list of Game Plans offers (W-000030): its "More" menu
 * of Rename, Duplicate and Delete, and the dialog each opens. They change
 * the plans through the page's `useGamePlans`, with the same domain edits
 * today's Game Plans workspace makes.
 */
import {
  duplicateGamePlan,
  renameGamePlan,
  type GamePlan,
} from "@chalk/domain";
import { useState } from "react";
import {
  Button,
  Dialog,
  Heading,
  Input,
  Label,
  Menu,
  MenuItem,
  ModalOverlay,
  Modal,
  Separator,
  TextField,
  type Key,
} from "react-aria-components";

import { askToType, useFocusWhenAsked } from "../../components/ask-to-type";
import type { GamePlansState } from "../../library/use-game-plans";
import { MoreTrigger } from "./plan-editing";

export type PlanAction = "rename" | "duplicate" | "delete";

/** A plan's "More" menu on the list of Game Plans. */
export function PlanMenu({
  name,
  onAction,
}: {
  readonly name: string;
  readonly onAction: (action: PlanAction) => void;
}) {
  const act = (key: Key) => {
    if (key === "rename") askToType("game-plan-rename");
    if (key === "duplicate") askToType("game-plan-copy");
    if (key === "rename" || key === "duplicate" || key === "delete") {
      onAction(key);
    }
  };
  return (
    <MoreTrigger kind="plan" label={`More for ${name}`}>
      <Menu aria-label={`More for ${name}`} className="gp-menu" onAction={act}>
        <MenuItem className="gp-menu-row" id="rename">
          Rename…
        </MenuItem>
        <MenuItem className="gp-menu-row" id="duplicate">
          Duplicate…
        </MenuItem>
        <Separator className="gp-menu-sep" />
        <MenuItem className="gp-menu-row" data-tone="danger" id="delete">
          Delete…
        </MenuItem>
      </Menu>
    </MoreTrigger>
  );
}

/** A name for the plan or its copy: the field, a Cancel and the button that saves it. */
function NameForm({
  title,
  initial,
  field,
  submit,
  onSave,
  onClose,
}: {
  readonly title: string;
  readonly initial: string;
  readonly field: "game-plan-rename" | "game-plan-copy";
  readonly submit: string;
  /**
   * Throws a GamePlanError's words when the name will not do, and rejects
   * when the plan could not be stored; either way the dialog says why.
   */
  readonly onSave: (name: string) => Promise<void>;
  readonly onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const [problem, setProblem] = useState<string>();
  const [saving, setSaving] = useState(false);
  const nameField = useFocusWhenAsked(field, { select: true });
  return (
    <form
      className="gp-form"
      onSubmit={(event) => {
        event.preventDefault();
        setSaving(true);
        // A name that will not do throws at once; a write that fails rejects.
        void Promise.resolve()
          .then(() => onSave(name))
          .then(onClose, (error: unknown) => {
            setSaving(false);
            setProblem(error instanceof Error ? error.message : String(error));
          });
      }}
    >
      <Heading className="gp-dialog-title" slot="title">
        {title}
      </Heading>
      <TextField
        className="gp-field"
        onChange={(value) => {
          setName(value);
          setProblem(undefined);
        }}
        value={name}
      >
        <Label className="gp-field-label">Plan name</Label>
        <Input className="gp-input" ref={nameField} />
      </TextField>
      {problem ? (
        <p className="gp-dialog-problem" role="alert">
          {problem}
        </p>
      ) : null}
      <div className="gp-dialog-foot">
        <Button className="gp-button" onPress={onClose}>
          Cancel
        </Button>
        <Button
          className="gp-button"
          data-kind="primary"
          isDisabled={!name.trim() || saving}
          type="submit"
        >
          {submit}
        </Button>
      </div>
    </form>
  );
}

/**
 * The dialog a plan's menu opens. Rename keeps the plan's Calls and its
 * Prepared Revision. Duplicate copies the Calls and Sections into a new
 * plan, not prepared, and opens it. Delete asks first; the Plays stay in
 * their Playbooks.
 */
export function PlanActionDialog({
  action,
  plan,
  state,
  now,
  onClose,
  onDeleted,
}: {
  readonly action: PlanAction;
  readonly plan: GamePlan;
  readonly state: GamePlansState;
  readonly now: () => number;
  readonly onClose: () => void;
  /** The plan is gone; the page opens another. */
  readonly onDeleted: (planId: string) => void;
}) {
  return (
    <ModalOverlay
      className="gp-scrim"
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className="gp-modal">
        <Dialog
          aria-label={
            action === "rename"
              ? "Rename Game Plan"
              : action === "duplicate"
                ? "Duplicate Game Plan"
                : "Delete Game Plan"
          }
          className="gp-dialog"
          role={action === "delete" ? "alertdialog" : "dialog"}
        >
          {action === "rename" ? (
            <NameForm
              field="game-plan-rename"
              initial={plan.name}
              onClose={onClose}
              onSave={async (name) => {
                // Checked here first, so a name that will not do says why.
                renameGamePlan(plan, name, now());
                await state.revise(plan.id, (current) =>
                  renameGamePlan(current, name, now()),
                );
              }}
              submit="Save"
              title="Rename Game Plan"
            />
          ) : action === "duplicate" ? (
            <NameForm
              field="game-plan-copy"
              initial={`${plan.name} copy`}
              onClose={onClose}
              onSave={async (name) => {
                const copy = duplicateGamePlan(plan, { name, nowMs: now() });
                await state.apply(copy);
                await state.open(copy.id);
              }}
              submit="Duplicate"
              title="Duplicate Game Plan"
            />
          ) : (
            <DeleteForm
              onClose={onClose}
              onDelete={async () => {
                await state.remove(plan.id);
                onDeleted(plan.id);
              }}
              planName={plan.name}
            />
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** Delete asks first, and stays open with the reason if the plan could not be deleted. */
function DeleteForm({
  planName,
  onDelete,
  onClose,
}: {
  readonly planName: string;
  readonly onDelete: () => Promise<void>;
  readonly onClose: () => void;
}) {
  const [problem, setProblem] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  return (
    <div className="gp-form">
      <Heading className="gp-dialog-title" slot="title">
        Delete {planName}?
      </Heading>
      <p className="gp-dialog-words">Its Plays stay in their Playbooks.</p>
      {problem ? (
        <p className="gp-dialog-problem" role="alert">
          {problem}
        </p>
      ) : null}
      <div className="gp-dialog-foot">
        <Button className="gp-button" onPress={onClose}>
          Keep
        </Button>
        <Button
          className="gp-button"
          data-kind="danger"
          isDisabled={deleting}
          onPress={() => {
            setDeleting(true);
            onDelete().then(onClose, (error: unknown) => {
              setDeleting(false);
              setProblem(
                error instanceof Error ? error.message : String(error),
              );
            });
          }}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}
