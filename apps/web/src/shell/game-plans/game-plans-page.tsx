/**
 * Game Plans in the new shell (#280, W-000020), drawn from the Paper kit's
 * boards 08 (desktop) and 22 (iPad). The sibling of Playbooks: today's
 * editor hands the page its library, its Plays and the action that opens a
 * Play, and the page keeps the plans through `useGamePlans`, the same queue
 * today's Game Plans workspace writes through. A page with no field folds
 * its right panel into the page under 1024 px: the packet becomes a card
 * above the Calls. "Open Game Day reader" opens the reader in
 * `game-day-reader.tsx`.
 */
import {
  addCalls,
  assignCallCode,
  moveCallInSection,
  createGamePlan,
  defaultGamePlanSections,
  describeAddition,
  gamePlanSubtitle,
  nextFreeCallCode,
  planRows,
  playUnits,
  previewAddition,
  revisionStatus,
  setCallNote,
  setGamePlanDetails,
  unitName,
  type Formation,
  type GamePlan,
  type GamePlanRevision,
  type GamePlanRevisionSummary,
  type PlayUnit,
  type RevisionStatus,
} from "@chalk/domain";
import {
  gamePlanCallSheetHtml,
  gamePlanHandoutHtml,
  gamePlanWristbandHtml,
  type DiagramRenderer,
} from "@chalk/exports";
import type { PlaySearchProjection, PlaybookSummary } from "@chalk/local-db";
import type { Presentation } from "@chalk/render";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Disclosure,
  DisclosurePanel,
  Heading,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Modal,
  ModalOverlay,
  Popover,
  SearchField,
  Select,
  SelectValue,
  Text,
  TextField,
  type Selection,
} from "react-aria-components";

import {
  everyLibraryMember,
  type ChalkLibrary,
  type LibrarySnapshot,
} from "../../app/editor-runtime";
import { agoStamp } from "../../components/ago-stamp";
import { askToType, useFocusWhenAsked } from "../../components/ask-to-type";
import { openPrintWindow } from "../../components/print-window";
import {
  useGamePlans,
  type GamePlansState,
} from "../../library/use-game-plans";
import { prepareReportWords } from "../../library/prepare-report-words";
import { createThumbnailScheduler } from "../../library/thumbnail-scheduler";
import { Thumbnail } from "../playbooks/play-grid";
import { SegmentedControl } from "../kit/controls";
import { Icon } from "../kit/icons";
import { GameDayReader } from "./game-day-reader";
import { useGamePlansLayout, type GamePlansLayout } from "./page-layout";
import {
  CallMenu,
  GripMark,
  NewSection,
  SectionHead,
  type PlanEdit,
} from "./plan-editing";
import { PlanActionDialog, PlanMenu, type PlanAction } from "./plan-actions";
import {
  dropCall,
  moveKeys,
  useFirstPressAfterDrag,
  type CallDrag,
} from "./plan-moves";
import "./game-plans.css";

/** What today's editor gives the page: its library and how to open a Play. */
export interface GamePlansPageData {
  readonly library: ChalkLibrary;
  /** The open book: a new plan lives in it, and its Plays are listed first. */
  readonly snapshot: LibrarySnapshot;
  /** Every Play on this device, across its books. */
  readonly plays: readonly PlaySearchProjection[];
  readonly playbooks: readonly PlaybookSummary[];
  readonly formations: readonly Formation[];
  /** Draws a Play for the wristband and the handout. */
  readonly render: DiagramRenderer;
  /** How the Coach likes the field drawn, for the Game Day reader. */
  readonly presentation?: Presentation;
  readonly onOpen: (playId: string) => void;
  /** The shell's tab bar, with "Game Plans" current. */
  readonly tabBar: ReactNode;
  readonly now?: () => number;
}

function calls(count: number): string {
  return `${count} ${count === 1 ? "call" : "calls"}`;
}

/** Leaves a code or note still focused, so it commits before anything reads the plan. */
function leaveField() {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement) focused.blur();
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT")
  );
}

/** The plan's prepared revisions, oldest first, so the newest is the highest number. */
function useRevisionHistory(
  library: ChalkLibrary,
  plan: GamePlan | undefined,
): readonly GamePlanRevisionSummary[] {
  const [history, setHistory] = useState<{
    readonly key: string;
    readonly revisions: readonly GamePlanRevisionSummary[];
  }>();
  const key = plan ? `${plan.id}:${plan.preparedRevisionId ?? ""}` : "";
  const planId = plan?.id;
  useEffect(() => {
    if (!planId) return;
    let cancelled = false;
    void library
      .listGamePlanRevisions(planId)
      .then((revisions) => {
        if (cancelled) return;
        setHistory({
          key,
          revisions: [...revisions].sort(
            (left, right) => left.createdAtMs - right.createdAtMs,
          ),
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [key, library, planId]);
  return history?.key === key ? history.revisions : [];
}

type PacketState = "prepared" | "behind" | "unprepared";

interface Packet {
  readonly state: PacketState;
  readonly revisionNumber?: number;
  readonly text: string;
}

function packetOf(
  status: RevisionStatus,
  revision: GamePlanRevision | undefined,
  revisionNumber: number | undefined,
  nameOf: (playId: string) => string,
): Packet {
  if (!status.prepared || !revision) {
    return {
      state: "unprepared",
      text: "Not prepared yet. Prepare for game to freeze this plan for print and the Game Day reader.",
    };
  }
  const which =
    revisionNumber === undefined
      ? "The revision"
      : `Revision ${revisionNumber}`;
  const numbered = revisionNumber === undefined ? {} : { revisionNumber };
  if (!status.stale) {
    return {
      state: "prepared",
      ...numbered,
      text: `${which} is frozen for print and the Game Day reader.`,
    };
  }
  const changed = status.changedPlayIds.map(nameOf);
  const reasons = [
    changed.length > 0
      ? `${changed.slice(0, 3).join(", ")}${changed.length > 3 ? ` and ${changed.length - 3} more` : ""} changed since.`
      : undefined,
    status.missingPlayIds.length > 0
      ? `${status.missingPlayIds.length} ${status.missingPlayIds.length === 1 ? "Play is" : "Plays are"} missing.`
      : undefined,
    status.planChanged ? "The plan's Calls changed since." : undefined,
  ].filter(Boolean);
  return {
    state: "behind",
    ...numbered,
    text: `The plan is behind ${which}. ${reasons.join(" ")} Prepare for game again before you print.`,
  };
}

const PILL: Record<PacketState, string> = {
  prepared: "Prepared",
  behind: "Behind",
  unprepared: "Not prepared",
};

function PacketPill({ state }: { readonly state: PacketState }) {
  return (
    <span className="gp-pill" data-state={state}>
      {PILL[state]}
    </span>
  );
}

function OutputRow({
  label,
  hint,
  highlighted = false,
  isDisabled = false,
  onPress,
}: {
  readonly label: string;
  readonly hint?: string;
  readonly highlighted?: boolean;
  readonly isDisabled?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Button
      className="gp-output"
      data-highlighted={highlighted || undefined}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      <span>{label}</span>
      {hint ? <span className="gp-output-hint">{hint}</span> : null}
    </Button>
  );
}

/** The four rows the packet offers: three prints and the reader. */
function Outputs({
  layout,
  packet,
  onPrint,
  onRead,
}: {
  readonly layout: GamePlansLayout;
  readonly packet: Packet;
  readonly onPrint: (kind: "sheet" | "wristband" | "handout") => void;
  readonly onRead: () => void;
}) {
  const unprepared = packet.state === "unprepared";
  return (
    <div aria-label="Print outputs" className="gp-outputs" role="group">
      <OutputRow
        hint="PDF"
        isDisabled={unprepared}
        label="Call sheet (2-col)"
        onPress={() => onPrint("sheet")}
      />
      <OutputRow
        hint="3×5"
        isDisabled={unprepared}
        label="QB wristband"
        onPress={() => onPrint("wristband")}
      />
      <OutputRow
        hint="Letter"
        isDisabled={unprepared}
        label="Install handout"
        onPress={() => onPrint("handout")}
      />
      <OutputRow
        highlighted
        label="Open Game Day reader"
        onPress={onRead}
        {...(layout === "desk" ? { hint: "G" } : {})}
      />
    </div>
  );
}

/**
 * The plan list: each plan with its count of Calls and whether it is
 * prepared, and its "More" menu to rename, duplicate or delete it.
 */
function PlanList({
  plans,
  openId,
  onChoose,
  onAction,
  action,
}: {
  readonly plans: readonly GamePlan[];
  readonly openId: string | undefined;
  readonly onChoose: (planId: string) => void;
  readonly onAction: (planId: string, action: PlanAction) => void;
  readonly action: ReactNode;
}) {
  return (
    <nav aria-label="Plans" className="gp-plans">
      <div className="gp-plans-head">
        <span>Game Plans</span>
        {action}
      </div>
      {plans.map((plan) => (
        <div
          className="gp-plan-item"
          data-current={plan.id === openId || undefined}
          key={plan.id}
        >
          <Button
            aria-current={plan.id === openId ? "page" : undefined}
            className="gp-plan-row"
            onPress={() => onChoose(plan.id)}
          >
            <span className="gp-plan-name">{plan.name}</span>
            <span className="gp-plan-sub">
              {calls(plan.calls.length)} ·{" "}
              {plan.preparedRevisionId ? "Prepared" : "Not prepared yet"}
            </span>
          </Button>
          <PlanMenu
            name={plan.name}
            onAction={(chosen) => onAction(plan.id, chosen)}
          />
        </div>
      ))}
    </nav>
  );
}

/** "+": names a new plan for one side of the ball and its opponent. */
function NewPlanDialog({
  trigger,
  onCreate,
}: {
  readonly trigger: ReactNode;
  readonly onCreate: (input: {
    readonly name: string;
    readonly unit: PlayUnit;
    readonly opponent: string;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<PlayUnit>("offense");
  const [opponent, setOpponent] = useState("");
  // The name field takes focus only when the Coach pressed "+" to type one.
  const nameField = useFocusWhenAsked("game-plan-name");
  return (
    <DialogTrigger
      onOpenChange={(open) => {
        if (!open) {
          setName("");
          setOpponent("");
        }
      }}
    >
      {trigger}
      <ModalOverlay className="gp-scrim" isDismissable>
        <Modal className="gp-modal">
          <Dialog aria-label="New Game Plan" className="gp-dialog">
            {({ close }) => (
              <form
                className="gp-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!name.trim()) return;
                  onCreate({ name, unit, opponent });
                  close();
                }}
              >
                <Heading className="gp-dialog-title" slot="title">
                  New Game Plan
                </Heading>
                <TextField className="gp-field" onChange={setName} value={name}>
                  <Label className="gp-field-label">Plan name</Label>
                  <Input
                    className="gp-input"
                    placeholder="Week 4 vs Central"
                    ref={nameField}
                  />
                </TextField>
                <div className="gp-field">
                  <span className="gp-field-label">Coordinator</span>
                  <SegmentedControl
                    label="Coordinator"
                    onChange={(choice) =>
                      setUnit(
                        playUnits.find(
                          ({ name: unitLabel }) => unitLabel === choice,
                        )?.id ?? "offense",
                      )
                    }
                    options={playUnits.map(({ name: unitLabel }) => unitLabel)}
                    value={unitName(unit)}
                  />
                </div>
                <TextField
                  className="gp-field"
                  onChange={setOpponent}
                  value={opponent}
                >
                  <Label className="gp-field-label">Opponent</Label>
                  <Input className="gp-input" placeholder="Central" />
                </TextField>
                <div className="gp-dialog-foot">
                  <Button className="gp-button" onPress={close}>
                    Cancel
                  </Button>
                  <Button
                    className="gp-button"
                    data-kind="primary"
                    isDisabled={!name.trim()}
                    type="submit"
                  >
                    Create plan
                  </Button>
                </div>
              </form>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}

const SCOPES = ["This Playbook", "All Playbooks"] as const;
/** The picker's unit filter, worded as the Playbooks page's Unit chip. */
const UNITS = ["All", "Offense", "Defense"] as const;

/** "+ Add calls": picks Plays from this book or every book, into one Section. */
function AddCallsDialog({
  layout,
  library,
  members,
  bookNames,
  plan,
  state,
  now,
  defaultSectionId,
  triggerLabel = "+ Add calls",
}: {
  readonly layout: GamePlansLayout;
  readonly library: ChalkLibrary;
  readonly members: readonly PlaySearchProjection[];
  readonly bookNames: ReadonlyMap<string, string>;
  readonly plan: GamePlan;
  readonly state: GamePlansState;
  readonly now: () => number;
  readonly defaultSectionId?: string;
  readonly triggerLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [unit, setUnit] = useState<(typeof UNITS)[number]>("All");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [sectionId, setSectionId] = useState<string | undefined>(
    defaultSectionId,
  );
  const thumbnails = useMemo(
    () => createThumbnailScheduler(library),
    [library],
  );
  useEffect(() => () => thumbnails.dispose(), [thumbnails]);
  const section =
    plan.sections.find(({ id }) => id === sectionId) ?? plan.sections[0];
  const text = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      members
        .filter(
          (member) =>
            state.pickScope === "all" || member.playbookId === plan.playbookId,
        )
        .filter(
          (member) =>
            unit === "All" ||
            member.unit === (unit === "Defense" ? "defense" : "offense"),
        )
        .filter(
          (member) =>
            !text ||
            member.name.toLowerCase().includes(text) ||
            member.tags.some((tag) => tag.toLowerCase().includes(text)),
        )
        .sort(
          (left, right) =>
            Number(left.unit !== plan.unit) -
              Number(right.unit !== plan.unit) ||
            left.name.localeCompare(right.name),
        ),
    [members, plan.playbookId, plan.unit, state.pickScope, text, unit],
  );
  const preview = previewAddition(plan, [...picked]);
  /** A Play the plan already calls, with the number it answers to. */
  const called = useMemo(
    () => new Map(plan.calls.map((call) => [call.playId, call.code])),
    [plan.calls],
  );
  return (
    <DialogTrigger
      onOpenChange={(open) => {
        if (open) {
          setSectionId(defaultSectionId);
        } else {
          setPicked(new Set());
          setQuery("");
          setUnit("All");
        }
      }}
    >
      <Button className="gp-button" onPress={leaveField}>
        {triggerLabel}
      </Button>
      <ModalOverlay className="gp-scrim" isDismissable>
        <Modal className="gp-modal" data-layout={layout}>
          <Dialog aria-label="Add calls" className="gp-dialog gp-picker">
            {({ close }) => (
              <>
                <Heading className="gp-dialog-title" slot="title">
                  Add calls to {plan.name}
                </Heading>
                <SegmentedControl
                  label="Look in"
                  onChange={(choice) =>
                    state.choosePickScope(
                      choice === "All Playbooks" ? "all" : "book",
                    )
                  }
                  options={SCOPES}
                  value={state.pickScope === "all" ? SCOPES[1] : SCOPES[0]}
                />
                <SegmentedControl
                  label="Unit"
                  onChange={(choice) => {
                    const next = UNITS.find((each) => each === choice);
                    if (next) setUnit(next);
                  }}
                  options={UNITS}
                  value={unit}
                />
                <SearchField
                  aria-label="Search plays"
                  className="gp-search"
                  onChange={setQuery}
                  value={query}
                >
                  <Input
                    className="gp-input"
                    placeholder="Search plays and tags"
                    spellCheck={false}
                  />
                </SearchField>
                <ListBox
                  aria-label="Plays"
                  className="gp-pick-list"
                  onSelectionChange={(keys: Selection) =>
                    setPicked(
                      keys === "all"
                        ? new Set(shown.map(({ playId }) => playId))
                        : new Set([...keys].map(String)),
                    )
                  }
                  renderEmptyState={() => (
                    <span className="gp-pick-empty">No Plays match</span>
                  )}
                  selectedKeys={picked}
                  selectionMode="multiple"
                >
                  {shown.map((member) => {
                    const book =
                      member.playbookId === plan.playbookId
                        ? undefined
                        : bookNames.get(member.playbookId);
                    const code = called.get(member.playId);
                    const inPlan =
                      code === undefined
                        ? undefined
                        : code
                          ? `In the plan as ${code}`
                          : "In the plan";
                    return (
                      <ListBoxItem
                        className="gp-pick-row"
                        id={member.playId}
                        key={member.playId}
                        textValue={member.name}
                      >
                        <span aria-hidden="true" className="gp-pick-box">
                          <Icon name="check" />
                        </span>
                        <span aria-hidden="true" className="gp-pick-thumb">
                          <Thumbnail
                            play={member}
                            urlFor={(request, signal) =>
                              thumbnails.urlFor(request, signal)
                            }
                          />
                        </span>
                        <span className="gp-pick-info">
                          <Text className="gp-pick-name" slot="label">
                            {member.name}
                          </Text>
                          <Text className="gp-pick-sub" slot="description">
                            {[unitName(member.unit), book, inPlan]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                        </span>
                      </ListBoxItem>
                    );
                  })}
                </ListBox>
                {plan.sections.length > 0 ? (
                  <Select
                    aria-label="Section"
                    className="gp-select"
                    onSelectionChange={(key) => {
                      if (key !== null) setSectionId(String(key));
                    }}
                    selectedKey={section?.id ?? null}
                  >
                    <Button className="gp-chip">
                      <span aria-hidden="true">Section:</span>
                      <SelectValue />
                      <Icon name="chevronDown" />
                    </Button>
                    <Popover className="gp-popover" offset={4}>
                      <ListBox className="gp-menu">
                        {plan.sections.map((choice) => (
                          <ListBoxItem
                            className="gp-menu-row"
                            id={choice.id}
                            key={choice.id}
                            textValue={choice.name}
                          >
                            {choice.name}
                          </ListBoxItem>
                        ))}
                      </ListBox>
                    </Popover>
                  </Select>
                ) : null}
                <div className="gp-dialog-foot">
                  <span className="gp-pick-preview" data-preview>
                    {describeAddition(preview, section?.name)}
                  </span>
                  <Button className="gp-button" onPress={close}>
                    Cancel
                  </Button>
                  <Button
                    className="gp-button"
                    data-kind="primary"
                    isDisabled={preview.total === 0}
                    onPress={() => {
                      void state.revise(plan.id, (current) => {
                        const existingIds = new Set(
                          current.calls.map(({ id }) => id),
                        );
                        const stamp = now();
                        const added = addCalls(current, [...picked], {
                          nowMs: stamp,
                          ...(section ? { sectionId: section.id } : {}),
                        });
                        let next = added.plan;
                        for (const callId of added.callIds) {
                          if (existingIds.has(callId)) continue;
                          const assigned = assignCallCode(
                            next,
                            callId,
                            nextFreeCallCode(next),
                            stamp,
                          );
                          if (assigned.ok) next = assigned.plan;
                        }
                        return next;
                      });
                      close();
                    }}
                  >
                    {preview.total === 0
                      ? "Add calls"
                      : `Add ${preview.total} to plan`}
                  </Button>
                </div>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}

/** A call's code, as the board draws it: a chip the Coach types into on a desk. */
function CodeChip({
  code,
  name,
  editable,
  refusal,
  onCommit,
  onEdit,
}: {
  readonly code: string;
  readonly name: string;
  readonly editable: boolean;
  /** Counts the numbers the plan refused for this call; unset while none was. */
  readonly refusal: number | undefined;
  readonly onCommit: (code: string) => void;
  /** The Coach is typing a number again. */
  readonly onEdit: () => void;
}) {
  const [draft, setDraft] = useState(code);
  const [shown, setShown] = useState(code);
  if (shown !== code) {
    setShown(code);
    setDraft(code);
  }
  // A number the plan refused was never saved, so the chip goes back to the
  // one the plan holds. Left in the chip it would read as the call's number
  // while the wristband printed another.
  const [refused, setRefused] = useState(refusal);
  if (refused !== refusal) {
    setRefused(refusal);
    if (refusal !== undefined) setDraft(code);
  }
  if (!editable) return <span className="gp-code">{code}</span>;
  return (
    <input
      aria-label={`Call number for ${name}`}
      className="gp-code"
      onBlur={() => {
        if (draft !== code) onCommit(draft);
      }}
      onChange={(event) => {
        setDraft(event.target.value);
        onEdit();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          setDraft(code);
          event.currentTarget.blur();
        }
      }}
      placeholder="#"
      spellCheck={false}
      value={draft}
    />
  );
}

function NoteInput({
  note,
  name,
  onCommit,
}: {
  readonly note: string;
  readonly name: string;
  readonly onCommit: (note: string) => void;
}) {
  const [draft, setDraft] = useState(note);
  const [shown, setShown] = useState(note);
  if (shown !== note) {
    setShown(note);
    setDraft(note);
  }
  return (
    <input
      aria-label={`Note for ${name}`}
      className="gp-note"
      onBlur={() => {
        if (draft !== note) onCommit(draft);
      }}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          setDraft(note);
          event.currentTarget.blur();
        }
      }}
      placeholder="Add a note"
      spellCheck={false}
      value={draft}
    />
  );
}

/** What the Coach typed about the game, kept on the plan. */
function DetailInput({
  label,
  value,
  placeholder,
  onCommit,
}: {
  readonly label: string;
  readonly value: string;
  readonly placeholder: string;
  readonly onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setDraft(value);
  }
  return (
    <label className="gp-field">
      <span className="gp-field-label">{label}</span>
      <input
        className="gp-input"
        onBlur={() => {
          if (draft !== value) onCommit(draft);
        }}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        placeholder={placeholder}
        spellCheck={false}
        value={draft}
      />
    </label>
  );
}

function Fold({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Disclosure className="gp-fold">
      {({ isExpanded }) => (
        <>
          <Heading className="gp-fold-head" level={3}>
            <Button className="gp-fold-trigger" slot="trigger">
              <span>{title}</span>
              <Icon name={isExpanded ? "minus" : "plus"} />
            </Button>
          </Heading>
          <DisclosurePanel className="gp-fold-body">{children}</DisclosurePanel>
        </>
      )}
    </Disclosure>
  );
}

export function GamePlansPage({
  library,
  snapshot,
  plays: everyPlay,
  playbooks,
  formations,
  render,
  presentation,
  onOpen,
  tabBar,
  now = Date.now,
}: GamePlansPageData) {
  const layout = useGamePlansLayout();
  const desk = layout === "desk";
  // A phone numbers, notes and moves its Calls as a desk does, by menu.
  const phone = layout === "phone";
  const state = useGamePlans(library);
  const [reading, setReading] = useState(false);
  /**
   * Why a call's number was refused. It stays under that call until the
   * Coach types a number for it again.
   */
  const [codeNotice, setCodeNotice] = useState<{
    readonly callId: string;
    readonly text: string;
    /** Counts refusals, so the chip resets on each one. */
    readonly count: number;
  }>();
  /** The plan as a removal left it, and the plan before it, while Undo can put it back. */
  const [undo, setUndo] = useState<{
    readonly text: string;
    readonly before: GamePlan;
    readonly after: GamePlan;
  }>();
  const [drag, setDrag] = useState<CallDrag>();
  const [dropOn, setDropOn] = useState<string>();
  const firstPressAfterDrag = useFirstPressAfterDrag();
  /** The dialog a plan's "More" menu opened, and the plan it is for. */
  const [planAction, setPlanAction] = useState<{
    readonly action: PlanAction;
    readonly planId: string;
  }>();
  const plan = state.openPlan;
  const revision =
    plan && state.revision?.id === plan.preparedRevisionId
      ? state.revision
      : undefined;

  // A plan is always open when there is one, as the boards draw it.
  const { open, plans } = state;
  const opening = useRef<string>(undefined);
  useEffect(() => {
    const first = plans[0];
    if (plan || !first || opening.current === first.id) return;
    opening.current = first.id;
    void open(first.id);
  }, [open, plan, plans]);

  const members = useMemo(
    () => everyLibraryMember(snapshot, everyPlay),
    [everyPlay, snapshot],
  );
  const memberById = useMemo(
    () => new Map(members.map((member) => [member.playId, member])),
    [members],
  );
  const bookNames = useMemo(
    () => new Map(playbooks.map((book) => [book.id, book.name])),
    [playbooks],
  );
  const formationsById = useMemo(
    () => new Map(formations.map((formation) => [formation.id, formation])),
    [formations],
  );
  /** A Play from another book carries that book's name, as today's plan does. */
  const nameOf = useCallback(
    (playId: string): string | undefined => {
      const member = memberById.get(playId);
      const frozen = revision?.plays.find((entry) => entry.playId === playId);
      const name = member?.name ?? frozen?.document.name;
      if (name === undefined) return undefined;
      const book = member?.playbookId ?? frozen?.document.playbookId;
      const other =
        plan && book !== undefined && book !== plan.playbookId
          ? bookNames.get(book)
          : undefined;
      return other ? `${name} (${other})` : name;
    },
    [bookNames, memberById, plan, revision],
  );
  const names = useMemo(() => {
    const known = new Map<string, string>();
    for (const call of plan?.calls ?? []) {
      const name = nameOf(call.playId);
      if (name !== undefined) known.set(call.playId, name);
    }
    return known;
  }, [nameOf, plan]);

  const history = useRevisionHistory(library, plan);
  const revisionNumber = revision
    ? history.findIndex(({ id }) => id === revision.id) + 1 || undefined
    : undefined;
  const status = useMemo(
    () =>
      plan
        ? revisionStatus(
            plan,
            revision,
            new Map(
              members.map((member) => [member.playId, member.documentHash]),
            ),
          )
        : undefined,
    [members, plan, revision],
  );
  const packet =
    plan && status
      ? packetOf(
          status,
          revision,
          revisionNumber,
          (playId) => nameOf(playId) ?? "A Play",
        )
      : undefined;

  const openReader = useCallback(() => {
    leaveField();
    setReading(true);
  }, []);
  useEffect(() => {
    if (reading || !plan) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== "g" && event.key !== "G") return;
      if (isTyping(event.target) || document.querySelector("[role=dialog]")) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      openReader();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [openReader, plan, reading]);

  const print = (kind: "sheet" | "wristband" | "handout") => {
    if (!revision) return;
    const html =
      kind === "sheet"
        ? gamePlanCallSheetHtml(revision, {})
        : kind === "wristband"
          ? gamePlanWristbandHtml(revision, { render })
          : gamePlanHandoutHtml(revision, {
              concepts: snapshot.concepts,
              formations,
              render,
              year: new Date(now()).getFullYear(),
            });
    openPrintWindow(html);
  };

  const commitCode = (callId: string, code: string) => {
    if (!plan) return;
    void state.revise(plan.id, (current) => {
      const result = assignCallCode(current, callId, code, now());
      if (!result.ok) {
        const holder = current.calls.find(
          ({ id }) => id === result.holderCallId,
        );
        setCodeNotice((last) => ({
          callId,
          text: `${result.reason} It belongs to ${holder ? (nameOf(holder.playId) ?? "another call") : "another call"}.`,
          count: (last?.count ?? 0) + 1,
        }));
        return current;
      }
      setCodeNotice((last) => (last?.callId === callId ? undefined : last));
      return result.plan;
    });
  };

  const edit: PlanEdit | undefined = plan
    ? {
        now,
        revise: (change) => void state.revise(plan.id, change),
        removeWithUndo: (text, change) => {
          let before: GamePlan | undefined;
          void state
            .revise(plan.id, (current) => {
              before = current;
              return change(current);
            })
            .then((after) => {
              if (before && after && after !== before) {
                setUndo({ text, before, after });
              }
            });
        },
      }
    : undefined;
  const undoing = undo && plan === undo.after ? undo : undefined;
  const putBack = () => {
    if (!plan || !undoing) return;
    void state.revise(plan.id, (current) =>
      current === undoing.after
        ? { ...undoing.before, updatedAtMs: now() }
        : current,
    );
    setUndo(undefined);
  };
  const endDrag = () => {
    setDrag(undefined);
    setDropOn(undefined);
  };

  const create = (input: {
    readonly name: string;
    readonly unit: PlayUnit;
    readonly opponent: string;
  }) => {
    const created = createGamePlan({
      playbookId: snapshot.playbook.id,
      name: input.name,
      unit: input.unit,
      opponent: input.opponent,
      gameLabel: "",
      nowMs: now(),
      sections: defaultGamePlanSections[input.unit],
    });
    opening.current = created.id;
    void state.apply(created).then(() => state.open(created.id));
  };

  if (reading && plan) {
    return (
      <div className="gp-shell" data-layout={layout}>
        <GameDayReader
          formationOf={(playId, play) => {
            const id =
              play?.formationSource?.formationId ??
              memberById.get(playId)?.formationId;
            return id ? formationsById.get(id)?.name : undefined;
          }}
          layout={layout}
          library={library}
          names={names}
          onClose={() => setReading(false)}
          onOpenPlay={onOpen}
          plan={plan}
          {...(presentation ? { presentation } : {})}
          {...(revision ? { revision } : {})}
          {...(revisionNumber === undefined ? {} : { revisionNumber })}
        />
      </div>
    );
  }

  const newPlan = (label: ReactNode, className: string, aria?: string) => (
    <NewPlanDialog
      onCreate={create}
      trigger={
        <Button
          aria-label={aria}
          className={className}
          onPress={() => askToType("game-plan-name")}
        >
          {label}
        </Button>
      }
    />
  );
  const planList = (then?: () => void) => (
    <PlanList
      action={newPlan(
        <Icon name="plus" />,
        "gp-tile gp-plans-add",
        "New Game Plan",
      )}
      onAction={(planId, action) => {
        leaveField();
        // The drawer on a phone or an iPad closes under the dialog.
        then?.();
        setPlanAction({ action, planId });
      }}
      onChoose={(planId) => {
        leaveField();
        setCodeNotice(undefined);
        void state.open(planId);
        then?.();
      }}
      openId={plan?.id}
      plans={state.plans}
    />
  );
  const acting = planAction
    ? state.plans.find(({ id }) => id === planAction.planId)
    : undefined;
  const planDialog =
    planAction && acting ? (
      <PlanActionDialog
        action={planAction.action}
        key={`${planAction.action}:${acting.id}`}
        now={now}
        onClose={() => setPlanAction(undefined)}
        onDeleted={(planId) => {
          if (planId !== plan?.id) return;
          const next = state.plans.find(({ id }) => id !== planId);
          if (!next) return;
          opening.current = next.id;
          void state.open(next.id);
        }}
        plan={acting}
        state={state}
      />
    ) : null;

  const subtitle = plan
    ? [
        unitName(plan.unit),
        gamePlanSubtitle(plan) || undefined,
        calls(plan.calls.length),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const preparedWhen =
    revision && revisionNumber !== undefined
      ? `Revision ${revisionNumber} prepared ${agoStamp(revision.createdAtMs, now())}`
      : revision
        ? `Prepared ${agoStamp(revision.createdAtMs, now())}`
        : "Not prepared yet";

  const prepare = plan ? (
    <Button
      className="gp-button"
      data-kind="primary"
      isDisabled={state.busy || plan.calls.length === 0}
      onPress={() => {
        // The packet carries a number or a note still being typed.
        leaveField();
        // The packet's own line says a plain Prepare froze the plan. When
        // it carried a Play from the last revision or could not find one,
        // it says so too, in today's words, until another plan is opened.
        void state
          .prepare(plan, now())
          .then((result) =>
            state.setReport(
              result.carriedPlayIds.length || result.missingPlayIds.length
                ? prepareReportWords(result)
                : undefined,
            ),
          );
      }}
    >
      Prepare for game
    </Button>
  ) : null;
  const actions = plan ? (
    <>
      <AddCallsDialog
        bookNames={bookNames}
        layout={layout}
        library={library}
        members={members}
        now={now}
        plan={plan}
        state={state}
      />
      {prepare}
    </>
  ) : null;

  const packetHead = packet ? (
    <div className="gp-packet-head">
      <div className="gp-packet-title">
        <span className="gp-packet-name">Prepared packet</span>
        {desk ? null : (
          <span
            className="gp-packet-text"
            data-state={packet.state}
            role="status"
          >
            {packet.text}
          </span>
        )}
      </div>
      <PacketPill state={packet.state} />
    </div>
  ) : null;
  /** What the last Prepare did, under the packet's own line. */
  const prepareReport = state.report ? (
    <p className="gp-packet-report" role="status">
      {state.report}
    </p>
  ) : null;

  const sections = plan
    ? planRows(
        plan,
        () => undefined,
        (playId) => nameOf(playId),
      )
    : [];

  const body = plan ? (
    <>
      <div className="gp-head">
        {desk ? null : (
          <DialogTrigger>
            <Button aria-label="Plans" className="gp-tile">
              <svg
                aria-hidden="true"
                className="kit-icon"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.45}
                viewBox="0 0 16 16"
              >
                <rect height="11" rx="1.5" width="12" x="2" y="2.5" />
                <path d="M6 2.5v11" />
              </svg>
            </Button>
            <ModalOverlay className="gp-scrim" isDismissable>
              <Modal className="gp-drawer">
                <Dialog aria-label="Plans" className="gp-drawer-body">
                  {({ close }) => planList(close)}
                </Dialog>
              </Modal>
            </ModalOverlay>
          </DialogTrigger>
        )}
        <div className="gp-title">
          <Heading className="gp-title-name" level={1}>
            {plan.name}
          </Heading>
          <span className="gp-title-sub">
            {subtitle} · <span className="gp-title-when">{preparedWhen}</span>
          </span>
        </div>
        {desk ? <div className="gp-head-actions">{actions}</div> : null}
      </div>
      {desk ? null : <div className="gp-actions-row">{actions}</div>}
      {desk || !packet ? null : (
        <section aria-label="Prepared packet" className="gp-packet-card">
          {packetHead}
          {prepareReport}
          <Outputs
            layout={layout}
            onPrint={print}
            onRead={openReader}
            packet={packet}
          />
        </section>
      )}
      {plan.calls.length === 0 ? (
        <div className="gp-empty">
          <Heading className="gp-empty-title" level={2}>
            No calls yet
          </Heading>
          <span className="gp-empty-text">
            Add calls from your Playbooks. Each one gets a number you can
            change.
          </span>
        </div>
      ) : null}
      {sections.map((section) => {
        const sectionId = section.sectionId;
        const editing = (desk || phone) && edit !== undefined;
        return (
          <section
            aria-label={section.name}
            className="gp-section"
            key={sectionId ?? "loose"}
            onDragOver={(event) => {
              if (drag && sectionId) event.preventDefault();
            }}
            onDrop={(event) => {
              if (!drag || !sectionId || !edit) return;
              event.preventDefault();
              edit.revise((current) =>
                dropCall(current, drag, sectionId, undefined, now()),
              );
              endDrag();
            }}
          >
            {editing && sectionId ? (
              <SectionHead
                count={calls(section.calls.length)}
                edit={edit}
                index={plan.sections.findIndex(({ id }) => id === sectionId)}
                name={section.name}
                plan={plan}
                sectionId={sectionId}
              />
            ) : (
              <div className="gp-section-head">
                <Heading className="gp-section-name" level={2}>
                  {section.name}
                </Heading>
                <span className="gp-section-count">
                  {calls(section.calls.length)}
                </span>
              </div>
            )}
            {section.calls.length === 0 ? (
              <div className="gp-section-empty">
                <p className="gp-section-empty-text">
                  No calls in this Section yet.
                </p>
                {sectionId ? (
                  <AddCallsDialog
                    bookNames={bookNames}
                    defaultSectionId={sectionId}
                    layout={layout}
                    library={library}
                    members={members}
                    now={now}
                    plan={plan}
                    state={state}
                    triggerLabel="Add calls"
                  />
                ) : null}
              </div>
            ) : null}
            {section.calls.map((row, index) => {
              const member = memberById.get(row.playId);
              const formation = member?.formationId
                ? formationsById.get(member.formationId)?.name
                : undefined;
              const name = row.missing ? "Missing play" : row.name;
              const rowKey = `${sectionId ?? "loose"}:${row.callId}`;
              return (
                <div
                  className="gp-call"
                  data-call-id={row.callId}
                  data-dragging={drag?.callId === row.callId || undefined}
                  data-drop={dropOn === rowKey || undefined}
                  key={rowKey}
                  onDragLeave={() => {
                    if (dropOn === rowKey) setDropOn(undefined);
                  }}
                  onDragOver={(event) => {
                    if (!drag || !sectionId) return;
                    event.preventDefault();
                    event.stopPropagation();
                    if (dropOn !== rowKey) setDropOn(rowKey);
                  }}
                  onDrop={(event) => {
                    if (!drag || !sectionId || !edit) return;
                    event.preventDefault();
                    event.stopPropagation();
                    edit.revise((current) =>
                      dropCall(current, drag, sectionId, index, now()),
                    );
                    endDrag();
                  }}
                  onKeyDown={(event) => {
                    if (!editing || !sectionId) return;
                    moveKeys(event, (direction) =>
                      edit.revise((current) =>
                        moveCallInSection(
                          current,
                          sectionId,
                          row.callId,
                          direction,
                          now(),
                        ),
                      ),
                    );
                  }}
                >
                  {editing && desk ? (
                    <span
                      aria-hidden="true"
                      className="gp-call-grip"
                      draggable
                      onDragEnd={endDrag}
                      onDragStart={(event) => {
                        event.dataTransfer.setData("text/plain", row.callId);
                        event.dataTransfer.effectAllowed = "move";
                        const shown = event.currentTarget.closest(".gp-call");
                        if (shown)
                          event.dataTransfer.setDragImage(shown, 24, 22);
                        leaveField();
                        setDrag({
                          callId: row.callId,
                          ...(sectionId ? { fromSectionId: sectionId } : {}),
                        });
                      }}
                      title="Drag to move this call"
                    >
                      <GripMark />
                    </span>
                  ) : null}
                  <CodeChip
                    code={row.code}
                    editable={desk || phone}
                    name={name}
                    onCommit={(code) => commitCode(row.callId, code)}
                    onEdit={() =>
                      setCodeNotice((last) =>
                        last?.callId === row.callId ? undefined : last,
                      )
                    }
                    refusal={
                      codeNotice?.callId === row.callId
                        ? codeNotice.count
                        : undefined
                    }
                  />
                  {phone ? (
                    <>
                      <Button
                        aria-label={`Edit ${name}`}
                        className="gp-call-open"
                        isDisabled={row.missing}
                        onPress={() => {
                          leaveField();
                          onOpen(row.playId);
                        }}
                      >
                        <span className="gp-call-title">
                          <span className="gp-call-name">{name}</span>
                          <span className="gp-call-sub">
                            {formation ?? "No formation"}
                          </span>
                        </span>
                      </Button>
                      {editing ? (
                        <CallMenu
                          callId={row.callId}
                          count={section.calls.length}
                          edit={edit}
                          index={index}
                          name={name}
                          plan={plan}
                          sectionId={sectionId}
                        />
                      ) : null}
                      <NoteInput
                        name={name}
                        note={row.note ?? ""}
                        onCommit={(note) =>
                          void state.revise(plan.id, (current) =>
                            setCallNote(current, row.callId, note, now()),
                          )
                        }
                      />
                    </>
                  ) : desk ? (
                    <>
                      <div className="gp-call-title">
                        <span className="gp-call-name">{name}</span>
                        <span className="gp-call-sub">
                          {formation ?? "No formation"}
                        </span>
                      </div>
                      <NoteInput
                        name={name}
                        note={row.note ?? ""}
                        onCommit={(note) =>
                          void state.revise(plan.id, (current) =>
                            setCallNote(current, row.callId, note, now()),
                          )
                        }
                      />
                      <Button
                        aria-label={`Edit ${name}`}
                        className="gp-call-edit"
                        isDisabled={row.missing}
                        onPress={() => {
                          leaveField();
                          onOpen(row.playId);
                        }}
                      >
                        Edit ›
                      </Button>
                      {editing ? (
                        <CallMenu
                          callId={row.callId}
                          count={section.calls.length}
                          edit={edit}
                          index={index}
                          name={name}
                          plan={plan}
                          sectionId={sectionId}
                        />
                      ) : null}
                    </>
                  ) : (
                    <Button
                      aria-label={`Edit ${name}`}
                      className="gp-call-open"
                      isDisabled={row.missing}
                      onPress={() => onOpen(row.playId)}
                    >
                      <span className="gp-call-title">
                        <span className="gp-call-name">{name}</span>
                        <span className="gp-call-sub">
                          {[formation ?? "No formation", row.note]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <svg
                        aria-hidden="true"
                        className="kit-icon"
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.45}
                        viewBox="0 0 16 16"
                      >
                        <path d="M6.5 4.5L10 8l-3.5 3.5" />
                      </svg>
                    </Button>
                  )}
                  {codeNotice?.callId === row.callId ? (
                    <p className="gp-call-notice" role="status">
                      {codeNotice.text}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </section>
        );
      })}
      {(desk || phone) && edit ? <NewSection edit={edit} /> : null}
      {undoing ? (
        <div className="gp-undo" role="status">
          <span>{undoing.text}</span>
          <Button className="gp-undo-button" onPress={putBack}>
            Undo
          </Button>
        </div>
      ) : null}
    </>
  ) : (
    <div className="gp-empty">
      {desk ? null : planList()}
      <Heading className="gp-empty-title" level={2}>
        No Game Plans yet
      </Heading>
      <span className="gp-empty-text">
        A Game Plan lists the Plays you will call in one game, each with its
        number.
      </span>
      {newPlan("+ New Game Plan", "gp-button")}
    </div>
  );

  return (
    <div className="gp-shell" data-layout={layout} {...firstPressAfterDrag}>
      {tabBar}
      {planDialog}
      <div className="gp-body">
        {desk ? <aside className="gp-sidebar">{planList()}</aside> : null}
        <main aria-label="Game Plans" className="gp-main">
          {body}
        </main>
        {desk && plan && packet ? (
          <aside aria-label="Prepared packet" className="gp-panel">
            <div className="gp-panel-block">
              {packetHead}
              <span
                className="gp-packet-text"
                data-state={packet.state}
                role="status"
              >
                {packet.text}
              </span>
              {prepareReport}
            </div>
            <div className="gp-panel-block">
              <span className="gp-panel-title">Print outputs</span>
              <Outputs
                layout={layout}
                onPrint={print}
                onRead={openReader}
                packet={packet}
              />
            </div>
            <Fold title="Opponent and game">
              <DetailInput
                label="Opponent"
                onCommit={(opponent) =>
                  void state.revise(plan.id, (current) =>
                    setGamePlanDetails(current, { opponent }, now()),
                  )
                }
                placeholder="Central"
                value={plan.opponent ?? ""}
              />
              <DetailInput
                label="Game"
                onCommit={(gameLabel) =>
                  void state.revise(plan.id, (current) =>
                    setGamePlanDetails(current, { gameLabel }, now()),
                  )
                }
                placeholder="Week 4"
                value={plan.gameLabel ?? ""}
              />
            </Fold>
            <Fold title="Revision history">
              {history.length === 0 ? (
                <span className="gp-fold-empty">Nothing prepared yet.</span>
              ) : (
                <ol className="gp-history">
                  {[...history].reverse().map((entry, at) => (
                    <li className="gp-history-row" key={entry.id}>
                      <span>Revision {history.length - at}</span>
                      <span className="gp-history-sub">
                        {calls(entry.callCount)} ·{" "}
                        {agoStamp(entry.createdAtMs, now())}
                        {entry.id === plan.preparedRevisionId
                          ? " · current"
                          : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Fold>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
