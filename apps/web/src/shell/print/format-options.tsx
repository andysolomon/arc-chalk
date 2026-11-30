import {
  gamePlanSubtitle,
  unitName,
  type GamePlan,
  type GamePlanRevision,
} from "@chalk/domain";
import {
  callSheetColumns,
  callSheetFit,
  callSheetTemplates,
  handoutFit,
  preparedStamp,
  wristbandCallsOf,
  wristbandFit,
  wristbandLayouts,
  wristbandSizePresets,
  type BookConfigs,
  type BookEntry,
  type CallSheetAccent,
  type CallSheetConfig,
  type CallSheetSection,
  type HandoutConfig,
  type PlaybookOrder,
  type WristbandCall,
  type WristbandConfig,
} from "@chalk/exports";
import { useState, type ReactNode } from "react";
import {
  CheckboxGroup,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";

import type { SourceChoice } from "../../output/output-spec";
import { SegmentedControl } from "../kit/controls";
import {
  AddChip,
  Check,
  Labelled,
  Note,
  NumberWell,
  PrintIcon,
  RowTile,
  TextWell,
  WellPicker,
  Warnings,
} from "./print-parts";

/**
 * Each format's own Options on the Print & export screen (#280, W-000025),
 * drawn from the Paper kit's boards 50 to 54. They lay out the same pages
 * today's Print & export does, with the same choices, in the kit's
 * controls.
 */

/* ------------------------------------------------------------------------
 * Under the source
 * ---------------------------------------------------------------------- */

type PlanSource = Extract<SourceChoice, { kind: "plan" }>;

/** Which plan prints, which of its sections, and which copy of its Plays. */
export function PlanBlock({
  plans,
  plan,
  revision,
  source,
  onChange,
}: {
  readonly plans: readonly GamePlan[];
  readonly plan: GamePlan | undefined;
  readonly revision: GamePlanRevision | undefined;
  readonly source: PlanSource;
  readonly onChange: (next: Partial<PlanSource>) => void;
}) {
  if (plans.length === 0) {
    return (
      <div className="pe-source-block">
        <Note>No game plans yet. Build one under Playbooks → Game plans.</Note>
      </div>
    );
  }
  const copies = [
    { id: "revision", name: "Prepared", disabled: !plan?.preparedRevisionId },
    { id: "current", name: "Current plays", disabled: false },
  ] as const;
  return (
    <div className="pe-source-block">
      <WellPicker
        aside={plan ? unitName(plan.unit) : "Plan"}
        label="Plan"
        onChange={(planId) => onChange({ planId, sectionId: undefined })}
        options={plans.map((candidate) => ({
          id: candidate.id,
          name: [candidate.name, gamePlanSubtitle(candidate)]
            .filter(Boolean)
            .join(" · "),
        }))}
        value={plan?.id ?? ""}
      />
      {plan ? (
        <>
          <WellPicker
            aside="Section"
            label="Section"
            onChange={(id) =>
              onChange({ sectionId: id === WHOLE_PLAN ? undefined : id })
            }
            options={[
              { id: WHOLE_PLAN, name: "Whole plan" },
              ...plan.sections.map(({ id, name }) => ({ id, name })),
            ]}
            value={source.sectionId ?? WHOLE_PLAN}
          />
          <ToggleButtonGroup
            aria-label="Which copy"
            className="kit-segmented"
            disallowEmptySelection
            onSelectionChange={(keys: Set<Key>) => {
              const [key] = keys;
              if (key === "revision" || key === "current") {
                onChange({ copy: key });
              }
            }}
            selectedKeys={[source.copy]}
            selectionMode="single"
          >
            {copies.map((copy) => (
              <ToggleButton
                className="kit-segment"
                id={copy.id}
                isDisabled={copy.disabled}
                key={copy.id}
              >
                {copy.name}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Note>
            {source.copy === "revision"
              ? revision
                ? `${preparedStamp(revision)}. A Play edited since then prints as it was prepared.`
                : plan.preparedRevisionId
                  ? "Reading the prepared plan…"
                  : "Not prepared yet. Prepare it under Game plans, or print its current plays."
              : "The plays as they are in the playbook now."}
          </Note>
        </>
      ) : null}
    </div>
  );
}

const WHOLE_PLAN = "whole-plan";

const ORDER_NAMES: Record<PlaybookOrder, string> = {
  install: "Install order",
  name: "Name",
  recent: "Recently edited",
  library: "Library order — by concept",
};

/** The order a whole playbook prints in. */
export function OrderBlock({
  order,
  hasInstallOrder,
  onChange,
}: {
  readonly order: PlaybookOrder;
  readonly hasInstallOrder: boolean;
  readonly onChange: (order: PlaybookOrder) => void;
}) {
  const orders: readonly PlaybookOrder[] = [
    ...(hasInstallOrder ? (["install"] as const) : []),
    "name",
    "recent",
    "library",
  ];
  return (
    <div className="pe-source-block">
      <WellPicker
        aside="Order"
        label="Print order"
        onChange={(id) => onChange(id as PlaybookOrder)}
        options={orders.map((id) => ({ id, name: ORDER_NAMES[id] }))}
        value={order}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------
 * Coordinator call sheet
 * ---------------------------------------------------------------------- */

const ACCENTS: readonly {
  readonly id: CallSheetAccent;
  readonly name: string;
}[] = [
  { id: "none", name: "None" },
  { id: "a", name: "Blue" },
  { id: "b", name: "Green" },
  { id: "c", name: "Orange" },
  { id: "d", name: "Purple" },
];

/**
 * The coordinator sheet's layout: template, the sections in the order they
 * print with a title, an accent and a side, the columns beside code and
 * call, density, sides, thumbnails and the ruled notes column. What will
 * not fit is said before printing.
 */
export function CallSheetOptions({
  config,
  onChange,
  plan,
  revision,
}: {
  readonly config: CallSheetConfig;
  readonly onChange: (next: CallSheetConfig) => void;
  readonly plan: GamePlan;
  readonly revision: GamePlanRevision;
}) {
  const fit = callSheetFit(revision, config);
  const nameOf = (sectionId: string) =>
    plan.sections.find(({ id }) => id === sectionId)?.name ?? "Section";
  const update = (index: number, patch: Partial<CallSheetSection>) =>
    onChange({
      ...config,
      sections: config.sections.map((section, at) =>
        at === index ? { ...section, ...patch } : section,
      ),
    });
  const move = (index: number, by: -1 | 1) => {
    const target = index + by;
    if (target < 0 || target >= config.sections.length) return;
    const next = [...config.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved!);
    onChange({ ...config, sections: next });
  };
  // Left off on purpose: the plan's reconcile does not put it back.
  const remove = (index: number) =>
    onChange({
      ...config,
      sections: config.sections.filter((_, at) => at !== index),
      omitted: [
        ...config.omitted,
        ...(config.sections[index] ? [config.sections[index].sectionId] : []),
      ],
    });
  const left = plan.sections.filter(
    (section) =>
      !config.sections.some(({ sectionId }) => sectionId === section.id),
  );
  const template = (id: string) =>
    callSheetTemplates.find((candidate) => candidate.id === id.toLowerCase());

  return (
    <div
      aria-label="Call sheet layout"
      className="pe-format-options"
      role="group"
    >
      <Labelled label="Template">
        <SegmentedControl
          label="Template"
          onChange={(name) => {
            const chosen = template(name);
            if (chosen) {
              onChange({
                ...config,
                template: chosen.id,
                columns: chosen.columns,
              });
            }
          }}
          options={callSheetTemplates.map(({ id }) => id.toUpperCase())}
          value={config.template.toUpperCase()}
        />
      </Labelled>
      <Labelled label="Sections, in print order">
        <ol aria-label="Sections on the sheet" className="pe-rows">
          {config.sections.map((section, index) => {
            const name = nameOf(section.sectionId);
            return (
              <li className="pe-row" key={section.sectionId}>
                <TextWell
                  label={`Title for ${name}`}
                  onChange={(text) =>
                    update(
                      index,
                      text.trim() ? { title: text } : { title: undefined },
                    )
                  }
                  placeholder={name}
                  value={section.title ?? ""}
                />
                <AccentPicker
                  label={`Accent for ${name}`}
                  onChange={(accent) => update(index, { accent })}
                  value={section.accent}
                />
                {config.sides === 2 ? (
                  <WellPicker
                    aside=""
                    label={`Side for ${name}`}
                    onChange={(id) =>
                      update(index, { side: id === "2" ? 2 : 1 })
                    }
                    options={[
                      { id: "1", name: "Side 1" },
                      { id: "2", name: "Side 2" },
                    ]}
                    value={String(section.side)}
                  />
                ) : null}
                <RowTile
                  icon="chevronUp"
                  isDisabled={index === 0}
                  label={`Move ${name} up`}
                  onPress={() => move(index, -1)}
                />
                <RowTile
                  icon="chevronDown"
                  isDisabled={index === config.sections.length - 1}
                  label={`Move ${name} down`}
                  onPress={() => move(index, 1)}
                />
                <RowTile
                  icon="close"
                  label={`Leave ${name} off the sheet`}
                  onPress={() => remove(index)}
                />
              </li>
            );
          })}
        </ol>
        {left.length > 0 ? (
          <div className="pe-chips">
            {left.map((section) => (
              <AddChip
                key={section.id}
                onPress={() =>
                  onChange({
                    ...config,
                    sections: [
                      ...config.sections,
                      {
                        sectionId: section.id,
                        accent: "none",
                        side: config.sides,
                      },
                    ],
                    omitted: config.omitted.filter((id) => id !== section.id),
                  })
                }
              >
                {section.name}
              </AddChip>
            ))}
          </div>
        ) : null}
      </Labelled>
      <Labelled label="Columns beside code and call">
        <CheckboxGroup
          aria-label="Columns"
          className="pe-columns"
          onChange={(ids) =>
            onChange({
              ...config,
              // Kept in the order they were turned on, as today's sheet prints them.
              columns: [
                ...config.columns.filter((id) => ids.includes(id)),
                ...callSheetColumns
                  .map(({ id }) => id)
                  .filter(
                    (id) => ids.includes(id) && !config.columns.includes(id),
                  ),
              ],
            })
          }
          value={[...config.columns]}
        >
          {callSheetColumns.map((column) => (
            <Check key={column.id} value={column.id}>
              {column.name}
            </Check>
          ))}
        </CheckboxGroup>
      </Labelled>
      <div className="pe-pair">
        <Labelled label="Density">
          <SegmentedControl
            label="Density"
            onChange={(name) =>
              onChange({
                ...config,
                density: name === "Compact" ? "compact" : "normal",
              })
            }
            options={["Normal", "Compact"]}
            value={config.density === "compact" ? "Compact" : "Normal"}
          />
        </Labelled>
        <Labelled label="Sides">
          <SegmentedControl
            label="Sides"
            onChange={(name) =>
              onChange({ ...config, sides: name === "Two sides" ? 2 : 1 })
            }
            options={["One side", "Two sides"]}
            value={config.sides === 2 ? "Two sides" : "One side"}
          />
        </Labelled>
      </div>
      <div className="pe-checks">
        <Check
          isSelected={config.thumbnails}
          onChange={(thumbnails) => onChange({ ...config, thumbnails })}
        >
          Small diagrams beside each call
        </Check>
        <Check
          isSelected={config.notesColumn}
          onChange={(notesColumn) => onChange({ ...config, notesColumn })}
        >
          Ruled notes column
        </Check>
      </div>
      {fit.warnings.length > 0 ? (
        <Warnings warnings={fit.warnings} />
      ) : (
        <Note>
          A column holds {fit.rowsPerColumn} calls at this density, so every
          section fits.
        </Note>
      )}
    </div>
  );
}

/** A section's accent: a dot in a well that opens the five choices. */
function AccentPicker({
  label,
  value,
  onChange,
}: {
  readonly label: string;
  readonly value: CallSheetAccent;
  readonly onChange: (accent: CallSheetAccent) => void;
}) {
  return (
    <div className="pe-accent" data-accent={value}>
      <WellPicker
        aside=""
        label={label}
        onChange={(id) => onChange(id as CallSheetAccent)}
        options={ACCENTS}
        value={value}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------
 * Wristband
 * ---------------------------------------------------------------------- */

const OWN_SIZE = "own";

/**
 * How the inserts are cut: a size by its dimensions or the Coach's own,
 * the layout of a cell, and the calls on the band, chosen and ordered by
 * drag or by the arrows, each with a short name if its cell needs one.
 */
export function WristbandOptions({
  config,
  onChange,
  revision,
}: {
  readonly config: WristbandConfig;
  readonly onChange: (next: WristbandConfig) => void;
  readonly revision: GamePlanRevision;
}) {
  const rows = wristbandCallsOf(revision);
  const fit = wristbandFit(revision, config);
  const [dragging, setDragging] = useState<string>();
  const on = new Set(config.calls.map(({ callId }) => callId));
  const rowOf = (callId: string) => rows.find((row) => row.callId === callId);
  const setCalls = (calls: readonly WristbandCall[]) =>
    onChange({ ...config, calls });
  const move = (callId: string, to: number) => {
    const from = config.calls.findIndex((call) => call.callId === callId);
    if (from < 0 || to < 0 || to >= config.calls.length || from === to) return;
    const next = [...config.calls];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved!);
    setCalls(next);
  };
  // A typed size is the Coach's own: it no longer names a preset.
  const dimension = (
    key: "cellWidthIn" | "cellHeightIn" | "columns" | "rows",
    value: number,
  ) => {
    const { presetId: _preset, ...rest } = config;
    void _preset;
    onChange({
      ...rest,
      [key]: key === "columns" || key === "rows" ? Math.trunc(value) : value,
    });
  };

  return (
    <div
      aria-label="Wristband inserts"
      className="pe-format-options"
      role="group"
    >
      <Labelled label="Insert size">
        <WellPicker
          aside=""
          label="Size preset"
          onChange={(id) => {
            const preset = wristbandSizePresets.find((p) => p.id === id);
            if (!preset) return;
            onChange({
              ...config,
              cellWidthIn: preset.cellWidthIn,
              cellHeightIn: preset.cellHeightIn,
              columns: preset.columns,
              rows: preset.rows,
              presetId: preset.id,
            });
          }}
          options={[
            { id: OWN_SIZE, name: "Your own size", disabled: true },
            ...wristbandSizePresets.map(({ id, name }) => ({ id, name })),
          ]}
          value={config.presetId ?? OWN_SIZE}
        />
      </Labelled>
      <div className="pe-grid">
        <NumberWell
          label="Cell width (in)"
          maxValue={8}
          minValue={0.25}
          onChange={(value) => dimension("cellWidthIn", value)}
          prefix="Width"
          step={0.05}
          unit="in"
          value={config.cellWidthIn}
        />
        <NumberWell
          label="Cell height (in)"
          maxValue={10}
          minValue={0.25}
          onChange={(value) => dimension("cellHeightIn", value)}
          prefix="Height"
          step={0.05}
          unit="in"
          value={config.cellHeightIn}
        />
        <NumberWell
          label="Across"
          maxValue={12}
          minValue={1}
          onChange={(value) => dimension("columns", value)}
          prefix="Across"
          step={1}
          value={config.columns}
        />
        <NumberWell
          label="Down"
          maxValue={20}
          minValue={1}
          onChange={(value) => dimension("rows", value)}
          prefix="Down"
          step={1}
          value={config.rows}
        />
      </div>
      <Note>
        {fit.cellsPerInsert} cells an insert · {config.calls.length}{" "}
        {config.calls.length === 1 ? "call" : "calls"} on {fit.inserts}{" "}
        {fit.inserts === 1 ? "insert" : "inserts"}, one a sheet. Print at 100 %
        and check the one-inch bar with a ruler.
      </Note>
      <Labelled label="Cell layout">
        <WellPicker
          aside=""
          label="Cell layout"
          onChange={(id) =>
            onChange({ ...config, layout: id as WristbandConfig["layout"] })
          }
          options={wristbandLayouts.map(({ id, name }) => ({ id, name }))}
          value={config.layout}
        />
      </Labelled>
      <Labelled label="Calls on the band, in order">
        <ol aria-label="Calls on the band" className="pe-rows">
          {config.calls.map((call, index) => {
            const row = rowOf(call.callId);
            const name = row?.name ?? call.callId;
            return (
              <li
                className="pe-row"
                data-dragging={dragging === call.callId ? "" : undefined}
                draggable
                key={call.callId}
                onDragEnd={() => setDragging(undefined)}
                onDragOver={(event) => event.preventDefault()}
                onDragStart={(event) => {
                  setDragging(call.callId);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", call.callId);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const moved =
                    event.dataTransfer.getData("text/plain") || dragging;
                  if (moved) move(moved, index);
                  setDragging(undefined);
                }}
              >
                <span aria-hidden="true" className="pe-grip">
                  <PrintIcon name="grip" />
                </span>
                <code className="pe-code">{row?.code.trim() || "—"}</code>
                <ShortName
                  label={`Short name for ${name}`}
                  onCommit={(text) =>
                    setCalls(
                      config.calls.map((candidate) =>
                        candidate.callId === call.callId
                          ? {
                              callId: call.callId,
                              ...(text.trim() ? { shortName: text } : {}),
                            }
                          : candidate,
                      ),
                    )
                  }
                  placeholder={row?.name ?? "Missing play"}
                  value={call.shortName ?? ""}
                />
                <RowTile
                  icon="chevronUp"
                  isDisabled={index === 0}
                  label={`Move ${name} up`}
                  onPress={() => move(call.callId, index - 1)}
                />
                <RowTile
                  icon="chevronDown"
                  isDisabled={index === config.calls.length - 1}
                  label={`Move ${name} down`}
                  onPress={() => move(call.callId, index + 1)}
                />
                <RowTile
                  icon="close"
                  label={`Take ${name} off the band`}
                  onPress={() =>
                    setCalls(
                      config.calls.filter(
                        (candidate) => candidate.callId !== call.callId,
                      ),
                    )
                  }
                />
              </li>
            );
          })}
        </ol>
        {rows.some((row) => !on.has(row.callId)) ? (
          <div
            aria-label="Calls not on the band"
            className="pe-chips"
            role="group"
          >
            {rows
              .filter((row) => !on.has(row.callId))
              .map((row) => (
                <AddChip
                  key={row.callId}
                  onPress={() =>
                    setCalls([...config.calls, { callId: row.callId }])
                  }
                >
                  {`${row.code.trim() || "—"} ${row.name}`}
                </AddChip>
              ))}
          </div>
        ) : null}
      </Labelled>
      {fit.warnings.length > 0 ? (
        <Warnings warnings={fit.warnings} />
      ) : (
        <Note>
          Every code is unique, every play is in the packet, and every name fits
          its cell.
        </Note>
      )}
    </div>
  );
}

/**
 * A short name is kept when the Coach leaves the field, not on every
 * keystroke: each change redraws every cell on the band.
 */
function ShortName({
  label,
  onCommit,
  placeholder,
  value,
}: {
  readonly label: string;
  readonly onCommit: (text: string) => void;
  readonly placeholder: string;
  readonly value: string;
}) {
  const [draft, setDraft] = useState<string>();
  return (
    <TextWell
      label={label}
      onBlur={() => {
        if (draft !== undefined && draft !== value) onCommit(draft);
        setDraft(undefined);
      }}
      onChange={setDraft}
      placeholder={placeholder}
      value={draft ?? value}
    />
  );
}

/* ------------------------------------------------------------------------
 * Binder playbook and Handout
 * ---------------------------------------------------------------------- */

const BINDER_CHECKS = [
  ["duplex", "Two-sided — mirror the gutter on facing pages"],
  ["dividers", "Section divider pages"],
  ["contents", "Contents with page numbers"],
  ["pageNumbers", "Page numbers on every play"],
  ["notesArea", "Ruled notes area under each play"],
] as const;

/**
 * The binder: paper, the punch-side gutter, two-sided mirroring, dividers,
 * contents, page numbers and a notes area. The detail and monochrome
 * controls come with it, as every styled format's do.
 */
export function BinderOptions({
  configs,
  onChange,
  detail,
  mono,
}: {
  readonly configs: BookConfigs;
  readonly onChange: (next: BookConfigs) => void;
  readonly detail: ReactNode;
  readonly mono: ReactNode;
}) {
  const binder = configs.binder;
  const set = (patch: Partial<typeof binder>) =>
    onChange({ ...configs, binder: { ...binder, ...patch } });
  return (
    <div aria-label="Binder layout" className="pe-format-options" role="group">
      {detail}
      <div className="pe-pair">
        <Labelled label="Paper">
          <SegmentedControl
            label="Paper"
            onChange={(name) => set({ paper: name === "A4" ? "a4" : "letter" })}
            options={["Letter", "A4"]}
            value={binder.paper === "a4" ? "A4" : "Letter"}
          />
        </Labelled>
        <Labelled label="Punch-side gutter">
          <NumberWell
            label="Punch-side gutter (in)"
            maxValue={2}
            minValue={0}
            onChange={(gutterIn) => set({ gutterIn })}
            step={0.125}
            unit="in"
            value={binder.gutterIn}
          />
        </Labelled>
      </div>
      <div className="pe-checks">
        {BINDER_CHECKS.map(([key, label]) => (
          <Check
            isSelected={binder[key]}
            key={key}
            onChange={(checked) => set({ [key]: checked })}
          >
            {label}
          </Check>
        ))}
        {mono}
      </div>
      <Note>
        Chalk reads the page numbers off the preview, so the contents match the
        pages that print.
      </Note>
    </div>
  );
}

/**
 * The handout: paper, orientation, one, two or four to a sheet,
 * assignments and notes. What a card cannot show is said first.
 */
export function HandoutOptions({
  configs,
  entries,
  onChange,
  detail,
  mono,
}: {
  readonly configs: BookConfigs;
  readonly entries: readonly BookEntry[];
  readonly onChange: (next: BookConfigs) => void;
  readonly detail: ReactNode;
  readonly mono: ReactNode;
}) {
  const handout = configs.handout;
  const set = (patch: Partial<HandoutConfig>) =>
    onChange({ ...configs, handout: { ...handout, ...patch } });
  const fit = handoutFit(entries, handout);
  const assignments = {
    none: "None",
    compact: "Compact",
    full: "Full",
  } as const;
  return (
    <div aria-label="Handout layout" className="pe-format-options" role="group">
      {detail}
      <div className="pe-pair" data-wide-second="">
        <Labelled label="Paper">
          <SegmentedControl
            label="Paper"
            onChange={(name) => set({ paper: name === "A4" ? "a4" : "letter" })}
            options={["Letter", "A4"]}
            value={handout.paper === "a4" ? "A4" : "Letter"}
          />
        </Labelled>
        <Labelled label="Orientation">
          <SegmentedControl
            label="Orientation"
            onChange={(name) =>
              set({
                orientation: name === "Landscape" ? "landscape" : "portrait",
              })
            }
            options={["Portrait", "Landscape"]}
            value={
              handout.orientation === "landscape" ? "Landscape" : "Portrait"
            }
          />
        </Labelled>
      </div>
      <Labelled label="Plays to a sheet">
        <SegmentedControl
          label="Plays to a sheet"
          onChange={(name) =>
            set({ up: name === "1-up" ? 1 : name === "4-up" ? 4 : 2 })
          }
          options={["1-up", "2-up", "4-up"]}
          value={`${handout.up}-up`}
        />
      </Labelled>
      <Labelled label="Assignments">
        <SegmentedControl
          label="Assignments"
          onChange={(name) =>
            set({
              assignments:
                name === "None" ? "none" : name === "Full" ? "full" : "compact",
            })
          }
          options={Object.values(assignments)}
          value={assignments[handout.assignments]}
        />
      </Labelled>
      <div className="pe-checks">
        <Check isSelected={handout.notes} onChange={(notes) => set({ notes })}>
          Coaching notes on the card
        </Check>
        {mono}
      </div>
      <Note>
        {fit.grows ? "At least " : ""}
        {fit.sheets} {fit.sheets === 1 ? "sheet" : "sheets"} for{" "}
        {entries.length} {entries.length === 1 ? "play" : "plays"}.{" "}
        {fit.grows
          ? "A card with more to show grows and pushes the rest onto another sheet; it is never cut off."
          : "Cards keep their size; what does not fit is counted on the card, never shrunk away."}
      </Note>
      {fit.warnings.length > 0 ? <Warnings warnings={fit.warnings} /> : null}
    </div>
  );
}
